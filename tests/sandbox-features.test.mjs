import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createDemoCharacter } from '../src/demo-character.ts';
import { CharacterController } from '../src/character-controller.ts';
import { createNatureScene } from '../src/nature-scene.ts';
import { createThemedMap, MAP_LIST } from '../src/themed-maps.ts';
import { AtmosphereController, WindSystem } from '../src/atmosphere.ts';
import { AttachmentManager, SIMPLE_PROPS } from '../src/attachments.ts';
import { PoseController, POSE_PRESETS } from '../src/pose-editor.ts';
import { BallToyManager, LaserPointer, ParticlePool, SandboxBuilder } from '../src/sandbox-props.ts';
import { DIALOGUE_SCRIPTS, PERSONALITIES, PersonalityAndTheater, pickAutoPersonality } from '../src/personality-dialogue.ts';
import { MINI_GAMES, MiniGameManager } from '../src/minigames.ts';
import { DIRECTOR_PRESETS, DirectorTimeline } from '../src/studio-director.ts';
import { collectCharacterInspection } from '../src/character-inspector.ts';
import {
  getAllLocomotionDefinitions,
  getConfiguredVrmaLocomotionKeys,
  getDefaultVrmaLocomotionStyle,
} from '../src/locomotion.ts';

const baseConfig = JSON.parse(readFileSync(new URL('../public/config/character.json', import.meta.url)));

function createTestActor(scene) {
  const actor = new CharacterController(scene, structuredClone(baseConfig), () => {});
  actor.useDemoCharacter(createDemoCharacter);
  actor.place(new THREE.Vector3(0, 0, 0));
  actor.grounded = true;
  return actor;
}

test('nature scene exposes benches, movables, surface types, smart terrain gaits, and no trampoline', () => {
  const nature = createNatureScene();
  assert.ok(nature.benches.length >= 5);
  assert.ok(nature.movables.size >= 15);
  assert.equal('trampolines' in nature, false);
  assert.equal(nature.getSurfaceType(new THREE.Vector3(12.1, 0, 12.1)), 'water');
  assert.equal(nature.getSurfaceType(new THREE.Vector3(0, 0, 0)), 'stone');
  assert.equal(nature.getSurfaceType(new THREE.Vector3(-15.2, 0, 0)), 'track');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(12.1, 0, 12.1)), 'swim');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(0.2, 0, 11.2)), 'crawl');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(4.3, 0, 10.9)), 'crouch');
  assert.equal(nature.getSuggestedGait(new THREE.Vector3(-10.4, 0.6, 11.3)), 'balance');
  nature.updateEnvironment(2.5, 1 / 60, 0.8, 0.5, true);
});

test('all eight themed maps build cleanly with colliders, benches, and movables', () => {
  assert.equal(MAP_LIST.length, 9);
  for (const { id } of MAP_LIST) {
    if (id === 'park') continue;
    const map = createThemedMap(id);
    assert.ok(map.colliders.length >= 4, `${id} should have solid colliders`);
    assert.ok(map.benches.length >= 2, `${id} should have clickable benches`);
    assert.ok(map.movables.size >= 4, `${id} should have Gizmo-movable elements`);
    map.update(1.5, 1 / 60, 0.6, true);
  }
});

test('sitting on a bench stays stably grounded across 180 frames without flying away', () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.2, 40), new THREE.MeshBasicMaterial());
  floor.position.y = -0.1;
  floor.updateMatrixWorld(true);
  const world = { meshes: [floor] };
  const camera = new THREE.PerspectiveCamera();

  const a = createTestActor(scene);
  const hips = a.getBone('hips');
  const standingHipY = hips.position.y;

  a.sitAt(new THREE.Vector3(4.3, 0.5, 1.7), -Math.PI / 2);
  assert.equal(a.sitting, true);
  for (let i = 0; i < 180; i += 1) {
    a.update(1 / 60, camera, null, world);
  }
  assert.equal(a.sitting, true);
  assert.ok(Math.abs(a.position.x - 4.3) < 0.01);
  assert.ok(Math.abs(a.position.z - 1.7) < 0.01);
  assert.ok(Math.abs(a.position.y) < 0.05, `root y must remain grounded, got ${a.position.y}`);
  assert.ok(hips.position.y > standingHipY - 0.6 && hips.position.y < standingHipY, `hips.y must not accumulate drift, got ${hips.position.y}`);

  a.standUp();
  assert.equal(a.sitting, false);
  a.dispose();
});

