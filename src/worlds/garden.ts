import * as THREE from 'three';
import { Brush, TAU, type Point } from './brush';
import { Site, paving } from './site';
import { glows, drift, crag, water } from './effects';
import { createParkFoliage } from '../park-scenery';

const jade = 0x28505d, eave = 0x317773, deep = 0x25334d, vermilion = 0xcd432a;
const wood = 0x682a27, red = 0x9e3228, bronze = 0xd07528, gold = 0xffba47, silk = 0xffefc0;
const stone = 0x869295, pale = 0xb9c7b8;

/** Four flared roof faces with rising hips and a carved ridge at every corner. */
function glazedRoof(a: Brush, span: number, height: number, top: number, compact: boolean) {
  for (let side = 0; side < 4; side++) a.at([0, 0, 0], side * Math.PI / 2, () => {
    const point = (u: number, v: number, dy: number): Point => {
      const x = 2 * u - 1;
      const h = height * (.23 * v + .77 * v * v + Math.abs(x) ** 4 * .31 * (1 - v));
      const w = span + (top - span) * v;
      return [x * w, h + dy, w];
    };
    const count = compact ? 12 : 18;
    a.surface(count, 7, (u, v) => [...point(u, v, 0), v === 0 ? eave : v < .2 ? jade : 0x385369]);
    a.surface(count, 2, (u, v) => [...point(u, 0, -.2 + v * .21), v === .5 ? gold : v === 0 ? red : deep]);
    // Shared corner ribs and diagonal rafters belong to one roof face.
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const ridge = i === 0;
      const path = Array.from({ length: 6 }, (_, k) => point(u, k / 5, ridge ? .08 : .028));
      a.curve(ridge ? bronze : 0x498083, path, ridge ? .079 : .039, compact ? 5 : 8, 4);
    }
    const h = height * .31;
    a.curve(gold, [[span * .86, h * .84, span * .86], [span, h + .08, span], [span * 1.06, h + .16, span * 1.06], [span * 1.08, h + .46, span * 1.08]], .056, 9, 5);
    a.oval(gold, span * 1.08, h + .46, span * 1.08, .073, .083, .073, 7);
    a.line(wood, [span * .53, -.43, span * .53], [span * .93, h - .13, span * .93], .14, 0);
    for (const s of [-1, 1]) {
      a.line(vermilion, [s * span * .47, -.226, span * .59], [s * span * .71, -.145, span * .95], .116, 0);
    }
  });
}

