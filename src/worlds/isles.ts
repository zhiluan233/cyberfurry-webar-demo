import * as THREE from 'three';
import { Site } from './site';
import { Brush, TAU, type Point } from './brush';
import { drift, glows } from './effects';
import { createParkFoliage } from '../park-scenery';

const cream = 0xffedc0, ochre = 0xe4a64d, brick = 0xca4827, blush = 0xffad66, sand = 0xf0c58c;
const brown = 0x582c29, teal = 0x236977, bronze = 0x985034, leaf = 0x8caa3c, shade = 0x2c6452;

// Paint a winding path over the turf, with chisel marks in the stones and sprouts at their edges.
function turf(site: Site) {
  let map: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    const n = site.compact ? 512 : 1024;
    c.width = c.height = n;
    const ctx = c.getContext('2d')!;
    ctx.scale(n / 1024, n / 1024);
    const rand = site.random;
    ctx.fillStyle = '#84a639';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4100; i++) {
      const x = rand() * 1024, y = rand() * 1024;
      const path = .56 + .18 * Math.sin(y * .008);
      const d = Math.abs(x / 1024 - path);
      const trail = d < .097 || (x - 512) ** 2 + (y - 474) ** 2 < 127 ** 2;
      ctx.fillStyle = trail ? (i % 2 ? '#f1cf97bf' : '#e8bc7edb') : (i % 2 ? '#729e3738' : '#d8cf4449');
      ctx.beginPath();
      ctx.ellipse(x, y, rand() * 54 + 8, rand() * 27 + 4, -.18, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 28000; i++) {
      const x = rand() * 1024, y = rand() * 1024;
      ctx.fillStyle = i % 2 ? '#fff19140' : '#5c52162d';
      ctx.fillRect(x, y, 1 + rand() * 4, .65 + rand() * 2);
    }
    map = new THREE.CanvasTexture(c);
    map.anisotropy = 4;
    map.colorSpace = THREE.SRGBColorSpace;
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 19), new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : leaf, roughness: .96 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2.2;
  floor.receiveShadow = true;
  site.group.add(floor);
  site.perimeter(21.3, 18.5, 2.2);
  const pavers = new Brush();
  for (let i = 0; i < 25; i++) {
    const x = 1.11 + 1.89 * Math.sin(i * .37), z = -6.56 + i * .71;
    for (let k = -1; k <= 1; k++) {
      const t = site.random() * .43;
      pavers.at([x + k * .78, .004 + site.random() * .01, z + .22 * site.random()], t, () => {
        const sides = 7;
        pavers.surface(sides, 2, (u, v) => [
          Math.sin(TAU * u) * .45 * (v === 1 ? 0 : 1) * (.94 + .1 * Math.cos(2 * u * TAU)), v === 0 ? -.075 : .008,
          Math.cos(TAU * u) * .326 * (v === 1 ? 0 : 1), v === 0 ? bronze : (i + k) % 3 ? sand : cream
        ]);
      });
    }
  }
  site.group.add(pavers.mesh('Sunken path', false));
}

function rockIsland(a: Brush, center: Point, w: number, height: number, seed: number) {
  a.at(center, seed, () => {
    const sides = 24;
    a.surface(sides, 9, (u, v) => {
      const t = TAU * u;
      const rib = .107 * Math.sin(t * 6) + .13 * Math.sin(t * 3 + seed) + .083 * Math.cos(t * 10 + seed);
      const r = w * (.04 + Math.sqrt(v) * 1.09 - .2 * v ** 5) * (1 + rib);
      return [r * Math.cos(t), height * ((v - 1) * (.9 + .2 * Math.sin(t * 4 + seed)) + .27 * rib * Math.sin(v * Math.PI)), r * Math.sin(t),
      v < .24 ? 0x44394f : v < .54 ? 0x745669 : v < .72 ? 0xa67265 : v < .82 ? 0xca926a : v < .96 ? shade : leaf];
    });
    a.oval(0xb3ca4a, 0, -.199, 0, w * .97, .31, w * .977, 18);
    for (let i = 0; i < 9; i++) {
      const angle = i * TAU / 9;
      a.at([0, 0, 0], angle, () => {
        a.oval(leaf, 0, -.137, w * .83, w * .225, .209, w * .14, 7);
        a.curve(shade, [[0, -.02, .83 * w], [.12, -.7, .95 * w], [.22, -1.16 - i % 3 * .33, .89 * w]], .066, 5);
      });
    }
  });
}

