import * as THREE from 'three';
import type { BenchSpot, MovableItem, SurfaceType } from './nature-scene';
import { createParkFoliage } from './park-scenery';

export type MapId = 'park' | 'sakura-shrine' | 'cyber-rooftop' | 'forest-campsite' | 'hero-sanctuary';

export interface ThemedMapResult {
  id: MapId;
  label: string;
  group: THREE.Group;
  colliders: THREE.Mesh[];
  benches: BenchSpot[];
  movables: Map<string, MovableItem>;
  suggestedAtmosphere: 'day' | 'morning' | 'sunset' | 'night';
  getSurfaceType: (pos: THREE.Vector3) => SurfaceType;
  update: (time: number, delta: number, windStrength: number, isNight: boolean) => void;
}

export const MAP_LIST: ReadonlyArray<{ id: MapId; label: string; description: string }> = [
  { id: 'park', label: '运动实验公园', description: '10 大功能区全地形运动公园（经典默认）' },
  { id: 'sakura-shrine', label: '樱花神社庭院', description: '朱红鸟居、樱花飘落、石灯笼参道与锦鲤池' },
  { id: 'cyber-rooftop', label: '赛博霓虹天台', description: '雨夜金属天台、霓虹招牌、天桥与深夜拉面摊' },
  { id: 'forest-campsite', label: '温馨森林露营地', description: '跃动篝火、圆木围坐、双帐篷与观星木台' },
  { id: 'hero-sanctuary', label: '勇者遗迹广场', description: '古石符文阵、浮空水晶石碑、圣坛与宝箱' },
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCanvasTex(draw: (ctx: CanvasRenderingContext2D, size: number) => void, repeatX = 1, repeatY = 1, size = 256): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

// Keep the two outdoor maps on one leaf atlas. Each tree still owns its geometry.
let foliage: ReturnType<typeof createParkFoliage> | undefined;
function treeFoliage() {
  return foliage ??= createParkFoliage(seeded(614));
}

function grain(ctx: CanvasRenderingContext2D, size: number, length = 3) {
  const random = seeded(215);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 ? '#ffffdb27' : '#42345124';
    ctx.fillRect(random() * size, random() * size, length * random(), 0.5 + random() * 2);
  }
}

function flagstones(xRepeat: number, yRepeat: number) {
  const map = makeCanvasTex((ctx, size) => {
    const random = seeded(815);
    ctx.fillStyle = '#666a7b';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 4; col++) {
        const x = col * 64 + (row % 2) * 32;
        const y = row * 64;
        ctx.fillStyle = ['#a6aeb1', '#abb3b4', '#a9b1b5', '#b7bab5'][Math.floor(random() * 4)];
        ctx.fillRect(x + 1, y + 1, 63, 63);
        ctx.fillStyle = '#ffefc973';
        ctx.fillRect(x + 2, y + 1, 61, 1.5);
        ctx.fillRect(x + 1, y + 1, 1, 60);
      }
    }
    grain(ctx, size, 6);
  }, xRepeat, yRepeat);
  return new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : 0xaeb9b6, bumpMap: map, bumpScale: 0.028, roughness: 0.86 });
}

function shrineRoof(width: number, height: number, depth: number, material: THREE.Material) {
  // A hipped roof with flared eaves. Keep the bottom and fascia in the same mesh.
  const geo = new THREE.BoxGeometry(2, 1, 2, width < 1 ? 6 : 20, 8, width < 1 ? 3 : 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = pos.getY(i) + 0.5;
    const taper = Math.max(0, (t - 0.125) / 0.875);
    const slope = 0.83 * taper * taper + 0.17 * t + 0.23 * Math.abs(x) ** 3 * (1 - t);
    pos.setXYZ(i, x * width * (1 - taper * 0.51) / 2, height * slope, z * depth * (1 - taper * 0.95) / 2);
  }
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, material);
  roof.castShadow = true;
  return roof;
}

function makeNeonSign(title: string, subtitle: string, bg: string, accent: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 94);
  ctx.shadowBlur = 8;
  ctx.fillStyle = accent;
  ctx.font = 'bold 28px "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, 256, 148);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelper(group: THREE.Group, colliders: THREE.Mesh[], movables: Map<string, MovableItem>, benches: BenchSpot[], prefix: string) {
  let seq = 1;
  let bSeq = 1;
  const registerMovable = (object: THREE.Object3D, label: string) => {
    const id = `${prefix}-item-${seq++}`;
    object.traverse(ch => {
      if (ch instanceof THREE.Mesh) ch.userData.movableId = id;
    });
    movables.set(id, { id, label, object });
  };
  const addBox = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = solid;
    m.receiveShadow = true;
    if (solid) {
      m.userData.isEnvironmentCollider = true;
      colliders.push(m);
    }
    parent.add(m);
    return m;
  };
  const addBench = (x: number, z: number, yaw: number, label: string, woodMat: THREE.Material, legMat: THREE.Material, style: 'bench' | 'log' = 'bench') => {
    const bid = `${prefix}-bench-${bSeq++}`;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    if (style === 'log') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.5, 10), woodMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.24;
      log.castShadow = true; log.receiveShadow = true;
      log.userData.isEnvironmentCollider = true;
      log.userData.benchId = bid;
      colliders.push(log);
      g.add(log);
    } else {
      const seat = addBox(g, 0, 0.44, 0, 1.65, 0.12, 0.52, woodMat, true);
      seat.userData.benchId = bid;
      const back = addBox(g, 0, 0.8, -0.22, 1.65, 0.42, 0.08, woodMat, true);
      back.userData.benchId = bid;
      addBox(g, -0.6, 0.2, 0, 0.1, 0.4, 0.44, legMat, true).userData.benchId = bid;
      addBox(g, 0.6, 0.2, 0, 0.1, 0.4, 0.44, legMat, true).userData.benchId = bid;
      addBox(g, -0.6, 0.6, -0.22, 0.08, 0.36, 0.08, legMat, false);
      addBox(g, 0.6, 0.6, -0.22, 0.08, 0.36, 0.08, legMat, false);
    }
    group.add(g);
    registerMovable(g, label);
    benches.push({
      id: bid,
      label,
      position: new THREE.Vector3(x + Math.sin(yaw) * 0.24, style === 'log' ? 0.42 : 0.5, z + Math.cos(yaw) * 0.24),
      yaw,
    });
  };
  return { registerMovable, addBox, addBench };
}

