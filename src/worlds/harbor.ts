import * as THREE from 'three';
import { Brush, TAU, type Point } from './brush';
import { water, glows, crag } from './effects';
import { Site, paving } from './site';

const red = 0xe24636, cherry = 0x962b37, white = 0xfff3d9, gold = 0xf9bb54;
const blue = 0x22517b, steel = 0x264157, tile = 0xc85e43, rope = 0xffce86;

function lighthouse(site: Site, x: number, z: number) {
  const a = new Brush();
  const beam = new Brush();
  const s = site.compact ? 24 : 36;
  a.at([x, 0, z], -.27, () => {
    a.turn(0x848996, 0, 0, [[-1, 2.45], [.24, 2.12], [.38, 1.87], [.4, 0]], s);
    a.turn(blue, 0, 0, [[.4, 1.48], [.57, 1.48], [.68, 1.37]], s);
    a.turn(white, 0, 0, [[.62, 1.35], [.93, 1.25], [1.97, 1.15]], s);
    a.turn(red, 0, 0, [[1.97, 1.15], [2.98, 1.05]], s);
    a.turn(white, 0, 0, [[2.98, 1.05], [4.03, .94]], s);
    a.turn(red, 0, 0, [[4.03, .94], [4.98, .84]], s);
    a.turn(white, 0, 0, [[4.98, .84], [5.29, .83], [5.61, 1.16]], s);
    for (const [y, r] of [[.79, 1.33], [.96, 1.26], [5.24, .893], [5.56, 1.15]]) a.post(white, 0, y, 0, r, .074, s);
    a.post(blue, 0, 5.68, 0, 1.24, .19, s);
    a.post(red, 0, 5.77, 0, 1.26, .08, s);
    for (let i = 0; i < 20; i++) {
      const angle = i * TAU / 20;
      a.at([0, 0, 0], angle, () => {
        a.post(steel, 0, 6.07, 1.16, .022, .55, 6);
        if (i % 2 === 0) a.line(blue, [0, 5.24, .84], [0, 5.61, 1.16], .062, 0);
        if (i % 4 === 0) {
          for (const h of [1.41, 3.5, 4.54]) {
            const r = 1.48 - h * .1;
            a.at([0, h, r], 0, () => {
              a.box(h > 4 ? cherry : blue, 0, 0, 0, .3, .5, .14);
              a.box(0x96e2f9, 0, 0, .08, .222, .426, .015);
              a.box(steel, 0, 0, .093, .016, .43, .016);
              a.box(steel, 0, .05, .093, .23, .021, .016);
              a.box(white, 0, -.26, .06, .38, .082, .19);
            }, 1, -.105);
          }
        }
      });
    }
    for (const y of [5.98, 6.3]) a.at([0, y, 0], 0, () => a.ring(steel, 0, 0, 0, 1.16, .027, 32), 1, Math.PI / 2);
    a.post(red, 0, 5.92, 0, .747, .33, s);
    a.post(gold, 0, 6.1, 0, .75, .045, s);
    a.turn(steel, 0, 0, [[6.08, .55], [6.85, .55]], s);
    for (let i = 0; i < 10; ++i) {
      a.at([0, 0, 0], TAU * i / 10, () => {
        a.post(steel, 0, 6.48, .693, .048, .8, 6);
        a.line(steel, [0, 6.12, .68], [.39, 6.83, .56], .019);
      });
    }
    a.post(cherry, 0, 6.895, 0, .913, .11, s);
    a.turn(red, 0, 0, [[6.93, .92], [7.09, .8], [7.37, .49], [7.45, .16], [7.49, 0]], s);
    for (let i = 0; i < 10; ++i) a.at([0, 0, 0], i * TAU / 10, () => a.line(0xff9670, [0, 7.45, .2], [0, 6.98, .92], .018));
    a.post(gold, 0, 7.74, 0, .038, .68, 8);
    a.oval(gold, 0, 7.55, 0, .115, .16, .115);
    a.line(gold, [-.435, 7.91, 0], [.414, 7.91, 0], .022);
    a.surface(2, 1, (u, v) => [-.48 + u * .23, 7.91 + (v - .5) * u * .24, 0, gold]);
    // Brass steps and the blue arched keeper's door on the quay side.
    a.box(blue, 0, 1, 1.31, .67, 1.1, .13);
    a.oval(blue, 0, 1.54, 1.31, .335, .32, .066);
    a.ring(gold, 0, 1.47, 1.4, .135, .023, 16);
    a.oval(gold, .18, 1.06, 1.41, .048, .048, .05);
    for (let j = 0; j < 3; j++) a.box(0x9393a2, 0, .455 - .062 * j, 1.58 + j * .21, 1.01, .09, .24);
  });
  beam.post(0xffec89, x, 6.48, z, .65, .74, 24);
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lens = beam.mesh('Fresnel lens', false, glass);
  site.group.add(a.mesh('Signal tower', false), lens);
  const glow = glows(site, [[x, 6.5, z + .74]], 2.3, 0xffc255, 1.4);
  site.animate.push(time => {
    const flash = Math.pow(Math.max(0, Math.cos(time * 1.38)), 14);
    glass.color.setRGB(1.5 + flash * 3, 1.03 + flash, .77 + flash);
    glow.material.uniforms.intensity.value *= .36 + 2.5 * flash;
  });
}

