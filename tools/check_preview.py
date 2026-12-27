"""Smoke test a local production build with Python Playwright and installed Chrome.

All URL requests are intercepted. No HTTP server, external services or device are needed.
--home-only can also measure the home scene of an earlier public/ snapshot.
"""
import argparse
import base64
import json
import math
import re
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


# Observe the final view matrix, including any camera response that happens
# outside of pointer handlers (e.g. first-person locomotion or orbit damping).
CAMERA = """
(() => {
  const gl = WebGL2RenderingContext.prototype, view = new WeakSet();
  const get = gl.getUniformLocation, set = gl.uniformMatrix4fv;
  gl.getUniformLocation = function(program, key) {
    const location = get.call(this, program, key);
    if (key === 'viewMatrix' && location) view.add(location);
    return location;
  };
  gl.uniformMatrix4fv = function(location, transpose, data) {
    if (view.has(location) && Math.hypot(data[12], data[13], data[14]) > .3) {
      window.cameraYaw = Math.atan2(data[2], data[10]);
      window.cameraPitch = Math.asin(Math.max(-1, Math.min(1, data[6])));
      window.cameraTranslation = [data[12], data[13], data[14]];
    }
    return set.apply(this, arguments);
  };
  window.frameCount = 0;
  function tick() {
    if (window.samples?.length && Number.isFinite(window.cameraYaw)) window.frameCount++;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
"""


def check_gestures(page):
    def wait(frames=4):
        page.wait_for_function('n => window.frameCount >= n', arg=page.evaluate('frameCount') + frames)
        return page.evaluate('cameraYaw')

    devtools = page.context.new_cdp_session(page)

    def dispatch(event, *points):
        devtools.send('Input.dispatchTouchEvent', {
            'type': 'touch' + event,
            'touchPoints': [dict(x=x, y=y, id=i) for i, x, y in points],
        })
        return wait()

    def delta(start, end):
        return abs(math.remainder(end - start, math.tau))

    if not page.locator('#follow-camera').is_checked():
        page.locator('#quick-follow').click()
    stick = page.locator('#joystick').bounding_box()
    x, y = stick['x'] + stick['width'] * .5, stick['y'] + stick['height'] * .5
    for camera_first in (True, False):
        cam, joy = (1, 280, 334), (2, x, y)
        start = wait(12)
        pitch = page.evaluate('cameraPitch')
        dispatch('Start', cam if camera_first else joy)
        dispatch('Start', cam, joy)
        for dx, dy in [(8, -15), (18, -23), (120, -100), (-8, -26)]:
            joy = (2, x + dx, y + dy)
            yaw = dispatch('Move', cam, joy)
            assert delta(start, yaw) < .001, (camera_first, start, yaw)
            assert abs(page.evaluate('cameraPitch') - pitch) < .001
        cam = (1, 330, 334)
        dispatch('Move', cam, joy)
        changed = wait(8)
        assert .08 < delta(start, changed) < .7, (camera_first, start, changed)
        # Lifting the camera finger must not release the joystick.
        dispatch('End', cam)
        knob = page.locator('#joystick-knob')
        assert knob.evaluate("el => new DOMMatrix(getComputedStyle(el).transform).m42 < -15")
        dispatch('End')
        assert knob.evaluate("el => new DOMMatrix(getComputedStyle(el).transform).m42 === 0")

    # Both pointers started on the canvas. A pinch should zoom without yaw,
    # and the remaining finger should be able to rotate after a release.
    start = wait(8)
    before = page.evaluate('cameraTranslation')
    dispatch('Start', (3, 140, 320))
    dispatch('Start', (3, 140, 320), (4, 248, 320))
    zoomed = dispatch('Move', (3, 114, 320), (4, 274, 320))
    assert delta(start, zoomed) < .001, (start, zoomed)
    assert math.dist(before, page.evaluate('cameraTranslation')) > .06
    dispatch('End', (3, 114, 320))
    after = dispatch('Move', (4, 302, 320))
    assert .05 < delta(zoomed, after) < .4, (zoomed, after)
    dispatch('End')

    page.locator('#first-person').evaluate('el => el.click()')
    wait()
    start = dispatch('Start', (3, x + 26, y))
    for _ in range(7):
        assert delta(start, wait()) < .002, 'continuous first-person spin during strafe'
    dispatch('Cancel')
    assert knob.evaluate("el => new DOMMatrix(getComputedStyle(el).transform).m41 === 0")
    devtools.detach()
    page.locator('#first-person').evaluate('el => el.click()')
    print('Independent camera and stick in both orders, pinch, strafe and cancel OK', flush=True)