test('simple geometric bone props face forward, support custom offsets, and clean up cleanly', () => {
  const scene = new THREE.Scene();
  const actor = createTestActor(scene);
  const mgr = new AttachmentManager();

  for (const prop of SIMPLE_PROPS) {
    assert.equal(mgr.toggleProp(actor, prop.id), true, `should equip ${prop.id}`);
    assert.equal(mgr.isEquipped(actor.id, prop.id), true);
  }
  // Verify hero-sword points forward (+Z) when held in rightHand
  actor.root.updateMatrixWorld(true);
  const swordObj = actor.getBone('rightHand').getObjectByName('prop:hero-sword');
  assert.ok(swordObj);
  const tipWorld = new THREE.Vector3(0, 0.65, 0);
  const gripWorld = new THREE.Vector3(0, 0, 0);
  const innerSword = swordObj.children[0];
  innerSword.localToWorld(tipWorld);
  innerSword.localToWorld(gripWorld);
  assert.ok(tipWorld.z > gripWorld.z + 0.3, `sword blade must point forward (+Z), deltaZ=${tipWorld.z - gripWorld.z}`);

  // Offset & reset API
  mgr.setPropTransform(actor.id, 'hero-sword', { x: 0.05, y: 0.1, rx: 25, scale: 1.4 });
  const t = mgr.getPropTransform(actor.id, 'hero-sword');
  assert.equal(t.x, 0.05);
  assert.equal(t.rx, 25);
  assert.equal(t.scale, 1.4);
  mgr.detachAll(actor.id);
  assert.equal(actor.getBone('rightHand').getObjectByName('prop:hero-sword'), undefined);
  mgr.rebindAll(actor);
  assert.equal(actor.getBone('rightHand').getObjectByName('prop:hero-sword'), swordObj);
  assert.deepEqual(mgr.getPropTransform(actor.id, 'hero-sword'), t);
  mgr.resetPropTransform(actor.id, 'hero-sword');
  assert.equal(mgr.getPropTransform(actor.id, 'hero-sword').x, 0);

  mgr.clearCharacter(actor.id);
  assert.equal(mgr.getEquippedIds(actor.id).length, 0);
});

test('pose controller applies presets smoothly, mirrors symmetrically, roundtrips JSON, and restores cleanly', () => {
  const scene = new THREE.Scene();
  const actor = createTestActor(scene);
  const pose = new PoseController();

  assert.ok(POSE_PRESETS.some(p => p.id === 'hero-ready'));
  assert.ok(POSE_PRESETS.some(p => p.id === 'peace-idol'));
  pose.applyPreset('wave');
  assert.equal(pose.hasActivePose, true);
  const rightArm = actor.getBone('rightUpperArm');
  const before = rightArm.quaternion.clone();

  pose.apply(name => actor.getBone(name), actor.poseBasis, true);
  assert.ok(rightArm.quaternion.angleTo(before) > 0.1);
  pose.restore();
  assert.ok(rightArm.quaternion.angleTo(before) < 1e-6);

  const beforeRight = [...pose.state.joints.rightUpperArm];
  pose.mirrorLeftRight();
  assert.equal(pose.state.joints.leftUpperArm[0], beforeRight[0]);

  const json = pose.exportJSON();
  const pose2 = new PoseController();
  pose2.importJSON(json);
  assert.deepEqual(pose2.state.joints, pose.state.joints);
});

