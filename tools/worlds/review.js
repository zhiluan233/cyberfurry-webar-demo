// Developer-only capture board. Render previews locally without a UI, player or third-party art.
import * as THREE from 'three';
import { AtmosphereController } from '../../src/atmosphere';
import { IllustratedRenderer } from '../../src/illustrated-renderer';
import { createThemedMap, MAP_LIST } from '../../src/themed-maps';
import { createNatureScene } from '../../src/nature-scene';
import { MapCache } from '../../src/map-cache';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
const params = new URLSearchParams(location.search);
const w = params.has('large') ? 1008 : 336, h = w * 2 / 3;
renderer.setSize(w, h, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const art = new IllustratedRenderer(renderer);
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
sun.castShadow = true;
scene.add(hemi, sun);
const sky = new AtmosphereController(scene, hemi, sun);
const camera = new THREE.PerspectiveCamera(49, w / h, .03, 95);
const cache = new MapCache(1);
const angles = {
  park: [[-3, 2.1, 5.2], [0, 1.6, -5]],
  'beacon-bay': [[-.6, 1.87, -.4], [.2, 2.04, -10]],
  'aurora-peak': [[1.27, 1.65, 1], [-1, 2.9, -11]],
  'cloud-teahouse': [[-.7, 2.44, 1], [.5, 2.42, -11]],
  'windflower-isles': [[.56, 1.32, 1.4], [0, 2.01, -10]],
  'sakura-shrine': [[-3.73, 1.52, 4.72], [0, 2.2, -9.8]],
  'cyber-rooftop': [[-2.15, 1.85, 1.63], [0, 2.91, -9]],
  'forest-campsite': [[2.38, 1.28, 4], [0, .95, -1]],
  'hero-sanctuary': [[3.24, 1.94, .36], [0, 2.8, -11]],
};
for (const { id, label } of MAP_LIST) {
  const park = id === 'park';
  const map = park ? createNatureScene() : createThemedMap(id);
  const mood = map.suggestedAtmosphere || 'day';
  if (park) scene.add(map.group);
  else {
    cache.insert(id, map);
    cache.activate(id, scene, false);
  }
  sky.applyPreset(mood);
  sky.setParkSky(['park', 'sakura-shrine', 'hero-sanctuary', 'forest-campsite'].includes(id));
  if (id === 'cloud-teahouse') scene.fog.density = .023;
  art.surfaces.apply(map.group, id !== 'cyber-rooftop');
  art.surfaces.outdoor.uDaylight.value = sky.isNight ? 0 : 1;
  const [eye, aim] = angles[id];
  camera.position.set(...eye);
  const focus = new THREE.Vector3(...aim);
  camera.lookAt(focus);
  sky.updateShadowFollow(focus, camera.position, 3.5);
  if (park) map.updateEnvironment(3.5, .016, .6, .1, false);
  else map.update(3.5, id === 'windflower-isles' ? 1.72 : .016, .6, sky.isNight);
  art.render(scene, camera, focus);
  const card = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h; canvas.dataset.id = id;
  canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
  const name = document.createElement('figcaption');
  name.textContent = label;
  card.append(canvas, name);
  document.querySelector('main').append(card);
  if (park) map.group.removeFromParent();
  await new Promise(requestAnimationFrame);
}
document.body.dataset.ready = 'true';
