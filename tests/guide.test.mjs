import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { VRM, VRMRequiredHumanBoneName } from '@pixiv/three-vrm';
import { CharacterController } from '../src/character-controller.ts';
import { IllustrationMaterials } from '../src/illustrated-renderer.ts';

async function loadGuide(t) {
  // Three's FileLoader emits progress events even for local blob URLs.
  if (typeof ProgressEvent === 'undefined') {
    globalThis.ProgressEvent = Event;
    t.after(() => { delete globalThis.ProgressEvent; });
  }
  const config = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));
  const bytes = readFileSync(new URL('../public/assets/models/yuki.vrm', import.meta.url));
  const actor = new CharacterController(new THREE.Scene(), config, () => {});
  t.after(() => actor.dispose());
  await actor.loadFile(new File([bytes], '雪岚.vrm', { type: 'model/gltf-binary' }), 'guide');
  assert.ok(actor.loaded && actor.vrmInstance instanceof VRM);
  return actor;
}

test('bundled guide loads through the production controller and walking deforms its skin', async t => {
  const actor = await loadGuide(t);
  for (const name of Object.values(VRMRequiredHumanBoneName)) {
    assert.ok(actor.getBone(name), `missing normalized bone ${name}`);
    assert.ok(actor.vrmInstance.humanoid.getRawBoneNode(name), `missing raw bone ${name}`);
  }

  // Find a foot vertex by its weights so changes to topology and mesh order are harmless.
  const foot = actor.getRawBone('leftFoot');
  let sample;
  actor.getVisualRoot().traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const { position, skinWeight, skinIndex } = mesh.geometry.attributes;
    assert.equal(skinWeight.count, position.count);
    assert.equal(skinIndex.count, position.count);
    for (let i = 0; i < position.count; i++) {
      let total = 0;
      for (let j = 0; j < skinWeight.itemSize; j++) {
        const weight = skinWeight.getComponent(i, j);
        if (weight === 0) continue;
        const bone = mesh.skeleton.bones[skinIndex.getComponent(i, j)];
        assert.ok(bone && weight > 0 && weight <= 1, 'invalid skin joint or weight');
        total += weight;
        if (bone === foot && weight > (sample?.weight ?? 0)) sample = { mesh, i, weight };
      }
      assert.ok(Math.abs(total - 1) < 1e-4, 'skin weights must sum to one');
    }
  });
  assert.ok(sample, 'guide must have vertices bound to the foot');

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20));
  ground.rotation.x = -Math.PI / 2;
  ground.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera();
  actor.place(new THREE.Vector3());
  actor.setLocomotion('walk');
  actor.joystick.set(0, -1);
  const stride = new THREE.Box3();
  const local = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    actor.update(1 / 60, camera, null, { meshes: [ground] });
    if (i < 20) continue; // Exclude the spawn drop and the initial transition from the rest pose.
    actor.root.updateMatrixWorld(true);
    // Mesh-local coordinates exclude the character's translation across the floor.
    sample.mesh.getVertexPosition(sample.i, local);
    stride.expandByPoint(local);
  }
  assert.equal(actor.motionState, 'walk');
  assert.ok(actor.position.z < 0);
  assert.ok(stride.getSize(local).length() > 0.01, 'foot must move relative to the body');
});

test('guide facial expressions and lip sync drive nonempty morphs and reset to neutral', async t => {
  const actor = await loadGuide(t);
  const preview = actor.expressions;
  assert.ok(preview?.canSpeak);
  const faces = [];
  actor.getVisualRoot().traverse(mesh => {
    if (mesh.morphTargetInfluences) faces.push(mesh);
  });
  for (const key of ['blink', 'happy', 'angry', 'surprised', 'speech']) {
    if (key === 'speech') preview.speaking = true;
    else preview.setWeight(key, 1);
    preview.update(1 / 60);
    assert.ok(faces.some(mesh => mesh.morphTargetInfluences.some((weight, index) =>
      weight > 0 && mesh.geometry.morphAttributes.position[index].array.some(delta => delta !== 0)
    )), `${key} must deform the face`);
    preview.reset();
    preview.update(1 / 60);
    assert.ok(faces.every(mesh => mesh.morphTargetInfluences.every(value => value === 0)));
  }
});

test('guide eyelids and eye details blend the same blink over a smile', async t => {
  const actor = await loadGuide(t);
  const preview = actor.expressions;
  const eyes = [];
  actor.getVisualRoot().traverse(mesh => {
    if (mesh.morphTargetDictionary?.blink !== undefined) eyes.push(mesh);
  });
  assert.ok(eyes.some(mesh => mesh.material.isMeshStandardMaterial), 'missing lit eyelids');
  assert.ok(eyes.some(mesh => mesh.material.isMeshBasicMaterial), 'missing unlit eye details');
  for (const smile of [0, .85, 1]) {
    preview.setWeight('happy', smile);
    for (const blink of [0, .5, 1, 0]) {
      preview.setExternalWeight('blink', blink);
      preview.update(1 / 60);
      for (const mesh of eyes) {
        const keys = mesh.morphTargetDictionary;
        const weights = mesh.morphTargetInfluences;
        assert.ok(Math.abs(weights[keys.happy] - smile) < 1e-6);
        assert.ok(Math.abs(weights[keys.blink] - blink * (1 - smile)) < 1e-6);
      }
    }
  }
});

test('illustration hooks patch the installed Three.js standard light and output stages exactly once', () => {
  const pipeline = new IllustrationMaterials();
  const keys = [];
  for (const outdoor of [false, true]) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
    pipeline.apply(mesh, outdoor);
    pipeline.apply(mesh, outdoor);
    const shader = { ...THREE.ShaderLib.standard, uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
    mesh.material.onBeforeCompile(shader);
    keys.push(mesh.material.customProgramCacheKey());
    assert.equal(shader.uniforms.uIllustration, pipeline.amount);
    const source = shader.fragmentShader;
    assert.equal(source.match(/uniform float uIllustration;/g)?.length, 1);
    // Check both replacements. A renamed Three.js shader chunk can silently skip either.
    assert.match(source, /mix\(irradiance,[^;]*uIllustration\)/);
    assert.match(source, /outgoingLight\s*=\s*mix\([^;]*uIllustration\);\s*#include <opaque_fragment>/);
    assert.equal(source.includes('#define PARK_LIGHT'), outdoor);
    if (outdoor) assert.equal(shader.uniforms.uLightMap, pipeline.outdoor.uLightMap);
  }
  assert.notEqual(keys[0], keys[1], 'indoor and outdoor programs must not share a cache key');
});