test('sandbox builder, balls (with Gizmo pause), laser pointer, and wind fan operate cleanly', () => {
  const scene = new THREE.Scene();
  const builder = new SandboxBuilder(scene);
  const prop = builder.spawn('wall', new THREE.Vector3(2, 0, 0));
  assert.ok(builder.colliders.length >= 1);
  builder.rotateSelected(Math.PI / 2);
  assert.equal(builder.deleteSelected(), true);

  const balls = new BallToyManager(scene);
  const b1 = balls.findById('ball-1');
  assert.ok(b1);
  balls.setBallPaused('ball-1', true);
  let kickedWhilePaused = false;
  balls.update(1 / 60, [{ position: b1.mesh.position.clone(), radius: 0.3 }], () => { kickedWhilePaused = true; });
  assert.equal(kickedWhilePaused, false);
  balls.setBallPaused('ball-1', false);

  const laser = new LaserPointer(scene);
  laser.enabled = true;
  laser.updateHit(new THREE.Vector3(1, 0, 1), 1.0);
  assert.equal(laser.active, true);

  const particles = new ParticlePool(scene);
  particles.emitHearts(new THREE.Vector3());
  particles.update(0.1);

  const wind = new WindSystem(scene);
  wind.setFanEnabled(true);
  wind.fanGroup.position.set(0, 0, 0);
  wind.fanGroup.rotation.y = 0;
  assert.ok(wind.computeWindAt(new THREE.Vector3(0, 1, 2), 1.0).z > 0.5);

  const atmo = new AtmosphereController(scene, new THREE.HemisphereLight(), new THREE.DirectionalLight());
  atmo.applyPreset('night');
  assert.equal(atmo.isNight, true);
});

test('14 personalities, linked props, auto-assign, photo reactions, 18 dialogues, 12 director presets, and 14 minigames work', () => {
  const scene = new THREE.Scene();
  const nature = createNatureScene();
  const a = createTestActor(scene);
  const b = createTestActor(scene);
  b.place(new THREE.Vector3(2, 0, 0));

  assert.ok(PERSONALITIES.length >= 15); // none + 14 personalities
  assert.ok(DIALOGUE_SCRIPTS.length >= 18);
  for (const sc of DIALOGUE_SCRIPTS) {
    assert.ok(sc.lines.length >= 10, `dialogue ${sc.id} should be lengthened (>=10 lines), got ${sc.lines.length}`);
  }
  assert.ok(DIRECTOR_PRESETS.length >= 12);
  assert.ok(MINI_GAMES.length >= 14);

  const auto1 = pickAutoPersonality([]);
  const auto2 = pickAutoPersonality([auto1]);
  assert.notEqual(auto1, auto2);

  const theater = new PersonalityAndTheater();
  const heroSpec = theater.setPersonality(a, 'hero');
  assert.deepEqual([...heroSpec.linkedProps], ['hero-sword', 'mini-shield']);
  assert.equal(a.locomotionStyle, 'hero-stride');

  // Photo mode reaction
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 1.5, 4);
  cam.lookAt(0, 1, 0);
  cam.updateMatrixWorld(true);
  let appliedPhotoPose = 'none';
  theater.updatePhotoModeReactions(true, 1 / 60, [a], cam, () => 'none', (_id, p) => { appliedPhotoPose = p; });
  assert.equal(appliedPhotoPose, 'hero-ready');
  assert.ok(theater.bubbles.has(a.id));
  theater.updatePhotoModeReactions(false, 1 / 60, [a], cam, () => appliedPhotoPose, (_id, p) => { appliedPhotoPose = p; });
  assert.equal(appliedPhotoPose, 'none');

  // All 12 Director presets load (>= 5 cues per character) and run
  const director = new DirectorTimeline();
  for (const dp of DIRECTOR_PRESETS) {
    assert.equal(director.loadPreset(dp.id, [a, b]), true, `preset ${dp.id} should load`);
    assert.ok(director.cues.length >= 10, `preset ${dp.id} for 2 chars should have >=10 cues, got ${director.cues.length}`);
    assert.equal(director.play([a, b], () => {}, () => {}), true);
    director.update(0.05, () => {}, () => {});
    director.stop();
  }

  // All 14 Mini-Games start, tick, and stop cleanly
  const games = new MiniGameManager(scene);
  const ctx = {
    characters: [a, b],
    activeCharacter: a,
    camera: cam,
    benches: nature.benches,
    getBallPositions: () => [new THREE.Vector3(1, 0.3, 1)],
    resetBalls: () => {},
    applyPose: () => {},
  };
  const cb = { onStatus: () => {}, onBubble: () => {}, onStarCollect: () => {}, onWhistle: () => {}, onCelebrate: () => {} };
  for (const g of MINI_GAMES) {
    assert.equal(games.start(g.id, ctx, cb), true, `mini-game ${g.id} should start`);
    for (let t = 0; t < 15; t += 1) games.update(0.05, t * 0.05, ctx, cb);
    games.stop([a, b]);
  }
});