/** 1. Sakura Shrine Courtyard */
function buildSakuraShrine(): ThemedMapResult {
  const group = new THREE.Group();
  group.name = '樱花神社庭院';
  const colliders: THREE.Mesh[] = [];
  const benches: BenchSpot[] = [];
  const movables = new Map<string, MovableItem>();
  const { registerMovable, addBox, addBench } = makeHelper(group, colliders, movables, benches, 'shrine');

  const gravelTex = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#c7bcbb'; ctx.fillRect(0, 0, s, s);
    grain(ctx, s);
    const random = seeded(920);
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i % 2 ? '#f69eba' : '#ffced6';
      ctx.beginPath(); ctx.ellipse(s * random(), s * random(), 4, 2, random() * Math.PI, 0, 2 * Math.PI); ctx.fill();
    }
  }, 36, 36);
  const lattice = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#472538'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      const x = i * 84 + 4;
      ctx.fillStyle = '#af3c29'; ctx.fillRect(x, 0, 10, s);
      ctx.fillStyle = '#ebaf57'; ctx.fillRect(x, 410, 10, 18);
      const door = i === 2 || i === 3;
      ctx.fillStyle = door ? '#94291b' : '#f8c980';
      ctx.fillRect(x + 14, 78, 66, door ? 396 : 285);
      ctx.fillStyle = '#693327';
      for (let y = 118; y < 372; y += 42) ctx.fillRect(x + 14, y, 66, 6);
      for (let j = 1; j < 4; j++) ctx.fillRect(x + 13 + j * 16, 78, 3, 285);
      ctx.fillStyle = '#ffd270'; ctx.fillRect(x + 10, 58, 72, 6);
    }
    grain(ctx, s, 36);
  }, 1, 1, 512);
  const tile = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#273048'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#45556b';
    for (let x = 0; x < s; x += 8) ctx.fillRect(x, 5, 3, 213);
    ctx.fillStyle = '#a3342b'; ctx.fillRect(0, 224, s, 32);
    ctx.fillStyle = '#edb357'; ctx.fillRect(0, 219, s, 5); ctx.fillRect(0, 0, s, 4);
  });
  const paper = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#302537'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffdc8d';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.fillRect(8 + i * 16, 6 + j * 18, 14, 16);
  }, 1, 1, 64);

  const groundMat = new THREE.MeshStandardMaterial(gravelTex ? { map: gravelTex, roughness: 0.94 } : { color: 0xddd7cb, roughness: 0.94 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8c9f, roughness: 0.86 });
  const vermilion = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.58 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.84 });
  const warmWood = new THREE.MeshStandardMaterial({ color: 0xa4744c, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.72 });
  const lanternGlow = new THREE.MeshStandardMaterial({ map: paper, emissiveMap: paper, emissive: 0xffd691, emissiveIntensity: 1.2 });
  const facade = new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: 0xffc881, emissiveIntensity: 0.35 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.isEnvironmentCollider = true;
  colliders.push(ground);
  group.add(ground);

  // Flagstone approach path
  const stonePath = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 26), flagstones(1.5, 10));
  stonePath.rotation.x = -Math.PI / 2;
  stonePath.position.set(0, 0.012, 1);
  stonePath.receiveShadow = true;
  group.add(stonePath);

  // Iconic Vermilion Torii Gate
  const torii = new THREE.Group();
  torii.position.set(0, 0, 7.2);
  for (const sx of [-2.2, 2.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 4.4, 12), vermilion);
    col.position.set(sx, 2.2, 0);
    col.castShadow = true; col.receiveShadow = true;
    col.userData.isEnvironmentCollider = true;
    colliders.push(col);
    torii.add(col);
    addBox(torii, sx, 0.25, 0, 0.56, 0.5, 0.56, roofMat, true);
  }
  addBox(torii, 0, 4.45, 0, 5.9, 0.26, 0.42, vermilion, false);
  addBox(torii, 0, 4.65, 0, 6.2, 0.16, 0.5, roofMat, false);
  addBox(torii, 0, 3.65, 0, 5.0, 0.2, 0.24, vermilion, false);
  addBox(torii, 0, 4.05, 0, 0.58, 0.7, 0.14, roofMat, false);
  group.add(torii);
  registerMovable(torii, '朱红鸟居');

  // Elevated Shrine Pavilion with walkable steps
  for (let i = 0; i < 4; i += 1) {
    const h = (i + 1) * 0.2;
    addBox(group, 0, h / 2, -5.6 - i * 0.52, 3.4, h, 0.52, stoneMat, true);
  }
  addBox(group, 0, 0.4, -10.5, 9.6, 0.8, 6.2, warmWood, true);
  addBox(group, 0, 2.5, -12.1, 7.4, 3.4, 2.8, facade, true);
  const pavilion = shrineRoof(10.2, 1.68, 5.7, roofMat);
  pavilion.position.set(0, 4.0, -11.8);
  group.add(pavilion);
  // Offering box (Saisen-bako)
  const offerBox = new THREE.Group();
  offerBox.position.set(0, 0.8, -8.8);
  addBox(offerBox, 0, 0.45, 0, 1.5, 0.9, 0.8, darkWood, true);
  group.add(offerBox);
  registerMovable(offerBox, '赛钱箱');

  // Koi Pond & Arched Red Bridge on the East side
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 40),
    new THREE.MeshStandardMaterial({ color: 0x3b8c8e, roughness: 0.18, metalness: 0.12, transparent: true, opacity: 0.78 }),
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(8.6, 0.04, 1.5);
  group.add(pond);
  // Walkable stepped bridge over pond
  for (let i = -3; i <= 3; i += 1) {
    const archH = Math.max(0.12, 0.65 - Math.abs(i) * 0.17);
    addBox(group, 8.6 + i * 0.82, archH / 2, 1.5, 0.84, archH, 1.7, vermilion, true);
  }

  // Stone Lanterns along path (movable!)
  for (const sx of [-2.8, 2.8]) {
    for (const sz of [3.5, -1.5, -4.8]) {
      const l = new THREE.Group();
      l.position.set(sx, 0, sz);
      addBox(l, 0, 0.6, 0, 0.42, 1.2, 0.42, stoneMat, true);
      addBox(l, 0, 1.42, 0, 0.34, 0.42, 0.34, lanternGlow, false);
      const cap = shrineRoof(0.68, 0.29, 0.68, roofMat);
      cap.position.y = 1.62;
      l.add(cap);
      group.add(l);
      registerMovable(l, '石灯笼');
    }
  }

  // Benches
  addBench(-4.8, 1.2, Math.PI / 2, '樱花木椅西', warmWood, darkWood);
  addBench(4.2, -3.4, -Math.PI * 0.7, '池畔赏樱椅', warmWood, darkWood);
  addBench(-4.8, -3.5, Math.PI / 2, '参道休息椅', warmWood, darkWood);

  // Blooming Sakura Trees (movable!)
  const treeSpots: Array<[number, number, number]> = [
    [-7.5, 5.2, 1.15], [-9.2, -1.2, 1.05], [-7.8, -8.5, 1.2],
    [8.2, -6.8, 1.15], [10.4, 7.2, 1.0], [5.8, 8.2, 0.95],
    [-12.5, 8.5, 1.1], [13.0, -1.5, 1.1],
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.26 * sc, 2.6 * sc, 8), darkWood);
    trunk.position.y = 1.3 * sc; trunk.castShadow = true;
    trunk.userData.isEnvironmentCollider = true;
    colliders.push(trunk);
    tg.add(trunk);
    const crown = treeFoliage().canopy(3, true, 2.6 * sc, sc, idx * 2.4);
    crown.position.y = 2.55 * sc;
    crown.scale.set(1.18 * sc, 0.84 * sc, sc);
    tg.add(crown);
    group.add(tg);
    registerMovable(tg, `樱花树 ${idx + 1}`);
  });

  // Falling Sakura Petals (InstancedMesh - 1 draw call!)
  const petalCount = 110;
  const petalGeo = new THREE.CircleGeometry(0.05, 8).scale(1, 0.61, 1);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xffc6d9, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const rand = seeded(88421);
  const petalData = Array.from({ length: petalCount }, () => ({
    x: (rand() - 0.5) * 26,
    y: 0.4 + rand() * 5.5,
    z: (rand() - 0.5) * 26,
    speed: 0.35 + rand() * 0.45,
    phase: rand() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();
  group.add(petals);

  const warmLight = new THREE.PointLight(0xffcb80, 12, 18, 1.5);
  warmLight.position.set(0, 3.0, -7.2);
  group.add(warmLight);

  group.updateMatrixWorld(true);
  return {
    id: 'sakura-shrine',
    label: '樱花神社庭院',
    group,
    colliders,
    benches,
    movables,
    suggestedAtmosphere: 'morning',
    getSurfaceType: (pos) => {
      if (Math.hypot(pos.x - 8.6, pos.z - 1.5) < 3.6 && pos.y < 0.15) return 'water';
      if (pos.y > 0.65 || (Math.abs(pos.x - 8.6) < 2.8 && Math.abs(pos.z - 1.5) < 1.1)) return 'wood';
      if (Math.abs(pos.x) < 2.0) return 'stone';
      return 'sand';
    },
    update: (time, delta, windStrength) => {
      const dt = Math.min(delta, 0.05);
      for (let i = 0; i < petalCount; i += 1) {
        const p = petalData[i];
        p.y -= p.speed * dt;
        p.x += (0.25 + windStrength * 0.65) * dt + Math.sin(time * 1.4 + p.phase) * 0.012;
        if (p.y < 0.05) { p.y = 5.6; p.x = (rand() - 0.5) * 24; }
        dummy.position.set(p.x, p.y, p.z + Math.cos(time + p.phase) * 0.3);
        dummy.rotation.set(time * 1.6 + p.phase, time * 1.1, p.phase);
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 2. Cyber Neon Rooftop */
function buildCyberRooftop(): ThemedMapResult {
  const group = new THREE.Group();
  group.name = '赛博霓虹天台';
  const colliders: THREE.Mesh[] = [];
  const benches: BenchSpot[] = [];
  const movables = new Map<string, MovableItem>();
  const { registerMovable, addBox, addBench } = makeHelper(group, colliders, movables, benches, 'cyber');

  const deckTex = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#1c2239';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      const x = i % 2 * 128, y = Math.floor(i / 2) * 128;
      ctx.fillStyle = '#2d3653'; ctx.fillRect(x + 1, y + 1, 125, 125);
      ctx.strokeStyle = '#476480'; ctx.strokeRect(x + 6, y + 6, 115, 115);
      ctx.fillStyle = '#192135';
      for (const dx of [10, 114]) for (const dy of [10, 114]) ctx.fillRect(x + dx, y + dy, 4, 4);
    }
    grain(ctx, s, 5);
  }, 14, 14);

  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, bumpMap: deckTex, bumpScale: 0.012, roughness: 0.29, metalness: 0.33 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2d3c4d, roughness: 0.48, metalness: 0.55 });
  const cyanNeon = new THREE.MeshStandardMaterial({ color: 0x73fff0, emissive: 0x2bf5df, emissiveIntensity: 2.2, roughness: 0.2 });
  const pinkNeon = new THREE.MeshStandardMaterial({ color: 0xff8ad4, emissive: 0xff3da8, emissiveIntensity: 2.2, roughness: 0.2 });
  const amberNeon = new THREE.MeshStandardMaterial({ color: 0xffd275, emissive: 0xffa629, emissiveIntensity: 1.9, roughness: 0.2 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), deckMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.isEnvironmentCollider = true;
  colliders.push(floor);
  group.add(floor);

  // Glowing perimeter safety parapet
  for (const s of [-16.6, 16.6]) {
    addBox(group, s, 0.55, 0, 0.35, 1.1, 33.4, steelMat, true);
    addBox(group, s, 1.14, 0, 0.38, 0.06, 33.4, cyanNeon, false);
    addBox(group, 0, 0.55, s, 33.4, 1.1, 0.35, steelMat, true);
    addBox(group, 0, 1.14, s, 33.4, 0.06, 0.38, pinkNeon, false);
  }

  // Elevated Neon Catwalk with walkable steps
  for (let i = 0; i < 7; i += 1) {
    const h = (i + 1) * 0.2;
    addBox(group, -6.5, h / 2, -2.5 - i * 0.52, 2.4, h, 0.52, steelMat, true);
    addBox(group, -6.5, h + 0.01, -2.5 - i * 0.52 + 0.22, 2.35, 0.02, 0.05, cyanNeon, false);
  }
  addBox(group, 0, 1.32, -8.5, 15.6, 0.16, 3.2, steelMat, true);
  addBox(group, 0, 1.44, -6.92, 15.6, 0.05, 0.06, pinkNeon, false);
  addBox(group, 0, 1.44, -10.08, 15.6, 0.05, 0.06, cyanNeon, false);

  // Holographic Neon Billboards (movable!)
  const signs: Array<[number, number, number, string, string, string]> = [
    [0, 3.6, -10.2, 'CYBER FURRY', 'NEON ROOFTOP · 2077', '#2bf5df'],
    [9.5, 2.9, -4.5, '深夜拉面', 'RAMEN 24H · 暖心宵夜', '#ff5cc2'],
    [-10.2, 2.8, 3.5, 'ARCADE', '像素电玩城 · OPEN', '#ffc845'],
  ];
  signs.forEach(([x, y, z, title, sub, accent], idx) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    if (idx === 1) sg.rotation.y = -Math.PI / 3;
    if (idx === 2) sg.rotation.y = Math.PI / 3;
    addBox(sg, 0, y / 2, 0, 0.2, y, 0.2, steelMat, true);
    const tex = makeNeonSign(title, sub, '#0b1422', accent);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.65),
      new THREE.MeshBasicMaterial(tex ? { map: tex, side: THREE.DoubleSide } : { color: accent, side: THREE.DoubleSide }),
    );
    board.position.set(0, y, 0.14);
    sg.add(board);
    group.add(sg);
    registerMovable(sg, `霓虹招牌 ${title}`);
  });

  // Neon Ramen Stand (movable!)
  const stall = new THREE.Group();
  stall.position.set(7.4, 0, 3.2);
  stall.rotation.y = -Math.PI / 2;
  addBox(stall, 0, 0.52, 0, 3.6, 1.04, 1.6, steelMat, true);
  addBox(stall, 0, 2.35, 0, 3.8, 0.18, 2.0, steelMat, false);
  addBox(stall, 0, 2.48, 0.96, 3.8, 0.07, 0.07, amberNeon, false);
  for (const px of [-1.7, 1.7]) for (const pz of [-0.7, 0.7]) addBox(stall, px, 1.65, pz, 0.1, 1.3, 0.1, steelMat, false);
  group.add(stall);
  registerMovable(stall, '深夜拉面摊');

  // Movable AC Units & Crates for dynamic A* navigation
  const propSpots: Array<[number, number, string]> = [
    [-4.2, 4.4, '天台空调箱'], [3.8, -2.6, '金属机柜'], [-8.5, -1.8, '赛博货箱'], [4.2, 6.8, '电源箱'],
  ];
  const vent = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#344260'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#141e39';
    for (let y = 48; y <= 190; y += 14) ctx.fillRect(24, y, 208, 9);
    ctx.fillStyle = '#528cb1'; ctx.fillRect(26, 212, 92, 7);
    ctx.fillStyle = '#87fffa'; ctx.fillRect(206, 211, 18, 10);
  });
  const cabinet = new THREE.MeshStandardMaterial({ map: vent, emissiveMap: vent, emissive: 0x8ab9ee, roughness: 0.46 });
  for (const [x, z, label] of propSpots) {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    addBox(cg, 0, 0.55, 0, 1.3, 1.1, 1.1, cabinet, true);
    addBox(cg, 0, 1.12, 0, 1.24, 0.05, 1.04, cyanNeon, false);
    group.add(cg);
    registerMovable(cg, label);
  }

  // Seating benches
  addBench(4.5, 3.2, Math.PI / 2, '拉面摊长椅', steelMat, cyanNeon);
  addBench(-3.2, 2.2, 0, '天台观景椅', steelMat, pinkNeon);

  // Distant Skyline Towers (pure visual frame outside perimeter)
  const rand = seeded(2077);
  const facades = ['#7ed6fd', '#fe9cc1', '#959fee'].map((accent, i) => {
    const light = seeded(407 + i);
    const map = makeCanvasTex((ctx, size) => {
      const wash = ctx.createLinearGradient(0, 0, size, 0);
      wash.addColorStop(0, '#263860'); wash.addColorStop(0.72, '#12182f'); wash.addColorStop(1, '#483261');
      ctx.fillStyle = wash; ctx.fillRect(0, 0, size, size);
      for (let y = 1; y < size; y += 8) {
        const occupied = light() > 0.42;
        ctx.fillStyle = '#0e1935'; ctx.fillRect(10, y, size - 20, 6);
        for (let x = 12; x < 242; x += 22) {
          if (light() > (occupied ? 0.56 : 0.11)) continue;
          ctx.globalAlpha = 0.23 + light() * 0.68;
          ctx.fillStyle = light() > 0.18 ? accent : '#ffe2ab';
          ctx.fillRect(x, y, 18, 4);
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = accent; ctx.fillRect(4, 0, 2, size);
    });
    return new THREE.MeshBasicMaterial({ map, toneMapped: false });
  });
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    const dist = 26 + rand() * 9;
    const h = 8 + rand() * 13;
    const w = 3 + rand() * 4;
    const body = new THREE.BoxGeometry(w, h, w);
    const uv = body.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setY(j, uv.getY(j) * h / (w * 2.5));
    const b = new THREE.Mesh(body, facades[i % facades.length]);
    b.position.set(Math.cos(a) * dist, h / 2 - 4, Math.sin(a) * dist);
    group.add(b);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.18, w + 0.08), i % 2 ? cyanNeon : pinkNeon);
    strip.position.set(b.position.x, h - 4.4, b.position.z);
    group.add(strip);
  }

  const l1 = new THREE.PointLight(0x2bf5df, 22, 22, 1.4);
  l1.position.set(-4, 4.5, -4);
  const l2 = new THREE.PointLight(0xff4db8, 22, 22, 1.4);
  l2.position.set(6, 4.2, 3);
  group.add(l1, l2);

  group.updateMatrixWorld(true);
  return {
    id: 'cyber-rooftop',
    label: '赛博霓虹天台',
    group,
    colliders,
    benches,
    movables,
    suggestedAtmosphere: 'night',
    getSurfaceType: () => 'stone',
    update: (time) => {
      l1.intensity = 19 + Math.sin(time * 2.4) * 3.5;
      l2.intensity = 19 + Math.cos(time * 3.1) * 3.5;
    },
  };
}

