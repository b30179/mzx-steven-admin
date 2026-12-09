"""Measure the six synthetic D0 quotation fixtures without writing business records."""
import argparse
from collections import Counter
from datetime import date
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.modules.document_intelligence.adapters import (
    DeepSeekStructuringAdapter,
    httpx_json_transport,
    load_deepseek_api_key,
)
from app.modules.document_intelligence.paddle_ocr_adapter import PaddleOcrAdapter
from app.modules.document_intelligence.schemas import AiStructuringRequest, OcrRequest

FIELDS = ("item", "currency", "unit_price", "valid_until")
NUMBERS = re.compile(r"(?<![\d.])[+-]?\d+(?:,\d{3})*(?:\.\d+)?(?![\d.])")
DATES = re.compile(r"(?<!\d)(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?!\d)")
PRIVATE_TEXT = re.compile(
    r"\u57f9\s*\u82f1|\u9ec4\s*\u579a\s*\u94a7|"
    r"(?i:Huang[\s_.-]*Yaojun|Yaojun[\s_.-]*Huang|sk-[A-Za-z0-9_-]{20,})"
)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def normalize(field, value):
    if value is None:
        return None
    text = unicodedata.normalize("NFKC", str(value)).strip()
    if not text or text == "REVIEW-PLACEHOLDER":
        return None
    if field == "unit_price":
        return Decimal(text.replace(",", ""))
    if field == "valid_until":
        return date.fromisoformat(text)
    if field == "currency":
        return text.upper()
    return re.sub(r"\s+", "", text).casefold()


def field_values(quote):
    values = {("currency", ""): quote.get("currency"), ("valid_until", ""): quote.get("valid_until")}
    for row in quote.get("items", []):
        code = row["item_code"].strip().upper()
        if ("item", code) in values:
            raise ValueError("duplicate_candidate_item_code")
        for field in ("item", "unit_price"):
            values[field, code] = row.get(field)
    return values


def ocr_coverage(known, raw):
    text = unicodedata.normalize("NFKC", raw).casefold()
    compact = re.sub(r"\s+", "", text)
    prices = {Decimal(s.replace(",", "")) for s in NUMBERS.findall(text)}
    dates = set()
    for groups in DATES.findall(compact):
        try:
            dates.add(date(*map(int, groups)))
        except ValueError:
            continue
    found = Counter()
    for (field, _), literal in known.items():
        expected = normalize(field, literal)
        if field == "unit_price":
            covered = expected in prices
        elif field == "valid_until":
            covered = expected in dates
        elif field == "currency":
            covered = bool(re.search(rf"(?<![a-z]){re.escape(expected.casefold())}(?![a-z])", text))
        else:
            covered = expected in compact
        found[field] += int(covered)
    return dict(found)


def score_candidate(known, actual):
    counts = {field: {"correct": 0, "missing": 0, "wrong": 0} for field in FIELDS}
    corrections = []
    for key, expected in known.items():
        field, item_code = key
        observed = actual.get(key)
        normalized = normalize(field, observed)
        if normalized == normalize(field, expected):
            state = "correct"
        elif normalized is None:
            state = "missing"
        else:
            state = "wrong"
        counts[field][state] += 1
        if state != "correct":
            corrections.append({"field": field, "item_code": item_code, "before": observed, "reference": expected})
    extra_rows = sorted({code for _, code in set(actual) - set(known) if code})
    return counts, corrections, extra_rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--live", action="store_true", help="make one request per synthetic fixture to DeepSeek")
    parser.add_argument("--model", required=False)
    args = parser.parse_args()
    if args.live and not args.model:
        parser.error("--live requires an explicit --model")
    sample_dir = ROOT / "demo-data" / "steven-d0"
    fixture_manifest = sample_dir / "manifest.json"
    manifest = json.loads(fixture_manifest.read_text(encoding="utf-8"))
    if manifest["contains_real_data"] or len(manifest["artifacts"]) != 6:
        raise ValueError("unexpected_fixture_manifest")
    ocr = PaddleOcrAdapter(str(args.models.resolve()))
    secret = load_deepseek_api_key() if args.live else None
    live = DeepSeekStructuringAdapter(
        "https://api.deepseek.com", args.model, 90, httpx_json_transport, api_key=secret
    ) if secret else None
    report = {"manifest_sha256": digest(fixture_manifest), "model": args.model, "samples": []}
    for record in manifest["artifacts"]:
        sample = sample_dir / record["file"]
        annotation = sample_dir / record["ground_truth"]
        label = json.loads(annotation.read_text(encoding="utf-8"))
        if label["classification"] != manifest["classification"]:
            raise ValueError("unexpected_fixture_classification")
        known = field_values(label["candidate"])
        media_type = "image/png" if sample.suffix == ".png" else "application/pdf"
        result = ocr.extract(OcrRequest(
            file_id=sample.stem, document_type="quotation", purpose="quotation_extraction",
            request_id="eval-" + sample.stem, content=sample.read_bytes(), mime_type=media_type,
        ))
        if PRIVATE_TEXT.search(result.text):
            raise ValueError("fixture_failed_privacy_scan")
        receipt = {
            "sample": sample.name, "sample_sha256": digest(sample), "labels_sha256": digest(annotation),
            "ocr": {"model": result.model, "evidence_count": len(result.evidence),
                    "covered": ocr_coverage(known, result.text),
                    "expected": dict(Counter(field for field, _ in known))},
            "live_status": "credential_unavailable" if args.live else "not_requested",
        }
        if live:
            try:
                outcome = live.structure(AiStructuringRequest(
                    document_type="quotation", purpose="quotation_extraction",
                    schema_name=label["schema_name"], schema_version=label["schema_version"],
                    request_id="eval-" + sample.stem, sanitized_text=result.text,
                    evidence=result.evidence[:100],
                ))
                quotes = outcome.candidate["quotes"]
                if len(quotes) != 1:
                    raise ValueError("expected_one_supplier")
                actual = field_values(quotes[0])
                counts, changes, extra = score_candidate(known, actual)
                safe_output = json.dumps([changes, extra], ensure_ascii=False)
                if PRIVATE_TEXT.search(safe_output):
                    raise ValueError("model_output_failed_privacy_scan")
                receipt.update(live_status="measured", field_results=counts,
                               reference_corrections=changes, extra_item_codes=extra)
            except Exception as error:
                receipt["live_status"] = "failed"
                receipt["failure_type"] = type(error).__name__
                status = getattr(getattr(error, "response", None), "status_code", None)
                if status is not None:
                    receipt["http_status"] = status
        report["samples"].append(receipt)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        temporary = args.out.with_suffix(".tmp")
        temporary.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temporary.replace(args.out)
        print(sample.name, result.model, len(result.evidence), receipt["live_status"], flush=True)


if __name__ == "__main__":
    main()