test('theater loop playback and ignoreDestination advance plots without stalling', () => {
  const scene = new THREE.Scene();
  const a = createTestActor(scene);
  const b = createTestActor(scene);
  a.place(new THREE.Vector3(50, 0, 50)); // Intentionally far from cue waypoints
  b.place(new THREE.Vector3(-50, 0, -50));

  // 1. Dialogue loop mode
  const theater = new PersonalityAndTheater();
  theater.dialogueLoop = true;
  const spokenLines = [];
  const shortScript = {
    title: '循环测试',
    lines: [
      { speakerSlot: 0, text: '第一句', mood: 'happy', durationSeconds: 0.2 },
      { speakerSlot: 1, text: '第二句', mood: 'relaxed', durationSeconds: 0.2 },
    ],
  };
  assert.equal(theater.startDialogue(shortScript, [a, b], (_sp, line) => spokenLines.push(line.text)), true);
  for (let i = 0; i < 20; i += 1) {
    theater.update(0.05, [a, b], new THREE.Vector3(0, 1.5, 4), [], () => null, true, (_sp, line) => spokenLines.push(line.text));
  }
  assert.equal(theater.dialoguePlaying, true);
  assert.ok(spokenLines.length >= 4, `dialogueLoop should wrap around, spoke ${spokenLines.length} lines`);
  assert.equal(spokenLines[0], '第一句');
  assert.equal(spokenLines[2], '第一句');

  // Ad-hoc single line with allowLoop=false should not loop even when dialogueLoop=true
  theater.startDialogue({ title: '即兴', lines: [{ speakerSlot: 0, text: '只说一次', mood: 'happy', durationSeconds: 0.15 }] }, [a], undefined, false);
  for (let i = 0; i < 10; i += 1) {
    theater.update(0.05, [a], new THREE.Vector3(0, 1.5, 4), [], () => null, true);
  }
  assert.equal(theater.dialoguePlaying, false);

  // 2. Director ignoreDestination + loop
  const director = new DirectorTimeline();
  director.addCue(a, 'walk', 'happy', 'wave', '台词A', 0.5);
  director.addCue(a, 'run', 'happy', 'cheer', '台词B', 0.5);
  // Move cues far from a's actual position (50, 0, 50)
  director.cues[0].position.set(0, 0, 0);
  director.cues[1].position.set(-10, 0, -10);

  // Without ignoreDestination, character stays in move phase and never speaks
  const spokenNormal = [];
  director.play([a], () => {}, (_c, txt) => spokenNormal.push(txt));
  for (let i = 0; i < 15; i += 1) {
    director.update(0.05, () => {}, (_c, txt) => spokenNormal.push(txt));
  }
  assert.equal(spokenNormal.length, 0);

  // Toggling ignoreDestination ON mid-playback immediately unblocks and finishes all cues!
  director.ignoreDestination = true;
  let finishedCount = 0;
  for (let i = 0; i < 40; i += 1) {
    director.update(0.05, () => {}, (_c, txt) => spokenNormal.push(txt), () => { finishedCount += 1; });
  }
  assert.deepEqual(spokenNormal, ['台词A', '台词B']);
  assert.equal(finishedCount, 1);
  assert.equal(director.playing, false);

  // With loop=true and ignoreDestination=true, it replays cues continuously
  director.loop = true;
  const spokenLoop = [];
  let loopFinished = 0;
  director.play([a], () => {}, (_c, txt) => spokenLoop.push(txt));
  for (let i = 0; i < 65; i += 1) {
    director.update(0.05, () => {}, (_c, txt) => spokenLoop.push(txt), () => { loopFinished += 1; });
  }
  assert.equal(director.playing, true);
  assert.equal(loopFinished, 0);
  assert.ok(spokenLoop.length >= 4, `director loop should repeat cues, got ${spokenLoop.join(',')}`);
  assert.equal(spokenLoop[0], '台词A');
  assert.equal(spokenLoop[2], '台词A');
  director.stop();
});

