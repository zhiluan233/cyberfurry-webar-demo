import * as THREE from 'three';
import { Brush, TAU, type Point } from './brush';
import { Site, paving } from './site';
import { glows, drift } from './effects';

const navy = 0x22325b, stone = 0x929bc2, pale = 0xdaf4ff, gold = 0xffb854, bronze = 0xae5842;
const amber = 0xffbd5b, roof = 0x237789, spruce = 0x164463;

/** The lights follow the sky, while the mountains and snowfall have parallax. */
function northernLights(site: Site) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, intensity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float clock, intensity;
      varying vec3 direction;
      vec3 curtain(float x, float h, float k) {
        float span = .137 + .07 * sin(3.4*x + clock + k) + .035 * sin(10.*x-clock*.8) + .016 * cos(x*19. + 2.*clock + 1.2*k);
        float base = h - span;
        float weave = sin(x*88. + k + 7. * sin(x*4.+clock) + h*10.);
        float rays = .8 + .1 * cos(x*139. + 3.*clock + k) + .077 * weave + .023 * sin(448.*x);
        float fold = sin(x*19. + k * 2. + weave*.35 + clock) * .5 + .5;
        float light = smoothstep(-.018,.008,base) * exp(-7.6*max(0., base)) * (.35+fold*.61) * rays;
        light += .06 * exp(-23.*abs(base));
        vec3 tint = mix(vec3(.025,1.02,.82),vec3(.09,.38,1.33),smoothstep(-.025,.17,base));
        tint = mix(tint,vec3(.95,.22,1.22),smoothstep(.08,.31,base+fold*.054));
        return tint*light;
      }
      void main() {
        vec3 d = normalize(direction);
        float x = atan(d.x, -d.z);
        vec3 light = curtain(x + .23,d.y,0.) + .72*curtain(-x*.84,d.y-.074,2.39);
        gl_FragColor = vec4(light, intensity * smoothstep(.016,.1,d.y));
        #include <colorspace_fragment>
      }
    `,
  });
  const screen = new THREE.Mesh(new THREE.SphereGeometry(73, 48, 16, 0, TAU, .04, Math.PI * .5), mat);
  screen.renderOrder = -20;
  screen.raycast = () => { };
  screen.name = 'Aurora curtains';
  site.group.add(screen);
  const stars = new THREE.BufferGeometry();
  const points: number[] = [];
  for (let i = 0; i < 1800; ++i) {
    const x = site.random() * TAU, y = site.random() * 1.24;
    points.push(60 * Math.sin(x) * Math.cos(y), 60 * Math.sin(y), -60 * Math.cos(x) * Math.cos(y));
  }
  stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const sky = new THREE.Points(stars, new THREE.PointsMaterial({
    color: 0xd5efff, size: .084, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  sky.raycast = () => { };
  site.group.add(sky);
  // A single draw even during the meteor shower.
  const count = site.compact ? 16 : 24;
  const meteors = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      void main() {
        float head = 1.-smoothstep(.0,.6,length((v-vec2(.012,.5))*vec2(34.,1.)));
        float ray = max(0.,1.-abs(v.y-.5)*6.);
        gl_FragColor = vec4(.66,1.,1.55,head + ray * (1.-v.x)*(1.-v.x));
        #include <colorspace_fragment>
      }
    `,
  }), count);
  meteors.frustumCulled = false;
  meteors.raycast = () => { };
  meteors.name = 'Perseids';
  site.group.add(meteors);
  const pivot = new THREE.Object3D();
  site.animate.push((time, dt, wind, night, age) => {
    screen.visible = sky.visible = night;
    mat.uniforms.clock.value = time * .17;
    mat.uniforms.intensity.value = .74 + .063 * Math.sin(time * .37);
    sky.material.opacity = .83 + .12 * Math.cos(time * 2.7);
    const shower = age < 12;
    meteors.visible = shower || (night && (time % 9) < 1.6);
    if (!meteors.visible) return;
    meteors.count = shower ? count : 1;
    for (let i = 0; i < meteors.count; i++) {
      const life = shower ? ((age * .69 + i * .293) % 1) : (time % 9) / 1.6;
      const f = Math.sin(life * Math.PI);
      const x = i === 0 ? 7 : 24 * Math.sin(i * 177.25);
      const y = i === 0 ? 14 : 12 + Math.sin(i * 8.1) * 5;
      pivot.position.set(x - 15 * life, y - 9.5 * life, -32 - Math.sin(i * 23) * 6);
      pivot.rotation.z = .54;
      pivot.scale.set(f * 5, .16 * f, 1);
      pivot.updateMatrix();
      meteors.setMatrixAt(i, pivot.matrix);
    }
    meteors.instanceMatrix.needsUpdate = true;
  });
}