function cottage(a: Brush, position: Point, yaw: number, scale: number, color: number) {
  const [wall, base, edge, pitch, sunlit, crest] = color === red
    ? [0xffe1b8, 0xc6694a, steel, 0x237988, 0x31979b, 0x63bba9]
    : color === blue
      ? [0xffedcd, 0xe7ac6d, cherry, tile, 0xe57346, 0xf48858]
      : [0xffcb9a, 0xb75954, 0x62304b, 0x9e3752, 0xbb4c50, 0xe77357];
  const stack = color === blue ? 1.27 : -1.27;
  a.at(position, yaw, () => {
    a.box(wall, 0, 1.13, 0, 3.64, 2.26, 2.9);
    a.box(base, 0, -.31, 0, 3.74, 1.26, 2.99);
    a.box(0xfff9dc, 0, 2.23, 0, 3.77, .16, 3.03);
    a.box(pitch, stack, 2.93, -.45, .39, 1.43, .42);
    a.box(edge, stack, 3.67, -.45, .52, .16, .51);
    for (const side of [-1, 1]) {
      a.at([0, 0, 0], side === 1 ? 0 : Math.PI, () => {
        a.surface(2, 1, (u, v) => [(u - .5) * 3.64 * (1 - v), 2.26 + v * 1.25, 1.45, white]);
        a.ring(color, 0, 2.58, 1.48, .19, .066, 12);
        a.oval(blue, 0, 2.58, 1.48, .15, .15, .03, 8);
        a.box(color, 0, .82, 1.49, .76, 1.64, .1);
        for (let i = 0; i < 4; i++) a.box(0x202f52, -.26 + i * .17, .82, 1.545, .018, 1.58, .018);
        for (const x of [-1.08, 1.08]) {
          a.box(color, x, 1.26, 1.5, .76, 1.05, .15);
          a.box(0x4684ae, x, 1.26, 1.59, .62, .87, .04);
          for (const sign of [-1, 1]) {
            a.box(color, x + sign * .465, 1.26, 1.489, .18, .94, .06);
            for (let k = 0; k < 5; k++) a.box(0x255075, x + sign * .465, .92 + k * .17, 1.528, .148, .053, .04);
          }
          a.box(white, x, 1.26, 1.62, .05, .89, .04);
          a.box(white, x, 1.26, 1.63, .62, .05, .04);
          a.box(0x28707e, x, .76, 1.68, .91, .26, .36);
          a.oval(0x72a445, x, .92, 1.69, .45, .13, .15, 7);
        }
        a.at([1.02, 2.912, 0], 0, () => {
          a.box(edge, 0, 0, 0, 2.61, .14, 3.56);
          for (let j = 0; j < 6; j++) a.box(j % 2 ? pitch : sunlit, (j - 2.5) * .421, .107, 0, .419, .07, 3.55);
          for (let j = 0; j < 13; j++) a.box(crest, 0, .14, -1.7 + j * .28, 2.56, .054, .067);
        }, 1, 0, -.553);
      });
    }
    a.line(edge, [0, 3.715, -1.82], [0, 3.715, 1.82], .114, 8);
  }, scale);
}