test('character inspector lists unique materials and meshes, skips attached props, and toggles visibility', () => {
  const root = new THREE.Group();
  const sharedMat = new THREE.MeshStandardMaterial({ name: 'Fur_Main' });
  const eyeMat = new THREE.MeshStandardMaterial({ name: 'Eye_Glow' });
  const outlineMat = new THREE.MeshStandardMaterial({ name: 'Fur_Main' });
  outlineMat.isOutline = true;

  const body = new THREE.Mesh(new THREE.BoxGeometry(), [sharedMat, outlineMat]);
  body.name = 'BodyMesh';
  const head = new THREE.Mesh(new THREE.BoxGeometry(), [sharedMat, eyeMat]);
  head.name = 'HeadMesh';
  const unnamed = new THREE.Mesh(new THREE.BoxGeometry(), eyeMat);
  const propPivot = new THREE.Group();
  propPivot.name = 'prop-basis:hero-sword';
  const swordMesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'SwordBlade' }));
  propPivot.add(swordMesh);
  root.add(body, head, unnamed, propPivot);

  const info = collectCharacterInspection(root);
  assert.equal(info.meshes.length, 3);
  assert.deepEqual(info.meshes.map(m => m.label), ['BodyMesh', 'HeadMesh', 'Mesh #3']);
  assert.equal(info.materials.length, 3);
  assert.deepEqual(info.materials.map(m => m.label), ['Fur_Main', 'Fur_Main (描边)', 'Eye_Glow']);

  info.materials[0].material.visible = false;
  assert.equal(sharedMat.visible, false);
  info.meshes[0].mesh.visible = false;
  assert.equal(body.visible, false);
});

test('config uses relative ./ paths and exposes dynamic VRMA locomotion options excluding idle', () => {
  assert.ok(baseConfig.animations.idle.url.startsWith('./assets/'));
  assert.equal(baseConfig.animations.walk.url, './assets/animation/walk_liuan.vrma');
  assert.ok(baseConfig.animations.run.url.startsWith('./assets/'));
  assert.ok(baseConfig.animations.jump.url.startsWith('./assets/'));

  const keys = getConfiguredVrmaLocomotionKeys(baseConfig.animations);
  assert.equal(keys.includes('idle'), false);
  assert.equal(keys.includes('jump'), false);
  assert.ok(keys.includes('walk'));
  assert.ok(keys.includes('run'));
  assert.equal(getDefaultVrmaLocomotionStyle(baseConfig.animations), 'vrma:walk');

  // Arbitrary extra VRMA animations in config.animations appear automatically
  const extended = structuredClone(baseConfig.animations);
  extended.dash_custom = {
    label: 'VRMA 疾行',
    url: './assets/animation/dash.vrma',
    loop: true,
    fadeSeconds: 0.12,
    speedScale: 1.35,
    rootmotion: true,
  };
  const allDefs = getAllLocomotionDefinitions(extended);
  assert.equal(allDefs[0].id, 'vrma:walk');
  assert.equal(allDefs[1].id, 'vrma:run');
  assert.equal(allDefs[2].id, 'vrma:dash_custom');
  assert.equal(allDefs[2].label, 'VRMA 疾行');
  assert.ok(allDefs[2].description.includes('1.35×'));
  assert.ok(allDefs[2].description.includes('根位移驱动'));
  assert.equal(allDefs.some(d => d.id === 'default'), false);
});