function mountainRange(site: Site) {
  const a = new Brush();
  for (let layer = 0; layer < 3; layer++) {
    const n = site.compact ? 304 : 498;
    a.surface(n, 5, (u, v) => {
      const t = u * TAU + .004 * Math.sin(99 * u * TAU + layer);
      const crest = 1 + .5 * Math.sin(t * 12 + layer * 2.13) + .31 * Math.sin(t * 23 + layer) + .22 * Math.sin(t * 62 + 1.25 * layer);
      const y = (crest * (3.65 - layer * .95) + 5.5 - layer * 1.7 + .24 * Math.sin(114 * t + layer * 2)) * v - 1.5;
      const r = 48 - 11 * layer + v * 8 + 2 * Math.sin(t * 9 + layer) + 1.7 * Math.sin(t * 54 + v * 2);
      const snowline = .52 + .135 * Math.cos(t * 42 + v * 2) + .12 * Math.sin(t * 74 + v * 8);
      const slope = Math.sin(t * 42 + layer + v * 2.74) + .59 * Math.cos(t * 98 + v * 3.7);
      const col = v > snowline
        ? (slope > .22 ? 0x97c2e4 : slope < -.34 ? 0x6985ae : 0x7ba5cc)
        : [0x577baa, 0x435f87, 0x345985][layer];
      return [r * Math.sin(t), y, -r * Math.cos(t), col];
    });
  }
  // The distant ridges are painted under the aurora. Preserve both snow tones beyond the fog limit.
  const snow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  site.group.add(a.mesh('Snow line', false, snow));
  site.animate.push((_t, _dt, _wind, night) => {
    if (night) snow.color.setRGB(.18, .23, .38);
    else snow.color.setScalar(1);
  });
}

function telescope(a: Brush, size: number, length: number) {
  a.at([0, 0, 0], 0, () => {
    a.post(navy, 0, length * .31, 0, size, length, 20);
    a.post(roof, 0, length * .34, 0, size * 1.025, length * .63, 20);
    for (const t of [-.14, .02, .54, .73]) a.post(gold, 0, t * length, 0, size * 1.12, size * .2, 20);
    a.post(bronze, 0, length * .82, 0, size * 1.18, size * .3, 20);
    a.post(0x112247, 0, length * .82 + .16 * size, 0, size, .064 * size, 20);
    a.oval(0x4dbbe6, 0, length * .82 + .19 * size, 0, size * .83, size * .12, size * .83, 16);
    a.post(steelBlue, 0, -length * .24, 0, size * .44, length * .19, 10);
    a.post(gold, 0, -length * .315, 0, size * .61, size * .34, 12);
    a.post(gold, 0, length * .17, size * 1.29, size * .21, .43 * length, 10);
    for (const t of [.06, .28]) a.line(bronze, [0, t * length, size], [0, t * length, 1.37 * size], size * .12);
  });
}
const steelBlue = 0x415379;