/** 3. Cozy Forest Campsite */
function buildForestCampsite(): ThemedMapResult {
  const group = new THREE.Group();
  group.name = '温馨森林露营地';
  const colliders: THREE.Mesh[] = [];
  const benches: BenchSpot[] = [];
  const movables = new Map<string, MovableItem>();
  const { registerMovable, addBox, addBench } = makeHelper(group, colliders, movables, benches, 'camp');

  const meadowTex = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#4f7a53';
    ctx.fillRect(0, 0, s, s);
    const r = seeded(551);
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(115,156,96,0.32)' : 'rgba(54,88,58,0.3)';
      ctx.fillRect(r() * s, r() * s, 2, 5);
    }
  }, 44, 44);

  const groundMat = new THREE.MeshStandardMaterial(meadowTex ? { map: meadowTex, roughness: 0.95 } : { color: 0x4f7a53, roughness: 0.95 });
  const dirt = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#92674f'; ctx.fillRect(0, 0, s, s);
    grain(ctx, s, 6);
  }, 4, 4);
  const wood = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#ae7555'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = '#694447'; ctx.fillRect(0, y, s, 2);
      ctx.fillStyle = '#dda869'; ctx.fillRect(0, y + 2, s, 2);
    }
    grain(ctx, s, 39);
  });
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirt, bumpMap: dirt, bumpScale: 0.015, roughness: 0.94 });
  const logMat = new THREE.MeshStandardMaterial({ map: wood, color: 0xb4a0a3, roughness: 0.88 });
  const deckWood = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.82 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x899491, roughness: 0.88 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.isEnvironmentCollider = true;
  colliders.push(ground);
  group.add(ground);

  // Warm dirt clearing around campfire
  const clearing = new THREE.Mesh(new THREE.CircleGeometry(5.8, 40), dirtMat);
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = 0.012;
  clearing.receiveShadow = true;
  group.add(clearing);

  // Central Campfire with stone ring + animated flames + rising embers
  const fireGroup = new THREE.Group();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat);
    rock.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
    rock.scale.y = 0.7;
    rock.castShadow = true;
    rock.userData.isEnvironmentCollider = true;
    colliders.push(rock);
    fireGroup.add(rock);
  }
  for (let i = 0; i < 3; i += 1) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), logMat);
    stick.position.y = 0.14;
    stick.rotation.set(0.45, (i / 3) * Math.PI, Math.PI / 2 - 0.3);
    fireGroup.add(stick);
  }
  const flame = (base: number, tip: number, lean: number) => {
    const geo = new THREE.LatheGeometry([[0, 0], [0.26, 0.07], [0.32, 0.23], [0.24, 0.42], [0.14, 0.64], [0, 1]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 16);
    const pos = geo.attributes.position;
    const colors: number[] = [];
    const hot = new THREE.Color(base), cool = new THREE.Color(tip), color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i);
      pos.setX(i, pos.getX(i) + lean * h * Math.sin(7 * h));
      color.lerpColors(hot, cool, h).multiplyScalar(1.5 - h * 0.5);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.84, depthWrite: false }));
    mesh.position.y = 0.15;
    return mesh;
  };
  const outerFlame = flame(0xffc136, 0xf13820, 0.16);
  const innerFlame = flame(0xfff3c0, 0xffb01b, -0.23);
  innerFlame.geometry.scale(0.88, 0.74, 0.88).translate(0, 0, 0.13);
  innerFlame.renderOrder = 1;
  const fireLight = new THREE.PointLight(0xff9942, 6, 15, 1.4);
  fireLight.position.y = 1.1;
  fireGroup.add(outerFlame, innerFlame, fireLight);
  group.add(fireGroup);
  registerMovable(fireGroup, '中心篝火');

  // 4 Log Seats around campfire
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const dist = 2.65;
    addBench(Math.cos(a) * dist, Math.sin(a) * dist, Math.atan2(-Math.cos(a), -Math.sin(a)), `营火圆木椅 ${i + 1}`, logMat, stoneMat, 'log');
  }

  // Two Pitched A-Frame Prism Tents (crisp ExtrudeGeometry + dark doorway + warm camp lantern!)
  const tentShape = new THREE.Shape();
  tentShape.moveTo(-1.35, 0);
  tentShape.lineTo(0, 1.95);
  tentShape.lineTo(1.35, 0);
  tentShape.closePath();
  const tentGeo = new THREE.ExtrudeGeometry(tentShape, { depth: 2.6, bevelEnabled: false });
  tentGeo.translate(0, 0, -1.3);

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-0.62, 0);
  doorShape.lineTo(0, 1.18);
  doorShape.lineTo(0.62, 0);
  doorShape.closePath();
  const doorGeo = new THREE.ShapeGeometry(doorShape);

  const makeTent = (x: number, z: number, yaw: number, color: number, label: string) => {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    tg.rotation.y = yaw;
    const body = new THREE.Mesh(tentGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    body.castShadow = true; body.receiveShadow = true;
    body.userData.isEnvironmentCollider = true;
    colliders.push(body);
    const door = new THREE.Mesh(doorGeo, new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: 0.95 }));
    door.position.set(0, 0.01, 1.31);
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.85, 6), logMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, 1.96, 0);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffe9a6, emissive: 0xffb84d, emissiveIntensity: 1.8 }));
    lantern.position.set(0, 1.62, 1.42);
    tg.add(body, door, ridge, lantern);
    group.add(tg);
    registerMovable(tg, label);
  };
  makeTent(-6.2, -4.6, 0.6, 0xe8b27c, '暖橙露营帐篷');
  makeTent(6.4, -4.2, -0.7, 0x87d1b2, '薄荷露营帐篷');

  // Wooden Stargazing Deck with steps
  for (let i = 0; i < 3; i += 1) {
    const h = (i + 1) * 0.2;
    addBox(group, 0, h / 2, -6.5 - i * 0.5, 2.8, h, 0.5, deckWood, true);
  }
  addBox(group, 0, 0.3, -10.4, 7.6, 0.6, 4.8, deckWood, true);

  // Forest Ring of Layered Pine Trees (movable!)
  const rand = seeded(9902);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const r = 13.5 + rand() * 4.5;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    const sc = 0.85 + rand() * 0.5;
    const pg = new THREE.Group();
    pg.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.22 * sc, 1.8 * sc, 7), logMat);
    trunk.position.y = 0.9 * sc; trunk.castShadow = true;
    trunk.userData.isEnvironmentCollider = true;
    colliders.push(trunk);
    pg.add(trunk);
    const pine = treeFoliage().canopy(1, false, 1.8 * sc, sc, i * 2.4);
    const { position, color } = pine.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      const y = position.getY(j);
      const taper = Math.max(0.14, 0.86 - Math.max(0, y) * 0.31);
      position.setXYZ(j, position.getX(j) * taper, y > 0 ? y * 1.56 : y, position.getZ(j) * taper);
      color.setXYZ(j, color.getX(j) * 0.37, color.getY(j) * 0.61, color.getZ(j) * 0.78);
    }
    pine.position.y = 1.8 * sc;
    pine.scale.setScalar(sc);
    pg.add(pine);
    group.add(pg);
    registerMovable(pg, `森林松树 ${i + 1}`);
  }

  // Rising Campfire Embers
  const emberCount = 36;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = Array.from({ length: emberCount }, () => ({ phase: rand() * 6.28, r: 0.1 + rand() * 0.45, y: rand() * 3.5 }));
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffbb52, size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(embers);

  group.updateMatrixWorld(true);
  return {
    id: 'forest-campsite',
    label: '温馨森林露营地',
    group,
    colliders,
    benches,
    movables,
    suggestedAtmosphere: 'sunset',
    getSurfaceType: (pos) => {
      if (pos.y > 0.35) return 'wood';
      if (Math.hypot(pos.x, pos.z) < 5.6) return 'sand';
      return 'grass';
    },
    update: (time, delta) => {
      const flick = Math.sin(time * 13) * 0.12 + Math.cos(time * 19) * 0.08;
      outerFlame.scale.set(1 + flick * 0.5, 1 + flick, 1 + flick * 0.5);
      innerFlame.scale.set(1 - flick * 0.4, 1 + flick * 1.2, 1 - flick * 0.4);
      outerFlame.rotation.y = time * 1.7;
      innerFlame.rotation.y = -time * 2.3;
      fireLight.intensity = 6 + flick * 5;
      const attr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i += 1) {
        const e = emberSeed[i];
        e.y = (e.y + delta * 0.9) % 3.6;
        attr.setXYZ(i, fireGroup.position.x + Math.cos(time * 2 + e.phase) * e.r, 0.35 + e.y, fireGroup.position.z + Math.sin(time * 2.2 + e.phase) * e.r);
      }
      attr.needsUpdate = true;
    },
  };
}

