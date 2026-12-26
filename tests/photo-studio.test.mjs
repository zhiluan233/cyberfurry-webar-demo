import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhotoStudioController } from '../src/studio-director.ts';

function stubBrowser(t, canvas) {
  const downloads = [];
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') return canvas;
      assert.equal(tag, 'a');
      return { click() { downloads.push({ name: this.download, href: this.href }); } };
    },
  };
  t.after(() => { delete globalThis.document; });
  return downloads;
}

function makeScene(canvas) {
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  const grid = new THREE.Group();
  const dormant = new THREE.Group();
  dormant.visible = false;
  scene.add(world, grid, dormant);
  scene.background = new THREE.Color(0xfafafa);
  scene.fog = new THREE.FogExp2(0xffffff, 0.2);
  const frames = [];
  let alpha = 0.8;
  const renderer = {
    domElement: canvas,
    getClearAlpha: () => alpha,
    setClearAlpha: value => { alpha = value; },
    render: () => frames.push([scene.background, scene.fog, alpha, world.visible, grid.visible, dormant.visible]),
  };
  const studio = new PhotoStudioController();
  const shoot = cutout => studio.capturePNG(renderer, scene, new THREE.PerspectiveCamera(), cutout, [world, dormant], [grid]);
  return { shoot, frames, scene };
}

test('PNG applies the preview filter at native canvas resolution and hides editor overlays only', t => {
  const source = { width: 1280, height: 720, style: { filter: 'contrast(1.1)' } };
  const drawn = [];
  const context = { filter: '', drawImage: (...args) => drawn.push(args) };
  const output = { getContext: () => context, toDataURL: () => 'data:image/png;base64,filtered' };
  const downloads = stubBrowser(t, output);
  const { shoot, scene, frames } = makeScene(source);
  shoot(false);
  assert.deepEqual(frames, [
    [scene.background, scene.fog, 0.8, true, false, false],
    [scene.background, scene.fog, 0.8, true, true, false],
  ]);
  assert.equal(context.filter, source.style.filter);
  assert.deepEqual(drawn, [[source, 0, 0]]);
  assert.equal(output.width, source.width);
  assert.equal(output.height, source.height);
  assert.equal(downloads[0].href, 'data:image/png;base64,filtered');
  assert.match(downloads[0].name, /-photo-\d+\.png$/);
});

test('cutout restores visibility, background, fog and opacity even after encoding failure', t => {
  const downloads = stubBrowser(t, { getContext: () => ({}) });
  const canvas = { style: { filter: 'saturate(1.1)' }, toDataURL() { throw new Error('encode'); } };
  const { shoot, scene, frames } = makeScene(canvas);
  const original = [scene.background, scene.fog, 0.8, true, true, false];
  assert.throws(() => shoot(true), /encode/);
  assert.deepEqual(frames, [[null, null, 0, false, false, false], original]);
  assert.equal(downloads.length, 0);
  canvas.toDataURL = () => 'data:image/png;base64,cutout';
  shoot(true);
  assert.deepEqual(frames[3], original);
  assert.match(downloads[0].name, /-cutout-\d+\.png$/);
});

function recordingFixture(t) {
  const downloads = stubBrowser(t);
  const sessions = [];
  const results = [];
  const stopTrack = t.mock.fn();
  const canvas = { captureStream: () => ({ getTracks: () => [{ stop: stopTrack }] }) };
  globalThis.MediaRecorder = class {
    static isTypeSupported() { return false; }
    mimeType = 'video/mp4';
    start() { sessions.push(this); this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
  };
  t.after(() => { delete globalThis.MediaRecorder; });
  const studio = new PhotoStudioController();
  const toggle = () => studio.toggleRecording(canvas, saved => results.push(saved));
  return { studio, toggle, downloads, sessions, results, stopTrack };
}

test('stopping a recording waits for the last chunk, blocks double toggles and isolates later sessions', t => {
  const { toggle, downloads, sessions, results, stopTrack, studio } = recordingFixture(t);
  const urls = t.mock.method(URL, 'createObjectURL', () => 'blob:video');
  t.mock.method(globalThis, 'setTimeout', callback => callback());
  assert.equal(toggle(), true);
  assert.equal(toggle(), false);
  assert.equal(toggle(), false);
  assert.equal(sessions.length, 1);
  const first = sessions[0];
  first.ondataavailable({ data: new Blob(['clip']) });
  first.onstop();
  assert.equal(stopTrack.mock.callCount(), 1);
  assert.deepEqual(results, [true]);
  assert.match(downloads[0].name, /\.mp4$/);
  assert.equal(urls.mock.calls[0].arguments[0].type, 'video/mp4');
  assert.equal(toggle(), true);
  first.onerror();
  assert.equal(studio.recording, true);
  sessions[1].onerror();
  sessions[1].onstop();
  assert.deepEqual(results, [true, false]);
  assert.equal(downloads.length, 1);
  assert.equal(stopTrack.mock.callCount(), 2);
  assert.equal(studio.recording, false);
});

test('a rejected recording start releases captured video tracks', t => {
  const { toggle, studio, stopTrack } = recordingFixture(t);
  t.mock.method(MediaRecorder.prototype, 'start', () => { throw new Error('encoder'); });
  assert.throws(toggle, /encoder/);
  assert.equal(stopTrack.mock.callCount(), 1);
  assert.equal(studio.recording, false);
});
