import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ThemedMapResult } from '../themed-maps';
import { createParkFoliage } from '../park-scenery';
import { Brush, TAU, type Point } from './brush';
import { Site } from './site';
import { crag, glows } from './effects';

const gold = 0xf9b748, brass = 0xb8622d, cream = 0xffeac4, pine = 0x2e6459;
const navy = 0x25365b, brick = 0xda432a, cedar = 0x693337, leaf = 0x8bc552;

function sanctuary(site: Site, map: ThemedMapResult) {
  const a = new Brush(), filigree = new Brush(), stars = new Brush();
  const slate = 0x6e8093, ivory = 0xc5cacf;
  // Stepped voussoirs, gold inlay and a broken side arcade frame the floating crystal.
  // Cut along the radius of the arch. Rectangular stones overlap along
  // the intrados, leaving two differently coloured faces at the same depth.
  const step = Math.PI / 19, radius = 4.42;
  const chord = (r: number) => 2 * r * Math.tan(step / 2) - .012;
  for (let i = 0; i < 19; i++) {
    const t = (i + .5) * step;
    a.at([radius * Math.cos(t), 3.27 + radius * Math.sin(t), -15.6], 0, () => {
      a.wedge(i % 2 ? slate : ivory, chord(radius - .385), chord(radius + .385), .77, 1.06);
      // Let the capital's gold band pass in front of the first inlay.
      a.box(navy, 0, .147, .568, .707, .183, .19);
      a.box(gold, 0, .142, .694, .695, .044, .076);
      if (i % 3 === 0) {
        a.box(navy, 0, .05, .525, .21, .69, .486);
        a.oval(gold, 0, -.105, .791, .076, .117, .061, 7);
      }
    }, 1, 0, t - Math.PI * .5);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (4.42 + i * 3.1), z = -15.6 + i * .68, h = i === 0 ? 3.45 : i === 1 ? 4.53 : i === 2 ? 3.17 : 2.4;
      a.box(ivory, x, h * .5, z, .83, h, 1.12);
      a.box(slate, x, h * .41, z + .54, .57, h * .73, .092);
      a.box(navy, x, h * .41, z + .63, .161, h * .71, .082);
      for (const y of [.3, h - .36, h - .06]) {
        a.box(slate, x, y, z, 1.17, y === .3 ? .41 : .298, 1.36);
        a.box(gold, x, y + .04, z, 1.18, .064, 1.37);
      }
      if (i === 2) a.at([x - 1.14 * s, h + .9, z], 0, () => a.box(ivory, 0, 0, 0, 4.27, .642, 1.191), 1, 0, -s * .326);
      // Draped tracery and hanging garden vines.
      for (let j = 0; j < 3; j++) {
        const dx = (j - 1) * .327;
        const dy = h - 1.4 - site.random() * 1.82;
        a.curve(pine, [[x + dx, h + .1, z + .51], [x + dx + .13, h - .56, z + .84], [x + dx - .2, dy, z + .92]], .035);
        // Stagger adjacent tendrils in depth. Parallel facets on overlapping
        // leaves can otherwise fall in a single depth-buffer bin at a distance.
        for (let k = 0; k < 9; k++) {
          const layer = .82 + j * .052 + .019 * Math.sin(k * 1.3 + j);
          a.oval(k % 2 ? pine : leaf, x + dx + Math.cos(k * 3) * .17 - .054,
            dy + (h - dy) * k / 9, z + layer, .135, .194, .094, 6);
        }
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = s * (7.37 + i * 4.27);
      crag(a, [x, -1, -24 - site.random() * 5], 4.63, 4.81 + site.random() * 9, i, [0x51969c, 0x82b9b3, 0x9ed584], .21);
    }
    // The frieze borders the existing walkable steps.
    for (let i = 0; i < 6; i++) {
      const y = .25 + i * .204;
      a.box(slate, s * 2.34, y * .5, -6.32 - .5 * i, .41, y, .51);
      a.box(gold, s * 2.34, y, -6.32 - .5 * i, .423, .068, .52);
    }
  }
  for (const item of map.movables.values()) {
    if (!item.label.includes('水晶')) continue;
    const main = item.label.startsWith('勇者');
    const trim = new Brush(), sc = main ? 1.26 : .96;
    trim.at([0, 0, 0], 0, () => {
      for (const h of [.13, .68]) {
        trim.box(navy, 0, h, 0, 1, .125, 1);
        trim.box(gold, 0, h + .062, 0, 1.01, .048, 1.01);
      }
      for (let i = 0; i < 4; i++) trim.at([0, 0, 0], i * Math.PI / 2, () => {
        trim.box(slate, .417, .431, .472, .125, .48, .193);
        trim.box(gold, .41, .431, .568, .049, .441, .046);
        trim.at([0, .434, .475], 0, () => trim.box(gold, 0, 0, 0, .18, .18, .07), 1, 0, Math.PI / 4);
      });
    }, sc);
    const foot = trim.mesh('Engraved plinth');
    foot.userData.movableId = item.id;
    item.object.add(foot);
    if (main) {
      const orb = glows(site, [[0, 2.31, 0]], 2.12, 0x39fbff, 1.06);
      item.object.add(orb);
      for (const r of [1.47, 1.62, 2.09]) filigree.ring(gold, 0, 0, 0, r, r > 1.8 ? .044 : .026, 56);
      for (let i = 0; i < 16; i++) {
        const t = i * TAU / 16;
        filigree.at([0, 0, 0], 0, () => {
          filigree.at([0, 1.884, 0], 0, () => filigree.box(i % 2 ? gold : navy, 0, 0, 0, .224, .224, .095), 1, 0, Math.PI / 4);
          if (i % 2 === 0) filigree.surface(2, 1, (u, v) => [(u - .5) * .27 * (1 - v), 2.09 + v * .634, 0, u === 0 ? brass : gold]);
        }, 1, 0, t);
        // The emissive batch has its own transform, independent of the metal rim.
        stars.at([-1.884 * Math.sin(t), 1.884 * Math.cos(t), .067], 0,
          () => stars.box(0x7affef, 0, 0, 0, .105, .105, .048), 1, 0, t + Math.PI / 4);
      }
      const wheel = new THREE.Group();
      const light = new THREE.MeshBasicMaterial({ vertexColors: true });
      wheel.add(filigree.mesh('Sun wheel', false), stars.mesh('Resonance', false, light));
      wheel.position.set(0, 2.51, -1.54);
      wheel.traverse(child => child.userData.movableId = item.id);
      item.object.add(wheel);
      site.animate.push((t, dt, wind, night, age) => {
        const charge = Math.max(0, 1 - age / 9);
        wheel.rotation.z += dt * (.083 + charge * 1.95);
        wheel.scale.setScalar(1 + charge * .156 * Math.sin(t * 6));
        light.color.setScalar(2 + charge * 4);
        orb.material.uniforms.intensity.value *= 1 + charge * 4;
      });
    }
  }
  site.group.add(a.mesh('Celestial arch', false));
}