function mill(site: Site, x: number, z: number, scale: number) {
  const a = new Brush(), panes = new Brush(), sails = new Brush();
  const sides = 20;
  a.turn(cream, 0, 0, [[-.5, 2.43], [.36, 2.23], [3.1, 1.65], [5.17, 1.21]], sides);
  a.turn(bronze, 0, 0, [[0, 2.38], [.49, 2.261], [.64, 2.276]], sides);
  a.turn(brown, 0, 0, [[4.78, 1.39], [5.09, 1.61], [5.21, 1.68]], sides);
  a.turn(brick, 0, 0, [[5.16, 1.74], [5.38, 1.5], [5.66, 1.48], [6.14, 1.05], [6.64, .33], [6.72, 0]], sides);
  for (const h of [.62, 2.29, 4.76, 5.19]) a.post(ochre, 0, h, 0, h > 5 ? 1.79 : 2.45 - h * .204, .119, sides);
  for (let i = 0; i < 12; i++) {
    const angle = TAU * i / 12;
    a.at([0, 0, 0], angle, () => {
      a.line(0xf57940, [0, 5.42, 1.53], [0, 6.62, .346], .041);
      a.line(brown, [0, .66, 2.26], [0, 4.85, 1.34], .099, 0);
      a.line(brown, [0, 1.36, 2.1], [1.01, 2.24, 1.69], .085, 0);
      a.line(0xaa5c36, [0, 2.29, 1.99], [.749, 4.7, 1.158], .069, 0);
      a.line(bronze, [0, 1.59, 2.099], [0, 2.31, 2.678], .144, 0);
      a.post(brown, 0, 2.79, 2.61, .051, .829, 6);
      a.post(ochre, 0, 3.18, 2.61, .075, .119, 7);
      if (i % 2) {
        for (const h of [1.31, 3.62]) {
          const r = 2.46 - .207 * h;
          a.at([0, h, r], 0, () => {
            a.box(teal, 0, 0, 0, .59, 1.02, .179);
            a.box(brown, 0, .081, .168, .037, .789, .047);
            a.box(brown, 0, .079, .169, .472, .049, .048);
            a.box(teal, 0, -.45, .08, .768, .138, .269);
            for (const s of [-1, 1]) a.box(brick, s * .366, -.016, .097, .166, .84, .091);
          }, 1, -.2);
        }
      }
    });
    if (i % 2) panes.at([0, 0, 0], angle, () => {
      for (const h of [1.31, 3.62]) panes.at([0, h, 2.46 - .207 * h], 0, () => {
        panes.box(0xffb23a, 0, .072, .11, .47, .78, .079);
      }, 1, -.2);
    });
  }
  a.post(bronze, 0, 2.38, 0, 2.74, .192, sides);
  for (const h of [2.73, 3.16]) a.at([0, h, 0], 0, () => a.ring(brown, 0, 0, 0, 2.61, .053, 24), 1, Math.PI / 2);
  a.post(ochre, 0, 6.89, 0, .044, .71);
  a.surface(6, 2, (u, v) => [-u * 1.02, 7.2 + v * .359 - .15 * u, Math.sin(u * 7.2) * .126, brick]);
  a.line(brown, [0, 4.33, 1.32], [0, 4.33, 2.969], .273, 10);
  for (let i = 0; i < 4; i++) sails.at([0, 0, 0], 0, () => {
    sails.line(brown, [0, 0, 0], [0, 3.978, 0], .134, 0);
    sails.line(bronze, [-.721, .994, 0], [-.899, 3.98, 0], .077, 0);
    for (let k = 0; k < 9; k++) sails.line(ochre, [0, 1 + k * .37, 0], [-.737 - .024 * k, 1 + k * .37, 0], .041, 0);
    sails.surface(5, 12, (u, v) => [-u * (.716 + .179 * v), 1. + v * 2.93, -.126 * Math.sin(u * Math.PI),
    v < .1 || v > .88 ? brick : v < .24 ? ochre : cream]);
  }, 1, 0, i * Math.PI / 2);
  sails.oval(brick, 0, 0, 0, .51, .51, .25, 12);
  sails.oval(ochre, 0, 0, .174, .335, .335, .187);
  sails.oval(brown, 0, 0, .36, .136, .136, .136);
  const rotor = sails.mesh('Canvas sweeps', false);
  rotor.position.set(0, 4.33, 3.08);
  const group = new THREE.Group();
  group.add(a.mesh('Mill', false), panes.mesh('Windows', false, new THREE.MeshBasicMaterial({ vertexColors: true })), rotor);
  group.position.set(x, 0, z);
  group.rotation.y = .255;
  group.scale.setScalar(scale);
  site.group.add(group);
  site.animate.push((time, dt, wind, night, age) => {
    rotor.rotation.z -= dt * (.173 + .245 * wind + Math.max(0, 1 - age / 8) * .57);
  });
}