function observatory(site: Site, center: Point) {
  const a = new Brush(), lit = new Brush(), dome = new Brush();
  const lamps: Point[] = [];
  const [x, y, z] = center;
  const r = 2.36, base = 3.68;
  const panels = 16;
  a.at(center, 0, () => {
    a.turn(stone, 0, 0, [[-1, 3.6], [.8, 3.05], [1.3, 2.52], [base, 2.52]], 32);
    for (const [h, tint, width] of [[.5, navy, 3.26], [.59, pale, 3.29], [1.29, bronze, 2.62], [1.43, gold, 2.64], [2.94, navy, 2.66], [3.13, steelBlue, 3.08], [3.22, pale, 3.1], [3.58, navy, 2.6], [3.7, gold, 2.6]]) {
      a.post(tint, 0, h, 0, width, .1, 32);
    }
    for (let i = 0; i < panels; i++) {
      const angle = TAU * (i + .5) / panels;
      a.at([0, 0, 0], angle, () => {
        a.box(navy, 0, 2.22, 2.48, .694, 1.26, .15);
        a.box(bronze, 0, 1.54, 2.51, .85, .12, .22);
        a.box(pale, 0, 1.61, 2.58, .854, .07, .14);
        a.box(steelBlue, 0, 2.2, 2.64, .047, 1.2, .05);
        a.box(steelBlue, 0, 2.46, 2.655, .65, .061, .05);
        a.line(gold, [0, 3.21, 3], [0, 3.77, 3], .032);
        a.line(steelBlue, [0, 2.72, 2.48], [0, 3.14, 3.02], .048);
        a.post(pale, 0, 3.785, 3, .047, .08, 6);
      });
      lit.at(center, angle, () => lit.box(i % 4 ? amber : 0xfd8139, 0, 2.22, 2.584, .568, 1.058, .047));
      if (i % 2 === 0) lamps.push([x + Math.sin(angle) * 2.77, y + 2.2, z + Math.cos(angle) * 2.77]);
    }
    a.at([0, 3.72, 0], 0, () => a.ring(bronze, 0, 0, 0, 3, .045, 32), 1, Math.PI / 2);
    // Half-buried entrance gallery and service staircase.
    a.box(steelBlue, -2.7, .58, .02, 3.2, 1.75, 2.91);
    a.box(pale, -2.98, 1.54, 0, 3.11, .245, 3.46);
    for (let i = 0; i < 3; i++) {
      a.box(navy, -3.89 + i * .63, .81, 1.52, .48, .94, .15);
      lit.box(amber, x - 3.89 + i * .63, y + .81, z + 1.62, .35, .76, .08);
    }
  });
  const slit = .285;
  for (let i = 0; i < 18; i++) {
    const start = slit + i * (TAU - 2 * slit) / 18;
    dome.surface(4, 12, (u, v) => {
      const alpha = start + u * (TAU - 2 * slit) / 18, t = v * Math.PI / 2;
      const f = r * Math.cos(t);
      return [f * Math.sin(alpha), r * Math.sin(t), f * Math.cos(alpha), i % 2 ? 0x398ca3 : 0x2b778e];
    });
    const path: Point[] = [];
    for (let j = 0; j <= 9; j++) {
      const e = j / 9 * Math.PI / 2;
      path.push([r * Math.cos(e) * Math.sin(start), r * Math.sin(e), r * Math.cos(e) * Math.cos(start)]);
    }
    dome.curve(i % 3 === 0 ? gold : steelBlue, path, .052, 10, 5);
  }
  dome.oval(navy, 0, 0, 0, r * .935, r * .94, r * .935, 20);
  for (const s of [-1, 1]) dome.curve(bronze, [[s * .694, 0, r * .96], [s * .694, 1.24, r * .86], [s * .694, 2.11, 1.1], [s * .694, 2.33, 0]], .107, 12, 8);
  dome.at([0, 1.066, 1.67], -.42, () => telescope(dome, .53, 3.02), 1, 0, -.95);
  dome.post(gold, 0, 2.385, 0, .414, .15, 16);
  dome.post(bronze, 0, 2.779, 0, .044, .74);
  dome.oval(gold, 0, 3.156, 0, .154, .155, .154);
  const turret = dome.mesh('Equatorial mount', false);
  turret.position.set(x, y + base, z);
  site.group.add(a.mesh('Observatory', false), turret, lit.mesh('Reading lamps', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, lamps, 1.96, 0xff9638, .82);
  site.animate.push((t, dt, wind, night, age) => { turret.rotation.y = .52 + .248 * Math.sin(t * .283) - Math.max(0, 1 - age / 8) * .75; });
}

function snowWood(site: Site) {
  const a = new Brush();
  const tiers = site.compact ? 5 : 7;
  a.post(0x584452, 0, 1.74, 0, .15, 3.48, 7);
  // Overlapping boughs with a bowed tip and scalloped snow edges. Rotate every
  // tier independently so the highlights do not form rings around the trunk.
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers;
    const y = 1.49 + 3.43 * f;
    const width = 1.55 * (1 - .85 * f);
    const count = site.compact ? 6 : 8;
    const twist = i * 2.397;
    a.turn(spruce, 0, 0, [[y - .43, width * .57], [y + .83, .03]], 7);
    for (let k = 0; k < count; k++) {
      const phase = i * 3.1 + k * 7.24;
      const length = width * (1 + .18 * Math.sin(phase));
      const drop = .76 + .18 * Math.cos(phase * 1.41);
      const rotation = twist + TAU * k / count + .072 * Math.sin(phase * 2.98);
      a.at([0, y, 0], rotation, () => {
        a.surface(site.compact ? 3 : 5, 3, (u, v) => {
          const side = 2 * u - 1;
          const edge = Math.abs(side);
          const depth = v * (1 - .21 * edge * edge);
          const lobe = .08 * Math.cos(19 * u + phase);
          const snow = v === 1 ? (edge < .5 ? 0x397291 : spruce)
            : v > .5 ? (edge > .8 ? 0x88bfd6 : 0xf0ffff)
              : v > 0 ? (edge > .8 ? 0x5a92b6 : pale) : 0x679fcf;
          return [
            (side * (.09 + .41 * Math.sin(2.36 * v)) + .063 * v * Math.sin(phase)) * length,
            .83 - drop * (.51 * v + .93 * depth ** 2) - .19 * edge + lobe * v,
            (depth + .06) * length, snow,
          ];
        });
      });
    }
  }
  a.turn(pale, 0, 0, [[4.09, .23], [4.48, .09], [4.51, .24], [4.87, .126], [5.21, .012]], 9);
  const one = a.mesh('Fir');
  const n = site.compact ? 46 : 80;
  const wood = new THREE.InstancedMesh(one.geometry, one.material, n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * TAU;
    const d = 14 + site.random() * 12;
    const scale = .64 + site.random() * .95;
    const x = Math.sin(angle) * d, z = Math.cos(angle) * d;
    const gap = z < 0 && x > -11 && x < 4;
    o.position.set(x, gap ? -6 : -1, z);
    const h = gap ? scale * .72 : scale;
    const radius = h * (.88 + .16 * Math.cos(i * 4.72));
    o.scale.set(radius, h, radius);
    o.rotation.y = angle * 5;
    o.updateMatrix();
    wood.setMatrixAt(i, o.matrix);
  }
  wood.name = 'Frosted firs';
  site.group.add(wood);
  const hill = new Brush();
  for (let i = 0; i < 38; i++) {
    const t = i * TAU / 38;
    const x = Math.sin(t) * 13, z = Math.cos(t) * 13;
    hill.oval(i % 2 ? 0xc7e6ff : 0xdbeffa, x, -1.42, z, 6, 1.28 + site.random() * 1.23, 5, 10);
  }
  site.group.add(hill.mesh('Drifts', false));
}


