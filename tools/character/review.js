// Developer-only contact sheets. Render the same skinned VRM and material stack
// as the app, with the pose clock fixed while the camera orbits it.
import * as THREE from 'three';
import { AtmosphereController } from '../../src/atmosphere';
import { CharacterController } from '../../src/character-controller';
import { IllustratedRenderer } from '../../src/illustrated-renderer';
import { PoseController } from '../../src/pose-editor';
import { THIRD_PERSON_LAYER } from '../../src/preview-camera';
import { applyPortraitPose } from '../../src/portrait-poses';
import { MAP_LIST } from '../../src/map-catalog';
import { COMPANIONS } from '../../src/companions';

const modes = { body: '全身', head: '头部', tilt: '俯仰', face: '表情', blink: '眨眼', pose: '动作', gear: '服装', arms: '肩部', travel: '旅拍', icon: '头像' };
const query = new URLSearchParams(location.search);
const mode = Object.hasOwn(modes, query.get('view')) ? query.get('view') : 'body';
const nav = document.querySelector('nav');
const light = nav.querySelector('#light');
const model = nav.querySelector('#model');
const compact = nav.querySelector('#compact');
const companion = COMPANIONS.find(item => item.id === query.get('model')) ?? COMPANIONS[0];
for (const item of COMPANIONS) model.add(new Option(item.name, item.id));
model.value = companion.id;
compact.checked = query.get('compact') === '1';
document.title = document.querySelector('h1').textContent = companion.name + ' · 多视角检查';
const page = document.querySelector('main');
if ([...light.options].some(item => item.value === query.get('light'))) light.value = query.get('light');
model.onchange = compact.onchange = light.onchange = () => {
  query.set('model', model.value);
  query.set('compact', compact.checked ? '1' : '0');
  query.set('light', light.value);
  location.search = query;
};
for (const [id, name] of Object.entries(modes)) {
  const a = document.createElement('a');
  a.textContent = name;
  a.href = '?' + new URLSearchParams({ view: id, light: light.value, model: model.value, compact: compact.checked ? '1' : '0' });
  if (mode === id) a.setAttribute('aria-current', 'page');
  nav.insertBefore(a, light);
}

