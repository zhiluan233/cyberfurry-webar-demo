import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createDemoCharacter } from '../src/demo-character.ts';
import { CharacterController } from '../src/character-controller.ts';
import { createNatureScene } from '../src/nature-scene.ts';
import { AtmosphereController, WindSystem } from '../src/atmosphere.ts';
import { AttachmentManager, SIMPLE_PROPS } from '../src/attachments.ts';
import { PoseController, POSE_PRESETS } from '../src/pose-editor.ts';
import { BallToyManager, LaserPointer, ParticlePool, SandboxBuilder } from '../src/sandbox-props.ts';
import { DIALOGUE_SCRIPTS, PERSONALITIES, PersonalityAndTheater } from '../src/personality-dialogue.ts';
import { MiniGameManager } from '../src/minigames.ts';
import { DirectorTimeline } from '../src/studio-director.ts';

const baseConfig = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));

function createTestActor(scene) {
  const actor = new CharacterController(scene, structuredClone(baseConfig), () => {});
  actor.useDemoCharacter(createDemoCharacter);
  actor.place(new THREE.Vector3(0, 0, 0));
  actor.grounded = true;
  return actor;
}

test('nature scene exposes benches, trampoline, surface types, and smart terrain gaits', () => {
  const nature = createNatureScene();
  assert.ok(nature.benches.length >= 5);
  assert.ok(nature.trampolines.length >= 1);
  assert.equal(nature.getSurfaceType(new THREE.Vector3(12.1, 0, 12.1)), 'water');
  assert.equal(nature.getSurfaceType(new THREE.Vector3(0, 0, 0)), 'stone');
  assert.equal(nature.getSurfaceType(new THREE.Vector3(-15.2, 0, 0)), 'track');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(12.1, 0, 12.1)), 'swim');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(0.2, 0, 11.2)), 'crawl');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(4.3, 0, 10.9)), 'crouch');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(-10.4, 0.6, 11.3)), 'balance');
  // Safe headless update
  nature.updateEnvironment(2.5, 1 / 60, 0.8, 0.5, true);
});

test('multi-character scaling, bench sitting, trampoline launch, and footstep callbacks work cleanly', () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.2, 40), new THREE.MeshBasicMaterial());
  floor.position.y = -0.1;
  floor.updateMatrixWorld(true);
  const world = { meshes: [floor] };
  const camera = new THREE.PerspectiveCamera();

  const a = createTestActor(scene);
  const b = createTestActor(scene);
  a.setHeightScale(0.5);
  b.setHeightScale(1.8);
  assert.ok(b.capsuleHeight > a.capsuleHeight * 3);

  let steps = 0;
  a.onFootstep = () => { steps += 1; };
  a.setLocomotion('run');
  a.joystick.set(0, -1);
  for (let i = 0; i < 90; i += 1) a.update(1 / 60, camera, null, world);
  assert.ok(steps >= 2, `expected footsteps to fire, got ${steps}`);
  a.joystick.set(0, 0);

  a.sitAt(new THREE.Vector3(4.3, 0.5, 1.7), -Math.PI / 2);
  assert.equal(a.sitting, true);
  a.update(1 / 60, camera, null, world);
  assert.equal(a.sitting, true);

  a.launch(6.0);
  assert.equal(a.sitting, false);
  assert.equal(a.grounded, false);
  a.update(1 / 60, camera, null, world);
  assert.ok(a.position.y > 0.5);

  a.dispose();
  b.dispose();
  assert.equal(a.loaded, false);
});

test('simple geometric bone props equip, toggle off, and clean up per character', () => {
  const scene = new THREE.Scene();
  const actor = createTestActor(scene);
  const mgr = new AttachmentManager();

  for (const prop of SIMPLE_PROPS) {
    assert.equal(mgr.toggleProp(actor, prop.id), true, `should equip ${prop.id}`);
    assert.equal(mgr.isEquipped(actor.id, prop.id), true);
  }
  assert.equal(mgr.getEquippedIds(actor.id).length, SIMPLE_PROPS.length);
  assert.equal(mgr.toggleProp(actor, 'hero-sword'), false);
  assert.equal(mgr.isEquipped(actor.id, 'hero-sword'), false);

  mgr.clearCharacter(actor.id);
  assert.equal(mgr.getEquippedIds(actor.id).length, 0);
});

test('pose controller applies presets, mirrors symmetrically, roundtrips JSON, and restores cleanly', () => {
  const scene = new THREE.Scene();
  const actor = createTestActor(scene);
  const pose = new PoseController();

  assert.ok(POSE_PRESETS.some(p => p.id === 'hero-ready'));
  pose.applyPreset('wave');
  assert.equal(pose.hasActivePose, true);
  const rightArm = actor.getBone('rightUpperArm');
  const before = rightArm.quaternion.clone();

  pose.apply(name => actor.getBone(name), actor.poseBasis, true);
  assert.ok(rightArm.quaternion.angleTo(before) > 0.1, 'wave pose must rotate right upper arm');
  pose.restore();
  assert.ok(rightArm.quaternion.angleTo(before) < 1e-6, 'restore must return exact base quaternion');

  const beforeRight = [...pose.state.joints.rightUpperArm];
  pose.mirrorLeftRight();
  assert.equal(pose.state.joints.leftUpperArm[0], beforeRight[0]);

  const json = pose.exportJSON();
  const pose2 = new PoseController();
  pose2.importJSON(json);
  assert.deepEqual(pose2.state.joints, pose.state.joints);
});