function terrace(site: Site) {
  const a = new Brush();
  const light = new Brush();
  const lamps: Point[] = [];
  // Brass planisphere embedded in the frozen stone.
  a.at([0, .008, 1.2], 0, () => {
    for (const [r, w, c] of [[2.41, .019, gold], [2.51, .04, navy], [2.8, .024, bronze], [3.14, .05, navy], [3.225, .024, gold]]) a.ring(c, 0, 0, 0, r, w, 76);
  }, 1, Math.PI / 2);
  for (let i = 0; i < 48; i++) a.at([0, 0, 1.2], TAU * i / 48, () => {
    a.box(i % 4 === 0 ? gold : navy, 0, .013, 2.96, .052, .014, i % 4 === 0 ? .28 : .133);
    if (i % 6 === 0) {
      a.surface(2, 1, (u, v) => [(u - .5) * .26 * (1 - v), .015, 2.395 - v * .66, u === 0 ? gold : bronze]);
    }
  });
  for (const s of [-1, 1]) {
    site.bench(4.64 * s, 1.23, -s * 1.11, '星盘长椅', 0xc06e4a, navy, gold);
    for (const z of [-4.71, 5.49]) {
      const lamp = new Brush();
      lamp.turn(navy, 0, 0, [[0, .38], [.14, .37], [.28, .254], [.33, .198], [1.72, .1], [1.94, .25], [2, .31]], 12);
      lamp.post(gold, 0, .53, 0, .204, .116);
      lamp.post(bronze, 0, 2.02, 0, .363, .14);
      lamp.turn(navy, 0, 0, [[2.69, .452], [2.78, .3], [2.97, .087], [3.14, 0]], 8);
      lamp.turn(pale, 0, 0, [[2.72, .436], [2.83, .294], [3.04, .076], [3.095, 0]], 8);
      lamp.oval(gold, 0, 3.12, 0, .054, .141, .054);
      for (let i = 0; i < 6; i++) lamp.at([0, 0, 0], TAU * i / 6, () => lamp.line(navy, [0, 2, .26], [0, 2.71, .355], .033));
      const housing = new THREE.Group();
      const glass = new Brush();
      glass.turn(amber, 0, 0, [[2, .24], [2.68, .326]], 6);
      housing.add(lamp.mesh('Lamp'), glass.mesh('Flame', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
      const x = s * (z > 0 ? 6.5 : 3.58);
      housing.position.set(x, 0, z);
      const bloom = glows(site, [[0, 2.4, 0]], 1.36, 0xff9845, 1.48);
      housing.add(bloom);
      site.obstacle([0, .93, 0], [.42, 1.86, .42], housing);
      site.movable(housing, '雪夜暖灯');
    }
    for (const side of [false, true]) {
      const span = side ? 7.35 : 8.87;
      a.at(side ? [8.87 * s, 0, 2.5] : [0, 0, 2.5 + s * 7.35], side ? Math.PI / 2 : 0, () => {
        a.box(stone, 0, .153, 0, span * 2 + (side ? -.36 : .36), .306, .36);
        a.box(pale, 0, .306, 0, span * 2 + (side ? -.42 : .42), .11, .42);
        for (let i = -6; i <= 6; i++) {
          const x = span * i / 6;
          if (!side || Math.abs(i) < 6) {
            a.post(steelBlue, x, .639, 0, .103, .754, 8);
            a.post(gold, x, .918, 0, .117, .096, 8);
            a.oval(pale, x, 1.045, 0, .164, .09, .153, 8);
          }
          if (i === 6) continue;
          for (const y of [.53, .978]) a.line(navy, [x, y, 0], [x + span / 6, y, 0], .042);
          a.ring(bronze, x + span / 12, .74, 0, .197, .026, 12);
        }
      });
    }
    for (let j = 0; j < 9; j++) a.oval(pale, s * (5.5 + site.random() * 3.6), .031, -4.6 + j * .17, 1.05, .15 + site.random() * .26, .95, 10);
    // A tripod visitors can move to their chosen vantage.
    const scope = new Brush();
    for (let i = 0; i < 3; i++) {
      scope.at([0, 0, 0], i * TAU / 3, () => {
        scope.line(bronze, [0, 0, .49], [0, 1.41, 0], .056);
        scope.oval(gold, 0, .086, .46, .08, .085, .08);
      });
    }
    scope.post(navy, 0, 1.33, 0, .19, .21);
    scope.at([0, 1.58, 0], -.75 * s, () => telescope(scope, .159, 1.4), 1, 0, -1.1 * s);
    const tripod = scope.mesh('Telescope');
    tripod.position.set(5.32 * s, 0, -2.16);
    site.movable(tripod, '黄铜望远镜');
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.54;
    const p: Point = [x, .46, -4.65];
    light.oval(amber, ...p, .103, .04, .103, 8);
    lamps.push(p);
  }
  site.group.add(a.mesh('Planetarium deck'), light.mesh('Guide lights', false, new THREE.MeshBasicMaterial({ vertexColors: true })));
  glows(site, lamps, .4, 0xffac55, 1.2);
}

export function auroraPeak(compact: boolean) {
  const site = new Site('aurora-peak', compact, 608);
  northernLights(site);
  mountainRange(site);
  snowWood(site);
  observatory(site, [-3.05, 0, -17.4]);
  paving(site, 'quartz', 18, 15, 2.5);
  terrace(site);
  drift(site, 'snow', 1070);
  return site.finish('night', 'stone');
}
