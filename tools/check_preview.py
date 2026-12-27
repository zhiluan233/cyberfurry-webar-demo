"""Smoke test a local production build with Python Playwright and installed Chrome.

All URL requests are intercepted. No HTTP server, external services or device are needed.
--home-only can also measure the home scene of an earlier public/ snapshot.
"""
import argparse
import json
import statistics
import struct
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

# Count submissions, including shadows and instanced draws. Skip frames where the
# preview deliberately did not render. These counts are not a phone FPS estimate.
COUNTERS = """
(() => {
  const proto = WebGL2RenderingContext.prototype;
  let calls = 0, triangles = 0;
  window.samples = [];
  for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = proto[key];
    proto[key] = function(...args) {
      const count = args[key.includes('Elements') ? 1 : 2];
      const copies = key.endsWith('Instanced') ? args.at(-1) : 1;
      calls++;
      if (args[0] === this.TRIANGLES) triangles += count * copies / 3;
      return draw.apply(this, args);
    };
  }
  function sample() {
    if (calls && samples.length < 100) samples.push([calls, triangles]);
    calls = triangles = 0;
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
})();
"""


def measure(page):
    page.wait_for_function("samples.length >= 15")
    page.evaluate("samples.length = 0")
    page.wait_for_function("samples.length >= 76")
    calls, triangles = zip(*page.evaluate("samples.slice(1, 76)"))
    size = page.locator("#stage").evaluate("c => [c.width, c.height]")
    print(f"Home {size[0]}×{size[1]} · 75 frames · mean draws {statistics.mean(calls):.1f}"
          f" · mean submitted triangles {statistics.mean(triangles):.0f}", flush=True)


def save_png(page, button, target):
    with page.expect_download() as pending:
        page.locator(button).click()
    pending.value.save_as(target)
    with target.open("rb") as f:
        header = f.read(24)
    assert header.startswith(b"\x89PNG\r\n\x1a\n"), target
    return struct.unpack(">II", header[16:24])


def tour(page, out, party):
    if party:
        page.locator("#active-actor").click()
        page.locator("#invite-all").click()
        page.wait_for_function("""() => document.querySelectorAll('.roster-item').length === 4
                                      && document.querySelector('#loading').hidden""")
        page.locator("#workspace .close").click()
    cards = page.locator("#map-gallery button")
    ids = cards.evaluate_all("nodes => nodes.map(el => el.dataset.map)")
    assert len(set(ids)) == 9
    for i, map_id in enumerate(ids):
        page.locator("#map-toggle").click()
        card = page.locator(f'[data-map="{map_id}"]')
        card.click()
        page.wait_for_function("card => card.getAttribute('aria-pressed') === 'true'", arg=card.element_handle())
        page.locator("#stamp-stop").click()
        page.locator("#photo-exit-bar").wait_for(state="visible")
        page.locator("#freeze-photo").click()
        stamped = json.loads(page.evaluate("localStorage.getItem('cyberfurry.passport.v1')"))
        assert stamped == ids[:i+1], (map_id, stamped)
        assert page.locator("#replay-event").is_visible(), map_id
        page.screenshot(path=out / f"{map_id}.png", scale="css")
        if map_id == "beacon-bay":
            size = save_png(page, "#quick-postcard", out / "postcard.png")
            assert size[0] >= page.viewport_size["width"] and size[1] > page.viewport_size["height"]
        page.locator("#quick-exit-photo").click()
        print(f"  {i+1}/{len(ids)} {map_id}", flush=True)
    page.reload()
    page.locator("body:not(.no-actor)").wait_for()
    page.locator("#map-toggle").click()
    assert page.locator("#map-gallery i:not([hidden])").count() == len(ids)
    page.locator("#stamp-count").click()
    assert save_png(page, "#journal-save", out / "journal.png") == (1080, 1350)


def run(browser, root, desktop, party, home_only):
    root = root.resolve(strict=True)
    out = Path("dist/preview") / ("desktop" if desktop else "phone")
    out.mkdir(parents=True, exist_ok=True)
    width, height, density = (1440, 810, 1) if desktop else (390, 844, 3)
    page = browser.new_page(viewport={"width": width, "height": height},
                            device_scale_factor=density, is_mobile=not desktop,
                            has_touch=not desktop, accept_downloads=True)
    errors, requests = [], []

    def serve(route):
        url = urlsplit(route.request.url)
        if url.netloc != "127.0.0.1:5175" or not url.path.startswith("/demo/"):
            route.abort()
            return
        name = unquote(url.path[6:]) or "index.html"
        file = (root / name).resolve()
        requests.append(name)
        if file.is_relative_to(root) and file.is_file():
            route.fulfill(path=file)
        else:
            if not name.lower().endswith(".vrma"):
                errors.append("Missing file: " + name)
            route.fulfill(status=404, body="")

    page.route("**/*", serve)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error"
            and "status of 404" not in msg.text else None)
    page.add_init_script(COUNTERS)
    try:
        page.goto("http://127.0.0.1:5175/demo/")
        page.locator("body:not(.no-actor)").wait_for()
        measure(page)
        if not home_only:
            assert not any("themed-maps-" in name or "assets/maps/" in name for name in requests)
            assert len([name for name in requests if name.endswith(".vrm")]) == 1
            tour(page, out, party)
        assert not errors, errors
    finally:
        if errors:
            print(errors[:5])
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("public"))
    parser.add_argument("--desktop", action="store_true")
    parser.add_argument("--party", action="store_true")
    parser.add_argument("--home-only", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as engine:
        chrome = engine.chromium.launch(channel="chrome", headless=True)
        try:
            run(chrome, **vars(args))
        finally:
            chrome.close()
