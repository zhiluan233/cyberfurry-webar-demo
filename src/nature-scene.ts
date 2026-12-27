import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LocomotionStyle } from './locomotion';
import { parkButterflies } from './park-butterflies';
import { createParkFoliage } from './park-scenery';

export type SurfaceType = 'grass' | 'stone' | 'wood' | 'water' | 'sand' | 'track';

export interface DemoStation {
  id: string;
  label: string;
  description: string;
  style: string;
  waypoints: THREE.Vector3[];
  behavior?: string;
  traversal?: 'ground' | 'ladder' | 'swim';
  cameraPosition: THREE.Vector3;
}

export interface BenchSpot {
  id: string;
  label: string;
  position: THREE.Vector3;
  yaw: number;
}

export interface MovableItem {
  id: string;
  label: string;
  object: THREE.Object3D;
}

export interface NatureSceneResult {
  group: THREE.Group;
  colliders: THREE.Mesh[];
  stations: DemoStation[];
  benches: BenchSpot[];
  movables: Map<string, MovableItem>;
  getSurfaceType: (position: THREE.Vector3) => SurfaceType;
  getSuggestedGait: (position: THREE.Vector3, previousY?: number) => LocomotionStyle | null;
  celebrate: (center: THREE.Vector3) => void;
  updateEnvironment: (time: number, delta: number, windStrength: number, windAngleRad: number, isNight: boolean) => void;
}

const point = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);

function ellipseRoute(x: number, z: number, rx: number, rz: number, count = 24, y = 0): THREE.Vector3[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return point(x + Math.cos(angle) * rx, z + Math.sin(angle) * rz, y);
  });
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function createProceduralTexture(
  kind: 'grass' | 'sand' | 'stone' | 'wood' | 'track',
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rand = seededRandom(kind.charCodeAt(0) * 9973 + repeatX * 31);

  if (kind === 'grass') {
    ctx.fillStyle = '#93bd70';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const shade = rand();
      ctx.fillStyle = shade > 0.65 ? '#dded863d' : shade > 0.3 ? '#55987545' : '#a9d17859';
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + rand() * 6, 1.3 + rand() * 2, -0.58 + rand() * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = '#dbc6a6';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2000; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(246,239,218,0.35)' : 'rgba(155,142,112,0.24)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#dfd5bf';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(162,124,92,0.35)';
    ctx.lineWidth = 3;
    const step = 64;
    for (let y = 0; y < size; y += step) {
      const offset = (y / step) % 2 ? step / 2 : 0;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      for (let x = offset; x < size; x += step) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + step); ctx.stroke();
      }
    }
    for (let i = 0; i < 650; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(92,112,106,0.14)';
      ctx.fillRect(rand() * size, rand() * size, 3, 3);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#af7650';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(130,85,54,0.22)' : 'rgba(182,134,94,0.15)';
      ctx.fillRect(0, y, size, 30);
      ctx.fillStyle = 'rgba(72,46,29,0.45)';
      ctx.fillRect(0, y + 30, size, 2);
    }
    for (let i = 0; i < 240; i += 1) {
      ctx.fillStyle = 'rgba(78,49,30,0.12)';
      ctx.fillRect(0, rand() * size, size, 1.5);
    }
  } else if (kind === 'track') {
    ctx.fillStyle = '#58a4b3';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(196,222,230,0.22)' : 'rgba(54,82,94,0.24)';
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

// Staggered limestone slabs with thin, chipped bevels and translucent mineral washes.
function createPlazaTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rand = seededRandom(9599);
  const grain = seededRandom(415);
  ctx.fillStyle = '#a59f92';
  ctx.fillRect(0, 0, 1024, 1024);
  const tiles = ['#e8dfcc', '#dad4c1', '#e6dbca', '#e3dace', '#ddd8ca'];
  for (let row = 0; row < 18; row++) {
    let x = -rand() * 90;
    while (x < 1024) {
      const y = row * 58;
      const w = Math.round(78 + rand() * 62);
      const chip = 1 + rand() ** 2 * 6;
      ctx.fillStyle = '#c9beab';
      ctx.fillRect(x, y, w - 1, 57);
      ctx.beginPath();
      ctx.moveTo(x + chip, y + 1);
      ctx.lineTo(x + w - 4, y + 1);
      ctx.lineTo(x + w - 2, y + 3);
      ctx.lineTo(x + w - 2, y + 55 - chip);
      ctx.lineTo(x + w - 2 - chip, y + 55);
      ctx.lineTo(x + 3, y + 55);
      ctx.lineTo(x + 1, y + 53);
      ctx.lineTo(x + 1, y + chip);
      ctx.closePath();
      ctx.fillStyle = tiles[Math.floor(rand() * tiles.length)];
      ctx.fill();
      // Keep the mineral bands inside individual slabs, leaving the grout clear.
      ctx.save();
      ctx.clip();
      const origin = y + grain() * 58;
      const slope = (grain() - 0.5) * 0.76;
      const phase = grain() * 6;
      for (let i = 0; i < 4; i++) {
        const offset = i * 2 + grain() * 5;
        ctx.beginPath();
        for (let j = 0; j <= 9; j++) {
          const along = w * j / 9;
          const across = origin + slope * (along - w * 0.5) + Math.sin(phase + j * 0.87) * 3;
          ctx.lineTo(x + along, across + offset + grain() * 2.5);
        }
        ctx.strokeStyle = ['#bb947714', '#fffaee3d', '#907f731a', '#fff6dc29'][i];
        ctx.lineWidth = [8, 2, 1, 4][i];
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#fff7de9c';
      ctx.fillRect(x + chip, y + 1, w - chip - 5, 1.5);
      ctx.fillRect(x + w - 3, y + 4, 1, 51 - chip);
      x += w;
    }
  }
  for (let i = 0; i < 7200; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const w = 0.6 + rand() ** 5 * 16;
    ctx.fillStyle = i % 3 ? '#fff9e131' : '#956f5627';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 1.3, y - w * 0.42);
    ctx.lineTo(x + w, y + 1.4);
    ctx.lineTo(x - w, y + w * rand());
    ctx.fill();
  }
  ctx.translate(512, 512);
  const ring = (radius: number, width: number, color: string) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ring(496, 32, '#9eaa9ba8');
  ring(480, 3, '#d3b681');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createWaterMaterial(): { material: THREE.Material; uniforms: { uTime: { value: number }; uNight: { value: number } } | null } {
  if (typeof document === 'undefined') {
    return {
      material: new THREE.MeshStandardMaterial({ color: 0x5eb6bf, roughness: 0.2, metalness: 0.08, transparent: true, opacity: 0.66, depthWrite: false }),
      uniforms: null,
    };
  }
  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 5.0 + uTime * 2.1) * cos(pos.y * 5.0 - uTime * 1.7) * 0.015;
        pos.z += wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uNight;
      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float dist = length(centered);
        float ripple1 = sin(dist * 18.0 - uTime * 3.0) * 0.5 + 0.5;
        float ripple2 = sin((centered.x * 9.0 + centered.y * 7.0) + uTime * 2.2) * 0.5 + 0.5;
        float caustic = smoothstep(0.68, 0.98, ripple1 * 0.55 + ripple2 * 0.45);
        vec3 dayShallow = vec3(0.37, 0.76, 0.80);
        vec3 dayDeep = vec3(0.20, 0.54, 0.64);
        vec3 nightShallow = vec3(0.14, 0.34, 0.46);
        vec3 nightDeep = vec3(0.06, 0.16, 0.28);
        vec3 base = mix(mix(dayDeep, dayShallow, smoothstep(0.2, 0.95, dist)), mix(nightDeep, nightShallow, smoothstep(0.2, 0.95, dist)), uNight);
        vec3 foam = mix(vec3(0.84, 0.97, 0.98), vec3(0.45, 0.82, 0.92), uNight);
        float rim = smoothstep(0.86, 0.99, dist);
        vec3 color = mix(base, foam, caustic * 0.28 + rim * 0.38);
        float alpha = mix(0.64, 0.80, rim);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
  return { material, uniforms };
}

