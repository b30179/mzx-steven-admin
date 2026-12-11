"""Assemble a portable Steven release from a reviewed historical runtime and a fresh build."""
import argparse
from collections import Counter
from datetime import date, timedelta
from hashlib import file_digest, sha256
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

from portable_privacy import contains_private_text, redact_school

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
from app.core.passwords import hash_password

RUNTIME_SHA = "3f4ae474c6e2bc333036978e61ae71e17cc6bda1dd0a265ff4821942195be290"
RUNTIME_PREFIX = "Steven_Portable_Demo_20260718/"
DEMO_PASSWORD = "Steven-Local-Demo-26!"
SEED_TABLES = {"alembic_version", "permissions", "role_permissions", "roles", "steven_templates", "user_roles", "users"}
EXCLUDE = {"__pycache__", ".git", ".env", ".env.local", "secrets", "logs", "PG_VERSION", "paddlehub"}


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def runtime_files(archive_path, stage):
    if digest(archive_path) != RUNTIME_SHA:
        raise ValueError("runtime_source_digest_mismatch")
    destinations = set()
    with zipfile.ZipFile(archive_path) as archive:
        for entry in archive.infolist():
            if entry.is_dir() or not entry.filename.startswith(RUNTIME_PREFIX):
                continue
            name = PurePosixPath(entry.filename.removeprefix(RUNTIME_PREFIX))
            if name.is_absolute() or ".." in name.parts or "\\" in str(name) or ":" in str(name):
                raise ValueError("unsafe_archive_member")
            if EXCLUDE.intersection(name.parts) or name.suffix in {".pyc", ".pyo", ".dpapi", ".log", ".key", ".pfx"}:
                continue
            path = name.as_posix()
            if path.startswith(("runtime/python/", "runtime/node/", "runtime/postgresql/", "runtime/caddy/",
                                "apps/api/models/ocr/official_models/")) or path == "database/steven_demo.backup":
                if path.casefold() in destinations:
                    raise ValueError("duplicate_runtime_member")
                destinations.add(path.casefold())
                destination = stage.joinpath(*name.parts)
                destination.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(entry) as source, destination.open("xb") as target:
                    shutil.copyfileobj(source, target)
    print(f"runtime entries staged: {len(destinations)}", flush=True)


def seed_database(stage):
    restore = stage / "runtime/postgresql/bin/pg_restore.exe"
    backup = stage / "database/steven_demo.backup"
    members = subprocess.check_output([str(restore), "--list", str(backup)], text=True, encoding="utf-8")
    selected = []
    for row in members.splitlines():
        table = re.search(r" TABLE DATA public (\w+)\s", row)
        if table and table[1] not in SEED_TABLES:
            continue
        selected.append(row)
    listing = stage / "database/seed.toc"
    listing.write_text("\n".join(selected) + "\n", encoding="utf-8")
    sql = stage / "database/steven_demo.sql"
    subprocess.run([str(restore), "--no-owner", "--no-acl", "--use-list", str(listing),
                    "--file", str(sql), str(backup)], check=True)
    backup.unlink()
    listing.unlink()
    payload = sql.read_text(encoding="utf-8")
    users = re.search(r"(COPY public\.users \(([^)\n]+)\) FROM stdin;\n)(.*?)(\\\.\n)", payload, flags=re.S)
    if not users:
        raise ValueError("demo_accounts_not_found")
    columns = users[2].split(", ")
    rows = [line.split("\t") for line in users[3].splitlines()]
    if {row[columns.index("username")] for row in rows} != {"Steven", "approve"} or len(rows) != 2:
        raise ValueError("unexpected_demo_accounts")
    for row in rows:
        name = row[columns.index("username")]
        values = {
            "display_name": "演示操作员" if name == "Steven" else "演示审批人",
            "email": r"\N", "password_hash": hash_password(DEMO_PASSWORD), "status": "active",
            "failed_login_count": "0", "locked_until": r"\N", "last_login_at": r"\N",
        }
        for key, value in values.items():
            row[columns.index(key)] = value
    replacement = users[1] + "\n".join("\t".join(row) for row in rows) + "\n" + users[4]
    payload = payload[:users.start()] + replacement + payload[users.end():]
    payload = redact_school(payload)
    sql.write_text(payload, encoding="utf-8", newline="\n")
    assert set(re.findall(r"^COPY public\.(\w+) ", payload, re.M)) <= SEED_TABLES


