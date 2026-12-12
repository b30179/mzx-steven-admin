"""Verify the exact release ZIP and exercise all three modules in a Windows browser."""
import argparse
from datetime import date, timedelta
from hashlib import file_digest, sha1, sha256
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import ssl
from xml.etree import ElementTree
import zipfile

from playwright.sync_api import Error as BrowserError, expect, sync_playwright

from portable_privacy import contains_private_text
from windows_acceptance_media import capture_module, capture_scan_review

BASE = "https://localhost:15443"
DEMO_PASSWORD = "Steven-Local-Demo-26!"
TODAY = date.today()


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def extract(archive_path, expected, root):
    if digest(archive_path) != expected:
        raise AssertionError("archive SHA-256 mismatch")
    with zipfile.ZipFile(archive_path) as archive:
        manifest = json.loads(archive.read("PACKAGE_MANIFEST.json"))
        inventory = manifest["files"]
        names = archive.namelist()
        assert len(names) == len({name.casefold() for name in names})
        assert set(names) == set(inventory) | {"PACKAGE_MANIFEST.json"}
        for name in names:
            path = PurePosixPath(name)
            assert not (path.is_absolute() or ".." in path.parts or ":" in name or "\\" in name)
            target = root.joinpath(*path.parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(name) as source, target.open("xb") as output:
                while block := source.read(1024 * 1024):
                    output.write(block)
            if name in inventory:
                assert digest(target) == inventory[name], f"member hash: {name}"
    return manifest


def script(root, name, *extra, optional=False):
    command = ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
               str(root / "scripts" / name), *extra]
    output = root / "acceptance-command.log"
    # The launcher spawns persistent services on Windows. A pipe inherited by one
    # of them can keep communicate() waiting even after PowerShell has exited.
    with output.open("wb") as log:
        result = subprocess.run(command, cwd=root, stdin=subprocess.DEVNULL,
                                stdout=log, stderr=subprocess.STDOUT, timeout=250)
    stdout = output.read_bytes().decode("utf-8", errors="replace")
    if not optional and result.returncode:
        raise RuntimeError(f"{name} failed:\n{stdout}")
    return subprocess.CompletedProcess(command, result.returncode, stdout)


def api(page, path, method="GET", payload=None, expected=None):
    return_code, result = page.evaluate("""async ({path,method,payload}) => {
      const cookie = document.cookie.split('; ').find(x => x.startsWith('__Host-steven_csrf='));
      const headers = {'Content-Type': 'application/json'};
      if (cookie) headers['X-CSRF-Token'] = decodeURIComponent(cookie.split('=').slice(1).join('='));
      const res = await fetch('/api/steven/' + path, {
        method, headers, cache:'no-store', body:payload === null ? undefined : JSON.stringify(payload),
      });
      return [res.status, await res.json()];
    }""", dict(path=path, method=method, payload=payload))
    if expected is not None:
        assert return_code in expected, (path, method, return_code, result.get("error", {}).get("code"))
        return result
    assert 200 <= return_code < 300, (path, method, return_code, result.get("error", {}).get("code"))
    return result["data"]


def login(browser, role):
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.goto(BASE + "/login")
    page.locator('input[autocomplete="username"]').fill(role)
    page.locator('input[autocomplete="current-password"]').fill(DEMO_PASSWORD)
    page.locator('button[type="submit"]').click()
    page.wait_for_url("**/dashboard/steven", timeout=12000)
    guide = page.get_by_role("dialog", name=re.compile("三步完成行政工作[閉闭][環环]"))
    guide.get_by_role("button", name=re.compile("^[開开]始使用$")).click(timeout=12000)
    expect(guide).to_have_count(0)
    for cookie in context.cookies(BASE):
        if cookie["name"] == "__Host-steven_session":
            assert cookie["secure"] and cookie["httpOnly"]
            return page
    raise AssertionError("secure session cookie not found")


def button(page, name):
    return page.get_by_role("button", name=re.compile(name))


def click_action(page, name, endpoint, modal=False, opinion=False, status=200):
    button(page, name).click()
    if modal:
        dialog = page.locator('.confirm-dialog[role="dialog"]')
        if opinion:
            dialog.locator("textarea").fill("脱敏验收：已核对原文和数量")
        action = button(dialog, r"^确认$|^確認$")
        with page.expect_response(lambda response: response.url.endswith("/" + endpoint) and
                                  response.request.method == "POST", timeout=15000) as event:
            action.click()
    else:
        # The request can be cached by the browser automation after the handler starts;
        # non-modal callers use submit_or_export, which observes before clicking.
        raise ValueError("use submit_or_export for a direct action")
    response = event.value
    assert response.status == status, (endpoint, response.status)
    expect(dialog).to_have_count(0)


