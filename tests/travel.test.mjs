import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { staticCollisionWorld } from '../src/collision-index.ts';
import { Passport, startScenicWalk } from '../src/travel.ts';
import { MAP_LIST, landing } from '../src/map-catalog.ts';
import { createNatureScene } from '../src/nature-scene.ts';
import { createThemedMap } from '../src/themed-maps.ts';
import { CharacterController } from '../src/character-controller.ts';
import { createDemoCharacter } from '../src/demo-character.ts';
import { MapCache } from '../src/map-cache.ts';

const config = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));

test('the sanctuary wheel distributes luminous inlays over all 16 seats', () => {
  const map = createThemedMap('hero-sanctuary', true);
  const { position } = map.group.getObjectByName('Resonance').geometry.attributes;
  const seats = new Set();
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getX(i), position.getY(i));
    seats.add((16 + Math.round(8 * angle / Math.PI)) % 16);
  }
  assert.equal(seats.size, 16);
});

test('map cache releases owned GPU resources and restores moved objects and bench seats', () => {
  const scene = new THREE.Scene();
  const cache = new MapCache(1);
  const harbor = createThemedMap('beacon-bay', true);
  cache.insert('beacon-bay', harbor);
  cache.activate('beacon-bay', scene, false);
  const mesh = harbor.group.getObjectByName('Ripples');
  const disposed = [];
  for (const res of [mesh.geometry, mesh.material]) res.addEventListener('dispose', () => disposed.push(res));
  const [id, movable] = harbor.movables.entries().next().value;
  movable.object.position.set(2, 1, 2);
  movable.object.rotation.y = 1;
  harbor.benches[0].position.set(3, .6, 1);
  cache.insert('aurora-peak', createThemedMap('aurora-peak', true));
  cache.activate('aurora-peak', scene, false);
  assert.equal(disposed.length, 2);
  assert.equal(harbor.group.parent, null);
  assert.equal(cache.maps.size, 1);
  cache.activate('park', scene, false);
  assert.equal(scene.children.length, 0);
  const fresh = createThemedMap('beacon-bay', true);
  cache.insert('beacon-bay', fresh);
  cache.activate('beacon-bay', scene, false);
  const obj = fresh.movables.get(id).object;
  assert.deepEqual(obj.position.toArray(), [2, 1, 2]);
  assert.ok(Math.abs(obj.rotation.y - 1) < 1e-6);
  assert.deepEqual(fresh.benches[0].position.toArray(), [3, .6, 1]);
});

for (const { id, spot, event } of MAP_LIST) {
  test('passport viewpoint reachable from the arrival point with collision and gravity · ' + id, t => {
    const map = id === 'park' ? createNatureScene() : createThemedMap(id, true);
    map.group.updateMatrixWorld(true);
    const actor = new CharacterController(new THREE.Scene(), structuredClone(config), () => { });
    t.after(() => actor.dispose());
    actor.useDemoCharacter(createDemoCharacter);
    const { x, z } = landing(id);
    actor.place(new THREE.Vector3(x, 0, z));
    actor.setNavigationMode('direct');
    const camera = new THREE.PerspectiveCamera();
    const world = staticCollisionWorld(map.colliders);
    const target = new THREE.Vector3(spot[0], 0, spot[1]);
    for (let i = 0; i < 35; i++) actor.update(1 / 60, camera, null, world);
    const walk = startScenicWalk(actor, id);
    assert.equal(actor.navigationMode, 'pathfinding');
    let status = 'moving';
    for (let i = 0; i < 600 && status === 'moving'; i++) {
      actor.update(1 / 60, camera, null, world);
      status = walk.step(1 / 60);
    }
    assert.equal(status, 'arrived', [actor.position.toArray(), actor.navigator.status].join(' '));
    assert.ok(actor.position.distanceTo(target) <= .43);
    walk.end();
    assert.equal(actor.navigationMode, 'direct');
    assert.equal(actor.routeActive, false);
    if (event) {
      assert.ok(map.celebrate);
      if (id === 'park') {
        assert.equal(map.group.getObjectByName('Park butterflies'), undefined);
        map.celebrate(target);
        const swarm = map.group.getObjectByName('Park butterflies');
        assert.ok(swarm.position.equals(target));
        map.updateEnvironment(12, 12, .4, 0, false);
        assert.equal(swarm.visible, false);
        map.celebrate(actor.position);
        assert.equal(swarm.visible, true);
        assert.equal(map.group.getObjectByName('Park butterflies'), swarm);
      } else {
        map.celebrate();
        for (let i = 0; i < 45; i++) map.update(i * .4, .4, .7, i < 22);
      }
      map.group.updateMatrixWorld(true);
      map.group.traverse(n => {
        assert.ok(n.matrixWorld.elements.every(Number.isFinite), n.name);
        if (n.isInstancedMesh) assert.ok(n.instanceMatrix.array.every(Number.isFinite), n.name);
      });
    }
  });
}

