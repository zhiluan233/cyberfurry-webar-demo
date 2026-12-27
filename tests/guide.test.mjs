import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { VRM, VRMRequiredHumanBoneName } from '@pixiv/three-vrm';
import { CharacterController } from '../src/character-controller.ts';
import { IllustrationMaterials } from '../src/illustrated-renderer.ts';
import { PersonalityAndTheater } from '../src/personality-dialogue.ts';

async function loadGuide(t, animations = {}) {
  // Three's FileLoader emits progress events even for local blob URLs.
  if (typeof ProgressEvent === 'undefined') {
    globalThis.ProgressEvent = Event;
    t.after(() => { delete globalThis.ProgressEvent; });
  }
  const config = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));
  config.animations = animations;
  const bytes = readFileSync(new URL('../public/assets/models/yuki.vrm', import.meta.url));
  const actor = new CharacterController(new THREE.Scene(), config, () => {});
  t.after(() => actor.dispose());
  await actor.loadFile(new File([bytes], '雪岚.vrm', { type: 'model/gltf-binary' }), 'guide');
  assert.ok(actor.loaded && actor.vrmInstance instanceof VRM);
  return actor;
}

// A two-key hips movement, parsed by the real VRMA loader without network requests.
function hipClip(height, loop = true) {
  const data = Buffer.from(new Float32Array([0, 1, 0, 1, 0, 0, height, 0]).buffer);
  const gltf = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'hips', translation: [0, 1, 0] }],
    extensionsUsed: ['VRMC_vrm_animation'],
    extensions: { VRMC_vrm_animation: { specVersion: '1.0', humanoid: { humanBones: { hips: { node: 0 } } } } },
    animations: [{ samplers: [{ input: 0, output: 1 }], channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }] }],
    buffers: [{ byteLength: data.length, uri: 'data:application/octet-stream;base64,' + data.toString('base64') }],
    bufferViews: [{ buffer: 0, byteLength: 8 }, { buffer: 0, byteOffset: 8, byteLength: 24 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] },
      { bufferView: 1, componentType: 5126, count: 2, type: 'VEC3' },
    ],
  };
  return { url: 'data:model/gltf+json;base64,' + Buffer.from(JSON.stringify(gltf)).toString('base64'), loop, fadeSeconds: 0.1 };
}

function onFloor(actor) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20));
  ground.rotation.x = -Math.PI / 2;
  ground.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera();
  actor.place(new THREE.Vector3());
  return () => actor.update(1 / 60, camera, null, { meshes: [ground] });
}

test('guide and local replacement both activate configured VRMA until a procedural gait is chosen', async t => {
  const actor = await loadGuide(t, { idle: hipClip(1.01), walk: hipClip(1.05), jump: hipClip(1.2, false) });
  for (const source of ['guide', 'local']) {
    if (source === 'local') await actor.loadFile(actor.sourceFile, 'local');
    const tick = onFloor(actor);
    const check = key => {
      assert.equal(actor.currentActionKey, key, source);
      assert.ok(actor.currentAction?.isRunning(), `${source} should play ${key}`);
    };
    actor.joystick.set(0, 0);
    for (let i = 0; i < 30; i++) tick();
    check('idle');
    actor.joystick.set(0, -1);
    tick();
    check('walk');
    actor.jump();
    tick();
    check('jump');
    actor.setLocomotion('walk');
    for (let i = 0; i < 60; i++) tick();
    assert.equal(actor.motionState, 'walk');
    assert.equal(actor.currentAction, null);
  }
});

test('automatic personality goals preserve a custom VRMA gait while manual choices still override it', async t => {
  const actor = await loadGuide(t, { idle: hipClip(1.01), custom: hipClip(1.05) });
  const tick = onFloor(actor);
  const theater = new PersonalityAndTheater();
  theater.setPersonality(actor, 'hero', 'auto');
  assert.equal(actor.currentActionKey, 'idle');
  for (let i = 0; i < 40; i++) {
    theater.update(1 / 60, [actor], new THREE.Vector3(), [], () => null, false);
    tick();
  }
  assert.ok(actor.externalGoal, 'personality should still choose a destination');
  assert.equal(actor.currentActionKey, 'custom');
  assert.ok(actor.currentAction.isRunning());
  theater.setPersonality(actor, 'hero');
  assert.equal(actor.locomotionStyle, 'hero-stride');
  assert.equal(actor.currentAction, null);
});

test('invalid VRMA falls back per state without disabling other configured clips', async t => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const actor = await loadGuide(t, {
    idle: hipClip(1.01), walk: hipClip(1.05), jump: { url: 'data:text/html,%3Chtml%3E404%3C/html%3E', loop: false },
  });
  assert.ok(warnings.mock.calls.some(call => call.arguments.join(' ').includes('jump')));
  const tick = onFloor(actor);
  for (let i = 0; i < 30; i++) tick();
  assert.equal(actor.currentActionKey, 'idle');
  actor.jump();
  tick();
  assert.equal(actor.motionState, 'jump');
  assert.equal(actor.currentAction, null);
  actor.joystick.set(0, -1);
  for (let i = 0; i < 60; i++) tick();
  assert.equal(actor.currentActionKey, 'walk');
  assert.ok(actor.currentAction.isRunning());
});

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

  const tick = onFloor(actor);
  actor.setLocomotion('walk');
  actor.joystick.set(0, -1);
  const stride = new THREE.Box3();
  const local = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    tick();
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
    assert.match(source, /shadow = mix\(1\., shadow, smoothstep/);
    const directional = source.slice(source.indexOf('float getShadow('), source.indexOf('float getPointShadow('));
    assert.ok(!directional.includes('gl_FragCoord'));
    if (outdoor) assert.equal(shader.uniforms.uLightMap, pipeline.outdoor.uLightMap);
  }
  assert.notEqual(keys[0], keys[1], 'indoor and outdoor programs must not share a cache key');
});