test('VRMA locomotion supports multiple configured clips, speedScale, and rootmotion shielding moveSpeed', () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(80, 0.2, 80), new THREE.MeshBasicMaterial());
  floor.position.y = -0.1;
  floor.updateMatrixWorld(true);
  const world = { meshes: [floor] };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.65, 5);

  const cfg = structuredClone(baseConfig);
  cfg.animations.walk.speedScale = 1.4;
  cfg.animations.walk.rootmotion = false;
  cfg.animations.run.speedScale = 1.25;
  cfg.animations.run.rootmotion = true;
  cfg.animations.run.fadeSeconds = 0;

  const actor = new CharacterController(scene, cfg, () => {});
  actor.useDemoCharacter(createDemoCharacter);
  actor.place(new THREE.Vector3(0, 0, 0));
  actor.position.set(0, 0, 0);
  actor.grounded = true;

  const rig = actor.getVisualRoot();
  const hips = actor.getBone('hips');
  const restHipY = hips.position.y;
  const mixer = new THREE.AnimationMixer(rig);
  actor.mixer = mixer;

  // Register non-rootmotion walk clip with speedScale=1.4
  const walkClip = new THREE.AnimationClip('walk', 1.0, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 1], [0, restHipY, 0, 0, restHipY + 0.05, 0]),
  ]);
  const walkAction = actor.registerAnimationClip('walk', walkClip, cfg.animations.walk);

  // Register rootmotion run clip moving +2.0m in local Z over 1.0s (looping), with vertical bob +0.08m
  const rigScale = rig.scale.y;
  const runClip = new THREE.AnimationClip('run', 1.0, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 0.5, 1.0], [
      0, restHipY, 0,
      0, restHipY + 0.08, 1.0 / rigScale,
      0, restHipY, 2.0 / rigScale,
    ]),
  ]);
  const runAction = actor.registerAnimationClip('run', runClip, cfg.animations.run);
  assert.ok(walkAction && runAction);

  // 1. Default VRMA walk plays walkAction with configured speedScale=1.4 at default 1.1 m/s
  assert.equal(actor.locomotionStyle, 'vrma:walk');
  assert.equal(actor.isRootMotionActive, false);
  actor.joystick.set(0, -1); // Move toward -Z (camera looks toward -Z)
  actor.update(1 / 60, camera, null, world);
  assert.equal(walkAction.isRunning(), true);
  assert.ok(Math.abs(walkAction.getEffectiveTimeScale() - 1.4) < 1e-6);

  // 2. Switch to rootmotion VRMA run -> shields built-in moveSpeed completely (even when moveSpeed=0 or 9.0!)
  actor.setLocomotion('vrma:run');
  assert.equal(actor.isRootMotionActive, true);
  // Pre-align facing toward -Z (yaw = PI) so straight rootmotion distance is directly measurable
  actor.position.set(0, 0, 0);
  actor.root.rotation.y = Math.PI;
  actor.joystick.set(0, -1);

  // Test with built-in moveSpeed = 0 (must STILL move purely from root motion at 2.0 m/s * speedScale 1.25 = 2.5 m/s!)
  cfg.character.moveSpeedMetersPerSecond = 0;
  for (let i = 0; i < 120; i += 1) { // 2.0 seconds -> 2.5 full clip loops!
    actor.update(1 / 60, camera, null, world);
  }
  const distAtZeroSpeed = Math.abs(actor.position.z);
  // Expected: 2.0s * 1.25 speedScale * 2.0m/cycle = 5.0m (no snap-back across loop boundaries!)
  assert.ok(Math.abs(distAtZeroSpeed - 5.0) < 0.08, `rootmotion with moveSpeed=0 should travel ~5.0m across loops, got ${distAtZeroSpeed}`);
  // Hips XZ in local rig stays pinned at 0 (stripped from clip) so no double translation!
  assert.ok(Math.abs(hips.position.x) < 1e-5 && Math.abs(hips.position.z) < 1e-5);

  // Test with built-in moveSpeed = 9.0 -> MUST travel the EXACT same ~5.0m (built-in speed shielded!)
  actor.position.set(0, 0, 0);
  actor.root.rotation.y = Math.PI;
  cfg.character.moveSpeedMetersPerSecond = 9.0;
  for (let i = 0; i < 120; i += 1) {
    actor.update(1 / 60, camera, null, world);
  }
  const distAtHighSpeed = Math.abs(actor.position.z);
  assert.ok(Math.abs(distAtHighSpeed - 5.0) < 0.08, `rootmotion with moveSpeed=9.0 should still travel ~5.0m, got ${distAtHighSpeed}`);

  // 3. Root motion respects wall collisions
  const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.3), new THREE.MeshBasicMaterial());
  wall.position.set(0, 1.5, -1.0);
  wall.updateMatrixWorld(true);
  world.meshes.push(wall);
  actor.position.set(0, 0, 0);
  actor.root.rotation.y = Math.PI;
  for (let i = 0; i < 60; i += 1) {
    actor.update(1 / 60, camera, null, world);
  }
  assert.ok(actor.position.z > -0.95, `rootmotion should be stopped by wall at z=-1, got z=${actor.position.z}`);

  // 4. Root motion freezes cleanly during Gizmo manipulation without teleporting on release
  actor.beginManipulation();
  actor.position.set(5, 0, 5);
  for (let i = 0; i < 30; i += 1) {
    actor.update(1 / 60, camera, null, world);
  }
  assert.deepEqual(actor.position.toArray(), [5, 0, 5]);
  actor.endManipulation();
  actor.dispose();
});