function shrine(site: Site) {
  const a = new Brush(), lamps = new Brush();
  const glow: Point[] = [];
  const trees = createParkFoliage(site.random);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = s * (1.73 + j * 1.76);
      a.post(brick, x, 2.43, -9.66, .139, 3.29);
      for (const h of [.97, 3.41, 3.75]) {
        a.post(cedar, x, h, -9.66, .177, .215, 8);
        a.post(gold, x, h - .06, -9.66, .193, .05, 8);
      }
      for (let i = 0; i < 3; i++) a.box(j === 1 ? cedar : brick, x, 3.791 + .09 * i, -9.59, .46 + .365 * i, .11, .694);
    }
    a.box(brick, s * 3.19, 1.275, -7.62, 3.103, .161, .192);
    a.box(cedar, s * 3.19, 1.435, -7.62, 3.16, .134, .216);
    for (let i = 0; i < 8; i++) a.box(brick, s * (1.76 + .415 * i), 1.132, -7.63, .073, .613, .083);
    // Boundary walls, cherry blossoms and lanterns behind the movable trees.
    a.box(0xe6b491, s * 10.88, .787, -13.82, 12.48, 1.574, .263);
    a.box(navy, s * 10.84, 1.649, -13.82, 12.71, .189, .675);
    for (let i = 0; i < 5; i++) a.box(cedar, s * (4.95 + i * 2.93), .84, -13.674, .264, 1.68, .22);
    for (let i = 0; i < 5; i++) {
      const x = s * (5.72 + i * 3.39), z = -14.66 - (i % 2) * 2.13, y = 2.38 + site.random() * 1.29;
      a.line(0x664153, [x, 0, z], [x + s * .27, y, z], .222, 7);
      const crown = trees.canopy(3, false, y, 1, i * 3.136);
      crown.castShadow = false;
      crown.position.set(x, y, z);
      crown.scale.set(1.32, 1.26, 1.3);
      site.group.add(crown);
    }
    for (const y of [2.251, 3.934]) {
      const x = s * (y > 3 ? 2.69 : 3.47);
      const h = y > 3 ? 3.045 : y;
      const z = y > 3 ? -9.34 : -9.41;
      lamps.oval(0xff9f51, x, h, z, .327, .454, .32, 12);
      for (const end of [-1, 1]) a.post(cedar, x, h + end * .422, z, .201, .118);
      a.post(gold, x, (3.9 + h) / 2, z, .026, 3.9 - h, 5);
      glow.push([x, h, z + .31]);
    }
    const bed = trees.flowerBed(2.6, 1.164);
    bed.position.set(s * 3.854, 0, -5.8);
    bed.rotation.y = s * .22;
    bed.castShadow = false;
    site.group.add(bed);
  }
  a.box(cedar, 0, 3.977, -9.291, 8.625, .232, .358);
  a.box(brick, 0, 4.069, -9.108, 8.752, .091, .128);
  a.box(gold, 0, 4.13, -9.083, 8.796, .039, .153);
  a.box(navy, 0, 3.464, -9.073, .769, 1.03, .164);
  a.box(gold, 0, 3.954, -8.968, .856, .08, .11);
  a.box(gold, 0, 3.002, -8.968, .856, .08, .11);
  a.ring(gold, 0, 3.48, -8.949, .248, .029, 20);
  for (let k = 0; k < 5; k++) a.at([0, 3.48, -8.948], 0, () => {
    a.oval(0xff9fba, 0, .107, 0, .067, .101, .032, 6);
  }, 1, 0, k * TAU / 5);
  for (let i = 0; i < 3; i++) {
    const points: Point[] = [];
    for (let k = 0; k <= 40; k++) {
      const f = k / 40;
      points.push([(f - .5) * 5.6, 3.556 - .815 * Math.sin(f * Math.PI) + .037 * Math.sin(k * 2 + i * 2), -9.024 + .061 * Math.cos(k * 2 + i * 2)]);
    }
    a.curve(0xe9ab58, points, .049, 47, 4);
  }
  for (let k = -3; k <= 3; k++) {
    const h = 3.557 - .815 * Math.cos(k * .338);
    a.surface(1, 8, (u, v) => [k * .587 + .115 * u + (Math.floor(v * 8) % 3) * .048, h - v * .5, -8.98 + v * .102, cream]);
  }
  site.group.add(a.mesh('Festival garlands', false), lamps.mesh('Paper lanterns', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, glow, 1.31, 0xff7d36, .89);
  swarm(site, true);
}