def submit_or_export(page, name, endpoint):
    with page.expect_response(lambda response: response.url.endswith("/" + endpoint) and
                              response.request.method == "POST", timeout=15000) as event:
        button(page, name).click()
    response = event.value
    assert response.ok, (endpoint, response.status)
    return response.json()["data"]


def fixture_records(page, root):
    templates = api(page, "tender-templates")
    assert templates, "no seed tender template"
    tender_path = "tenders"
    tender = api(page, tender_path, "POST", {
        "template_id": templates[0]["id"], "title": "某中学验收采购文书",
        "document_number": "ACCEPT-S1", "subject": "验收文书", "generated_date": str(TODAY),
        "deadline_date": str(TODAY + timedelta(days=15)), "budget_min": "25", "budget_max": "500",
        "location": "某中学", "controlled_clauses": "依照脱敏验收流程交付。",
        "supplier_names": ["演示供应商甲"], "is_demo": True,
    })
    quote = api(page, "quotes", "POST", {"subject": "某中学验收采购比价", "currency": "HKD", "is_demo": True})
    quote_path = "quotes/" + quote["id"]
    fresh = [json.loads((root / "samples" / f"fresh-supplier-{i}.json").read_text("utf-8"))["candidate"] for i in range(1, 4)]
    for row in fresh[0]["items"]:
        api(page, quote_path + "/items", "POST",
            {key: row[key] for key in ("item_code", "item", "specification", "qty", "unit")})
    items = {row["item_code"]: row["id"] for row in api(page, quote_path)["items"]}
    for seed in fresh:
        updated = api(page, quote_path + "/suppliers", "POST",
                      {key: seed[key] for key in ("supplier_code", "supplier_name", "currency", "valid_until", "freight", "tax")})
        supplier = next(row for row in updated["suppliers"] if row["supplier_code"] == seed["supplier_code"])
        for row in seed["items"]:
            api(page, quote_path + "/offer-lines", "POST", {"quote_supplier_id": supplier["id"],
                "quote_item_id": items[row["item_code"]], "unit_price": row["unit_price"]})
    view = api(page, quote_path)
    assert view["comparison"]["comparison_allowed"] and len(view["offer_lines"]) == 15

    item = api(page, "inventory-items", "POST", {"sku": "ACCEPT-SKU", "item_name": "验收白板笔",
          "category": "文具", "location": "演示库位", "book_quantity": 15, "safety_stock": 10,
          "target_stock": 25, "is_demo": True})
    count = api(page, "inventory-counts", "POST", {"count_number": "ACCEPT-S3",
                "count_date": str(TODAY), "is_demo": True, "lines": [{"inventory_item_id": item["id"],
                "counted_quantity": 7, "confirmed_order_quantity": 20, "manual_reason": "验收样例人工确认"}]})
    return tender["id"], quote["id"], count["id"], view["comparison"]["lowest_supplier_id"]


def download(page, api_path, version, required):
    with page.expect_download() as event:
        page.evaluate("""path => {
          const link = document.createElement('a');
          link.href = '/api/steven/' + path;
          link.download = '';
          document.body.append(link);
          link.click();
          link.remove();
        }""", f"{api_path}/versions/{version}/download")
    result = event.value
    assert result.failure() is None
    data = Path(result.path()).read_bytes()
    with zipfile.ZipFile(io.BytesIO(data)) as office:
        xml = "\n".join("".join(ElementTree.fromstring(office.read(name)).itertext())
                       for name in office.namelist()
                       if name.endswith(".xml") and name.startswith(("word/document", "xl/")))
    assert required in xml, required
    assert not contains_private_text(xml)
    return sha256(data).hexdigest()