function sailboat(site: Site, x: number, z: number, size: number, index: number) {
  const a = new Brush();
  const tint = [red, blue, 0x1fae94, gold][index % 4];
  for (const s of [-1, 1]) {
    a.surface(14, 4, (u, v) => {
      const t = u * 2 - 1;
      return [1.96 * t * (.78 + .22 * v), .68 * v + .24 * t * t, s * .59 * (1 - t * t) * (.47 + .53 * v),
      v === 1 ? white : v > .65 ? tint : steel];
    });
    a.curve(rope, [[-1.96, .94, 0], [0, .72, s * .58], [1.96, .94, 0]], .043);
    a.line(0xf5deaf, [-1.95 * s, .88, 0], [0, 4.19, 0], .012);
  }
  a.box(white, 0, .698, 0, 2.47, .075, .66);
  a.post(steel, 0, 2.52, 0, .052, 3.87, 7);
  a.line(steel, [-1.55, 1.19, 0], [.21, 1.19, 0], .037);
  a.surface(7, 10, (u, v) => {
    const billow = Math.sin(Math.PI * u) * (1 - .83 * v);
    return [-.07 - u * 1.57 * (1 - v), 1.25 + v * 2.9 + u * .14, .33 * billow,
    (v === .6 || v === .7) ? tint : v === .5 ? gold : 0xfffae4];
  });
  a.surface(6, 8, (u, v) => [.1 + u * 1.53 * (1 - v), 1.05 + v * 2.82, .36 * Math.sin(Math.PI * u) * (1 - v), v < .125 ? tint : 0xfffbde]);
  a.surface(3, 1, (u, v) => [-.69 * u, 4.29 + .28 * (v - .5) * (1 - u), .04 * Math.sin(6 * u), tint]);
  const boat = a.mesh('Regatta ' + index, false);
  boat.scale.setScalar(size);
  site.group.add(boat);
  site.animate.push((time, dt, wind, night, age) => {
    const pass = Math.min(1, age / 14);
    const offset = index < 3 ? 0 : (pass * pass * (3 - 2 * pass) - .5) * 32;
    boat.position.set(x + Math.sin(time * .12 + index) * .34 + offset, -.77 + .1 * Math.sin(time * 1.82 + index * 3), z);
    boat.rotation.set(Math.sin(time + index) * .041, .37 * Math.sin(time * .11 + index), .045 * Math.sin(time * 1.36 + index));
    boat.visible = index < 3 || age < 14;
  });
}