/** A continuous, metre-scale park. Only solid surfaces enter the collision world. */
// Group repeated, fixed station parts by material and area. Keep the original
// colliders and movable groups intact so a step or railing remains individually hittable.
function batchStationParts(group: THREE.Group) {
  const cells = new Map<string, THREE.Mesh[]>();
  for (const mesh of group.children) {
    if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh || mesh.userData.movableId) continue;
    if (!(mesh.material instanceof THREE.MeshStandardMaterial) || mesh.material.transparent) continue;
    if (!(mesh.geometry instanceof THREE.BoxGeometry || mesh.geometry instanceof THREE.CylinderGeometry)) continue;
    const x = Math.round(mesh.position.x / 10);
    const z = Math.round(mesh.position.z / 10);
    const key = [x, z, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow].join('/');
    const list = cells.get(key) ?? [];
    list.push(mesh);
    cells.set(key, list);
  }
  for (const parts of cells.values()) {
    if (parts.length < 2) continue;
    const geometry = mergeGeometries(parts.map(part => {
      part.updateMatrix();
      return part.geometry.clone().applyMatrix4(part.matrix);
    }));
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, parts[0].material);
    combined.castShadow = parts[0].castShadow;
    combined.receiveShadow = parts[0].receiveShadow;
    combined.name = 'Station fittings';
    group.add(combined);
    for (const part of parts) {
      if (part.userData.isEnvironmentCollider) part.visible = false;
      else part.removeFromParent();
    }
  }
}