def copy_tree(source, destination):
    shutil.copytree(source, destination, dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns(*EXCLUDE, "*.pyc", "*.pyo", "*.log", ".env*"))


def app_files(stage):
    api = ROOT / "apps/api"
    for folder in ("app", "alembic"):
        copy_tree(api / folder, stage / "apps/api" / folder)
    shutil.copyfile(api / "alembic.ini", stage / "apps/api/alembic.ini")
    web = ROOT / "apps/web/.next"
    copy_tree(web / "standalone", stage / "apps/web/standalone")
    copy_tree(web / "static", stage / "apps/web/standalone/apps/web/.next/static")
    if not (stage / "apps/web/standalone/apps/web/server.js").is_file():
        raise ValueError("next_standalone_build_missing")
    loader = stage / "apps/api/app/modules/document_intelligence/adapters.py"
    source = loader.read_text(encoding="utf-8")
    old = r'    secret_path = Path(os.getenv("DEEPSEEK_API_KEY_FILE", r"D:\Yuki\memory\API Keys.md"))'
    if old not in source:
        raise ValueError("historical_secret_loader_changed")
    loader.write_text(source.replace(old, '''    configured_path = os.getenv("DEEPSEEK_API_KEY_FILE")
    if not configured_path:
        return None
    secret_path = Path(configured_path)'''), encoding="utf-8")
    scripts = ROOT / "scripts/portable"
    for source in scripts.glob("*.ps1"):
        if source.stem not in {"Configure-StevenAi", "Initialize-StevenPortable", "Portable-Path",
                               "Portable-Process", "Start-StevenPortable", "Stop-StevenPortable",
                               "Trust-StevenHttps", "Verify-StevenPortable"}:
            continue
        target = stage / "scripts" / source.name
        target.parent.mkdir(parents=True, exist_ok=True)
        data = source.read_text(encoding="utf-8-sig")
        target.write_text(data, encoding="utf-8-sig", newline="\r\n")
    (stage / "config").mkdir()
    shutil.copyfile(scripts / "Caddyfile", stage / "config/Caddyfile")
    entries = {"Initialize": "Initialize", "Start": "Start", "TrustHttps": "Trust",
               "Verify": "Verify", "Stop": "Stop", "ConfigureAi": "Configure"}
    for filename, command in entries.items():
        script = "Trust-StevenHttps" if command == "Trust" else f"{command}-StevenPortable"
        if command == "Configure":
            script = "Configure-StevenAi"
        (stage / f"{filename}.cmd").write_text(
            f'@echo off\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\\{script}.ps1" %*\nexit /b %errorlevel%\n',
            encoding="ascii", newline="\r\n",
        )
    (stage / "README.txt").write_text(
        "Steven 某中学脱敏演示\n\n"
        "首次启动\n"
        "1. 解压到本机可写目录。双击 Initialize.cmd，完成后双击 Start.cmd。\n"
        "   等启动窗口显示 ready 和登录地址，再打开 https://localhost:15443/login。\n"
        "2. Edge 若显示「你的连接不是专用连接」或 NET::ERR_CERT_AUTHORITY_INVALID，\n"
        "   核对地址为 https://localhost:15443/login，再在同一解压目录运行 TrustHttps.cmd。\n"
        "   如果 Windows 弹出证书确认，确认来源是刚启动的 Steven 便携包后再选择信任。\n"
        "   脚本仅将本包生成的本机 CA 加入当前 Windows 用户的信任库。\n"
        "3. 看到脚本的信任成功提示后，重新打开登录页。仍有提示时，关闭浏览器后重开，\n"
        "   并检查 TrustHttps.cmd 与正在运行的 Start.cmd 来自同一解压目录。\n"
        "   受管电脑禁止安装时，联系管理员处理，保留浏览器的证书保护。\n\n"
        "提交、审批与正式导出\n"
        "演示操作员 Steven，独立审批员 approve。\n"
        f"   两个虚拟账号的本机演示密码均为 {DEMO_PASSWORD}。仅适用于本机合成资料。\n"
        "用操作员提交文书，再用独立审批员批准。看到「已批准」后，退出并切回操作员，\n"
        "重新打开同一条文书，点击「生成正式 Word 新版本」，再从「Word 版本历史」下载。\n\n"
        "Verify.cmd 检查运行模式，Stop.cmd 停止本包进程。\n"
        "默认使用本机 PaddleOCR 和标记为 Mock 的结构化候选。\n"
        "ConfigureAi.cmd 可在目标电脑配置自己的真实模型凭据，并由 Windows DPAPI 保存在本机。\n",
        encoding="utf-8-sig", newline="\r\n",
    )