/** 4. Hero's Ruin Sanctuary */
function buildHeroSanctuary(): ThemedMapResult {
  const group = new THREE.Group();
  group.name = '勇者遗迹广场';
  const colliders: THREE.Mesh[] = [];
  const benches: BenchSpot[] = [];
  const movables = new Map<string, MovableItem>();
  const { registerMovable, addBox, addBench } = makeHelper(group, colliders, movables, benches, 'ruin');

  const inlay = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#7a8b98'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      ctx.fillStyle = '#586376'; ctx.fillRect(x, 14, 5, s - 28);
      ctx.fillStyle = '#b7c2c6'; ctx.fillRect(x + 5, 14, 2, s - 28);
    }
    for (const y of [14, 33, s - 46, s - 27]) {
      ctx.fillStyle = '#44485e'; ctx.fillRect(0, y, s, 13);
      ctx.fillStyle = '#efb863'; ctx.fillRect(0, y + 4, s, 4);
    }
    grain(ctx, s);
  });
  const marble = new THREE.MeshStandardMaterial({ map: inlay, bumpMap: inlay, bumpScale: 0.04 });
  const stoneMat = flagstones(1, 1);
  const ancientStone = new THREE.MeshStandardMaterial({ color: 0x849496, roughness: 0.84 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x5c8c69, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xefc052, metalness: 0.68, roughness: 0.28 });
  const crystalMat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, emissive: 0x0b6f74, emissiveIntensity: 0.63, roughness: 0.19,
  });
  const gem = new THREE.LatheGeometry([[0, -1], [0.79, -0.13], [0.87, 0.51], [0, 1]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 7).toNonIndexed();
  const gemColors = new THREE.BufferAttribute(new Float32Array(gem.attributes.position.count * 3), 3);
  const gradient = [0x204688, 0x069ba4, 0x6ef6c8, 0xe1ffff].map(c => new THREE.Color(c));
  for (let i = 0; i < gemColors.count; i++) {
    const c = gradient[Math.round(gem.attributes.uv.getY(i) * 3)];
    const tint = 0.72 + 0.28 * Math.sin(Math.floor(i / 3) * 7);
    gemColors.setXYZ(i, c.r * tint, c.g * tint, c.b * tint);
  }
  gem.setAttribute('color', gemColors);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x85583a, roughness: 0.82 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mossMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.isEnvironmentCollider = true;
  colliders.push(ground);
  group.add(ground);

  // Circular Ancient Plaza
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(12.5, 48), flagstones(7, 7));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.015;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Glowing Magic Rune Teleport Ring
  const runeOuter = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.85, 48),
    new THREE.MeshBasicMaterial({ color: 0x5efce0, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  runeOuter.rotation.x = -Math.PI / 2;
  runeOuter.position.y = 0.025;
  const runeInner = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.65, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  runeInner.rotation.x = -Math.PI / 2;
  runeInner.position.y = 0.028;
  group.add(runeOuter, runeInner);

  // 8 Ancient Columns around amphitheater (movable!)
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const r = 9.4;
    const h = i % 3 === 0 ? 2.2 : 4.2;
    const pg = new THREE.Group();
    pg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, h, 20), marble);
    col.position.y = h / 2; col.castShadow = true; col.receiveShadow = true;
    col.userData.isEnvironmentCollider = true;
    colliders.push(col);
    addBox(pg, 0, 0.22, 0, 1.2, 0.44, 1.2, stoneMat, true);
    if (h > 3) addBox(pg, 0, h + 0.18, 0, 1.25, 0.36, 1.25, stoneMat, false);
    pg.add(col);
    group.add(pg);
    registerMovable(pg, `遗迹石柱 ${i + 1}`);
  }

  // Hero's Stepped Altar Platform
  for (let i = 0; i < 5; i += 1) {
    const h = (i + 1) * 0.2;
    addBox(group, 0, h / 2, -6.4 - i * 0.52, 4.2, h, 0.52, stoneMat, true);
  }
  addBox(group, 0, 0.5, -10.8, 6.4, 1.0, 4.2, stoneMat, true);
  // Hero's Pedestal & Giant Floating Crystal
  const altar = new THREE.Group();
  altar.position.set(0, 1.0, -11.4);
  addBox(altar, 0, 0.45, 0, 1.2, 0.9, 1.2, ancientStone, true);
  const giantCrystal = new THREE.Mesh(gem, crystalMat);
  giantCrystal.position.y = 2.2;
  giantCrystal.scale.set(0.68, 1.08, 0.68);
  altar.add(giantCrystal);
  group.add(altar);
  registerMovable(altar, '勇者圣坛水晶');

  // 4 Floating Crystal Obelisks
  const crystals: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cg = new THREE.Group();
    cg.position.set(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8);
    addBox(cg, 0, 0.35, 0, 0.9, 0.7, 0.9, ancientStone, true);
    const cry = new THREE.Mesh(gem, crystalMat);
    cry.position.y = 1.55;
    cry.scale.set(0.38, 0.62, 0.38);
    cg.add(cry);
    crystals.push(cry);
    group.add(cg);
    registerMovable(cg, `浮空水晶 ${i + 1}`);
  }

  // Treasure Chests (movable!)
  for (const [cx, cz, yaw] of [[-4.8, -5.2, 0.45], [4.8, -5.2, -0.45]] as const) {
    const chest = new THREE.Group();
    chest.position.set(cx, 0, cz);
    chest.rotation.y = yaw;
    addBox(chest, 0, 0.32, 0, 1.0, 0.64, 0.68, woodMat, true);
    addBox(chest, 0, 0.64, 0, 1.04, 0.14, 0.72, goldMat, false);
    addBox(chest, 0, 0.46, 0.35, 0.16, 0.2, 0.06, goldMat, false);
    group.add(chest);
    registerMovable(chest, '勇者宝箱');
  }

  // Stone Benches
  addBench(-5.5, 3.2, Math.PI * 0.65, '遗迹石椅西', stoneMat, ancientStone);
  addBench(5.5, 3.2, -Math.PI * 0.65, '遗迹石椅东', stoneMat, ancientStone);

  const runeLight = new THREE.PointLight(0x5efce0, 3, 12, 1.5);
  runeLight.position.set(0, 2.2, 0);
  group.add(runeLight);

  group.updateMatrixWorld(true);
  return {
    id: 'hero-sanctuary',
    label: '勇者遗迹广场',
    group,
    colliders,
    benches,
    movables,
    suggestedAtmosphere: 'day',
    getSurfaceType: (pos) => (Math.hypot(pos.x, pos.z) < 12.6 ? 'stone' : 'grass'),
    update: (time) => {
      runeInner.rotation.z = time * 0.45;
      runeOuter.rotation.z = -time * 0.25;
      giantCrystal.rotation.y = time * 0.9;
      giantCrystal.position.y = 2.2 + Math.sin(time * 2.2) * 0.16;
      crystals.forEach((c, idx) => {
        c.rotation.y = time * 1.2 + idx;
        c.position.y = 1.55 + Math.sin(time * 2.4 + idx * 1.5) * 0.15;
      });
      runeLight.intensity = 3 + Math.sin(time * 2.5) * 0.8;
    },
  };
}

export function createThemedMap(id: Exclude<MapId, 'park'>): ThemedMapResult {
  if (id === 'sakura-shrine') return buildSakuraShrine();
  if (id === 'cyber-rooftop') return buildCyberRooftop();
  if (id === 'forest-campsite') return buildForestCampsite();
  return buildHeroSanctuary();
}
