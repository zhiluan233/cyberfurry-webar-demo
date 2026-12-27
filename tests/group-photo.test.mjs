import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { arrivalLayout, stageGroupPhoto } from '../src/group-photo.ts';
import { COMPANIONS } from '../src/companions.ts';
import { MAP_LIST, landing } from '../src/map-catalog.ts';
import { applyPortraitPose } from '../src/portrait-poses.ts';
import { PoseController } from '../src/pose-editor.ts';

test('group photo fits full bodies, changes pose and restores edited joints, transforms and camera on exit', () => {
  const camera = new THREE.PerspectiveCamera(60, 390 / 844, .03, 95);
  camera.position.set(-3, 5, 6);
  const target = new THREE.Vector3(-2, .7, 1.5);
  camera.lookAt(target);
  const rotation = camera.quaternion.clone();
  const subjects = Array.from({ length: 4 }, (_, index) => {
    const root = new THREE.Group();
    root.position.set(index * .3, index, -index);
    root.rotation.y = index * .5;
    const pose = new PoseController();
    pose.state.joints.head[0] = index * .25;
    return { controller: { root, position: root.position, loaded: true, visualHeight: 1.65 }, pose };
  });
  const group = stageGroupPhoto(subjects, camera, target, new THREE.Vector3(.2, .5, 1));
  assert.equal(subjects[0].pose.state.preset, 'wave');
  group.changePose();
  assert.notEqual(subjects[0].pose.state.preset, 'wave');
  for (const aspect of [390 / 844, 16 / 9, 1]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    group.frame();
    camera.updateMatrixWorld();
    for (const { controller: { position } } of subjects) {
      for (const delta of [[-.4, 0, 0], [.4, 1.65, 0]]) {
        const point = position.clone().add(new THREE.Vector3(...delta)).project(camera);
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
      }
    }
  }
  group.restore();
  subjects.forEach(({ controller: { root }, pose }, i) => {
    assert.deepEqual(root.position.toArray(), [i * .3, i, -i]);
    assert.ok(Math.abs(root.rotation.y - i * .5) < 1e-6);
    assert.equal(pose.state.joints.head[0], i * .25);
  });
  assert.deepEqual(camera.position.toArray(), [-3, 5, 6]);
  assert.deepEqual(target.toArray(), [-2, .7, 1.5]);
  assert.ok(camera.quaternion.equals(rotation));
});

test('each party size fits the shrine approach and keeps the projected faces apart', () => {
  // Head joint as a fraction of standing height, including horns, cap or ears.
  const ratio = { yuki: .773, natsu: .767, luna: .717, yan: .792, ishi: .771,
    saku: .799, kora: .797, nagi: .766, sora: .807, puff: .741 };
  const { groupZ } = landing('sakura-shrine');
  for (const aspect of [368 / 922, 390 / 844, 320 / 568, .739, .74, 1, 1.22, 16 / 9, 844 / 390]) {
    const camera = new THREE.PerspectiveCamera(60, aspect, .075, 95);
    for (let count = 1; count <= COMPANIONS.length; ++count) {
      const party = COMPANIONS.slice(0, count);
      const subjects = party.map(companion => {
        const root = new THREE.Group();
        return { companion, pose: new PoseController(),
          controller: { root, position: root.position, loaded: true, visualHeight: companion.height } };
      });
      const center = new THREE.Vector3(0, 0, groupZ);
      stageGroupPhoto(subjects, camera, new THREE.Vector3(), center, 0);
      camera.updateMatrixWorld();
      const arrival = arrivalLayout(party.map(c => c.height), 0, aspect, camera.fov);
      assert.ok(groupZ + arrival.distance * 1.1 < 6.95, 'camera stays in front of the torii');
      const faces = [];
      for (const { controller: { position }, companion } of subjects) {
        assert.ok(position.z > -5.34, 'party stays off the entrance steps');
        const project = (dx, y) => {
          const p = position.clone().add(new THREE.Vector3(dx, y, 0)).project(camera);
          assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, companion.id + ' fits the frame');
          return new THREE.Vector2(p.x * aspect, p.y);
        };
        project(-.42, 0);
        project(.42, companion.height);
        const y = companion.height * ratio[companion.id];
        const face = project(0, y);
        const radius = face.distanceTo(project(.19 * companion.breadth, y));
        for (const other of faces) {
          assert.ok(face.distanceTo(other.face) > radius + other.radius, companion.id + ' face unobstructed');
          assert.ok(position.distanceTo(other.position) > .74, companion.id + ' has room to stand');
        }
        faces.push({ face, radius, position });
      }
    }
  }
});

test('an active companion starts in front on narrow screens and near the middle on wide screens', () => {
  for (let index = 0; index < 4; index++) {
    const heights = [1.65, 1.65, 1.65, 1.65];
    const mobile = arrivalLayout(heights, index, .46, 60);
    assert.ok(mobile.positions[index].z > 0);
    assert.ok(Math.abs(mobile.positions[index].x) < .3);
    const wide = arrivalLayout(heights, index, 1.6, 60);
    assert.ok(Math.abs(wide.positions[index].x) < .5);
    for (const list of [mobile.positions, wide.positions]) {
      assert.equal(new Set(list).size, 4);
      for (const a of list) for (const b of list) {
        if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .75);
      }
    }
  }
});

test('each stop has a separate photograph pose with finite rotations and clear hands', () => {
  assert.equal(new Set(MAP_LIST.map(map => map.pose)).size, MAP_LIST.length);
  const pose = new PoseController();
  const rotation = angles => new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles, 'YXZ'));
  for (const { pose: id } of MAP_LIST) {
    applyPortraitPose(pose, id);
    assert.equal(pose.state.preset, id);
    assert.ok(Object.values(pose.state.joints).flat().every(Number.isFinite));
    for (const [side, s] of [['left', 1], ['right', -1]]) {
      const q = rotation(pose.state.joints[side + 'UpperArm']);
      const elbow = new THREE.Vector3(s * .122, 1.115, 0)
        .add(new THREE.Vector3(s * .128, 0, 0).applyQuaternion(q));
      const palm = new THREE.Vector3(s * .29, 0, 0)
        .applyQuaternion(q.multiply(rotation(pose.state.joints[side + 'LowerArm']))).add(elbow);
      if (id === 'hips') assert.ok(s * palm.x > .19 && palm.y < .86, side + ' hand clears the belt');
      if (id === 'arms-crossed') assert.ok(s * palm.x < 0 && palm.z > .13, side + ' hand crosses in front');
      if (id === 'salute' && side === 'right') assert.ok(palm.y > 1.3 && palm.z > .12);
    }
  }
});