def check_landscape(page, out):
    # Verify the controls are visible before Playwright can scroll them into view.
    for width, height in [(844, 390), (568, 320)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.locator('#active-actor').click()
        page.locator('#workspace').evaluate("el => Promise.all(el.getAnimations().map(a => a.finished))")
        page.locator('#cast-swap').click()
        assert page.locator('#cast-swap').get_attribute('aria-pressed') == 'true'
        page.locator('#cast-add').click()
        assert page.locator('#cast-add').get_attribute('aria-pressed') == 'true'
        visible = page.locator('#pane-actors').evaluate("""panel => {
          const rect = panel.getBoundingClientRect();
          const buttons = [...panel.querySelectorAll('#companion-picker button, #invite-all, #group-photo, #load-vrm, #add-vrm')];
          return buttons.filter(button => {
            const r = button.getBoundingClientRect();
            return r.top >= rect.top && r.bottom <= rect.bottom &&
              button.contains(document.elementFromPoint(r.x + r.width * .5, r.y + r.height * .5));
          }).length;
        }""")
        assert visible == 14, (width, height, visible)
        page.screenshot(path=out / f'picker-{width}.png', scale='css')
        page.locator('#workspace .close').click()
    page.set_viewport_size(dict(width=390, height=844))
    print('Landscape companion picker and action buttons OK', flush=True)


def check_imports(page, root):
    payload = (root / 'assets/models/natsu.mobile.vrm').read_bytes()
    cases = [('vrm-input', '栀夏.vrm', 'application/octet-stream'),
             ('add-vrm-input', '旅者.VRM', ''), ('vrm-input', '再换.glb', 'model/gltf-binary'),
             ('add-vrm-input', '旅者.VRM', '')]
    for key, name, mime in cases:
        picker = page.locator('#' + key)
        assert not picker.get_attribute('accept')
        if key == 'vrm-input':
            page.locator('#active-actor').click()
        with page.expect_file_chooser() as dialog:
            page.locator('#load-vrm' if key == 'vrm-input' else '#quick-import').click()
        assert dialog.value.element.get_attribute('id') == key
        dialog.value.set_files(dict(name=name, mimeType=mime, buffer=payload))
        page.wait_for_function("document.querySelector('#loading').hidden")
        assert picker.input_value() == ''
        assert page.locator('#actor-name').text_content() == name.split('.')[0]
        if page.locator('#workspace').is_visible():
            page.locator('#workspace .close').click()
    page.locator('#vrm-input').set_input_files(dict(name='损坏.vrm', mimeType='', buffer=b'bad'))
    page.wait_for_function("document.querySelector('#loading').hidden")
    assert page.locator('#actor-name').text_content() == '旅者'
    assert 'VRM' in page.locator('#toast').text_content()
    print('Mobile file selection, add, replace, repeat and invalid file OK', flush=True)


def save_png(page, button, target):
    with page.expect_download() as pending:
        page.locator(button).click()
    pending.value.save_as(target)
    with target.open("rb") as f:
        header = f.read(24)
    assert header.startswith(b"\x89PNG\r\n\x1a\n"), target
    return struct.unpack(">II", header[16:24])


def check_picture(page, file):
    # A healthy WebGL context and a valid export can coexist with a lost
    # compositor layer. Inspect the actual browser screenshot inside the HUD.
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))")
    image = page.screenshot(path=file, scale="css")
    colors = page.evaluate("""async png => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + png;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, img.width*.26, img.height*.27, img.width*.48, img.height*.46, 0, 0, 48, 48);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      const shades = new Set();
      for (let i = 0; i < data.length; i += 4) {
        shades.add((data[i] >> 3) * 1024 + (data[i+1] >> 3) * 32 + (data[i+2] >> 3));
      }
      return shades.size;
    }""", base64.b64encode(image).decode('ascii'))
    assert colors > 36, (file, colors, 'missing scene or lost canvas')