function gulls(site: Site) {
  const count = site.compact ? 6 : 10;
  const a = new Brush();
  for (const s of [-1, 1]) {
    a.surface(5, 2, (u, v) => [u * s, .5 * u - .59 * u ** 3 + (1 - v) * .033, (v - .5) * .26 * (1 - u) + .45 * u * u, u > .76 ? steel : white]);
  }
  const bird = a.mesh('Gull', false);
  const flock = new THREE.InstancedMesh(bird.geometry, bird.material, count);
  const pivot = new THREE.Object3D();
  flock.frustumCulled = false;
  site.group.add(flock);
  site.animate.push((time, dt, wind, night, age) => {
    for (let i = 0; i < count; i++) {
      const a = time * .2 + i * 1.79;
      const r = 6 + 2 * Math.sin(i * 7);
      pivot.position.set(Math.cos(a) * r - 1, 3.61 + i * .31 + Math.cos(a * 3 + i) * .63, -15 + Math.sin(a) * r * .82);
      pivot.scale.set(.36, .39 + .24 * Math.sin(i + time * 4), .36);
      pivot.rotation.set(.11, -a + .47, .32 * Math.cos(a));
      pivot.updateMatrix();
      flock.setMatrixAt(i, pivot.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
    flock.visible = !night;
  });
}

function pier(site: Site) {
  const a = new Brush();
  const wood = 0x95502e;
  for (const side of [-1, 1]) {
    for (const along of [false, true]) {
      const length = along ? 15 : 18;
      a.at(along ? [8.87 * side, 0, 2.5] : [0, 0, 2.5 + side * 7.37], along ? Math.PI / 2 : 0, () => {
        a.box(wood, 0, -.29, 0, length, .56, .33);
        a.box(0xe6ab68, 0, .06, 0, length, .12, .31);
        for (let i = 0; i <= 6; i++) {
          const x = (i - 3) * length / 6;
          if (!along && Math.abs(i - 3) === 3) continue;
          a.post(wood, x, -.36, 0, .147, 2.59, 10);
          a.post(blue, x, .64, 0, .151, .32, 10);
          a.post(white, x, .77, 0, .157, .085, 10);
          a.post(steel, x, .935, 0, .16, .118);
          a.post(0xffc68a, x, 1, 0, .124, .026);
          if (i < 6 && (along || i < 5)) {
            for (const y of [.49, .82]) a.curve(rope, [[x, y, 0], [x + length / 12, y - .223, 0], [x + length / 6, y, 0]], .029, 9);
          }
        }
      });
    }
    // Canvas shade, hanging flags, coiled line and a rack of life buoys.
    a.at([6.7 * side, 0, -1.6], -.42 * side, () => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        a.post(0x966346, sx * 1.82, 1.44, sz * .95, .07, 2.89);
        a.post(gold, sx * 1.82, 2.87, sz * .95, .086, .11);
      }
      a.box(wood, 0, .43, 0, 3.89, .86, 1.61);
      a.box(rope, 0, .94, 0, 4, .17, 1.74);
      for (let j = 0; j < 12; j++) {
        const color = j % 2 ? white : side > 0 ? blue : red;
        a.box(color, -1.84 + j * .337, .46, .82, .324, .77, .045);
        a.surface(3, 10, (u, v) => [-2.03 + (j + u) * .34, 2.64 + Math.sin(v * Math.PI) * .67 + .04 * Math.sin(u * Math.PI), (v - .5) * 2.45, color]);
        a.surface(5, 2, (u, v) => [-2.03 + (j + u) * .34, 2.64 - v * (.136 + .092 * Math.sin(u * Math.PI)), 1.224, color]);
      }
      for (const dx of [-.95, .95]) {
        a.ring(red, dx, .47, .893, .303, .104, 24);
        for (let i = 0; i < 4; i++) a.at([dx, .47, .896], 0, () => a.line(white, [-.089, .293, 0], [.089, .293, 0], .11, 9), 1, 0, i * Math.PI / 2);
      }
      for (let j = 0; j < 6; j++) a.at([-1.48 + j * .59, 1.03, 0], .145 * j, () => {
        a.post(j % 2 ? gold : 0x945b49, 0, .124, 0, .26, .25, 7);
        for (let k = 0; k < 5; k++) a.oval(j % 2 ? red : gold, .16 * Math.sin(k * 3), .264 + .12 * (k === 0 ? 1 : 0), .15 * Math.cos(k * 3), .113, .105, .105, 6);
      });
    });
    site.obstacle([6.7 * side, .52, -1.6], [4.03, 1.04, 1.87], site.group, -.42 * side);
    site.bench(side * 4.91, 2.2, -side * 1.21, '泊船长椅', 0xbd7b4b, steel, gold);
    for (const z of [-3.9, 5.4]) {
      const b = new Brush();
      for (let i = 0; i < 9; i++) b.post(i % 2 ? 0x8c533b : 0xad6b42, 0, .055 + i * .107, 0, .41 + .045 * Math.sin(i / 8 * Math.PI), .11, 12);
      for (const y of [.13, .38, .81]) b.post(steel, 0, y, 0, .467, .061, 12);
      b.post(rope, 0, .98, 0, .429, .058, 12);
      b.post(0x087287, 0, 1.13, 0, .16, .28, 10);
      b.oval(0xf1bc5d, 0, 1.28, 0, .145, .13, .145);
      const barrel = b.mesh('Harbor cask');
      barrel.position.set(3.56 * side, 0, z);
      site.movable(barrel, '海港木桶');
      site.obstacle([0, .47, 0], [.82, .94, .82], barrel);
    }
    const wire: Point[] = [];
    for (let j = 0; j <= 18; j++) {
      const f = j / 18;
      const x = side * (2.35 + f * 5.1), y = 3.84 - 3.75 * f * (1 - f);
      wire.push([x, y, -4.79]);
      if (j % 2 === 1) {
        a.surface(2, 2, (u, v) => [x + (u - .5) * .46 * (1 - v), y - .45 * v, -4.79 + v * v * .16, [blue, white, red, gold][Math.floor(j / 2) % 4]]);
      }
    }
    for (const p of [wire[0], wire[18]]) {
      a.post(wood, p[0], 1.97, p[2], .058, 3.94, 8);
      a.oval(gold, p[0], 4, p[2], .101, .123, .101, 8);
    }
    a.curve(steel, wire, .016, 22);
  }
  site.group.add(a.mesh('Harbor market'));
}