function balloons(site: Site) {
  const palette = [brick, teal, 0x584f9a, 0xef7b2d, 0x982957, 0x358aae, 0xea6428, 0x439d8d];
  const from: Point[] = [[3.16, 2.43, -16.55], [10.56, 3.6, -22.48], [-15.32, 4.17, -19.27]];
  const count = site.compact ? 6 : 8;
  for (let i = 0; i < count; i++) {
    const a = new Brush();
    const n = 12;
    for (let k = 0; k < n; k++) {
      const tint = k % 2 ? palette[i] : cream;
      a.surface(3, 10, (u, v) => {
        const t = TAU * (k + u) / n;
        const r = (.267 * (1 - v) + 1.314 * Math.sin(Math.PI * .967 * v ** 1.33)) * (.926 + .074 * Math.sin(Math.PI * u));
        return [Math.sin(t) * r, .864 + v * 3.52, Math.cos(t) * r, v === .5 ? ochre : v < .2 ? bronze : tint];
      });
    }
    a.post(ochre, 0, .915, 0, .351, .134, 12);
    a.post(amber, 0, .666, 0, .134, .239, 8);
    a.box(bronze, 0, 0, 0, .642, .494, .642);
    a.box(ochre, 0, .203, 0, .697, .096, .697);
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.line(brown, [.289 * x, .198, .289 * z], [.537 * x, 1.642, .537 * z], .024, 4);
    const balloon = a.mesh('Explorer ' + (i + 1), false);
    const pos = from[i];
    balloon.scale.setScalar(pos ? (i ? .75 : .94) : .45 + .41 * site.random());
    site.group.add(balloon);
    site.animate.push((t, dt, wind, night, age) => {
      const rise = age - (i - 3) * 1.21;
      balloon.visible = !!pos || (rise >= 0 && rise < 18);
      if (!balloon.visible) return;
      const dx = .76 * Math.sin(t * .243 + i);
      if (pos) balloon.position.set(pos[0] + dx, pos[1] + Math.sin(i + t * .482) * .34, pos[2]);
      else balloon.position.set((i - 5) * 3.27 + dx, -5.3 + rise * 1.17, -9 - i % 3 * 4.24);
      balloon.rotation.set(.08 * Math.sin(t * .54 + i), i + .12 * t, .059 * Math.sin(t * .825 + i));
    });
  }
}
const amber = 0xff9c3d;