async function render() {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight();
  const sky = new THREE.HemisphereLight();
  sun.castShadow = true;
  scene.add(sun, sky);
  const atmosphere = new AtmosphereController(scene, sky, sun);
  atmosphere.applyPreset(light.value);
  atmosphere.skyDome.visible = false;
  atmosphere.studioGroup.visible = false;
  scene.background = new THREE.Color(light.value === 'night' ? 0x435171 : 0xdce5f1);
  scene.fog = null;

  const icon = mode === 'icon';
  if (icon) scene.background = null;
  const portrait = icon || ['head', 'tilt', 'face', 'blink'].includes(mode);
  const close = portrait || mode === 'gear' || mode === 'arms';
  const [w, h] = icon ? [384,384] : mode === 'blink' ? [800, 420] : close ? [800, 760] : [896, 1024];
  const camera = new THREE.PerspectiveCamera(close ? 22.5 : 30, w/h, 0.03, 95);
  camera.layers.enable(THIRD_PERSON_LAYER);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(2);
  renderer.setSize(w/2, h/2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const art = new IllustratedRenderer(renderer);
  const config = await (await fetch('/config/character.json')).json();
  const response = await fetch('/assets/models/' + companion.id + (compact.checked ? '.mobile' : '') + '.vrm');
  if (!response.ok) throw new Error('VRM ' + response.status);
  // Keep the pose comparison independent of whichever VRMA files are deployed.
  const actor = new CharacterController(scene, { ...config, animations: {} }, console.warn);
  await actor.loadFile(new File([await response.blob()], companion.name + '.vrm'), 'guide');
  const pose = new PoseController();
  actor.poseRestorer = () => pose.restore();
  actor.poseApplier = (...args) => pose.apply(...args);
  actor.place(new THREE.Vector3());
  art.surfaces.apply(actor.root);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20,20));
  ground.rotation.x = -Math.PI / 2;
  ground.updateMatrixWorld();
  const world = { meshes: [ground] };
  const tick = () => actor.update(1/60, camera, null, world);
  for (let i = 0; i < 84; ++i) tick();

  const head = actor.getRawBone('head');
  const tail = actor.getVisualRoot().getObjectByName('tail');
  const [angle, swing] = companion.tail;
  tail.rotation.y = angle;
  const rad = THREE.MathUtils.degToRad;
  function capture(yaw, pitch = 0, name = '', height = .85) {
    actor.root.updateMatrixWorld(true);
    const anchor = portrait ? head : actor.root;
    const center = new THREE.Vector3(.054, height, -.074);
    let distance = mode === 'pose' ? 4.25 : 3.67;
    if (portrait) {
      const face = mode === 'face' || mode === 'blink';
      center.set(0, face ? .004 : .082, 0);
      distance = mode === 'blink' ? .65 : face ? 1.25 : mode === 'tilt' ? 1.9 : 1.64;
      if (companion.id === 'luna' && !face) {
        center.y = .155;
        distance = 2.06;
      } else if (companion.id === 'yan' && !face) {
        center.y = .109;
        distance = 1.96;
      }
      if (icon) {
        center.y = .046;
        distance = companion.id === 'yan' ? 1.88 : 1.65;
      }
    } else if (mode === 'travel') {
      center.set(0,1.12,0);
      distance = 2.55;
    } else if (mode === 'arms') {
      center.set(0, 1.13, 0);
      distance = 1.85;
    } else if (mode === 'gear') {
      center.set(0, height, 0);
      distance = 1.6;
    }
    const pivot = anchor.localToWorld(center);
    const offset = new THREE.Vector3().setFromSphericalCoords(distance, rad(90-pitch), rad(yaw));
    offset.applyQuaternion(anchor.getWorldQuaternion(new THREE.Quaternion()));
    camera.position.copy(pivot).add(offset);
    camera.lookAt(pivot);
    camera.updateMatrixWorld();
    atmosphere.updateShadowFollow(actor.position, camera.position);
    art.render(scene, camera, pivot);
    const card = document.createElement('figure');
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    const caption = document.createElement('figcaption');
    caption.textContent = [name, yaw + '°', pitch ? (pitch > 0 ? '俯视' : '仰视') + Math.abs(pitch) + '°' : ''].filter(Boolean).join(' · ');
    card.append(canvas, caption);
    page.append(card);
  }

  if (icon) {
    capture(companion.id === 'luna' || companion.id === 'natsu' ? -20 : 20, 3);
  } else if (mode === 'tilt') {
    for (const pitch of [35, -25, 70, -55]) {
      // From below the tail fills the +120° camera. Inspect the opposite side.
      for (const yaw of [0, 55, pitch === -55 ? -120 : 120, 180]) capture(yaw, pitch);
    }
  } else if (mode === 'blink') {
    // Use the game reaction strength so the VRM's blink override is exercised.
    for (const [key, label] of [['', '待机'], ['happy','微笑'], ['angry','生气'], ['surprised','惊讶']]) {
      for (const yaw of [0, 60]) {
        for (const weight of [0, .5, .75, 1]) {
          actor.expressions.reset();
          if (key) actor.expressions.setWeight(key, .85);
          actor.expressions.setWeight('blink', weight);
          actor.expressions.update(1/60);
          capture(yaw, 0, label + ' · 眨眼 ' + weight*100 + '%');
        }
      }
    }
  } else if (mode === 'face') {
    for (const [key, label] of [['happy','微笑'], ['blink','眨眼'], ['surprised','惊讶'], ['angry','生气'], ['aa','口型']]) {
      actor.expressions.reset();
      actor.expressions.setWeight(key, key === 'happy' ? .85 : 1);
      actor.expressions.update(1/60);
      for (const yaw of [0, 45, 85, -65]) capture(yaw, 0, label);
    }
  } else if (mode === 'gear') {
    for (const [height, label] of [[1.085, '肩颈'], [.795, '衣摆'], [.245, '鞋靴']]) {
      for (const yaw of [0, 75, 180, -65]) capture(yaw, 0, label, height);
    }
  } else if (mode === 'travel') {
    for (const map of MAP_LIST) {
      applyPortraitPose(pose, map.pose);
      for (let i = 0; i < 32; ++i) tick();
      for (const yaw of [0, -65, 65, 180]) capture(yaw, 0, map.short, 1.02);
    }
  } else if (mode === 'pose' || mode === 'arms') {
    const shoulders = mode === 'arms';
    const poses = shoulders
      ? [['none','待机'], ['wave','招手'], ['cheer','欢呼'], ['arms-crossed','抱臂']]
      : [['wave','招手'], ['head-tilt','歪头'], ['cheer','欢呼'], ['none','步行']];
    for (const [id, label] of poses) {
      pose.applyPreset(id);
      if (!shoulders && id === 'none') {
        camera.position.set(0, 1, 4);
        camera.lookAt(0, 1, 0);
        camera.updateMatrixWorld();
        actor.joystick.set(0, -1);
      }
      for (let i = 0; i < 38; ++i) tick();
      for (const yaw of shoulders ? [0, -55, 180, 65] : [0, 60, 180, -90]) capture(yaw, 0, label);
    }
  } else {
    for (let yaw = 0; yaw < 360; yaw += 30) capture(yaw);
    if (mode === 'body') {
      for (const sign of [-1,1]) {
        tail.rotation.set(0, angle + swing*sign, .08*sign);
        for (const yaw of [65, -115]) capture(yaw, 15*sign, '摆尾');
      }
    }
  }
  document.body.dataset.ready = 'true';
}

render().catch(error => {
  page.textContent = String(error);
  console.error(error);
});
