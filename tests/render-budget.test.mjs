import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { AtmosphereController, ATMOSPHERE_PRESETS } from '../src/atmosphere.ts';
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
  assert.equal(observe(4, 25), 896);
  assert.equal(observe(4, 25), 768);
  assert.equal(observe(5, 60), 768);
  assert.equal(observe(5, 60), 896);
  assert.equal(observe(20, 60), 1024);
  budget.select('high');
  assert.equal(budget.compactModel, false);
  assert.equal(observe(10, 20), 2048);
});

test('display pacing accounts for fractional refresh intervals and visibility changes', () => {
  for (const hz of [60, 90, 120, 144]) {
    for (const [mode, target] of [['eco', 30], ['balanced', 60]]) {
      const b = new RenderBudget(true, false, mode);
      let count = 0;
      for (let tick = 0; tick < hz * 10; tick++) {
        const time = tick * 1000 / hz;
        if (!b.frameDue(time)) continue;
        count++;
      }
      assert.ok(Math.abs(count - target * 10) < 2, `${hz}Hz ${mode} rendered ${count}`);
      b.resetTiming();
      assert.equal(b.frameDue(1), true);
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
  assert.equal(low.pixelRatio(390, 844, 3, true), 3);
  assert.ok(2048 * 1536 * phone.pixelRatio(2048, 1536, 2) ** 2 <= 3650001);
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

test('iPhone auto mode prioritizes Retina pixels, even after sustained load', () => {
  for (const [width, height] of [[375, 812], [390, 844], [430, 932], [932, 430]]) {
    const device = new RenderBudget(true, false, 'auto', true);
    assert.equal(device.pixelRatio(width, height, 3), 3);
    for (let frame = 0; frame < 400; frame++) device.observe(1 / 23);
    assert.ok(device.profile.lean);
    assert.ok(device.pixelRatio(width, height, 3) >= 2);
    assert.equal(device.pixelRatio(width, height, 2), 2);
    assert.equal(device.pixelRatio(width, height, 3, true), 3);
    assert.ok(device.pixelRatio(1366, 1024, 2) ** 2 * 1366 * 1024 <= 1750001);
  }
});

test('a fast iPhone can recover native pixels after a conservative startup', () => {
  const device = new RenderBudget(true, true, 'auto', true);
  assert.equal(device.pixelRatio(390, 844, 3), 2.25);
  for (let frame = 0; frame < 600; frame++) device.observe(1 / 60);
  assert.equal(device.pixelRatio(390, 844, 3), 3);
  device.select('eco');
  for (let frame = 0; frame < 600; frame++) device.observe(1 / 60);
  assert.equal(device.pixelRatio(390, 844, 3), 2.25);
});

test('a fixed point stays on the same shadow texel phase across focus motion and preset changes', () => {
  const sun = new THREE.DirectionalLight();
  const scene = new THREE.Scene();
  scene.add(sun);
  const sky = new AtmosphereController(scene, new THREE.HemisphereLight(), sun);
  const anchor = new THREE.Vector3(.34, 1.4, -2.3);
  const direction = new THREE.Vector3();
  for (const preset of Object.keys(ATMOSPHERE_PRESETS)) {
    sky.applyPreset(preset);
    for (const size of [768, 896, 1024, 2048]) {
      sun.shadow.mapSize.setScalar(size);
      let last;
      for (let i = 0; i < 70; i++) {
        sky.updateShadowFollow(new THREE.Vector3(-.75 + .047*i, .15*i, .03*i), new THREE.Vector3());
        scene.updateMatrixWorld(true);
        sun.shadow.updateMatrices(sun);
        const current = anchor.clone().applyMatrix4(sun.shadow.matrix).multiplyScalar(size);
        if (last) {
          for (const key of ['x', 'y']) {
            const d = current[key] - last[key];
            assert.ok(Math.abs(d - Math.round(d)) < 1e-7, preset + ' ' + key + ': ' + d);
          }
        }
        last = current;
        direction.subVectors(sun.position, sun.target.position);
        assert.ok(direction.distanceTo(new THREE.Vector3(...ATMOSPHERE_PRESETS[preset].sunPosition)) < 1e-8);
      }
    }
  }
});