function pavilion(a: Brush, lamp: Brush, center: Point, scale: number, levels: number, compact: boolean) {
  for (const part of [a, lamp]) {
    part.at(center, -.24, () => {
      if (part === a) {
        a.box(0x707f86, 0, .18, 0, 4.57, .86, 4.57);
        a.box(0xb8bcb2, 0, .61, 0, 4.78, .18, 4.78);
        for (let k = 0; k < 5; k++) a.box(k % 2 ? stone : pale, 0, .613 - .145 * k, 2.48 + k * .28, 2.72, .15, .31);
      }
      let y = .72;
      for (let j = 0; j < levels; j++) {
        const radius = 1.94 - j * .37;
        const height = 2.44 - j * .49;
        if (part === a) {
          a.box(wood, 0, y + height * .5, 0, radius * 1.74, height, radius * 1.74);
          a.box(wood, 0, y + height - .08, 0, radius * 2.32, .27, radius * 2.32);
          a.box(eave, 0, y + height + .01, 0, radius * 2.39, .093, radius * 2.39);
          a.box(gold, 0, y + height - .126, 0, radius * 2.379, .05, radius * 2.379);
          if (j > 0) {
            a.box(wood, 0, y + .03, 0, radius * 2.4, .25, radius * 2.4);
            a.box(red, 0, y + .18, 0, radius * 2.5, .154, radius * 2.5);
          }
        }
        for (let k = 0; k < 4; k++) part.at([0, y, 0], k * Math.PI / 2, () => {
          const r = radius, w = r * .393;
          if (part === a) {
            a.box(red, 0, .249, r, w * 4, .482, .17);
            a.box(bronze, 0, .473, r, w * 4 + .034, .047, .21);
            a.box(wood, 0, 1.02, r * .927, w * 4, .069, .053);
            a.box(wood, 0, height - .617, r * .94, w * 4, .063, .067);
          }
          for (let i = -2; i <= 2; i++) {
            if (part === a) {
              a.post(vermilion, i * w, height * .5, r, .089, height, 8);
              for (const y1 of [.174, height - .49, height - .36]) a.post(gold, i * w, y1, r, .109, .07, 8);
              a.box(wood, i * w, height - .346, r, .32, .168, .425);
              a.box(red, i * w, height - .23, r, Math.min(.538, w - .01), .109, .52);
              a.box(jade, i * w, height - .11, r, Math.min(.61, w - .006), .092, .61);
              if (i === 2) continue;
              if (k === 0 || !compact) for (const dx of [.25, .5, .75]) a.box(wood, (i + dx) * w, height * .5, r * .94, .028, height * .78, .032);
            } else if (i < 2) lamp.box((i + j) % 3 ? silk : 0xffcd78, (i + .5) * w, height * .5, r * .906, w * .92, height * .77, .056);
          }
          if (part === a && j > 0) {
            for (const y1 of [.26, .52]) a.box(vermillionTrim, 0, y1, r * 1.234, r * 2.48, .086, .115);
            for (let i = -4; i <= 4; i++) a.post(red, r * .302 * i, .37, r * 1.23, .062, .47, 6);
          }
        });
        y += height;
        if (part === a) {
          a.at([0, y, 0], 0, () => glazedRoof(a, radius * 1.56, j === levels - 1 ? 1.44 : 1.13, j === levels - 1 ? .04 : radius * .58, compact));
        }
        y += .82;
      }
      if (part === a) {
        a.turn(gold, 0, 0, [[y + .49, .28], [y + .76, .2], [y + .85, .29], [y + .97, .104], [y + 1.27, .069], [y + 1.55, 0]], 10);
        a.oval(gold, 0, y + 1.14, 0, .166, .18, .166);
      }
    }, scale);
  }
}
const vermillionTrim = 0xe46b3e;

/** A shallow stone moon bridge. The two parapets trace its arch independently. */
function moonBridge(a: Brush, center: Point) {
  a.at(center, .08, () => {
    const top = (u: number) => .088 + 1.37 * Math.sin(u * Math.PI);
    for (const s of [-1, 1]) {
      a.surface(32, 4, (u, v) => {
        const h = top(u), opening = Math.max(0, 1 - (u * 2.6 - 1.3) ** 2);
        return [(u - .5) * 11, (-.96 + 1.94 * Math.sqrt(opening)) * (1 - v) + h * v, s * .78, v > .8 ? pale : stone];
      });
      for (let i = 0; i <= 12; i++) {
        const x = i * 11 / 12 - 5.5, h = top(i / 12), z = s * .786;
        a.post(red, x, h + .41, z, .09, .86, 7);
        a.post(bronze, x, h + .856, z, .111, .129, 8);
        a.oval(gold, x, h + .993, z, .09, .106, .09, 7);
        if (i !== 12) for (const y of [.16, .37, .68]) a.line(y === .68 ? vermilion : wood, [x, h + y, z], [x + 11 / 12, top((i + 1) / 12) + y, z], y === .68 ? .087 : .045);
      }
      for (let i = 0; i < 23; i++) {
        const t = i / 22 * Math.PI;
        a.line(pale, [4.29 * Math.cos(t), -.96 + 1.94 * Math.sin(t), s * .81], [4.48 * Math.cos(t), -.96 + 2.21 * Math.sin(t), s * .81], .093, 0);
      }
    }
    a.surface(24, 2, (u, v) => [(u - .5) * 11, top(u), 1.55 * (v - .5), pale]);
  });
}