test('all cast variants keep their rig, expressions, weights and retarget the same VRMA independently', async t => {
  if (typeof ProgressEvent === 'undefined') {
    globalThis.ProgressEvent = Event;
    t.after(() => { delete globalThis.ProgressEvent; });
  }
  const { COMPANIONS } = await import('../src/companions.ts');
  const config = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));
  config.animations = { idle: hipClip(1.04) };
  const fetch = t.mock.method(globalThis, 'fetch');
  const clips = new Set();
  const names = new Set();
  const silhouettes = new Set();
  const portraits = new Set();
  assert.equal(COMPANIONS.length, 10);
  assert.equal(new Set(COMPANIONS.map(c => c.species)).size, COMPANIONS.length);
  for (const companion of COMPANIONS) {
    const { id, name, height, breadth } = companion;
    const icon = readFileSync(new URL('../public/assets/portraits/' + id + '.webp', import.meta.url));
    assert.equal(icon.toString('ascii', 8, 12), 'WEBP');
    portraits.add(icon.toString('base64'));
    const proportions = [];
    const sizes = [];
    const triangles = [];
    for (const suffix of ['', '.mobile']) {
      const file = readFileSync(new URL('../public/assets/models/' + id + suffix + '.vrm', import.meta.url));
      sizes.push(file.length);
      const controller = new CharacterController(new THREE.Scene(), config, () => {});
      await controller.loadFile(new File([file], name + '.vrm'), 'guide', undefined, companion);
      assert.ok(controller.loaded, id);
      assert.ok(Math.abs(controller.visualHeight - height) < 1e-6);
      assert.ok(Math.abs(controller.capsuleRadius - .22 * breadth) < 1e-6);
      // Compare the actual rest rigs at unit height. Different uniforms or a
      // uniform rescale on a shared rig must not count as a second body type.
      const joint = key => controller.getRawBone(key).getWorldPosition(new THREE.Vector3());
      const head = joint('head').y;
      const shoulder = joint('leftUpperArm');
      const shape = [joint('hips').y, joint('leftLowerLeg').y, shoulder.y, shoulder.x,
        joint('leftLowerArm').distanceTo(shoulder), joint('leftHand').distanceTo(shoulder)]
        .map(length => (length / head).toFixed(3));
      proportions.push(shape);
      silhouettes.add(shape.join(','));
      assert.ok(shape.every(n => n > 0 && n < 1));
      const vrm = controller.vrmInstance;
      names.add(vrm.meta.name);
      assert.ok(vrm.scene.getObjectByName('tail'));
      for (const bone of Object.values(VRMRequiredHumanBoneName)) assert.ok(controller.getRawBone(bone), id + ' ' + bone);
      for (const key of ['blink','aa','surprised','happy','angry']) assert.ok(vrm.expressionManager.getExpression(key)?.binds.length, id + ' ' + key);
      const tick = onFloor(controller);
      for (let i = 0; i < 30; i++) tick();
      assert.equal(controller.currentActionKey, 'idle');
      for (const side of ['left', 'right']) {
        const palm = controller.getBone(side+'Hand').getWorldPosition(new THREE.Vector3());
        const arm = controller.getBone(side+'UpperArm').getWorldPosition(new THREE.Vector3());
        assert.ok(palm.y < arm.y - .16, id+' relaxed arms for a hips-only configured clip');
      }
      const clip = controller.currentAction.getClip();
      assert.ok(!clips.has(clip));
      clips.add(clip);
      let count = 0;
      vrm.scene.traverse(mesh => {
        if (!mesh.isSkinnedMesh) return;
        const attr = mesh.geometry.attributes;
        const weights = attr.skinWeight;
        assert.equal(weights.count, attr.position.count);
        for (let i = 0; i < weights.count; i++) {
          const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
          assert.ok(Math.abs(sum - 1) < .001, id + ' normalized weights');
        }
        count += mesh.geometry.index.count / 3;
      });
      triangles.push(count);
      controller.dispose();
    }
    assert.deepEqual(proportions[0], proportions[1], id + ' mobile skeleton');
    assert.ok(sizes[1] < sizes[0] * .55, id + ' transfer');
    assert.ok(triangles[1] > 20000 && triangles[1] < triangles[0] * .45, id + ' topology');
  }
  assert.equal(names.size, COMPANIONS.length);
  assert.equal(portraits.size, COMPANIONS.length);
  assert.equal(silhouettes.size, COMPANIONS.length);
  const sources = fetch.mock.calls.map(c => c.arguments[0].url).filter(url => url?.startsWith('data:model/gltf+json'));
  assert.equal(sources.length, 1, 'load a configured source once across characters');
});


test('contact shadows follow the active character and up to nine loaded teammates without stale feet', () => {
  const pipeline = new IllustrationMaterials();
  const slots = Array.from({ length: 12 }, (_, i) => ({
    controller: { loaded: i !== 1, position: new THREE.Vector3(i, 0, -i) },
  }));
  const { uFeet, uFootCount } = pipeline.outdoor;
  pipeline.setContacts(slots[11].controller.position, slots);
  assert.equal(uFootCount.value, 10);
  assert.deepEqual([...uFeet.value], [11, 0, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(i => [i, 0, -i]));
  pipeline.setContacts(slots[0].controller.position, slots.slice(0, 2));
  assert.equal(uFootCount.value, 1);
  pipeline.setContacts(null, []);
  assert.equal(uFootCount.value, 0);
});