def sample_data(stage):
    sample_dir = ROOT / "demo-data/steven-d0"
    manifest = json.loads((sample_dir / "manifest.json").read_text(encoding="utf-8"))
    if manifest["contains_real_data"]:
        raise ValueError("non_synthetic_samples")
    data = stage / "samples"
    data.mkdir()
    fresh_date = (date.today() + timedelta(days=60)).isoformat()
    for number, item in enumerate(manifest["artifacts"]):
        for key in ("file", "ground_truth"):
            filename = item[key]
            shutil.copyfile(sample_dir / filename, data / filename)
        if number < 3:
            raw = json.loads((sample_dir / item["ground_truth"]).read_text(encoding="utf-8"))
            raw["candidate"]["valid_until"] = fresh_date
            raw["derived_for"] = "workflow_acceptance_only"
            raw["original_ground_truth"] = item["ground_truth"]
            (data / f"fresh-supplier-{number+1}.json").write_text(
                json.dumps(raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    shutil.copyfile(sample_dir / "manifest.json", data / "manifest.json")


def scan(stage):
    from app.modules.document_intelligence.paddle_ocr_adapter import PaddleOcrAdapter
    import pypdfium2
    checked = 0
    for path in sorted(stage.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(stage)
        if contains_private_text(relative.as_posix()):
            raise ValueError(f"private_archive_filename:{relative.parent}")
        if relative.parts[0] == "runtime" or "node_modules" in relative.parts or "official_models" in relative.parts:
            continue
        if path.suffix == ".pdf":
            pdf = pypdfium2.PdfDocument(path)
            try:
                text = "\n".join(page.get_textpage().get_text_range() for page in pdf)
            finally:
                pdf.close()
        else:
            text = path.read_bytes().decode("utf-8", errors="ignore")
        if contains_private_text(text):
            raise ValueError(f"private_archive_content:{relative}")
        checked += 1
    print(f"owned files passed privacy scan: {checked}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-zip", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    output = args.out.resolve()
    checksum = output.with_suffix(output.suffix + ".sha256")
    pending = output.with_suffix(".pending.zip")
    if any(path.exists() for path in (output, checksum, pending)):
        parser.error("use a new output path")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="svpkg-") as temporary:
        stage = Path(temporary)
        runtime_files(args.runtime_zip, stage)
        seed_database(stage)
        app_files(stage)
        sample_data(stage)
        scan(stage)
        files = sorted(path for path in stage.rglob("*") if path.is_file())
        inventory = {path.relative_to(stage).as_posix(): digest(path) for path in files}
        release = stage / "PACKAGE_MANIFEST.json"
        release.write_text(json.dumps({
            "platform": "Windows x64", "alembic_head": "20260718_0016",
            "runtime_source_sha256": RUNTIME_SHA, "files": inventory,
        }, indent=2) + "\n", encoding="utf-8")
        with zipfile.ZipFile(pending, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=3) as archive:
            for path in [*files, release]:
                archive.write(path, path.relative_to(stage).as_posix())
        pending.replace(output)
    zip_hash = digest(output)
    checksum.write_text(f"{zip_hash} *{output.name}\n", encoding="ascii")
    print(f"{output.name}: {zip_hash}; {len(inventory)} validated members", flush=True)


if __name__ == "__main__":
    main()
