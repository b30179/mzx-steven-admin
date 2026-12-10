"""Capture only the synthetic Steven records from a successful Windows recheck."""
import re
from tempfile import TemporaryDirectory

from playwright.sync_api import expect


VIEWPORT = {"width": 1440, "height": 900}
MODULES = {
    "tenders": ("tender", ".tender-preview", ".tender-version-list"),
    "quotes": ("quote", ".quote-table.matrix", ".quote-drawer"),
    "inventory": ("inventory", ".inventory-count-table", ".tender-version-list"),
}


def capture_scan_review(page, output):
    page.set_viewport_size(VIEWPORT)
    expect(page.locator(".scan-review-header")).to_be_visible()
    page.screenshot(path=output / "quote-scan-review.png", animations="disabled")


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
            page.wait_for_timeout(5300)
        finally:
            context.close()
        video.save_as(output / f"{name}.webm")