def verify_scan_review(operator, root, media):
    expected = json.loads((root / "samples/fresh-supplier-1.json").read_text("utf-8"))["candidate"]
    quote = api(operator, "quotes", "POST", {"subject": "某中学扫描复核验收",
                "currency": "HKD", "is_demo": True})
    prefix = "quotes/" + quote["id"]
    for row in expected["items"]:
        api(operator, prefix + "/items", "POST", {key: row[key] for key in
            ("item_code", "item", "specification", "qty", "unit")})
    operator.goto(f"{BASE}/dashboard/steven/{prefix}")
    button(operator, r"^[掃扫]描[匯汇導导]入$").click()
    operator.locator('input[type="file"][accept^=".pdf"]').set_input_files(
        root / "samples/01_supplier_a_zh_scanned.pdf")
    button(operator, r"上傳並建立覆核候選|上传并创建复核候选").click()
    operator.wait_for_url("**/scan-review/*", timeout=150000)
    candidate_id = operator.url.rsplit("/", 1)[-1]
    candidate = prefix + "/scan-candidates/" + candidate_id
    assert api(operator, candidate)["status"] == "needs_review"
    assert not api(operator, prefix)["offer_lines"]
    assert not api(operator, prefix)["suppliers"]

    expected["quote_date"] = str(TODAY)
    for field, invalid_value in (("currency", "USD"), ("items", expected["items"][:-1])):
        rejected_copy = {**expected, field: invalid_value}
        api(operator, candidate, "PATCH", {"revision": {"quotes": [rejected_copy]}})
        api(operator, candidate + "/confirm", "POST", expected=(409, 422))
        assert not api(operator, prefix)["offer_lines"]

    api(operator, candidate, "PATCH", {"revision": {"quotes": [expected]}})
    operator.reload()
    if media:
        capture_scan_review(operator, media)
    with operator.expect_response(lambda response: response.url.endswith("/" + candidate + "/confirm") and
                                  response.request.method == "POST", timeout=15000) as confirmation:
        button(operator, r"^(?:儲存並確認寫入|保存并确认写入)$").click()
    assert confirmation.value.ok
    operator.wait_for_url(f"**/dashboard/steven/{prefix}", timeout=12000)
    assert api(operator, candidate)["status"] == "confirmed"
    confirmed = api(operator, prefix)
    assert len(confirmed["offer_lines"]) == 5
    expired = api(operator, prefix + "/suppliers", "POST", {
        "supplier_code": "SUP-EXPIRED", "supplier_name": "脱敏过期报价",
        "currency": "HKD", "valid_until": str(TODAY - timedelta(days=1)), "freight": 0, "tax": 0,
    })
    expired_id = next(row["id"] for row in expired["suppliers"] if row["supplier_code"] == "SUP-EXPIRED")
    for item in confirmed["items"]:
        api(operator, prefix + "/offer-lines", "POST",
            {"quote_supplier_id": expired_id, "quote_item_id": item["id"], "unit_price": 24})
    comparison = api(operator, prefix)["comparison"]
    assert not comparison["comparison_allowed"] and comparison["actual_offer_count"] == 10
    assert comparison["warnings"]
    print("quotation scan: no writes before confirmation; currency, item-set and expiry guards passed", flush=True)
    return {"before": "needs_review", "after": "confirmed", "offer_lines": 5,
            "rejected_before_confirm": ["currency_mismatch", "item_set_mismatch"],
            "expired_comparison_blocked": True}