export function beaconBay(compact: boolean) {
  const site = new Site('beacon-bay', compact, 1051);
  water(site);
  paving(site, 'oak', 18, 15, 2.5);
  pier(site);
  lighthouse(site, 3.09, -16.45);
  const island = new Brush();
  const cliff = [0x264873, 0x4e768a, 0x788b84, 0x8aac57, 0xb9dd64];
  for (let i = 0; i < 21; i++) {
    const a = i * TAU / 21;
    const d = 32 + 15 * site.random();
    crag(island, [d * Math.sin(a), -2, d * Math.cos(a)], 5 + 5 * site.random(), 4 + site.random() * 4, i * 3.45, cliff, .19);
  }
  // The cliff path rises behind the houses. Leave an open channel to the left of the light.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = s * (10.65 + i * 5.3), y = .62 + .3 * i + (i % 2) * .69 + (s > 0 ? .45 : 0);
      const z = -20 - .67 * i + (s > 0 ? -.8 : 0);
      crag(island, [x, -2, z], 5.8, y + 2.1, i, cliff);
      if (!compact || i < 3) cottage(island, [x, y, z], -.47 * s + site.random() * .53, .88 + site.random() * .36, [0x258b88, red, blue][(i + (s > 0 ? 1 : 0)) % 3]);
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (9.18 + i * 4.1), z = -15.3 + i * 3;
      crag(island, [x, -1.8, z], 4, .98 + site.random() * 1.21, i, cliff);
    }
  }
  crag(island, [4.85, -2, -17.5], 5.23, 2.15, 12, cliff);
  for (let i = 0; i < 9; i++) crag(island, [1.2 + i * .9, -1.4, -14.65 + site.random() * .77], .87, 1.43 + .41 * site.random(), i, [0x394266, 0x54717a, 0x8c9690]);
  cottage(island, [7.41, .02, -17.5], -.3, 1.13, blue);
  cottage(island, [-14.49, .15, -12.4], .92, 1.3, red);
  site.group.add(island.mesh('Breakwater village', false));
  sailboat(site, -2.96, -12.87, .87, 0);
  sailboat(site, -6.51, -22, .75, 1);
  sailboat(site, -4.62, -29, .72, 2);
  for (let i = 3; i < 8; i++) sailboat(site, (i - 6) * 4.15, -9.9 - (i % 3) * 1.9, .65 + .24 * site.random(), i);
  gulls(site);
  return site.finish('day', 'wood');
}