test('a manual gesture interrupts a walk and a blocked route cannot run forever', t => {
  const actor = new CharacterController(new THREE.Scene(), structuredClone(config), () => { });
  t.after(() => actor.dispose());
  actor.useDemoCharacter(createDemoCharacter);
  actor.setNavigationMode('direct');
  const walk = startScenicWalk(actor, 'park');
  assert.equal(walk.step(.016), 'moving');
  actor.joystick.set(0, .75);
  assert.equal(walk.step(.016), 'cancelled');
  walk.end();
  assert.equal(actor.routeActive, false);
  assert.equal(actor.navigationMode, 'direct');
  actor.joystick.set(0, 0);
  const retry = startScenicWalk(actor, 'park');
  for (let i = 0; i < 8; i++) assert.equal(retry.step(1), 'moving');
  assert.equal(retry.step(.016), 'blocked');
  retry.end();
  assert.equal(actor.navigationMode, 'direct');
});

test('passport ignores corrupt, unknown or duplicate stamps and works with storage blocked', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => old ? Object.defineProperty(globalThis, 'localStorage', old) : delete globalThis.localStorage);
  let saved = '{';
  const storage = { getItem() { return saved; }, setItem(key, value) { saved = value; } };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  assert.equal(new Passport().size, 0);
  saved = JSON.stringify(['park', 'unknown', null, 'park']);
  const book = new Passport();
  assert.equal(book.size, 1);
  assert.equal(book.collect('park'), false);
  assert.equal(book.collect('beacon-bay'), true);
  assert.equal(new Passport().size, 2);
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('Unavailable'); }, configurable: true });
  const temporary = new Passport();
  assert.equal(temporary.size, 0);
  assert.equal(temporary.collect('park'), true);
  assert.equal(temporary.has('park'), true);
});

test('local collision probes include nearby overhangs, rotated obstacles, negative tiles and edits', () => {
  const box = (x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.3, .4, 4));
    m.rotation.y = Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  };
  const floor = box(0, 0, 0);
  const bridge = box(0, 2, 0);
  const wall = box(-3, .5, 0);
  const distant = box(45, 0, 18);
  const all = [floor, bridge, distant, wall];
  const grid = staticCollisionWorld(all);
  for (const x of [-.001, 0, .001]) {
    const point = new THREE.Vector3(x, 1, 0);
    assert.deepEqual(grid.nearby(point, 1.2), [floor, bridge, wall]);
    assert.equal(grid.nearby(point, 2), all);
  }
  distant.position.set(.5, 0, 1);
  assert.deepEqual(staticCollisionWorld(all).nearby(new THREE.Vector3(), 0), all);
});

test('park grid retains the complete result of every short surface ray and cuts the candidate set', () => {
  const { colliders } = createNatureScene();
  const grid = staticCollisionWorld(colliders);
  const caster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  let probed = 0, possible = 0;
  for (let x = -18; x <= 18; x += 2) for (let z = -18; z <= 18; z += 2) {
    const point = new THREE.Vector3(x, 5, z);
    const local = grid.nearby(point, 0);
    probed += local.length;
    possible += colliders.length;
    caster.set(point, down);
    const hits = meshes => caster.intersectObjects(meshes, false).map(h => [h.object.id, h.distance]);
    assert.deepEqual(hits(local), hits(colliders));
  }
  assert.ok(probed < possible * .15, probed + '/' + possible);
});