def acceptance(browser, root, media):
    operator = login(browser, "Steven")
    approver = login(browser, "approve")
    tender, quote, count, lowest = fixture_records(operator, root)
    modules = [
        ("tenders", tender, "tenders", "submit", "return", r"^批准$", r"^退回$", "某中学验收采购文书"),
        ("quotes", quote, "quotes", "submit-approval", "reject", "审批人处理|審批人處理", "退回采购事项|退回採購事項", "某中学验收采购比价"),
        ("inventory", count, "inventory-counts", "submit", "return", r"^批[準准]$", r"^退回$", "验收白板笔"),
    ]
    checks = {}
    for route, entity, api_segment, submit, send_back, approve, reject, marker in modules:
        print(f"Checking {route} from a browser", flush=True)
        url = f"{BASE}/dashboard/steven/{route}/{entity}"
        api_path = f"{api_segment}/{entity}"
        operator.goto(url)
        approver.goto(url)
        if route == "tenders":
            prepared = api(operator, api_path + "/preview", "POST")
            assert prepared["valid"]
            operator.reload()
        if route == "quotes":
            button(operator, r"^人工推薦$|^人工推荐$").click()
            panel = operator.get_by_role("dialog")
            panel.locator("select").select_option(lowest)
            with operator.expect_response(lambda resp: resp.url.endswith("/recommendation") and resp.request.method == "POST") as result:
                button(panel, "^确认$|^確認$").click()
            assert result.value.ok
            expect(panel).to_have_count(0)
        api(operator, api_path + "/export", "POST", expected=(403, 409, 422))
        for iteration in range(2):
            if route == "inventory" and iteration == 1:
                button(operator, r"^人工修[訂订][盤盘][點点]$").click()
                editor = operator.locator(".inventory-count-dialog")
                editor.get_by_label(re.compile(r"人工[確确][認认][補补][貨货]")).fill("19")
                with operator.expect_response(lambda response: response.url.endswith("/" + api_path) and
                                              response.request.method == "PATCH", timeout=15000) as revision:
                    button(editor, r"^人工(?:確認儲存|确认保存)$").click()
                assert revision.value.ok
                line = revision.value.json()["data"]["lines"][0]
                assert (line["difference_quantity"], line["confirmed_order_quantity"]) == (-8, 19)
                expect(editor).to_have_count(0)
            if route == "quotes":
                click_action(operator, r"^提交審批$|^提交审批$", api_path + "/" + submit, modal=True)
            else:
                submit_or_export(operator, r"^提交審批$|^提交审批$", api_path + "/submit")
            if iteration == 0:
                api(operator, api_path + "/approve", "POST",
                    {"opinion": "应拒绝提交人自审"}, expected=(403,))
                approver.reload()
                click_action(approver, reject, api_path + "/" + send_back, modal=True, opinion=True)
                if route == "tenders":
                    amended = api(operator, api_path, "PATCH", {"controlled_clauses": "按退回意见修订，按期交付。"})
                    prepared = api(operator, api_path + "/preview", "POST")
                    assert prepared["valid"], amended.get("status")
                operator.reload()
        approver.reload()
        click_action(approver, approve, api_path + "/approve", modal=True, opinion=True)
        if route == "tenders":
            handoff = re.compile(r"切回有[匯导]出[權权]限的操作[員员]")
            expect(approver.get_by_role("status").filter(has_text=handoff)).to_be_visible()
            expect(button(approver, "生成正式 Word 新版本")).to_be_disabled()
            approver.reload()
            expect(approver.locator("#tender-export-guide")).to_contain_text(handoff)
        operator.reload()
        if route == "tenders":
            expect(button(operator, "生成正式 Word 新版本")).to_be_enabled()
        for _ in range(2):
            if route == "quotes":
                click_action(operator, "^版本化[匯汇導导]出$", api_path + "/export", modal=True)
                versions_drawer = operator.locator('.quote-drawer[role="dialog"]')
                versions_drawer.get_by_role("button", name="×", exact=True).click()
                expect(versions_drawer).to_have_count(0)
            else:
                submit_or_export(operator, r"生成正式 (?:Word|Excel) 新版本", api_path + "/export")
        versions = api(operator, api_path + "/versions")
        assert sorted(int(row["version_number"]) for row in versions) == [1, 2]
        assert len({row["id"] for row in versions}) == len({row["filename"] for row in versions}) == 2
        checks[route] = {"id": entity, "api": api_path, "marker": marker,
                         "hashes": [download(operator, api_path, v, marker) for v in (1, 2)],
                         "audit_events": len(api(operator, api_path + "/audit-events"))}
        assert checks[route]["audit_events"] >= 4
        if route == "tenders":
            checks[route]["approver_export_handoff"] = "visible before and after reload; operator can export"
        print(f"{route}: submit, return, resubmit, approve, export and audit passed", flush=True)
    return checks, verify_scan_review(operator, root, media)