def check_retina(page, out):
    def resolution():
        return page.locator('#stage').evaluate("c => [c.width, c.height]")

    for choice in ('eco', 'balanced'):
        page.select_option('#performance-mode', choice, force=True)
        assert resolution() == [1170, 2532]
        expected = '877 × 1899' if choice == 'eco' else '1170 × 2532'
        assert expected in page.locator('#performance-status').text_content()
        check_picture(page, out / (choice + '.png'))
        if choice == 'eco':
            for mode in ('light', 'original', 'illustrated'):
                page.select_option('#render-mode', mode, force=True)
                actual = expected if mode == 'illustrated' else '1170 × 2532'
                assert actual in page.locator('#performance-status').text_content()
                check_picture(page, out / (mode + '.png'))
    page.select_option('#visual-filter', 'retro', force=True)
    assert resolution() == [397, 860]
    check_picture(page, out / 'retro.png')
    page.select_option('#visual-filter', 'normal', force=True)
    assert resolution() == [1170, 2532]
    check_picture(page, out / 'normal.png')
    for width, height in [(844, 390), (390, 844)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_function('([w,h])=>stage.width===w && stage.height===h', arg=[width*3, height*3])
        check_picture(page, out / f"rotated-{width}.png")
    page.select_option('#performance-mode', 'auto', force=True)
    print('Retina preview, quality changes and rotation OK', flush=True)


def tour(page, out, party):
    if party:
        page.locator("#active-actor").click()
        assert page.locator('#companion-picker [data-companion]').count() == 10
        selected = page.locator('#actor-name').text_content()
        page.locator("#invite-all").click()
        page.wait_for_function("""() => document.querySelectorAll('.roster-item').length === 10
                                      && document.querySelector('#loading').hidden""")
        assert page.locator('#actor-name').text_content() == selected
        assert page.locator('#companion-picker .in-party').count() == 10
        assert page.locator('#invite-all').is_disabled()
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
        check_picture(page, out / f"{map_id}.png")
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


def run(browser, root, desktop, party, home_only, touch, ios, webkit):
    root = root.resolve(strict=True)
    out = Path("dist/preview") / ("desktop" if desktop else "webkit" if webkit else "phone")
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

    # WebKit also routes blob: URLs through a wildcard. Keep those native.
    page.route(re.compile(r'^https?://'), serve)
    page.set_default_timeout(60000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error"
            and "status of 404" not in msg.text else None)
    page.add_init_script(COUNTERS)
    if ios:
        page.add_init_script("""Object.defineProperties(navigator, {
          platform: {value:'iPhone'}, maxTouchPoints: {value:5}, deviceMemory: {value:8},
          hardwareConcurrency: {value:6}, userAgent: {value:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15'}
        });""")
    if touch and not webkit:
        page.add_init_script(CAMERA)
    try:
        page.goto("http://127.0.0.1:5175/demo/")
        page.locator("body:not(.no-actor)").wait_for()
        if ios:
            assert page.locator('#stage').evaluate("c => [c.width, c.height]") == [1170, 2532]
        measure(page)
        if not home_only:
            assert not any("themed-maps-" in name or "assets/maps/" in name for name in requests)
            assert len([name for name in requests if name.endswith(".vrm")]) == 1
            if ios:
                check_retina(page, out)
            tour(page, out, party)
        if touch:
            page.reload()
            page.locator('body:not(.no-actor)').wait_for()
            if not webkit:
                check_gestures(page)
            check_landscape(page, out)
            check_imports(page, root)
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
    parser.add_argument("--touch", action="store_true", help="Test two independent fingers and local model import")
    parser.add_argument("--ios", action="store_true", help="Simulate a 390 × 844, DPR 3 iPhone in Chrome")
    parser.add_argument("--webkit", action="store_true", help="Use Playwright WebKit for iPhone layout and import checks (no CDP)")
    args = parser.parse_args()
    if args.webkit:
        args.ios = args.touch = True
    if args.desktop and (args.touch or args.ios):
        parser.error("Mobile probes require the phone viewport")
    with sync_playwright() as engine:
        browser = engine.webkit.launch(headless=True) if args.webkit else engine.chromium.launch(channel="chrome", headless=True)
        try:
            run(browser, **vars(args))
        finally:
            browser.close()