function seaOfClouds(site: Site) {
  const clouds = new Brush();
  // A low shelf, a lit crest and a broken fringe on the side facing the viewer.
  // Keep the middle distance low so the underside of the floating islands reads.
  const sections = 36;
  for (let i = 0; i < sections; i++) {
    const angle = TAU * i / sections;
    const r = 28 + site.random() * 14;
    const h = .6 + site.random() * 1.6;
    const y = -2.58 + site.random() * 1.86 + .7 * Math.cos(angle * 5);
    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;
    clouds.at([x, y, z], angle, () => {
      if (!site.compact || i % 2) clouds.oval(0xffffff, 0, -1.08, 0, 7.5, 1.46, 6, site.compact ? 7 : 10);
      clouds.oval(0xffffff, 0, .19, 0, 2.5 + h, 1.23 * h, 3.93, site.compact ? 10 : 12);
      for (let s of [-1, 1]) {
        const k = .74 + site.random() * .48;
        clouds.oval(0xffffff, s * 2.92, -.18, -1.68, k * 2.24, h * k * .78, 2.91, site.compact ? 7 : 9);
        if (!site.compact || i % 4 === 1) {
          clouds.oval(0xffffff, 1.63 * s * k, .14, -3.41, k * 1.83, h * .49, 1.53, 8);
        }
      }
    });
    const height = site.random() * .75 + .34;
    if (!site.compact || i % 2 === 0) clouds.oval(0xffffff, x * .62, -2.43 + Math.sin(angle * 3), z * .62, 6.1, height, 5.4, 9);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { night: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vCloud, vCloudNormal;
      void main() {
        vCloud = (modelMatrix * vec4(position,1.)).xyz;
        vCloudNormal = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(vCloud,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float night;
      varying vec3 vCloud, vCloudNormal;
      void main() {
        vec3 n = normalize(vCloudNormal);
        vec3 v = normalize(cameraPosition - vCloud);
        float facing = dot(n, normalize(vec3(.32, .59, -.74)));
        float foil = sin(vCloud.x*2.7+vCloud.y*6. + cos(2.3*vCloud.z))*.035;
        float light = facing + .135*vCloud.y + foil;
        vec3 shade = mix(vec3(.49,.20,.31),vec3(.91,.39,.31),smoothstep(-1.4,.35,light));
        vec3 c = mix(shade,vec3(1.44,.75,.45),smoothstep(-.23,.065,light));
        float rim = (1. - smoothstep(.07,.51,dot(n,v))) * smoothstep(-.56,.07,light);
        c += vec3(.48,.38,.18) * (rim + .45*smoothstep(.35,.39,light));
        gl_FragColor = vec4(c*mix(vec3(1.),vec3(.045,.11,.25),night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const bank = clouds.mesh('Evening sea of clouds', false, material);
  bank.raycast = () => { };
  site.group.add(bank);
  site.animate.push((t, dt, wind, night) => {
    material.uniforms.night.value = Number(night);
    bank.rotation.y += dt * (.002 + .001 * wind);
  });
}

function meadow(site: Site, trees: ReturnType<typeof createParkFoliage>) {
  const rand = site.random;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .86 });
  const wind = { value: 0 }, time = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.uBreeze = wind;
    shader.uniforms.uClock = time;
    shader.vertexShader = 'uniform float uBreeze,uClock;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec2 field=instanceMatrix[3].xz;
      float sway=sin(field.x*1.5+field.y*.81+uClock*2.4);
      transformed.x += uBreeze*position.y*position.y*(.47+.46*sway);
      transformed.z += .08*position.y*sin(uClock+field.y);
      #include <project_vertex>
    `);
  };
  material.customProgramCacheKey = () => 'meadow';
  site.animate.push((t, dt, w, night, age) => {
    wind.value = Math.min(.81, w * .71 + Math.max(0, 1 - age / 9) * .38);
    time.value = t;
  });
  const pivot = new THREE.Object3D();
  // Leave space through the middle for walking, with taller flowers beside the paths.
  for (const [row, tint] of [0xffd237, 0xfff6d9, 0xb492ff, 0xfa7555].entries()) {
    const a = new Brush();
    a.surface(1, 1, (u, v) => [u * .018 + .073 * v, .58 * v, 0, shade]);
    for (const side of [-1, 1]) a.surface(3, 2, (u, v) => [
      .041 + side * u * .19, .13 + u * .126 + (side > 0 ? .125 : 0) + .056 * Math.sin(Math.PI * u) + .079 * (v - .5) * Math.sin(Math.PI * u),
      ((v - .5) * .072 + u * .038) * Math.sin(u * Math.PI), v === .5 ? 0xb2c63e : 0x659838]);
    const n = row % 2 ? 5 : 7;
    a.at([.089, .6, 0], 0, () => {
      for (let k = 0; k < n; k++) a.at([0, 0, 0], TAU * k / n, () => {
        a.surface(2, 3, (u, v) => {
          const width = (row % 2 ? .149 : .113) * (.43 + .69 * Math.sin(Math.PI * v));
          const length = .137 + .013 * Math.sin(k * 2.3);
          return [(u - .5) * width, .048 * v * v + .016 * Math.abs(u - .5), v * (length - .043 * Math.abs(u - .5)), v === 0 ? ochre : tint];
        });
      });
      a.surface(8, 1, (u, v) => [.043 * v * Math.sin(u * TAU), .047 - .031 * v, .043 * v * Math.cos(u * TAU), row === 0 ? (v ? bronze : brown) : (v ? ochre : 0xffea73)]);
    }, 1, .87);
    const count = site.compact ? 92 : 188;
    const flowers = new THREE.InstancedMesh(a.mesh('Daisy', false, material).geometry, material, count);
    flowers.name = 'Wildflowers';
    for (let i = 0; i < count; i++) {
      const s = i % 2 ? 1 : -1;
      const x = s * (1.74 + rand() * 7.67), z = rand() * 15 - 5.97;
      const bank = i < count * .49;
      pivot.position.set(bank ? (rand() - .5) * 16 : x, 0, bank ? -1.62 - 4.59 * rand() : z);
      // Keep an open strip along the photo trail, including the foreground of the lens.
      if (pivot.position.z > -3.07 && pivot.position.z < .28 && pivot.position.x > -.09 && pivot.position.x < 2.24) {
        pivot.position.x += pivot.position.x < 1 ? -1.34 : 1.38;
      }
      const height = .76 + .52 * rand() + .22 * Math.sin(x * 4);
      pivot.scale.setScalar(height * .94);
      pivot.rotation.set(rand() * .54 - .27, (rand() - .5) * 2.82, (rand() - .5) * .55);
      pivot.updateMatrix();
      flowers.setMatrixAt(i, pivot.matrix);
    }
    site.group.add(flowers);
  }
  for (let i = 0; i < 8; i++) {
    const bed = trees.flowerBed(i < 4 ? 4.22 : 2.21, site.compact ? 1.47 : 2.073);
    bed.position.set(i < 4 ? (i - 1.5) * 4.26 : (i % 2 ? 3.34 : -3.29), -.009, i < 4 ? -3.87 : i < 6 ? -.59 : 3.23);
    bed.scale.y = 1.13;
    bed.castShadow = false;
    site.group.add(bed);
  }
}


function fences(site: Site) {
  const a = new Brush();
  for (const s of [-1, 1]) {
    for (const side of [true, false]) {
      const span = side ? 9.14 : 10.55;
      a.at(side ? [s * 10.57, 0, 2.2] : [0, 0, 2.2 + s * 9.12], side ? Math.PI / 2 : 0, () => {
        for (let i = -7; i <= 7; i++) {
          const x = i * span / 7;
          a.box(cream, x, .507, 0, .146, 1.028, .155);
          a.box(blush, x, .941, 0, .165, .105, .164);
          a.turn(cream, x, 0, [[1, .119], [1.176, 0]], 4);
          if (i === 7) continue;
          for (const h of [.435, .802]) a.box(cream, x + span / 14, h, 0, span / 7, .131, .109);
        }
      });
    }
    site.bench(5.22 * s, 1.46, -s * 1.11, '花田长椅', cream, teal, ochre);
    for (const z of [-1.96, 4.29]) {
      const b = new Brush();
      b.turn(bronze, 0, 0, [[0, .39], [.09, .428], [.51, .526], [.52, .021]], 14);
      for (const h of [.11, .23, .35, .47]) b.post(ochre, 0, h, 0, .421 + .215 * h, .046, 14);
      b.at([0, .69, 0], 0, () => b.ring(bronze, 0, 0, 0, .421, .058, 16));
      for (let k = 0; k < 9; k++) {
        const angle = TAU * k / 9;
        b.oval(k % 2 ? brick : ochre, .342 * Math.cos(angle), .57, .329 * Math.sin(angle), .146, .14, .146, 7);
      }
      const basket = b.mesh('Woven basket');
      basket.position.set(s * (z > 0 ? 3.91 : 3.14), 0, z);
      site.movable(basket, '野餐果篮');
      site.obstacle([0, .28, 0], [.83, .56, .83], basket);
    }
  }
  const lamps: Point[] = [];
  for (const s of [-1, 1]) {
    const line: Point[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = s * (2.8 + 5.6 * u);
      const h = 3.58 - 1.35 * Math.sin(u * Math.PI);
      const p: Point = [x, h, -4.23];
      line.push(p);
      if (i === 0 || i === 16) {
        a.post(bronze, x, 1.83, -4.23, .052, 3.72, 8);
        a.oval(ochre, x, 3.75, -4.23, .088, .1, .088, 7);
      } else {
        a.post(brown, x, h - .069, -4.23, .031, .14, 6);
        lamps.push([x, h - .181, -4.23]);
      }
    }
    a.curve(brown, line, .018, 20);
  }
  const bulbs = new Brush();
  for (const point of lamps) bulbs.oval(0xffde98, ...point, .074, .098, .074, 7);
  site.group.add(a.mesh('Picket fence'), bulbs.mesh('Festoon lights', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, lamps, .533, 0xffad45, 1.41);
}

export function windflowerIsles(compact: boolean) {
  const site = new Site('windflower-isles', compact, 411);
  turf(site);
  const a = new Brush();
  rockIsland(a, [-3.77, 0, -16.49], 5.52, 6.89, .22);
  const trees = createParkFoliage(site.random);
  for (let i = 0; i < 18; i++) {
    const t = i / 18 * TAU;
    const d = 23 + site.random() * 15;
    const y = site.random() * 5.56 - .46;
    const x = Math.sin(t) * d, z = Math.cos(t) * d;
    rockIsland(a, [x, y, z], 2.46 + site.random() * 2.2, 5.27 + i % 4, t * 7);
    if (i % 2 === 0 || i === 9) continue;
    a.line(brown, [x, y, z], [x + .286, y + 1.81, z], .161);
    const crown = trees.canopy(2, false, 1.5, .93, t * 9);
    crown.position.set(x + .326, y + 1.76, z);
    crown.scale.set(.87, .64, .81);
    crown.castShadow = false;
    site.group.add(crown);
  }
  site.group.add(a.mesh('Drifting islands', false));
  mill(site, -3.24, -16.63, .846);
  balloons(site);
  seaOfClouds(site);
  meadow(site, trees);
  fences(site);
  drift(site, 'pollen', 430);
  return site.finish('sunset', 'grass');
}