def runner_ca_store(certificate, thumbprint, *, add):
    # The packaged script can prompt interactively. Use the native machine
    # store only in the disposable runner and remove exactly this CA afterwards.
    command = r"""
$ErrorActionPreference = 'Stop'
$cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new(
    $env:STEVEN_RUNNER_CA
)
if ($cert.Thumbprint -ne $env:STEVEN_RUNNER_CA_SHA1) { throw 'CA fingerprint mismatch' }
$store = [System.Security.Cryptography.X509Certificates.X509Store]::new(
    'Root', [System.Security.Cryptography.X509Certificates.StoreLocation]::LocalMachine
)
try {
    $store.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadWrite)
    if ($env:STEVEN_RUNNER_CA_OPERATION -eq 'add') { $store.Add($cert) }
    else { $store.Remove($cert) }
} finally {
    $store.Close()
}
"""
    env = {**os.environ, "STEVEN_RUNNER_CA": str(certificate),
           "STEVEN_RUNNER_CA_SHA1": thumbprint, "STEVEN_RUNNER_CA_OPERATION": "add" if add else "remove"}
    subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", command],
                   env=env, check=True, stdin=subprocess.DEVNULL, timeout=45)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--media-dir", type=Path, help="Capture the synthetic browser evidence")
    args = parser.parse_args()
    if args.media_dir:
        args.media_dir.mkdir(parents=True, exist_ok=False)
    root = args.root.resolve()
    root.mkdir(parents=True, exist_ok=False)
    print("Verifying and extracting the reviewed ZIP", flush=True)
    manifest = extract(args.archive, args.sha256.lower(), root)
    print(f"Verified all {len(manifest['files'])} packaged files", flush=True)
    certificate = None
    thumbprint = None
    try:
        for attempt in range(1, 3):
            print(f"Initialize and start attempt {attempt}", flush=True)
            script(root, "Initialize-StevenPortable.ps1")
            script(root, "Start-StevenPortable.ps1", "-NoBrowser")
        print("Checking PostgreSQL, migration, HTTPS and OCR imports", flush=True)
        verify = script(root, "Verify-StevenPortable.ps1")
        assert "Portable verification passed." in verify.stdout
        state = json.loads((root / "data/runtime/portable-processes.json").read_text(encoding="utf-8-sig"))
        certificate = Path(state["certificate"])
        thumbprint = sha1(ssl.PEM_cert_to_DER_cert(certificate.read_text(encoding="ascii"))).hexdigest()
        if os.environ.get("GITHUB_ACTIONS") != "true":
            raise RuntimeError("Certificate installation is reserved for the disposable Actions runner")
        expected_ca = root / "data/runtime/caddy-storage/pki/authorities/local/root.crt"
        if not certificate.samefile(expected_ca):
            raise RuntimeError("Unexpected loopback CA path")
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge")
            try:
                browser.new_page().goto(BASE + "/login", timeout=10000)
            except BrowserError as error:
                assert "ERR_CERT_AUTHORITY_INVALID" in str(error), str(error)
            else:
                raise AssertionError("fresh Edge unexpectedly trusts the portable CA")
            finally:
                browser.close()
            print("Trusting the generated CA in the ephemeral runner via the native store API", flush=True)
            runner_ca_store(expected_ca, thumbprint, add=True)
            print("Starting browser workflow checks with ordinary Edge certificate validation", flush=True)
            browser = p.chromium.launch(channel="msedge")
            checks, scan = acceptance(browser, root, args.media_dir)
            browser.close()
            script(root, "Stop-StevenPortable.ps1")
            script(root, "Start-StevenPortable.ps1", "-NoBrowser")
            browser = p.chromium.launch(channel="msedge")
            operator = login(browser, "Steven")
            for route, row in checks.items():
                response = operator.goto(f"{BASE}/dashboard/steven/{route}/{row['id']}")
                assert response and response.ok
                stored = api(operator, row["api"])
                assert stored["id"] == row["id"] and stored["status"] in {"approved", "exported"}
                assert [download(operator, row["api"], v, row["marker"]) for v in (1, 2)] == row["hashes"]
                assert len(api(operator, row["api"] + "/audit-events")) >= row["audit_events"]
                row["restart"] = "verified"
                del row["marker"]
            if args.media_dir:
                for route, row in checks.items():
                    print(f"Capturing the verified {route} record", flush=True)
                    capture_module(browser, operator.context.storage_state(), route,
                                   f"{BASE}/dashboard/steven/{route}/{row['id']}", args.media_dir)
            browser.close()
        receipt = {"zip_sha256": args.sha256.lower(), "member_count": len(manifest["files"]),
                   "migration": manifest["alembic_head"], "image_os": os.getenv("ImageOS"),
                   "image_version": os.getenv("ImageVersion"), "github_run_id": os.getenv("GITHUB_RUN_ID"),
                   "mode": {"persistence": "postgresql", "authentication": "session", "transport": "https"},
                   "first_use_certificate": {
                       "before_trust": "ERR_CERT_AUTHORITY_INVALID",
                       "after_trust": "ordinary Edge HTTPS login passed",
                       "trust_method": "native CA store API on disposable runner",
                   },
                   "modules": checks, "scan_review": scan}
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    finally:
        script(root, "Stop-StevenPortable.ps1", optional=True)
        if thumbprint and os.environ.get("GITHUB_ACTIONS") == "true":
            runner_ca_store(certificate, thumbprint, add=False)


if __name__ == "__main__":
    main()