/** Paper petals or fireflies. Use the same mesh for the ambient drift and stamp flourish. */
function swarm(site: Site, petals: boolean) {
  const count = site.compact ? 105 : 203;
  const g = new THREE.CircleGeometry(1, 7);
  const mat = new THREE.MeshBasicMaterial({ color: petals ? 0xffc3de : 0xffce49, side: THREE.DoubleSide });
  if (!petals) mat.color.multiplyScalar(2.64);
  const points = new THREE.InstancedMesh(g, mat, count);
  const dummy = new THREE.Object3D();
  points.frustumCulled = false;
  points.raycast = () => { };
  points.name = petals ? 'Spring gust' : 'Fireflies';
  site.group.add(points);
  site.animate.push((t, dt, wind, night, age) => {
    const gain = Math.sin(Math.min(1, age / 11) * Math.PI);
    points.count = age < 11 ? count : petals ? 0 : Math.floor(count * .35);
    points.visible = points.count > 0;
    if (!points.visible) return;
    for (let i = 0; i < points.count; i++) {
      const alpha = t * .37 + i * 2.38;
      const r = 2.6 + Math.sin(alpha * .42 + i) * 1.89 + gain * 2.04;
      const x = petals ? Math.sin(i * 46.33 + t * .65) * 7.54 : Math.cos(alpha) * r;
      const z = petals ? -2.27 + Math.cos(i * 6.03 + t * .56) * 4.41 : -1.11 + Math.sin(alpha) * r;
      const y = petals ? (9 + i * 3.129 - (t * .832 % 7)) % 7 : .36 + (Math.sin(alpha + i * 9.2) + 1) * (.81 + gain * 2.4);
      dummy.position.set(x, y, z);
      const size = petals ? .045 * gain : .022 * (.76 + .56 * Math.sin(t * 3.3 + i * 7)) * (1 + gain * .426);
      dummy.scale.set(size, size * (petals ? 1.51 : 1), size);
      dummy.rotation.set(petals ? t + i : 0, petals ? Math.cos(alpha) : 0, alpha);
      dummy.updateMatrix();
      points.setMatrixAt(i, dummy.matrix);
    }
    points.instanceMatrix.needsUpdate = true;
  });
}


