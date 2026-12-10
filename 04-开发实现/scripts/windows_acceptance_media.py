"""Capture only the synthetic Steven records from a successful Windows recheck."""
import re
from tempfile import TemporaryDirectory

from playwright.sync_api import expect


VIEWPORT = {"width": 1680, "height": 1000}
MODULES = {
    "tenders": ("tender", ".tender-preview", ".tender-version-list"),
    "quotes": ("quote", ".quote-table.matrix", ".quote-drawer"),
    "inventory": ("inventory", ".inventory-count-table", ".tender-version-list"),
}


def capture_scan_review(page, output):
    page.set_viewport_size(VIEWPORT)
    review_form = page.locator(".review-form-panel")
    expect(review_form.get_by_role("heading")).to_be_visible()
    expect(review_form.locator(".supplier-items-table tbody tr")).to_have_count(5)
    expect(review_form.get_by_role("button", name=re.compile(r"^(?:儲存並確認寫入|保存并确认写入)$"))).to_be_enabled()
    review_form.screenshot(path=output / "quote-scan-review.png", animations="disabled")


def capture_module(browser, session, route, url, output):
    name, work_area, history = MODULES[route]
    with TemporaryDirectory(prefix="steven-capture-") as video_dir:
        context = browser.new_context(
            storage_state=session,
            viewport=VIEWPORT,
            record_video_dir=video_dir,
            record_video_size=VIEWPORT,
        )
        page = context.new_page()
        video = page.video
        try:
            response = page.goto(url)
            assert response and response.ok and page.url == url
            expect(page.locator(work_area)).to_be_visible()
            print(f"Saving {name} detail view", flush=True)
            page.screenshot(path=output / f"{name}-detail.png", animations="disabled")
            page.wait_for_timeout(5100)  # Give viewers time to read the actual module screen.
            if route == "quotes":
                page.get_by_role("button", name=re.compile(r"^[匯汇導导]出版本$")).click()
            else:
                page.locator(history).scroll_into_view_if_needed()
            versions = page.locator(history)
            expect(versions.locator('a[href*="/versions/"][href$="/download"]')).to_have_count(2)
            page.wait_for_timeout(350)
            print(f"Saving {name} version history", flush=True)
            page.screenshot(path=output / f"{name}-versions.png", animations="disabled")
            page.wait_for_timeout(4600)
            if route in {"tenders", "inventory"}:
                page.get_by_role("button", name=re.compile(r"^查看事[項项][審审][計计]$")).click()
                drawer = page.locator('.review-drawer[role="dialog"]')
                expect(drawer.locator(".audit-list article").first).to_be_visible()
                page.wait_for_timeout(4100)
        finally:
            context.close()
        video.save_as(output / f"{name}.webm")