test('sandbox builder, balls, laser pointer, and wind fan operate cleanly with zero errors', () => {
  const scene = new THREE.Scene();
  const builder = new SandboxBuilder(scene);
  const prop = builder.spawn('wall', new THREE.Vector3(2, 0, 0));
  assert.ok(builder.colliders.length >= 1);
  assert.equal(builder.selected?.id, prop.id);
  builder.rotateSelected(Math.PI / 2);
  assert.ok(Math.abs(prop.group.rotation.y - Math.PI / 2) < 1e-6);
  assert.equal(builder.deleteSelected(), true);
  assert.equal(builder.colliders.length, 0);

  const balls = new BallToyManager(scene);
  const initialBall = balls.getNearestBall(new THREE.Vector3(0, 0, 0)).clone();
  let kicked = false;
  balls.update(1 / 60, [{ position: initialBall.clone().add(new THREE.Vector3(-0.2, 0, 0)), radius: 0.25 }], () => { kicked = true; });
  assert.equal(kicked, true);

  const laser = new LaserPointer(scene);
  laser.enabled = true;
  laser.updateHit(new THREE.Vector3(1, 0, 1), 1.0);
  assert.equal(laser.active, true);

  const particles = new ParticlePool(scene);
  particles.emitDust(new THREE.Vector3());
  particles.emitSplash(new THREE.Vector3());
  particles.emitHearts(new THREE.Vector3());
  particles.emitSparkles(new THREE.Vector3());
  particles.update(0.1);

  const wind = new WindSystem(scene);
  wind.mode = 'breeze';
  wind.strength = 1.0;
  const w1 = wind.computeWindAt(new THREE.Vector3(0, 1, 0), 1.0);
  assert.ok(w1.length() > 0.1);
  wind.setFanEnabled(true);
  wind.fanGroup.position.set(0, 0, 0);
  wind.fanGroup.rotation.y = 0;
  const wFan = wind.computeWindAt(new THREE.Vector3(0, 1, 2), 1.0);
  assert.ok(wFan.z > w1.z, 'directional park fan should boost wind in front of fan');

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  const atmo = new AtmosphereController(scene, hemi, sun);
  atmo.applyPreset('night');
  assert.equal(atmo.isNight, true);
  atmo.applyPreset('studio');
  assert.equal(atmo.isStudio, true);
});

test('personality autopilot, preset dialogue scripts, minigames, and director timeline run cleanly', () => {
  const scene = new THREE.Scene();
  const nature = createNatureScene();
  const a = createTestActor(scene);
  const b = createTestActor(scene);
  b.place(new THREE.Vector3(2, 0, 0));

  const theater = new PersonalityAndTheater();
  assert.ok(DIALOGUE_SCRIPTS.length >= 6);
  assert.ok(PERSONALITIES.length >= 6);

  let spokenCount = 0;
  assert.equal(theater.startDialogue(DIALOGUE_SCRIPTS[0], [a, b], () => { spokenCount += 1; }), true);
  assert.equal(spokenCount, 1);
  assert.equal(theater.dialoguePlaying, true);
  assert.ok(theater.bubbles.size >= 1);

  for (let i = 0; i < 60 * 30 && theater.dialoguePlaying; i += 1) {
    theater.update(1 / 30, [a, b], new THREE.Vector3(0, 2, 5), nature.benches, nature.trampolines, () => null, () => { spokenCount += 1; });
  }
  assert.equal(theater.dialoguePlaying, false);
  assert.equal(spokenCount, DIALOGUE_SCRIPTS[0].lines.length);

  theater.setPersonality(a, 'energetic');
  for (let i = 0; i < 60; i += 1) {
    theater.update(1 / 30, [a, b], new THREE.Vector3(0, 2, 5), nature.benches, nature.trampolines, () => new THREE.Vector3(1, 0, 1));
  }
  assert.ok(a.externalGoal !== null, 'energetic personality should pick an autonomous goal');

  const games = new MiniGameManager(scene);
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 1.6, 5);
  const cb = { onStatus: () => {}, onBubble: () => {}, onStarCollect: () => {}, onWhistle: () => {}, onCelebrate: () => {} };
  assert.equal(games.startStarHunt([a, b], cb), true);
  games.update(0.05, 1.0, [a, b], cam, cb);
  assert.equal(games.startWackyRace([a, b], cb), true);
  for (let i = 0; i < 80; i += 1) games.update(0.05, i * 0.05, [a, b], cam, cb);
  assert.equal(games.startRedLight([a, b], cam, cb), true);
  games.update(0.05, 1.0, [a, b], cam, cb);
  games.stop([a, b]);
  assert.equal(games.active, 'none');

  const director = new DirectorTimeline();
  a.position.set(0, 0, 0);
  director.addCue(a, 'walk', 'happy', 'wave', '大家好！', 0.6);
  let cueSpoken = false;
  assert.equal(director.play([a], () => {}, () => { cueSpoken = true; }), true);
  assert.equal(cueSpoken, true);
  for (let i = 0; i < 40; i += 1) director.update(0.05, () => {}, () => {});
  assert.equal(director.playing, false);
});