function campground(site: Site, map: ThemedMapResult) {
  const a = new Brush(), glow = new Brush();
  const trees = createParkFoliage(site.random);
  const lights: Point[] = [];
  const cloth = [0xdc592b, 0xfcc76b, 0xffeed2, 0x20898c, 0x96b844];
  for (const { object, id, label } of map.movables.values()) {
    if (label === '中心篝火') {
      const bloom = glows(site, [[0, .506, 0]], 1.23, 0xff7d36, 1.28);
      object.add(bloom);
    }
    if (!label.endsWith('帐篷')) continue;
    const trim = new Brush();
    for (const s of [-1, 1]) {
      trim.line(cream, [0, 1.92, 1.336], [s * 1.29, .02, 1.35], .038, 6);
      trim.line(cedar, [0, 1.23, 1.33], [s * .67, .02, 1.36], .037, 6);
      for (const dz of [-1.21, 1.19]) {
        trim.line(gold, [s * .46, 1.38, dz], [s * 1.819, .001, dz * 1.38], .012, 4);
        trim.post(cedar, s * 1.819, .141, dz * 1.38, .039, .274, 5);
      }
      for (let i = 0; i < 3; i++) trim.at([s * (1.27 - .129 * i), .138 + .19 * i, 0], 0, () => {
        trim.box([cedar, cream, brass][i], 0, 0, 0, .103, .154, 2.67);
      }, 1, 0, s * .555);
    }
    const fringe = trim.mesh('Canvas trim', false);
    fringe.userData.movableId = id;
    object.add(fringe);
  }
  // The stargazing deck keeps a clear entrance for navigation.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = s * 3.52, z = -8.491 - j * 1.914;
      a.post(cedar, x, 2.17, z, .098, 3.14, 8);
      a.post(brass, x, 3.68, z, .163, .146, 8);
      a.oval(gold, x, 3.819, z, .121, .108, .121, 7);
      if (j === 2) continue;
      for (const y of [.96, 1.3]) a.line(cedar, [x, y, z], [x, y, z - 1.92], .062);
    }
    for (let i = 0; i < 4; i++) {
      const x = s * (4.85 + site.random() * 6.52), z = -8.72 + site.random() * 3.56;
      const bed = trees.hedgeTrim(2.71, .688, .789);
      bed.position.set(x, 0, z);
      bed.castShadow = false;
      site.group.add(bed);
    }
    // Frame a hanging-hammock station with the two side posts.
    a.curve(0xe09656, [[s * 3.52, 2.09, -8.49], [s * 3.52, 1.37, -10.31], [s * 3.52, 2.09, -12.31]], .056);
    a.surface(8, 12, (u, v) => [s * 3.52 + (u - .5) * Math.sin(v * Math.PI) * 1.45,
    2.094 - (1.158 - .43 * Math.abs(u - .5)) * Math.sin(v * Math.PI), -8.49 - 3.821 * v, u < .22 || u > .78 ? brick : cream]);
  }
  for (let j = 0; j < 2; j++) {
    const path: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, y = 3.61 - (j ? .96 : 1.13) * Math.sin(u * Math.PI), x = (u - .5) * 7.04, z = -8.49 - j * 3.828;
      path.push([x, y, z]);
      if (i % 2 === 0) continue;
      if (j) a.surface(2, 2, (v, f) => [x + (v - .5) * .52 * (1 - f), y - .54 * f, z + .066 * Math.sin(f * Math.PI), cloth[(i + 1) % 5]]);
      else {
        a.post(cedar, x, y - .056, z, .028, .112, 6);
        glow.oval(0xffe493, x, y - .169, z, .092, .128, .092, 7);
        lights.push([x, y - .168, z]);
      }
    }
    a.curve(cedar, path, .019, 24);
  }
  for (let i = -4; i <= 4; i++) {
    a.post(bronzeWood, i * .854, 1, -12.24, .069, .95, 7);
    if (i < 4) for (const y of [1.1, 1.51]) a.line(cedar, [i * .854, y, -12.24], [(i + 1) * .854, y, -12.24], .063, 6);
  }
  const forest = new Brush();
  for (let i = 0; i < 27; i++) {
    const theta = i * TAU / 27;
    const x = Math.sin(theta) * 21, z = Math.cos(theta) * 21, h = 2.01 + site.random() * 3.05;
    crag(forest, [x, -1, z], 5.23, h, i * 3.83, [0x2c5e57, 0x447345, 0x81a14f], .14);
  }
  site.group.add(forest.mesh('Pine ridge', false), a.mesh('Lookout deck'), glow.mesh('Camp lights', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, lights, .759, 0xff963d, 1.53);
  swarm(site, false);
}
const bronzeWood = 0x914f34;


