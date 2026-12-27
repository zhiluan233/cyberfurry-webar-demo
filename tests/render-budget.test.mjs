import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RenderBudget } from '../src/render-budget.ts';
import { COMPANIONS, loadCompanionFile } from '../src/companions.ts';

test('automatic mobile quality uses hysteresis and ignores loading pauses', () => {
  const budget = new RenderBudget(true, false, 'auto');
  const observe = (seconds, fps) => {
    for (let i = 0; i < seconds * fps; i++) budget.observe(1 / fps);
    return budget.profile.shadow;
  };
  assert.equal(budget.compactModel, true);
  assert.equal(observe(5, 60), 1024);
  assert.equal(observe(1, 24), 1024);
  assert.equal(observe(3, 60), 1024);
  assert.equal(observe(10, 1), 1024);
  assert.equal(observe(4, 25), 768);
  assert.equal(observe(4, 25), 512);
  assert.equal(observe(5, 60), 512);
  assert.equal(observe(5, 60), 768);
  assert.equal(observe(20, 60), 1024);
  budget.select('high');
  assert.equal(budget.compactModel, false);
  assert.equal(observe(10, 20), 2048);
});

test('display pacing accounts for fractional refresh intervals and visibility changes', () => {
  for (const hz of [60, 90, 120, 144]) {
    for (const [mode, target, shadowHz] of [['eco', 30, 15], ['balanced', 60, 24]]) {
      const b = new RenderBudget(true, false, mode);
      let count = 0, shadows = 0;
      for (let tick = 0; tick < hz * 10; tick++) {
        const time = tick * 1000 / hz;
        if (!b.frameDue(time)) continue;
        count++;
        if (b.shadowDue(time)) shadows++;
      }
      assert.ok(Math.abs(count - target * 10) < 2, `${hz}Hz ${mode} rendered ${count}`);
      assert.ok(Math.abs(shadows - shadowHz * 10) < 2, `${hz}Hz ${mode} rendered ${shadows} shadow passes`);
      b.resetTiming();
      assert.equal(b.frameDue(1), true);
      assert.equal(b.shadowDue(1), true);
    }
  }
});

test('coarse displays budget total pixels in either orientation, and recover detail for capture', () => {
  const low = new RenderBudget(true, true, 'auto');
  const phone = new RenderBudget(true, false, 'auto');
  const desktop = new RenderBudget(false, false, 'auto');
  assert.equal(desktop.pixelRatio(1920, 1080, 3), 2);
  assert.equal(desktop.compactModel, false);
  assert.equal(phone.pixelRatio(844, 390, 3), phone.pixelRatio(390, 844, 3));
  assert.ok(low.pixelRatio(390, 844, 3) < phone.pixelRatio(390, 844, 3));
  assert.equal(low.pixelRatio(390, 844, 3, true), 2);
  assert.ok(2048 * 1536 * phone.pixelRatio(2048, 1536, 2) ** 2 <= 960001);
  assert.equal(phone.pixelRatio(390, 844, 1), 1);
});

test('a missing, truncated or HTML response for the compact model retries the complete VRM', async t => {
  const full = readFileSync(new URL('../public/assets/models/yuki.vrm', import.meta.url));
  const requests = [];
  let compact;
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url);
    return url.endsWith('.mobile.vrm') ? compact : new Response(full);
  });
  t.mock.method(console, 'warn', () => { });
  for (compact of [new Response('', { status: 404 }), new Response('<html>'), new Response(full.subarray(0, 500))]) {
    const file = await loadCompanionFile(COMPANIONS[0], true);
    assert.equal(file.name, '雪岚.vrm');
    assert.equal(file.size, full.length);
    assert.deepEqual(requests.splice(0), ['./assets/models/yuki.mobile.vrm', './assets/models/yuki.vrm']);
  }
});