export function createNatureScene(): NatureSceneResult {
  const group = new THREE.Group();
  group.name = 'Locomotion garden · 运动实验公园';
  const colliders: THREE.Mesh[] = [];
  const stations: DemoStation[] = [];
  const benches: BenchSpot[] = [];
  const movables = new Map<string, MovableItem>();
  let movableSeq = 1;
  const registerMovable = (object: THREE.Object3D, label: string): void => {
    const id = `map-item-${movableSeq++}`;
    object.traverse(child => {
      if (child instanceof THREE.Mesh) child.userData.movableId = id;
    });
    movables.set(id, { id, label, object });
  };

  const grassTex = createProceduralTexture('grass', 18, 18);
  const sandTex = createProceduralTexture('sand', 8, 8);
  const stoneTex = createProceduralTexture('stone', 5, 5);
  const woodTex = createProceduralTexture('wood', 2, 2);
  const trackTex = createProceduralTexture('track', 6, 6);

  const material = (color: number, roughness = 0.92, map: THREE.Texture | null = null) =>
    new THREE.MeshStandardMaterial(map ? { color: 0xffffff, map, roughness } : { color, roughness });

  const grass = material(0x709974, 0.95, grassTex);
  const darkGrass = material(0x527e60, 0.93);
  const sand = material(0xcec7ac, 0.94, sandTex);
  const stone = material(0xd9bf9c, 0.86);
  const paleStone = material(0xd3d9cd, 0.84, stoneTex);
  const hedge = material(0x528667, 0.94);
  const wood = material(0xa6744f, 0.84, woodTex);
  const darkWood = material(0x965f3f, 0.88);
  const metal = material(0x315a65, 0.45);
  const white = material(0xe5eee3, 0.72);
  const coral = material(0xff8857, 0.75);
  const mint = material(0x63ceaf, 0.72);
  const trackMaterial = material(0x6b8e9d, 0.88, trackTex);

  const add = <T extends THREE.Mesh>(mesh: T, solid = false): T => {
    mesh.castShadow = solid;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (solid) {
      mesh.userData.isEnvironmentCollider = true;
      colliders.push(mesh);
    }
    return mesh;
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, solid = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    return add(mesh, solid);
  };
  const disk = (x: number, z: number, radius: number, mat: THREE.Material, y = 0.012) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    return add(mesh);
  };
  const paths: { left: number; right: number; near: number; far: number }[] = [];
  const path = (x: number, z: number, w: number, d: number) => {
    paths.push({ left: x - w / 2, right: x + w / 2, near: z - d / 2, far: z + d / 2 });
  };
  const panel = (x: number, z: number, w: number, d: number, mat: THREE.Material, y = .009) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    add(mesh);
  };
  const line = (points: THREE.Vector3[], color: number, radius = 0.018) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, points.length * 4), radius, 4, false), material(color));
    add(mesh);
  };
  const pole = (x: number, z: number, height: number, radius: number, mat: THREE.Material, y = 0, solid = true) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 8), mat);
    mesh.position.set(x, y + height / 2, z);
    return add(mesh, solid);
  };
  const sign = (x: number, z: number, title: string, subtitle: string, brass = '#eac48d') => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const finish = ctx.createLinearGradient(0, 0, 0, 256);
    finish.addColorStop(0, '#9b7455');
    finish.addColorStop(0.18, '#785343');
    finish.addColorStop(1, '#493938');
    ctx.fillStyle = finish;
    ctx.fillRect(0, 0, 768, 256);
    const grain = seededRandom(Math.round(100 * x + z));
    for (let i = 0; i < 130; i++) {
      const px = grain() * 880 - 160;
      const py = grain() * 256;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 100, py + grain() * 15 - 7, px + 70 + grain() * 360, py + grain() * 5);
      ctx.strokeStyle = i % 3 ? '#2b1b241c' : '#ffdc9f22';
      ctx.lineWidth = 0.6 + grain() * 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffc985';
    ctx.fillRect(0, 0, 768, 5);
    ctx.fillStyle = '#392728';
    ctx.fillRect(0, 246, 768, 10);
    ctx.strokeStyle = brass;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(18, 20, 732, 210);
    ctx.fillStyle = brass;
    ctx.fillRect(258, 141, 252, 2.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6dc';
    ctx.font = 'bold 63px "Microsoft YaHei", sans-serif';
    ctx.fillText(title, 384, 110, 660);
    ctx.fillStyle = '#ffe3b8';
    ctx.font = 'bold 35px "Microsoft YaHei", sans-serif';
    ctx.fillText(subtitle, 384, 196, 660);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    // Box faces have independent, correctly oriented UVs. Only the two broad
    // faces show lettering. The edges sample an unlettered strip of the finish.
    const panel = new THREE.BoxGeometry(1.38, 0.46, 0.055);
    const { normal, uv } = panel.attributes;
    for (let i = 0; i < uv.count; i++) {
      if (normal.getZ(i) === 0) uv.setXY(i, 0.041 + uv.getX(i) * 0.018, uv.getY(i));
    }
    const board = new THREE.Mesh(panel, new THREE.MeshStandardMaterial({
      map: texture, roughness: 0.88, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.18,
    }));
    board.castShadow = board.receiveShadow = true;
    const marker = new THREE.Group();
    marker.position.set(x, 0, z);
    marker.rotation.y = Math.atan2(-x, -z);
    board.position.y = 1.05;
    marker.add(board, pole(0, 0, 0.82, 0.032, metal));
    group.add(marker);
    registerMovable(marker, title);
  };
  let benchIndex = 0;
  const bench = (x: number, z: number, yaw = 0, label?: string) => {
    benchIndex += 1;
    const benchGroup = new THREE.Group();
    const pieces = [
      [0, 0.44, 0, 1.65, 0.12, 0.52, wood],
      [0, 0.8, -0.23, 1.65, 0.43, 0.09, wood],
      [-0.58, 0.2, 0, 0.09, 0.4, 0.42, metal],
      [0.58, 0.2, 0, 0.09, 0.4, 0.42, metal],
    ] as const;
    for (const [px, py, pz, w, h, d, mat] of pieces) {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      piece.position.set(px, py, pz);
      piece.castShadow = true;
      piece.receiveShadow = true;
      piece.userData.isEnvironmentCollider = true;
      piece.userData.benchId = `bench-${benchIndex}`;
      colliders.push(piece);
      benchGroup.add(piece);
    }
    benchGroup.position.set(x, 0, z);
    benchGroup.rotation.y = yaw;
    group.add(benchGroup);
    registerMovable(benchGroup, label ?? `公园长椅 ${benchIndex}`);
    benches.push({
      id: `bench-${benchIndex}`,
      label: label ?? `公园长椅 ${benchIndex}`,
      position: new THREE.Vector3(x + Math.sin(yaw) * 0.24, 0.5, z + Math.cos(yaw) * 0.24),
      yaw,
    });
  };
  const gardenRand = seededRandom(4612);
  const foliage = createParkFoliage(seededRandom(9802));
  const planter = (x: number, z: number, w: number, d: number, height = 0.65) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), paleStone);
    base.position.set(0, height / 2, 0);
    base.castShadow = true; base.receiveShadow = true;
    base.userData.isEnvironmentCollider = true;
    colliders.push(base);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.09, d + 0.06), wood);
    rim.position.y = height;
    const flowers = foliage.flowerBed(w, d);
    flowers.position.y = height;
    pGroup.add(base, rim, flowers);
    group.add(pGroup);
    registerMovable(pGroup, '公园花箱');
  };
  const station = (entry: DemoStation) => stations.push(entry);

  // Flat continuous ground avoids decorative terrain lifting or trapping the character.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), grass);
  ground.rotation.x = -Math.PI / 2;
  ground.name = 'Continuous park ground · y=0';
  add(ground, true);
  // Leave the maze paving (-17.5 to -6.3) clear of the north path.
  path(0, -18, 5.4, 1);
  path(0, 6.1, 5.4, 24.8);
  path(0, 0, 37, 4.5);
  path(8.5, -4.6, 13, 2.4);
  path(-9, 9.4, 13, 2.1);
  path(7.6, 7, 16.2, 2.1);
  disk(0, 0, 4.4, material(0xf4e3c7, 0.94, createPlazaTexture()));
  sign(-3.8, 4.5, '运动实验公园', 'LOCOMOTION GARDEN · 中央广场');
  bench(-4.3, 1.7, Math.PI / 2, '广场西长椅');
  bench(4.3, 1.7, -Math.PI / 2, '广场东长椅');
  station({ id: 'garden-walk', label: '漫步 · 中央广场', description: '平坦步道观察脚掌落地、膝盖缓冲和手臂反向摆动。', style: 'walk', waypoints: [point(-2.7, 3), point(-2.7, -2.7), point(2.7, -2.7), point(2.7, 3)], cameraPosition: point(8, 11, 7) });
  station({ id: 'garden-march', label: '行进 · 仪仗步道', description: '高抬膝与屈肘摆臂，沿广场南侧整齐行进。', style: 'march', waypoints: [point(-3, 5.8), point(3, 5.8), point(3, 3)], cameraPosition: point(7, 11, 5) });
  station({ id: 'garden-dance', label: '舞步 · 广场舞台', description: '低重心侧移、交替点步与手臂节奏，观察全身协调。', style: 'dance', waypoints: ellipseRoute(0, 0, 1.8, 1.8), cameraPosition: point(6, 8, 4) });
  station({ id: 'garden-hero', label: '勇者大步 · 出征广场', description: '挺胸昂首、右手戒备，气势十足地阔步前行。', style: 'hero-stride', waypoints: [point(-3, 2.2), point(3, 2.2)], cameraPosition: point(6, 7, 4.5) });
  station({ id: 'garden-skip', label: '雀跃蹦跳 · 活力步道', description: '欢快轻盈的蹦跳步态，元气满满。', style: 'skip', waypoints: [point(-2.8, -2.2), point(2.8, -2.2)], cameraPosition: point(6, 4, 4.5) });
  station({ id: 'garden-catwalk', label: '优雅猫步 · T 台秀', description: '骨盆画八字摇曳、肩颈稳健的优雅猫步。', style: 'catwalk', waypoints: [point(0, 3.6), point(0, -3.6)], cameraPosition: point(5.5, 2, 4.2) });
  station({ id: 'garden-drowsy', label: '梦游步 · 迷糊散步', description: '慢悠悠点头垂肩的瞌睡碎步。', style: 'drowsy', waypoints: [point(-2.4, 0), point(2.4, 0)], cameraPosition: point(5.5, 6, 4) });
  station({ id: 'garden-float', label: '轻盈小碎步 · 天使滑步', description: '双臂舒展微扬、轻盈飘逸的小碎步。', style: 'float-gliding', waypoints: ellipseRoute(0, 0, 2.1, 2.1, 16), cameraPosition: point(6, 8, 4.5) });
  station({ id: 'garden-swagger', label: '摇摆步 · 整活气场', description: '肩部律动与俏皮晃头的整活步态。', style: 'swagger', waypoints: [point(2.8, 2.5), point(-2.8, -2.5)], cameraPosition: point(6, 8, 4.5) });

  // Two-lane oval: painted markings never obstruct movement.
  const trackShape = new THREE.Shape();
  trackShape.absellipse(-11, 0, 5.2, 8.3, 0, Math.PI * 2, false, 0);
  const trackHole = new THREE.Path();
  trackHole.absellipse(-11, 0, 3.2, 6.3, 0, Math.PI * 2, true, 0);
  trackShape.holes.push(trackHole);
  const track = new THREE.Mesh(new THREE.ShapeGeometry(trackShape, 96), trackMaterial);
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.016;
  add(track);
  for (const [rx, rz] of [[3.35, 6.45], [4.2, 7.3], [5.05, 8.15]]) {
    line(ellipseRoute(-11, 0, rx, rz, 80, 0.037), 0xd1e4dd, 0.02);
  }
  panel(-15.15, 0, 1.8, 0.12, white, .04);
  panel(-15.15, 0.28, 1.8, 0.12, white, .04);
  for (let i = 0; i < 5; i += 1) pole(-11, -3 + i * 1.5, 0.36, 0.08, coral, 0, false);
  sign(-16.8, -6.9, '01 / 环形跑道', 'RUN · SPRINT · 步频与腾空');
  bench(-17.8, 1.7, Math.PI / 2, '跑道休息椅');
  station({ id: 'track-run', label: '跑步 · 林间跑道', description: '完整椭圆赛道，观察前倾、屈肘、后蹬与腾空。', style: 'run', waypoints: ellipseRoute(-11, 0, 4.2, 7.3), cameraPosition: point(-20, 11, 10) });
  station({ id: 'track-sprint', label: '冲刺 · 外圈加速', description: '大幅摆臂、高抬腿与更长腾空阶段。', style: 'sprint', waypoints: ellipseRoute(-11, 0, 4.7, 7.8), cameraPosition: point(-21, 4, 7) });

  // A direct line crosses the three walls, while alternating gaps form a valid navigation path.
  panel(0, -11.9, 8.8, 11.2, paleStone);
  const sideTrim = foliage.hedgeTrim(10.7, 0.76, 0.22);
  for (const side of [-1, 1]) {
    box(4.45 * side, 0.38, -11.8, 0.22, 0.76, 10.7, hedge);
    const trim = sideTrim.clone();
    trim.rotation.y = Math.PI / 2;
    trim.position.set(4.45 * side, 0, -11.8);
    group.add(trim);
  }
  const wallTrim = foliage.hedgeTrim(5.1, 1.4, 0.45);
  for (let i = 0; i < 3; i += 1) {
    const x = i % 2 ? 1 : -1;
    const z = -8.7 - i * 3;
    const wallGroup = new THREE.Group();
    wallGroup.position.set(x, 0, z);
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.4, 0.45), hedge);
    wMesh.position.y = 0.7; wMesh.castShadow = true; wMesh.receiveShadow = true;
    wMesh.userData.isEnvironmentCollider = true;
    colliders.push(wMesh);
    wallGroup.add(wMesh, wallTrim.clone());
    group.add(wallGroup);
    registerMovable(wallGroup, `迷宫墙 ${i + 1}`);
    disk(i % 2 ? -3.1 : 3.1, z, 0.35, coral, 0.025);
  }
  disk(0, -6.7, 0.5, mint, 0.027);
  disk(0, -16.5, 0.5, coral, 0.027);
  sign(5.65, -7.6, '02 / 寻路花园', 'NAVIGATION · 直线与绕障对比');
  station({ id: 'navigation-maze', label: '绕障 · 寻路迷宫', description: '起终点直线穿过三道墙。切换寻路/移动模式对比自动绕障与直线受阻。', style: 'walk', waypoints: [point(0, -6.7), point(0, -16.5)], cameraPosition: point(12, -4, 12) });

  // Real stair colliders have exactly 20 cm rises; their painted nosings are decorative.
  path(10, -9.1, 4.8, 10.4);
  for (let i = 0; i < 8; i += 1) {
    const height = (i + 1) * 0.2;
    const z = -6.25 - i * 0.5;
    box(10, height / 2, z, 3.2, height, 0.5, i % 2 ? paleStone : stone).name = `Stair ${i + 1} · rise 0.20m`;
    box(10, height + 0.006, z + 0.19, 3.18, 0.012, 0.055, white, false);
  }
  box(10, 0.8, -11.35, 3.2, 1.6, 2.7, paleStone);
  for (const x of [8.26, 11.74]) {
    for (let i = 0; i < 5; i += 1) pole(x, -6.2 - i * 1.25, 0.75, 0.045, metal, Math.min(1.6, 0.2 + i * 0.5));
    const rail = box(x, 1.57, -8.05, 0.07, 0.07, 4.25, metal, false);
    rail.rotation.x = Math.atan2(1.4, 3.5);
  }
  sign(12.8, -5.7, '03 / 台阶观景台', 'STAIRS · 20 cm 真实台阶');
  const upStairs = [point(10, -5.3), ...Array.from({ length: 8 }, (_, i) => point(10, -6.25 - i * 0.5, (i + 1) * 0.2)), point(10, -11.4, 1.6)];
  station({ id: 'stairs-ascent', label: '上楼梯 · 观景台', description: '逐级登上 20 cm 实体台阶，强调抬膝、脚尖净空与髋部重心转移。', style: 'stairs-up', waypoints: upStairs, cameraPosition: point(16, -2, 6) });
  station({ id: 'stairs-descent', label: '下楼梯 · 缓冲落脚', description: '从平台逐级下行，用弯膝与踝部缓冲控制落脚。', style: 'stairs-down', waypoints: [...upStairs].reverse().map(p => p.clone()), cameraPosition: point(16, -2, 6) });

  // Ladder routes explicitly include vertical travel instead of treating the platform as ground.
  box(15.1, 2.28, -14, 3.5, 0.24, 3.8, wood);
  for (const x of [13.55, 16.65]) for (const z of [-15.65, -12.35]) pole(x, z, 2.3, 0.1, darkWood);
  for (const x of [14.55, 15.65]) pole(x, -11.98, 3.05, 0.045, metal);
  for (let i = 0; i < 10; i += 1) box(15.1, 0.17 + i * 0.25, -11.98, 1.12, 0.055, 0.065, wood);
  for (const x of [13.45, 16.75]) {
    box(x, 2.9, -14, 0.06, 0.06, 3.8, metal);
    pole(x, -15.85, 0.65, 0.04, metal, 2.4);
    pole(x, -12.15, 0.65, 0.04, metal, 2.4);
  }
  box(15.1, 2.9, -15.85, 3.24, 0.06, 0.06, metal);
  sign(17.9, -10.5, '04 / 攀爬瞭望台', 'LADDER · 交替抓握与蹬梯');
  station({ id: 'ladder-lookout', label: '爬梯 · 瞭望台', description: '交替抓握梯级并抬膝蹬梯，垂直登上 2.4 m 平台后原路下降。', style: 'ladder', traversal: 'ladder', waypoints: [point(15.1, -10.85), point(15.1, -11.65), point(15.1, -11.65, 2.4), point(15.1, -13.1, 2.4), point(15.1, -11.65, 2.4), point(15.1, -11.65)], cameraPosition: point(20, -6, 6) });

  // Covered passages have real roofs: a standing capsule cannot walk straight through.
  for (const x of [-0.92, 1.32]) box(x, 0.48, 11.2, 0.18, 0.96, 4.8, stone);
  box(0.2, 1.08, 11.2, 2.42, 0.24, 4.8, wood).name = 'Crawl tunnel roof · clearance 0.96m';
  for (let i = 0; i < 6; i += 1) box(0.2, 1.21, 9.05 + i * 0.85, 2.45, 0.04, 0.06, darkWood, false);
  line([point(0.2, 8, 0.026), point(0.2, 14.6, 0.026)], 0xe0d3a0, 0.045);
  path(4.3, 10.9, 2.6, 7.3);
  for (const z of [9, 10.9, 12.8]) {
    box(3.25, 0.725, z, 0.16, 1.45, 0.24, metal);
    box(5.35, 0.725, z, 0.16, 1.45, 0.24, metal);
    box(4.3, 1.53, z, 2.25, 0.16, 0.36, mint).name = 'Crouch arch · clearance 1.45m';
  }
  sign(-2.2, 8.1, '05 / 低姿态通道', 'CRAWL · CROUCH · 实体限高');
  station({ id: 'crawl-tunnel', label: '爬行 · 低矮隧道', description: '0.96 m 净高通道，前臂支撑、屈膝推进与对侧手脚交替。', style: 'crawl', waypoints: [point(0.2, 7.8), point(0.2, 14.6)], cameraPosition: point(-6, 16, 4) });
  station({ id: 'crouch-arches', label: '蹲行 · 三重矮门', description: '穿过 1.45 m 净高拱门，保持屈膝低重心与小步幅。', style: 'crouch', waypoints: [point(4.3, 7.6), point(4.3, 14.4)], cameraPosition: point(9, 17, 4.7) });

  // Quiet garden with cover, tiptoe markings and a recovery path.
  path(11.5, 2.5, 10.6, 6.3);
  for (const z of [1.5, 3.5]) {
    planter(9.1, z, 1.25, 1.4, 0.8);
    planter(13, z, 1.35, 1.4, 1.05);
  }
  for (let i = 0; i < 9; i += 1) disk(6.5 + i * 0.65, -0.15, 0.13, mint, 0.027);
  bench(15.6, -2.1, 0, '静谧花园东椅');
  bench(8.7, -2.1, 0, '静谧花园西椅');
  sign(17.4, 5.7, '06 / 静谧花园', 'SNEAK · TIPTOE · RECOVERY');
  station({ id: 'sneak-cover', label: '潜行 · 花箱掩体', description: '在高低花箱之间保持弯膝、内收手臂与轻柔落脚。', style: 'sneak', waypoints: [point(7, -0.1), point(7, 5), point(11, 5), point(11, -0.1), point(15.2, -0.1), point(15.2, 5)], cameraPosition: point(20, 10, 7) });
  station({ id: 'tiptoe-path', label: '踮脚 · 静音步道', description: '前脚掌着地、脚跟抬起，观察踝关节与微屈膝。', style: 'tiptoe', waypoints: [point(6.5, -0.15), point(11.7, -0.15)], cameraPosition: point(15, 6, 4) });
  station({ id: 'recovery-walk', label: '跛行 · 康复步道', description: '一侧短支撑、另一侧补偿步幅，配合上身轻微侧倾。', style: 'limping', waypoints: [point(6, -4.5), point(16.5, -4.5)], cameraPosition: point(14, 2, 4.5) });

  // Water is transparent animated decoration; the continuous ground is the real pond bottom.
  const pondBed = disk(12.1, 12.1, 1, material(0x5e978e), 0.018);
  pondBed.scale.set(4.5, 3.3, 1);
  const { material: waterMaterial, uniforms: waterUniforms } = createWaterMaterial();
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.set(12.1, 0.36, 12.1);
  water.scale.set(4.5, 3.3, 1);
  water.name = 'Shallow swimming pond · water 0.36m / bed 0m';
  group.add(water);
  line(ellipseRoute(12.1, 12.1, 4.58, 3.38, 72, 0.045), 0xa5b6a4, 0.08);
  for (let i = 0; i < 10; i += 1) {
    const angle = i / 10 * Math.PI;
    const x = 12.1 + Math.cos(angle) * 4.6;
    const z = 12.1 + Math.sin(angle) * 3.5;
    for (let j = 0; j < 3; j += 1) pole(x + j * 0.13, z, 0.55 + (j % 2) * 0.2, 0.018, darkGrass, 0, false);
  }
  for (let i = 0; i < 3; i += 1) {
    const lily = disk(9.2 + i * 2.1, 13.8 + i % 2 * 0.2, 0.27, darkGrass, 0.374);
    lily.scale.y = 0.7;
  }
  sign(17.7, 8.6, '07 / 浅水湿地', 'SWIM · WADE · 水中姿态');
  station({ id: 'pond-swim', label: '游泳 · 浅水湿地', description: '水平身体姿态、轮流划臂与屈膝打水；水面为动态水波材质。', style: 'swim', traversal: 'swim', waypoints: ellipseRoute(12.1, 12.1, 2.9, 1.7, 24, 0.12), cameraPosition: point(20, 20, 7) });
  station({ id: 'pond-wade', label: '涉水 · 湿地岸线', description: '高抬膝跨过水面，前伸手臂维持平衡，脚落在真实池底。', style: 'wade', waypoints: [point(9.5, 11.3), point(14.9, 11.3), point(14.9, 12.6), point(9.5, 12.6)], cameraPosition: point(19, 18, 5) });

  // The 0.76 m balance beam accommodates a default capsule and has 0.20 m approach steps.
  path(-10.4, 11.3, 11.3, 2.6);
  box(-10.4, 0.3, 11.3, 5.6, 0.6, 0.76, wood);
  for (const side of [-1, 1]) {
    box(-10.4 + side * 3.2, 0.2, 11.3, 0.8, 0.4, 0.9, wood);
    box(-10.4 + side * 4, 0.1, 11.3, 0.8, 0.2, 1.1, wood);
  }
  line([point(-13.15, 11.3, 0.61), point(-7.65, 11.3, 0.61)], 0xe7dba9, 0.022);
  const balanceRoute = [point(-15.4, 11.3), point(-14.4, 11.3, 0.2), point(-13.6, 11.3, 0.4), point(-12.8, 11.3, 0.6), point(-8, 11.3, 0.6), point(-7.2, 11.3, 0.4), point(-6.4, 11.3, 0.2), point(-5.4, 11.3)];
  const hopRoute = Array.from({ length: 8 }, (_, i) => point(-15.4 + i * 1.25, 15.1 + i % 2 * 0.6, 0.16));
  for (const p of hopRoute) {
    const steppingStone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.16, 8), stone);
    steppingStone.position.set(p.x, 0.08, p.z);
    add(steppingStone, true);
    disk(p.x, p.z, 0.16, white, 0.167);
  }
  sign(-16.9, 9.5, '08 / 平衡与跳石', 'BALANCE · HOP · 重心控制');
  station({ id: 'balance-bridge', label: '平衡 · 独木桥', description: '双臂展开、踝部修正与短步支撑，沿 0.76 m 宽实体桥前进。', style: 'balance', waypoints: balanceRoute, cameraPosition: point(-17, 18, 5) });
  station({ id: 'hop-stones', label: '跳步 · 溪畔跳石', description: '交替压低重心、蹬地与弯膝落地，沿八块低矮跳石前进。', style: 'hop', waypoints: [point(-16.7, 15.1), ...hopRoute, point(-5.5, 15.7)], cameraPosition: point(-12, 21, 5) });

  // Flat court supports lateral movement and skating, with cones outside its travel lines.
  panel(-13, -13.5, 8.8, 6.1, material(0xadc3bd));
  for (let i = 0; i < 5; i += 1) panel(-13, -15.4 + i, 7.8, 0.035, white, .025);
  line(ellipseRoute(-13, -13.5, 3.45, 2.15, 48, 0.03), 0x759f94, 0.03);
  for (const x of [-17.2, -8.8]) for (const z of [-16.5, -10.5]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 8), coral);
    cone.position.set(x, 0.225, z);
    add(cone, true);
    registerMovable(cone, '练习场雪糕筒');
  }
  sign(-17.8, -9, '09 / 多向步态练习场', 'STRAFE · BACKWARD · SKATE');
  station({ id: 'court-backward', label: '倒退 · 多向练习场', description: '身体保持反向朝向，短步后撤并通过脚踝完成触地。', style: 'backward', waypoints: [point(-16, -15.4), point(-10, -15.4)], cameraPosition: point(-13, -7, 4.5) });
  station({ id: 'court-strafe-left', label: '左侧移 · 多向练习场', description: '面向侧方的并步移动，膝盖弯曲并保持躯干稳定。', style: 'strafe-left', waypoints: [point(-16, -13.4), point(-10, -13.4)], cameraPosition: point(-13, -7, 4.5) });
  station({ id: 'court-strafe-right', label: '右侧移 · 多向练习场', description: '镜像侧移节奏，观察领步腿与跟随腿的不同落脚阶段。', style: 'strafe-right', waypoints: [point(-10, -12.4), point(-16, -12.4)], cameraPosition: point(-13, -7, 4.5) });
  station({ id: 'court-skate', label: '滑行 · 椭圆练习场', description: '交替向外蹬腿、屈膝滑行与上身侧向重心转移。', style: 'skate', waypoints: ellipseRoute(-13, -13.5, 3.45, 2.15), cameraPosition: point(-20, -6, 7) });

  // Behavior stations
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) disk(x, z, 0.14, coral, 0.03);
  sign(4.2, 4.8, '10 / 行为互动广场', '15 种行为 · 移动相机 / 双击目标');
  station({ id: 'behavior-manual', label: '手动 · 自由探索', description: '使用方向键或屏幕摇杆移动角色；拖动场景调整视角，也可开启 Gizmo 放置角色。', style: 'walk', behavior: 'manual', waypoints: [point(0, 0)], cameraPosition: point(6, 8, 6) });
  station({ id: 'behavior-follow-player', label: '跟随玩家 · 互动广场', description: '角色靠近当前相机后保持距离。移动相机可观察持续跟随；寻路模式会绕开障碍。', style: 'walk', behavior: 'follow-player', waypoints: [point(0, -1)], cameraPosition: point(0, 3.5, 4) });
  station({ id: 'behavior-follow-cursor', label: '跟随目标 · 追踪练习', description: '先跟随广场目标，双击地面重新设置目标点，观察角色即时改变目的地。', style: 'walk', behavior: 'follow-cursor', waypoints: [point(-2.5, 2.5), point(2.5, -2.5)], cameraPosition: point(7, 9, 6) });
  station({ id: 'behavior-go-to', label: '指定目标 · 迷宫终点', description: '记住迷宫另一端的目标，抵达后停下。切换寻路/移动模式观察绕障或直线受阻。', style: 'walk', behavior: 'go-to', waypoints: [point(0, -6.7), point(0, -16.5)], cameraPosition: point(12, -4, 12) });
  station({ id: 'behavior-random-patrol', label: '随机巡逻 · 广场巡视', description: '在广场周围随机选取目的地，抵达后短暂停留，再继续巡视；遇障时自动寻路。', style: 'walk', behavior: 'random-patrol', waypoints: [point(0, 0)], cameraPosition: point(8, 10, 8) });
  station({ id: 'behavior-patrol', label: '四点巡逻 · 广场巡线', description: '以广场中央为基点，依次巡视四个珊瑚色标记，抵达路点后停留观察。', style: 'walk', behavior: 'patrol-route', waypoints: [point(0, 0)], cameraPosition: point(8, 10, 8) });
  station({ id: 'behavior-wander', label: '漫步探索 · 林荫步道', description: '保持大致朝向并随机改变方向，交替行走和休息，离出发点过远时返回。', style: 'walk', behavior: 'wander', waypoints: [point(0, 0)], cameraPosition: point(8, 10, 8) });
  station({ id: 'behavior-orbit', label: '环绕目标 · 广场圆环', description: '围绕广场中心持续巡回，可配合不同步态观察连续转弯。', style: 'walk', behavior: 'orbit', waypoints: [point(2.4, 0), point(0, 0)], cameraPosition: point(8, 10, 8) });
  station({ id: 'behavior-figure-eight', label: '八字巡游 · 交叉路线', description: '以广场中心为交点，沿八字路线连续改变方向，展示平滑转弯。', style: 'walk', behavior: 'figure-eight', waypoints: [point(0, 0), point(0, 0)], cameraPosition: point(8, 10, 8) });
  station({ id: 'behavior-flee', label: '保持距离 · 接近退避', description: '相机初始位于警戒距离内，角色主动退至安全距离。再次靠近相机会触发退避。', style: 'run', behavior: 'flee', waypoints: [point(0, 0)], cameraPosition: point(0, 2.4, 3.5) });
  station({ id: 'behavior-approach-retreat', label: '接近退避 · 往返互动', description: '角色接近相机、停留观察，再退回安全距离；移动相机可改变互动方向。', style: 'walk', behavior: 'approach-retreat', waypoints: [point(0, -1.5)], cameraPosition: point(0, 3, 4) });
  station({ id: 'behavior-guard', label: '定点守卫 · 广场岗位', description: '相机在岗位附近时角色靠近查看，移远相机后角色返回原位等待。', style: 'walk', behavior: 'guard', waypoints: [point(0, 0)], cameraPosition: point(0, 3, 3.2) });
  station({ id: 'behavior-pace', label: '往返踱步 · 广场横线', description: '沿广场左右两端往返，在端点暂停后转身；适合比较倒退、潜行等步态。', style: 'walk', behavior: 'pace', waypoints: [point(0, 0)], cameraPosition: point(6, 8, 5) });
  station({ id: 'behavior-escort', label: '侧方伴行 · 陪伴练习', description: '移动相机，角色会根据玩家前进方向保持在侧后方，随玩家转弯调整位置。', style: 'walk', behavior: 'escort', waypoints: [point(-2.5, 0)], cameraPosition: point(0, 3, 5.5) });
  station({ id: 'behavior-search', label: '扩圈搜索 · 三环巡视', description: '以广场中心为原点，从内向外检查三圈路点，再返回中央重新搜索。', style: 'walk', behavior: 'search', waypoints: [point(0, 0)], cameraPosition: point(8, 10, 9) });

  const tree = (x: number, z: number, height: number, scale: number, palette: number, detailed = false) => {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(x, 0, z);
    const phase = gardenRand() * Math.PI * 2;
    const trunk = foliage.trunk(height, phase);
    trunk.position.y = height / 2; trunk.castShadow = true; trunk.receiveShadow = true;
    trunk.userData.isEnvironmentCollider = true;
    colliders.push(trunk);
    const crown = foliage.canopy(palette, detailed, height, scale, phase);
    crown.position.y = height;
    crown.scale.setScalar(scale);
    treeGroup.add(trunk, crown);
    group.add(treeGroup);
    registerMovable(treeGroup, '公园树木');
  };
  for (let i = 0; i < 28; i += 1) {
    const angle = i / 28 * Math.PI * 2;
    const boundaryRadius = 19.3 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = Math.cos(angle) * boundaryRadius;
    const z = Math.sin(angle) * boundaryRadius;
    if (Math.abs(x) < 4 && z > 0) continue;
    tree(x, z, 2 + i % 4 * 0.18, 0.85 + 0.5 * gardenRand(), i % 8 === 0 ? 3 : i % 3);
  }
  // Frame the plaza, leaving clear approaches to the race track and maze.
  for (const side of [-1, 1]) {
    tree(side * 5.35, -3.18, 2.54, 1.23, side < 0 ? 3 : 0, true);
    tree(side * 5.85, -10.7, 2.05, 1.31, side < 0 ? 0 : 3);
    tree(side * 5.8, -14.3, 2.55, 1.16, 1);
    planter(side * 4.4, -2.47, 2.42, 0.81, 0.33);
  }

  // Stylized Park Lampposts (movable!)
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27d,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });
  const lampCoords: Array<[number, number]> = [
    [-5.9, -4.6], [5.9, -4.6], [-4.8, 4.6], [4.8, 4.6],
    [-16.4, -3.5], [-16.4, 5.2], [7.2, 8.6], [16.9, 13.8],
    [7.4, -14.8], [-5.2, -16.8],
  ];
  for (const [lx, lz] of lampCoords) {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, 0, lz);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.9, 8), metal);
    lp.position.y = 1.45; lp.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 6), metal);
    cap.position.y = 3.08;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lampBulbMat);
    bulb.position.y = 2.92;
    lampGroup.add(lp, cap, bulb);
    group.add(lampGroup);
    registerMovable(lampGroup, '公园路灯');
  }
  const nightLights: THREE.PointLight[] = [
    new THREE.PointLight(0xffcf78, 0, 18, 1.5),
    new THREE.PointLight(0xffcf78, 0, 16, 1.5),
    new THREE.PointLight(0x88e6ff, 0, 16, 1.5),
  ];
  nightLights[0].position.set(0, 3.2, 0);
  nightLights[1].position.set(-11, 3.2, 0);
  nightLights[2].position.set(12.1, 2.8, 12.1);
  for (const nl of nightLights) group.add(nl);

  // Instanced Grass Tufts, Wildflowers, and Decorative Pebbles (only 3 draw calls total!)
  const rand = seededRandom(20261206);
  const isClearMeadow = (x: number, z: number): boolean => {
    if (Math.abs(x) < 3.2 || Math.abs(z) < 2.8) return false; // main cross paths
    if (Math.hypot(x, z) < 5.0) return false; // central plaza
    if (Math.hypot((x + 11) / 5.6, z / 8.7) < 1) return false; // track
    if (x > -5.2 && x < 5.2 && z < -5.8 && z > -17.5) return false; // maze
    if (x > 7.5 && x < 17.5 && z < -4.8 && z > -16.5) return false; // stairs + ladder
    if (x > -1.5 && x < 6.0 && z > 7.2 && z < 15.2) return false; // tunnel + arches
    if (x > 5.8 && x < 17.5 && z > -1.2 && z < 6.2) return false; // quiet garden
    if (Math.hypot((x - 12.1) / 5.0, (z - 12.1) / 3.8) < 1) return false; // pond
    if (x > -17.2 && x < -4.5 && z > 9.5 && z < 16.5) return false; // balance + hop stones
    if (x > -18 && x < -8 && z > -17 && z < -9.5) return false; // court
    return true;
  };

  const grassCount = 320;
  // One static per-blade phase, one wind vector per frame. Bending in the vertex
  // shader keeps the roots pinned without repeatedly uploading all instance matrices.
  const breeze = { value: new THREE.Vector3() };
  const grassMaterial = foliage.material.clone();
  grassMaterial.onBeforeCompile = shader => {
    shader.uniforms.uGrassWind = breeze;
    shader.vertexShader = 'uniform vec3 uGrassWind; attribute float aGrassPhase;\n' + shader.vertexShader
      .replace('#include <project_vertex>', `
        vec2 dir = vec2(dot(instanceMatrix[0].xz, uGrassWind.xy), dot(instanceMatrix[2].xz, uGrassWind.xy));
        transformed.xz += dir * max(position.y, 0.0) * instanceMatrix[1].y * sin(uGrassWind.z + aGrassPhase);
        #include <project_vertex>
      `);
  };
  grassMaterial.customProgramCacheKey = () => 'park-grass';
  const grassInstanced = new THREE.InstancedMesh(foliage.tuft(false), grassMaterial, grassCount);
  grassInstanced.receiveShadow = true;
  const flowerCount = 84;
  const flowerInstanced = new THREE.InstancedMesh(foliage.tuft(true), foliage.material, flowerCount);
  flowerInstanced.receiveShadow = true;
  grassInstanced.raycast = flowerInstanced.raycast = () => {};
  const pebbleCount = 72;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x9aa9a4, roughness: 0.88 });
  const pebbleInstanced = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);

  const dummy = new THREE.Object3D();
  const grassPhases = new Float32Array(grassCount);
  let gPlaced = 0;
  for (let tries = 0; tries < 2400 && gPlaced < grassCount; tries += 1) {
    const x = (rand() - 0.5) * 37.5;
    const z = (rand() - 0.5) * 37.5;
    if (!isClearMeadow(x, z)) continue;
    const scaleY = 0.65 + rand() * 0.9;
    const rotY = rand() * Math.PI * 2;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(0.8 + rand() * 0.6, scaleY, 0.8 + rand() * 0.6);
    dummy.updateMatrix();
    grassInstanced.setMatrixAt(gPlaced, dummy.matrix);
    grassPhases[gPlaced] = rand() * Math.PI * 2;
    gPlaced += 1;
  }
  grassInstanced.geometry.setAttribute('aGrassPhase', new THREE.InstancedBufferAttribute(grassPhases, 1));
  grassInstanced.count = gPlaced;
  grassInstanced.instanceMatrix.needsUpdate = true;
  group.add(grassInstanced);

  let fPlaced = 0;
  for (let tries = 0; tries < 800 && fPlaced < flowerCount; tries += 1) {
    const x = (rand() - 0.5) * 37;
    const z = (rand() - 0.5) * 37;
    if (!isClearMeadow(x, z)) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.6);
    dummy.updateMatrix();
    flowerInstanced.setMatrixAt(fPlaced, dummy.matrix);
    fPlaced += 1;
  }
  flowerInstanced.count = fPlaced;
  flowerInstanced.instanceMatrix.needsUpdate = true;
  group.add(flowerInstanced);

  for (let i = 0; i < pebbleCount; i += 1) {
    const angle = (i / pebbleCount) * Math.PI * 2;
    const x = 12.1 + Math.cos(angle) * (4.65 + (rand() - 0.5) * 0.45);
    const z = 12.1 + Math.sin(angle) * (3.45 + (rand() - 0.5) * 0.45);
    dummy.position.set(x, 0.04, z);
    dummy.rotation.set(rand(), rand() * Math.PI, rand());
    dummy.scale.set(0.9 + rand() * 0.9, 0.45 + rand() * 0.3, 0.9 + rand() * 0.9);
    dummy.updateMatrix();
    pebbleInstanced.setMatrixAt(i, dummy.matrix);
  }
  pebbleInstanced.instanceMatrix.needsUpdate = true;
  group.add(pebbleInstanced);

  // Night Fireflies (visible only when isNight is true)
  const fireflyCount = 72;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i += 1) {
    fireflyBase[i * 3] = (rand() - 0.5) * 34;
    fireflyBase[i * 3 + 1] = 0.6 + rand() * 2.4;
    fireflyBase[i * 3 + 2] = (rand() - 0.5) * 34;
    fireflyPositions[i * 3] = fireflyBase[i * 3];
    fireflyPositions[i * 3 + 1] = fireflyBase[i * 3 + 1];
    fireflyPositions[i * 3 + 2] = fireflyBase[i * 3 + 2];
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  // A bright pinpoint and a softer halo, both in the same additive sprite.
  const pixels = new Uint8Array(32 * 32 * 4).fill(255);
  for (let i = 0; i < 32 * 32; i++) {
    const r2 = ((i % 32 - 15.5) ** 2 + (Math.floor(i / 32) - 15.5) ** 2) / 256;
    pixels[i * 4 + 3] = Math.min(255, 250 * Math.exp(-64 * r2) + 120 * Math.exp(-5 * r2));
  }
  const glow = new THREE.DataTexture(pixels, 32, 32);
  glow.magFilter = glow.minFilter = THREE.LinearFilter;
  glow.needsUpdate = true;
  const fireflyMat = new THREE.PointsMaterial({
    map: glow,
    color: 0xe6ff9d,
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  // Raycaster tests even hidden points with a 1 m radius. Particles must never steal a tap.
  fireflies.raycast = () => {};
  fireflies.visible = false;
  group.add(fireflies);

  // Perimeter fence
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i += 1) {
      pole(side * 20.4, i * 3.8, 0.7, 0.045, metal);
      if (Math.abs(i) > 0) pole(i * 3.8, side * 20.4, 0.7, 0.045, metal);
    }
    box(side * 20.4, 0.5, 0, 0.045, 0.06, 38.2, metal);
    box(-10.7, 0.5, side * 20.4, 17.8, 0.06, 0.045, metal);
    box(10.7, 0.5, side * 20.4, 17.8, 0.06, 0.045, metal);
  }
  // Take the union of the paths in horizontal strips. Each crossing gets a
  // single surface, one continuous UV field and no coplanar triangles.
  const levels = [...new Set(paths.flatMap(p => [p.near, p.far]))].sort((a, b) => a - b);
  const strips: THREE.PlaneGeometry[] = [];
  paths.sort((a, b) => a.left - b.left);
  for (let i = 1; i < levels.length; i++) {
    const near = levels[i - 1], far = levels[i];
    const row = paths.filter(p => p.near < far && p.far > near);
    for (let j = 0; j < row.length; j++) {
      const left = row[j].left;
      let right = row[j].right;
      while (row[j + 1]?.left <= right) right = Math.max(right, row[++j].right);
      const strip = new THREE.PlaneGeometry(right - left, far - near);
      strip.rotateX(-Math.PI / 2).translate((left + right) / 2, .007, (near + far) / 2);
      const { position, uv } = strip.attributes;
      for (let k = 0; k < position.count; k++) uv.setXY(k, position.getX(k) / 18, -position.getZ(k) / 18);
      strips.push(strip);
    }
  }
  add(new THREE.Mesh(mergeGeometries(strips), sand)).name = 'Park paths';
  batchStationParts(group);
  group.updateMatrixWorld(true);
  const editable = new Set([...movables.values()].map(entry => entry.object));
  group.traverse(node => {
    if (node !== group && !editable.has(node)) node.matrixAutoUpdate = false;
  });

  const getSurfaceType = (pos: THREE.Vector3): SurfaceType => {
    const x = pos.x;
    const z = pos.z;
    if (Math.hypot((x - 12.1) / 4.5, (z - 12.1) / 3.3) <= 1) return 'water';
    if (pos.y > 0.12 && x > -15.2 && x < -5.8 && Math.abs(z - 11.3) < 1.0) return 'wood';
    if (pos.y > 2.0 && x > 13.0 && x < 17.2 && z < -11.5 && z > -16.2) return 'wood';
    const trackOuter = Math.hypot((x + 11) / 5.25, z / 8.35);
    const trackInner = Math.hypot((x + 11) / 3.15, z / 6.25);
    if (trackOuter <= 1 && trackInner >= 1) return 'track';
    if (Math.hypot(x, z) <= 4.45) return 'stone';
    if (x > -4.6 && x < 4.6 && z < -6.3 && z > -17.5) return 'stone';
    if (x > 8.2 && x < 11.8 && z < -5.8 && z > -12.8) return 'stone';
    if (x > -17.5 && x < -8.5 && z > -16.6 && z < -10.4) return 'stone';
    if (Math.abs(x) < 2.75 || Math.abs(z) < 2.3 || (x > 6.0 && x < 16.8 && z > -0.8 && z < 5.8)) return 'sand';
    return 'grass';
  };

  const getSuggestedGait = (pos: THREE.Vector3, previousY = pos.y): LocomotionStyle | null => {
    const x = pos.x;
    const z = pos.z;
    // Shallow pond -> wade near shore, swim in deeper center
    const pondR = Math.hypot((x - 12.1) / 4.3, (z - 12.1) / 3.1);
    if (pondR < 0.62) return 'swim';
    if (pondR < 1.0) return 'wade';
    // Low crawl tunnel
    if (x > -0.9 && x < 1.3 && z > 8.4 && z < 14.0) return 'crawl';
    // Crouch arches
    if (x > 3.2 && x < 5.4 && z > 8.3 && z < 13.4) return 'crouch';
    // Balance beam
    if (pos.y > 0.45 && x > -13.5 && x < -7.3 && Math.abs(z - 11.3) < 0.75) return 'balance';
    // Stairs
    if (x > 8.2 && x < 11.8 && z < -5.8 && z > -10.3 && pos.y > 0.05 && pos.y < 1.55) {
      return pos.y >= previousY - 0.002 ? 'stairs-up' : 'stairs-down';
    }
    return null;
  };

  let butterflies: ReturnType<typeof parkButterflies> | undefined;
  const celebrate = (center: THREE.Vector3) => {
    butterflies ??= parkButterflies(group);
    butterflies.start(center);
  };
  let windPhase = 0;
  const updateEnvironment = (time: number, delta: number, windStrength: number, windAngleRad: number, isNight: boolean): void => {
    butterflies?.update(delta, windStrength);
    if (waterUniforms) {
      waterUniforms.uTime.value = time;
      waterUniforms.uNight.value = THREE.MathUtils.lerp(waterUniforms.uNight.value, isNight ? 1 : 0, Math.min(1, delta * 3));
    }
    const targetEmissive = isNight ? 2.4 : 0.15;
    lampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(lampBulbMat.emissiveIntensity, targetEmissive, Math.min(1, delta * 3));
    const targetLight = isNight ? 6.5 : 0;
    for (const nl of nightLights) {
      nl.intensity = THREE.MathUtils.lerp(nl.intensity, targetLight, Math.min(1, delta * 3));
      nl.visible = isNight || nl.intensity > .01;
    }

    fireflies.visible = isNight;
    if (isNight) {
      const attr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i += 1) {
        attr.setXYZ(
          i,
          fireflyBase[i * 3] + Math.sin(time * 0.7 + i) * 0.9,
          fireflyBase[i * 3 + 1] + Math.sin(time * 1.3 + i * 1.7) * 0.35,
          fireflyBase[i * 3 + 2] + Math.cos(time * 0.8 + i * 1.3) * 0.9,
        );
      }
      attr.needsUpdate = true;
      fireflyMat.opacity = 0.55 + Math.sin(time * 2.6) * 0.3;
    }

    const sway = 0.06 + Math.min(2.5, windStrength) * 0.16;
    windPhase = (windPhase + delta * (1.8 + windStrength * 1.4)) % (2 * Math.PI);
    breeze.value.set(Math.cos(windAngleRad) * sway, Math.sin(windAngleRad) * sway, windPhase);
  };

  return { group, colliders, stations, benches, movables, getSurfaceType, getSuggestedGait, celebrate, updateEnvironment };
}