function cascade(site: Site, x: number, z: number, h: number, width: number) {
  const material = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
    uniforms: { t: { value: 0 }, light: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=position;
        p.z += 2.18*sqrt(1.-uv.y) + .1*sin(uv.x*9.);
        p.y += .21*pow(uv.y,6.)*cos(uv.x*14.);
        p.x *= 1.+.32*(1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float t,light;
      varying vec2 v;
      void main() {
        float k=14.*v.x+.06*sin(t*2.+v.y*11.);
        float flow=v.y*6.+t*3.;
        float streak=.46+.24*sin(k*14.)+.14*sin(k*3.1+sin(flow))+.16*sin(k*27.+cos(flow*.9));
        float spray=1.-smoothstep(.03,.33,v.y);
        float rim=smoothstep(.0,.13,min(v.x,1.-v.x)*1.4+.073*streak);
        vec3 c=mix(vec3(.24,.77,.9),vec3(.98,1.,1.),streak+.4*spray);
        gl_FragColor=vec4(c*light, rim * (.43+.3*streak+spray*.27));
        #include <colorspace_fragment>
      }
    `,
  });
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(width, h, 6, 22), material);
  mist.position.set(x, h / 2 - .45, z);
  mist.raycast = () => { };
  site.group.add(mist);
  site.animate.push((time, dt, w, night) => {
    material.uniforms.t.value = time;
    material.uniforms.light.value = night ? .24 : 1;
  });
}

function valley(site: Site) {
  const a = new Brush(), lights = new Brush();
  const palette = [0x40777d, 0x487583, 0x476979, 0x699397, 0x82ac77];
  for (let i = 0; i < 32; i++) {
    const t = i * TAU / 32;
    const d = 26 + site.random() * 22;
    const h = 6 + site.random() * 13;
    crag(a, [Math.sin(t) * d, -3, Math.cos(t) * d], 3.65 + site.random() * 4.1, h, t * 6, palette, .26);
  }
  crag(a, [-5.81, -1.5, -26.3], 5.17, 8.28, 73, palette, .15);
  crag(a, [-9.5, -1.25, -21.3], 3.97, 10.38, 112, palette, .17);
  crag(a, [-2.4, -1.14, -24.96], 2.86, 5.74, 22, palette, .18);
  // Water spills over the lip of the same weathered shelf it meets at the top.
  const ledge = [0x387f74, 0x3b6465, 0x547d7e, 0x67885e, 0x9eb557];
  crag(a, [-5.52, -1.08, -23.87], 4.44, 7.22, 4.5, ledge, .094);
  crag(a, [-8.36, -1.04, -21.75], 2.84, 6.28, 1.1, ledge);
  crag(a, [-1.37, -1.11, -20.07], 1.62, 3.06, 1.2, ledge);
  for (let i = 0; i < 8; i++) {
    const x = -6.7 + i * .58;
    a.oval(0x71a061, x, 5.967 + .23 * Math.sin(i * 4), -22.73, .74, .48, .93, 8);
    a.oval(jade, x, 5.692, -21.02, .88, .62, .91, 8);
  }
  cascade(site, -3.37, -20.32, 6.12, 1.79);
  cascade(site, -7.35, -19.48, 4.68, .53);
  for (let i = 0; i < 17; i++) {
    const x = (site.random() - .5) * 18, z = -19 - site.random() * 3;
    a.oval(0xe7fcf4, x * .29 - 4, -.195, z + .63, .61 + site.random(), .22 + site.random() * .404, .61, 8);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = s * (7.4 + site.random() * 10);
      crag(a, [x, -1.6, -12 + i * 3.6], 1.7 + site.random() * 2.3, 2.54 + site.random() * 1.87, i, [jade, 0x689389, 0x568f6b, 0xa6c449]);
    }
  }
  crag(a, [4.9, -2, -15.5], 5.53, 2.27, 93, [jade, stone, 0x69976d]);
  pavilion(a, lights, [3.94, 0, -17.4], 1, 2, site.compact);
  crag(a, [12.37, -2, -20], 4.94, 4.28, 8, palette);
  pavilion(a, lights, [12.37, 2.05, -20], .78, 1, true);
  moonBridge(a, [-3.06, 0, -11.6]);
  site.group.add(a.mesh('Spring valley', false), lights.mesh('Silk screens', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
}


function grove(site: Site) {
  const trees = createParkFoliage(site.random);
  const a = new Brush();
  const trunks: [number, number, number][] = [
    [-5.45, -2.84, 1.54], [6.16, -1.84, 1.24], [7.11, 4.31, 1.03], [-7.08, 5.6, 1.53],
    [7.18, -10.32, 1.26], [-10.99, -14.1, 1.69], [-9.03, -9.65, 1.17], [11.7, -9.12, 1.74],
    [-6.31, 10.2, 1.91], [4.45, 9.96, 1.54], [10.19, 2.85, 2.1],
  ];
  trunks.forEach(([x, z, size], i) => {
    if (site.compact && i > 7 && i % 2 === 0) return;
    a.at([x, 0, z], i * 1.31, () => {
      for (let j = 0; j < 6; j++) a.at([0, 0, 0], j * 1.05, () => {
        a.curve(0x593632, [[0, .56, 0], [.27, .093, .04], [.61, -.067, .07]], .087, 4, 5);
      });
      a.curve(0x613b2e, [[0, -.34, 0], [.029, .64, 0], [-.104, 1.45, .125], [.146, 2.58, .13]], .167, 9, 8);
      for (let j = 0; j < 5; j++) a.at([0, 0, 0], j * 1.42, () => {
        a.curve(0x613b2e, [[0, 1.53 + .09 * j, 0], [.16, 1.87, .52], [.1, 2.17, .89], [.28, 2.33, 1.29]], .091, 7, 5);
      });
    }, size);
    const green = i > 3 && i % 2 === 0;
    const crown = trees.canopy(green ? 1 : 4, !site.compact && i < 3, 2.4 * size, size, i * 1.73);
    crown.castShadow = i < 4;
    crown.position.set(x, 2.47 * size, z);
    crown.scale.set(size * 1.19, size * .77, size * .96);
    crown.name = green ? 'Laurel' : 'Ginkgo';
    site.group.add(crown);
    if (i < 4) site.obstacle([x, 1.25, z], [.55 * size, 2.5, .55 * size]);
  });
  for (const [x, y, z, sc] of [[-7.69, 4.6, -21.8, .85], [-6.29, 6.15, -23.7, .76], [-1.47, 2.15, -20.4, .52], [-8.9, 3.8, -19, .95], [9, 2.36, -19, 1.13], [7.47, 2.76, -16, .69]]) {
    const crown = trees.canopy(2, false, 1.28 * sc, sc, x);
    crown.scale.set(sc * 1.14, sc * .42, sc);
    crown.position.set(x, y, z);
    crown.castShadow = false;
    site.group.add(crown);
  }
  // Banded bamboo culms and tapering blades, merged with the trunks.
  for (const side of [1, -1]) {
    for (let j = 0; j < (site.compact ? 8 : 14); j++) {
      const x = side * (6.6 + site.random() * 4.7), z = -6.9 + site.random() * 14.3;
      a.at([x, 0, z], j * 2.43, () => {
        const length = .57 + site.random() * .36;
        a.post(0x598142, 0, length * 3.5, 0, .058, length * 7, 6);
        for (let i = 1; i <= 7; i++) {
          const y = i * length;
          a.post(0xb7c861, 0, y - .071, 0, .068, .038, 6);
          if (i < 3) continue;
          a.at([0, y, 0], i * 3.02, () => {
            a.line(0x748331, [0, 0, 0], [.862, .28, 0], .019, 4);
            for (let k = 0; k < 7; k++) {
              const t = k / 7;
              const dy = site.random() * .44 - .32;
              a.surface(2, 2, (u, v) => [.86 * t + u * .55, .28 * t + dy * u + .1 * Math.sin(u * Math.PI),
              (k % 2 ? .22 : -.22) * u + (v - .5) * .139 * Math.sin(u * Math.PI), v === 0 ? 0x3e794b : 0x92ac46]);
            }
          });
        }
      }, 1, site.random() * .21 - .105, site.random() * .28 - .14);
    }
  }
  site.group.add(a.mesh('Bamboo & branches'));
}

function lanterns(site: Site) {
  const a = new Brush();
  const glass = new Brush();
  const lamps: Point[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = i === 0 ? -4.67 : 7.9, x = side * (i === 0 ? 2.60 : 5.77);
      a.at([x, 0, z], 0, () => {
        a.turn(stone, 0, 0, [[0, .265], [.1, .28], [.16, .207], [.42, .193], [.49, .255], [.55, .234]], 8);
        a.post(wood, 0, 1.99, 0, .087, 2.98, 8);
        for (const h of [.66, 2.88, 3.17, 3.4]) a.post(bronze, 0, h, 0, .113, .07, 8);
        a.box(red, -side * .32, 3.22, 0, 1.28, .147, .151);
        a.line(wood, [0, 2.52, 0], [-side * .572, 3.21, 0], .09, 0);
        a.box(gold, -side * .361, 3.315, 0, 1.33, .038, .19);
        a.oval(gold, 0, 3.52, 0, .114, .13, .114);
      });
      const dx = x - side * .81;
      a.post(wood, dx, 2.91, z, .022, .53, 6);
      for (const h of [2.03, 2.75]) a.post(gold, dx, h, z, .185, .082, 10);
      glass.oval(0xff5026, dx, 2.39, z, .308, .382, .308, 14);
      for (let k = 0; k < 8; k++) {
        const t = TAU * k / 8;
        a.at([dx, 2.39, z], t, () => a.curve(0xff9629, [[0, -.35, .136], [0, -.24, .25], [0, 0, .313], [0, .24, .25], [0, .35, .136]], .009, 8, 3));
      }
      a.post(red, dx, 1.834, z, .036, .314, 6);
      a.oval(gold, dx, 1.95, z, .057, .086, .057, 6);
      lamps.push([dx, 2.39, z + .13]);
    }
  }
  site.group.add(a.mesh('Garden lanterns'), glass.mesh('Red silk', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, lamps, 1.18, 0xff8532, .85);

  const b = new Brush();
  b.turn(0xff8c39, 0, 0, [[-.26, .157], [-.19, .22], [.17, .244], [.29, .174], [.29, 0]], 8);
  b.post(0xffce79, 0, -.231, 0, .196, .047, 8);
  b.oval(0xffefbd, 0, -.26, 0, .093, .15, .093, 6);
  const skyLantern = b.mesh('Sky lantern', false);
  const n = site.compact ? 26 : 41;
  const lights = new THREE.InstancedMesh(skyLantern.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.1, 1.5, 1.15) }), n);
  const pivot = new THREE.Object3D();
  lights.frustumCulled = false;
  lights.visible = false;
  lights.raycast = () => { };
  lights.name = 'Wishes';
  site.group.add(lights);
  site.animate.push((t, dt, wind, night, age) => {
    lights.visible = age < 17;
    if (!lights.visible) return;
    for (let i = 0; i < n; i++) {
      const life = age - i / n * 4.67;
      const x = Math.sin(i * 53.77) * 10 + Math.sin(t * 1.2 + i) * .34;
      pivot.position.set(x, .98 * life - .53 + Math.sin(i) * .68, -7.94 - ((i * 4) % 10));
      pivot.rotation.set(.1 * Math.sin(t + i), t * .2 + i, .09 * Math.sin(t * .7 + i));
      pivot.scale.setScalar(Math.min(1, Math.max(0, life)) * (1 + .26 * Math.sin(i * 7)));
      pivot.updateMatrix();
      lights.setMatrixAt(i, pivot.matrix);
    }
    lights.instanceMatrix.needsUpdate = true;
  });
}


function courtyard(site: Site) {
  const a = new Brush();
  for (const s of [-1, 1]) {
    for (const side of [false, true]) {
      const span = side ? 7.36 : 8.87;
      a.at(side ? [s * 8.87, 0, 2.5] : [0, 0, 2.5 + s * 7.36], side ? Math.PI / 2 : 0, () => {
        const length = (depth: number) => span * 2 + (side ? -depth : depth);
        a.box(stone, 0, .098, 0, length(.32), .19, .32);
        a.box(pale, 0, .211, 0, length(.36), .046, .36);
        a.box(red, 0, .627, 0, length(.089), .065, .089);
        a.box(wood, 0, .454, 0, length(.07), .047, .07);
        for (let i = -6; i <= 6; i++) {
          const x = i * span / 6;
          if (!side || Math.abs(i) < 6) {
            a.post(pale, x, .525, 0, .116, .67, 8);
            a.post(stone, x, .763, 0, .144, .058, 8);
            a.oval(pale, x, .889, 0, .117, .129, .117, 8);
          }
          if (i < 6) for (let j = 0; j < 3; j++) a.box(wood, x + (j + .5) * span / 18, .338, 0, .055, .25, .048);
        }
      });
    }
    site.bench(s * 4.4, 1, -s * 1.14, '听泉茶座', 0xa5522f, wood, gold);
    for (const z of [-3.06, 4.74]) {
      const b = new Brush();
      b.turn(wood, 0, 0, [[0, .42], [.08, .41], [.13, .22], [.59, .18], [.67, .52], [.74, .56], [.74, 0]], 12);
      b.post(gold, 0, .679, 0, .531, .034, 12);
      b.oval(jade, 0, .871, 0, .208, .169, .196);
      b.post(gold, 0, 1.005, 0, .129, .045, 12);
      b.oval(jade, 0, 1.05, 0, .049, .036, .049);
      b.curve(jade, [[.14, .84, 0], [.25, .86, 0], [.32, .971, 0], [.374, .987, 0]], .056);
      b.ring(jade, -.198, .904, 0, .13, .034, 10);
      for (const sign of [-1, 1]) {
        b.turn(silk, 0, sign * .315, [[.741, .046], [.842, .096]], 10);
        b.post(0x9c4617, 0, .835, sign * .315, .09, .01, 10);
      }
      const tea = b.mesh('Tea service');
      tea.position.set(s * (z > 0 ? 3.97 : 3.86), 0, z);
      site.movable(tea, '青瓷茶具');
      site.obstacle([0, .38, 0], [.77, .76, .77], tea);
    }
  }
  // Strokes of fallen ginkgo leaves on the paving.
  for (let i = 0; i < (site.compact ? 120 : 260); i++) {
    const x = (site.random() - .5) * 17.7, z = (site.random() - .5) * 13.5 + 2;
    const color = [bronze, 0xffbc27, 0xffde53, 0xe68521][i % 4];
    a.at([x, .01, z], TAU * site.random(), () => a.surface(4, 1, (u, v) => [
      .084 * Math.sin((u - .5) * 2.26) * v, .009 * u + .003 * v, .087 * Math.cos((u - .5) * 2.26) * v, color
    ]));
  }
  site.group.add(a.mesh('Courtyard'));
}

export function cloudTeahouse(compact: boolean) {
  const site = new Site('cloud-teahouse', compact, 5577);
  water(site, true);
  valley(site);
  grove(site);
  paving(site, 'slate', 18, 15, 2.5);
  courtyard(site);
  lanterns(site);
  drift(site, 'leaves', 225);
  return site.finish('morning', 'stone');
}