function skyline(site: Site, map: ThemedMapResult) {
  const city = new Brush(), neon = new Brush();
  const steel = 0x253654, cyan = 0x43ffef, pink = 0xf347b0;
  for (const { label, id, object } of map.movables.values()) {
    if (!label.startsWith('霓虹招牌')) continue;
    const y = object.children[1].position.y;
    const hardware = new Brush();
    for (const s of [-1, 1]) {
      hardware.box(steel, s * 1.816, y * .5, 0, .12, y, .195);
      hardware.box(steel, 0, y + s * .861, 0, 4.68, .138, .24);
      hardware.line(steel, [s * 1.816, y - .91, 0], [0, y * .379, 0], .081, 0);
      for (let j = 0; j < 3; j++) hardware.box(steel, s * 2.265, y + j * .628 - .632, 0, .164, .243, .377);
    }
    const post = hardware.mesh('Sign supports', false);
    post.userData.movableId = id;
    object.add(post);
  }
  // At 43 metres, separate neon rails can be narrower than a phone pixel.
  // Bake one linear-light column per tower. The continuous falloff preserves
  // the integrated brightness of a 77 mm strip as it crosses pixel centres.
  const towers: THREE.BoxGeometry[] = [];
  const columns = 35, rows = 512;
  const pixels = new Uint8Array(columns * rows * 4);
  for (let i = 0; i < columns; i++) {
    const angle = i * TAU / columns;
    const x = Math.cos(angle) * 43, z = Math.sin(angle) * 43, h = 8 + site.random() * 22;
    const color = new THREE.Color([pink, cyan, 0x677adb][i % 3]);
    const wall = new THREE.BoxGeometry(6.1, h, 5.5);
    const tint = new THREE.Color(i % 2 ? 0x254162 : 0x3a396a);
    const { position, uv } = wall.attributes;
    const paint = new THREE.BufferAttribute(new Float32Array(3 * position.count), 3);
    for (let j = 0; j < position.count; j++) {
      uv.setXY(j, (i + .5) / columns, (h * .5 - position.getY(j)) / 32);
      paint.setXYZ(j, tint.r, tint.g, tint.b);
    }
    wall.setAttribute('color', paint);
    towers.push(wall.translate(x, h * .5 - 5, z));
    city.post(steel, x, h - 4, z, .064, 3.82, 5);
    neon.oval(pink, x, h - 2.01, z, .115, .198, .115, 6);
    for (let k = 0; k < 12; k++) {
      if (site.random() <= .26) continue;
      const line = (1 + k * 1.24) * rows / 32;
      for (let row = Math.floor(line) - 3; row <= Math.floor(line) + 3; row++) {
        const gain = 255 * .58 * Math.exp(-.5 * ((row + .5 - line) / .85) ** 2);
        pixels.set([color.r * gain, color.g * gain, color.b * gain, 255], 4 * (row * columns + i));
      }
    }
  }
  const bands = new THREE.DataTexture(pixels, columns, rows);
  bands.magFilter = bands.minFilter = THREE.LinearFilter;
  bands.needsUpdate = true;
  const walls = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveMap: bands });
  site.group.add(new THREE.Mesh(mergeGeometries(towers), walls));
  city.box(steel, 0, 5.82, -19.62, 47, .72, 1.61);
  for (let i = -3; i <= 3; i++) {
    const x = i * 6.82;
    city.box(steel, x, 2.56, -19.62, .675, 6.42, 1.36);
    for (const s of [-1, 1]) city.line(steel, [x, 3.16, -19.62], [x + s * 2, 5.7, -19.62], .392, 0);
  }
  for (const y of [5.529, 6.152]) neon.box(y > 6 ? pink : cyan, 0, y, -18.804, 46.96, .072, .053);
  for (const s of [-1, 1]) {
    // Inset city markings and fine power lines above the parapet.
    for (let i = 0; i < 11; i++) {
      neon.box(i % 3 ? cyan : pink, 2.394 * s, .021, -9.3 + i * .91, .04, .003, i % 3 ? .775 : .174);
      city.box(navy, 2.436 * s, .01, -9.3 + i * .91, .218, .013, .864);
    }
    for (let i = 0; i < 3; i++) {
      const z = -14.25 + i * 6.81;
      city.post(steel, 9.56 * s, 3.18, z, .157, 6.5, 8);
      for (const y of [5.216, 6.12]) {
        city.box(steel, 9.56 * s, y, z, 2.27, .14, .16);
        neon.box(i % 2 ? pink : cyan, 9.56 * s, y + .12, z, 2.16, .051, .115);
        for (const dx of [-.63, .63]) {
          const x = s * 9.56 + dx;
          city.curve(steel, [[x, y + .241, z], [x, y - .782, z + 3.52], [x, y + .241, z + 6.81]], .043, 12);
        }
      }
    }
  }
  const cars = new Brush();
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 4.62;
    cars.box(0x667791, x, 0, 0, 4.42, 1.21, 1.31);
    cars.box(0x17294e, x, .083, .649, 4.41, .75, .137);
    for (let j = 0; j < 5; j++) cars.box(j % 3 ? 0x8feffd : cream, x + (j - 2) * .794, .129, .734, .682, .461, .036);
    cars.box(pink, x, -.428, .685, 4.41, .114, .073);
  }
  const metro = cars.mesh('Skytrain', false, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const leds = new THREE.MeshBasicMaterial({ vertexColors: true });
  site.group.add(city.mesh('High line', false), neon.mesh('Runway', false, leds), metro);
  // Rain is a single dynamic line buffer. A second moving light is unnecessary.
  const count = site.compact ? 341 : 848;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 6), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const lines = new THREE.BufferGeometry().setAttribute('position', positions);
  for (let i = 0; i < count; i++) {
    const x = site.random() * 32 - 16, z = site.random() * 31 - 18;
    positions.setXYZ(i * 2, x, site.random() * 13, z);
    positions.setXYZ(i * 2 + 1, x - .03, 0, z);
  }
  const rain = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x88ccff, transparent: true, opacity: .24, depthWrite: false, fog: false }));
  rain.frustumCulled = false;
  rain.raycast = () => { };
  site.group.add(rain);
  site.animate.push((time, dt, wind, night, age) => {
    const pass = age < 9 ? age / 9 : (time % 24) / 12;
    metro.visible = pass <= 1;
    metro.position.set(62 * pass - 31, 6.861, -19.62);
    leds.color.setScalar(age < 9 ? 1.851 + .533 * Math.sin(time * 4.5) : 1.03);
    walls.emissiveIntensity = leds.color.r;
    rain.visible = night;
    if (!night) return;
    for (let i = 0; i < count; i++) {
      const y = (positions.getY(i * 2) + 13 - dt * (7.1 + i % 4)) % 13;
      positions.setY(i * 2, y);
      positions.setY(i * 2 + 1, y + .224);
    }
    positions.needsUpdate = true;
  });
}

export function completeLandmark(map: ThemedMapResult, compact: boolean) {
  const site = new Site(map.id, compact, 633);
  if (map.id === 'sakura-shrine') shrine(site);
  else if (map.id === 'hero-sanctuary') sanctuary(site, map);
  else if (map.id === 'forest-campsite') campground(site, map);
  else skyline(site, map);
  const effects = site.finish(map.suggestedAtmosphere, 'stone');
  map.group.add(effects.group);
  map.group.updateMatrixWorld(true);
  const update = map.update;
  map.celebrate = effects.celebrate;
  map.update = (...args) => {
    update(...args);
    effects.update(...args);
  };
  return map;
}
