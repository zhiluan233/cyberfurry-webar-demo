import * as THREE from 'three';
import type { AtmospherePreset } from './atmosphere';

const TAU = 2 * Math.PI;

// Three receding ridgelines with broken crests and mist collecting in the valleys.
function hills() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const steps = 1024;
  const haze = new THREE.Color(0xd0edff);
  const light = new THREE.Color(0xfaf6e7);
  const tint = new THREE.Color();
  [0xa3c3e3, 0x7daed0, 0x629fad].forEach((hex, layer) => {
    const color = new THREE.Color(hex);
    const base = color.clone().lerp(haze, 0.52);
    const radius = 66 - layer * 4;
    const phase = layer * 2.2;
    const ridge = (a: number) => 0.163 - layer * 0.044 + 0.024 * Math.sin(a * 9 + phase)
      + 0.021 * Math.cos(a * 19 - phase) - 0.012 * Math.abs(Math.sin(a * 47 + phase))
      + 0.004 * Math.sin(a * 101 + phase) + 0.002 * Math.sin(a * 213 - phase);
    for (let i = 0; i <= steps; i++) {
      const a = TAU * i / steps;
      const height = ridge(a);
      const slope = THREE.MathUtils.smoothstep(height - ridge(a + 0.03), -0.02, 0.035);
      tint.copy(color).lerp(light, slope * 0.17);
      const x = radius * Math.sin(a);
      const z = -radius * Math.cos(a);
      const n = positions.length / 3;
      positions.push(x, radius * height, z, x, radius * (height * 0.34 - 0.025), z, 0, -60, 0);
      colors.push(tint.r, tint.g, tint.b, base.r, base.g, base.b, base.r, base.g, base.b);
      if (i < steps) indices.push(n, n + 1, n + 3, n + 1, n + 4, n + 3, n + 1, n + 2, n + 4);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  mesh.userData.skipNPR = true;
  return mesh;
}

function dataMap(bytes: Uint8Array, width: number, height: number, wrapY: boolean) {
  const map = new THREE.DataTexture(bytes, width, height, THREE.RGFormat);
  map.wrapS = THREE.RepeatWrapping;
  if (wrapY) map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function randomStream() {
  let state = 4711;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function noiseMap() {
  const random = randomStream();
  const noise = Uint8Array.from({ length: 64 * 64 * 2 }, () => random() * 256);
  return dataMap(noise, 64, 64, true);
}

// Bake two seamless banks of density into the red and green channels. The shader
// samples this in longitude/elevation, independent of the camera's FOV and resolution.
function cloudMap() {
  const width = 1024;
  const height = 128;
  const bytes = new Uint8Array(width * height * 2);
  const random = randomStream();
  function mass(layer: number, longitude: number, elevation: number, radius: number, rise: number) {
    const cx = longitude * width / TAU;
    const cy = elevation * height / 0.8;
    const rx = radius * width / TAU;
    const ry = rise * height / 0.8;
    const last = Math.min(height - 1, cy + ry * 1.4);
    for (let y = Math.max(0, Math.floor(cy - ry * 1.4)); y <= last; y++) {
      const dy = (y - cy) / ry;
      for (let x = Math.floor(cx - rx * 1.4); x <= cx + rx * 1.4; x++) {
        const dx = (x - cx) / rx;
        const density = 228 - (dx * dx + dy * dy) * 132;
        if (density < 1) continue;
        const i = (y * width + (x + width) % width) * 2 + layer;
        // Smooth union keeps adjacent folds connected without seams.
        const overlap = Math.max(0, 58 - Math.abs(bytes[i] - density));
        bytes[i] = Math.min(255, Math.max(bytes[i], density) + overlap * overlap / 232);
      }
    }
  }
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? 12 : 15;
    for (let i = 0; i < count; i++) {
      const angle = TAU * (i + 0.51 + 0.15 * (random() - 0.5)) / count;
      const base = 0.105 + random() * 0.056 + 0.015 * layer;
      const spread = 0.17 + random() * 0.13;
      const lift = 0.05 + random() * 0.14 + 0.06 * layer;
      mass(layer, angle, base, spread, 0.042);
      for (let j = -4; j <= 4; j++) {
        const x = j * 0.19;
        const h = (1 - x * x) * (0.58 + 0.42 * random()) * lift;
        const a = angle + x * spread + h * 0.14;
        mass(layer, a, base + h * 0.36, spread * (0.2 + random() * 0.18), h * 0.61);
        mass(layer, a - 0.017, base + h * 0.85, spread * 0.165, 0.012 + random() * 0.032);
      }
    }
  }
  mass(1, -0.32, 0.251, 0.08, 0.063);
  return dataMap(bytes, width, height, false);
}

const palette = {
  // Cloud shadow, sunlit plane, silver lining, haze tint
  day:     [0x92bce7, 0xfffdf4, 0xfff5d9, 0xffffff],
  morning: [0xadafcf, 0xffebcf, 0xfff2dd, 0xffeee2],
  sunset:  [0x866387, 0xffb080, 0xffdd9d, 0xffad97],
  night:   [0x212e55, 0x405887, 0x8aabe3, 0x25345d],
  studio:  [0, 0, 0, 0],
};

/** The sphere and its mountain child are hidden together for AR and transparent portraits. */
export class SkyDome extends THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  private readonly mountains = hills();

  constructor() {
    super(new THREE.SphereGeometry(90, 64, 32), new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color() },
        uBottom: { value: new THREE.Color() },
        uOrb: { value: new THREE.Vector3() },
        uShadow: { value: new THREE.Color() },
        uLight: { value: new THREE.Color() },
        uRim: { value: new THREE.Color() },
        uDrift: { value: 0 },
        uNight: { value: false },
        uStudio: { value: false },
        uNoise: { value: noiseMap() },
        uClouds: { value: cloudMap() },
      },
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        varying float vLongitude;
        void main() {
          vDirection = position;
          vLongitude = 0.75 - uv.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDirection;
        varying float vLongitude;
        uniform vec3 uTop, uBottom, uOrb, uShadow, uLight, uRim;
        uniform bool uStudio, uNight;
        uniform float uDrift;
        uniform sampler2D uNoise, uClouds;

        vec2 grain(vec2 p) {
          return texture2D(uNoise, p).rg - 0.5;
        }

        vec3 clouds(vec3 sky, float h, float halo) {
          vec2 uv = vec2(vLongitude + uDrift, h / 0.8);
          vec2 p = uv * vec2(1.0, 0.127);
          vec2 broad = grain(p);
          vec2 folds = grain(p * 4.0) + 0.48 * grain(p * 9.0) + 0.23 * grain(p * 19.0);
          vec2 fine = grain(p * 42.0);
          vec2 warp = broad + 0.57 * folds + 0.065 * fine;
          // Upper wisps move at a different rate from the denser cumulus below.
          float wisps = grain(vec2(p.x * 2.0 - uDrift * 0.6, p.y * 6.0 + broad.x * 0.046 + folds.y * 0.025)).r;
          float veil = smoothstep(0.255, 0.563, wisps + folds.y * 0.22 + fine.r * 0.15) * (1.0 - smoothstep(0.3, 0.85, h));
          sky = mix(sky, uLight, veil * 0.12);
          uv += warp * vec2(0.009, 0.043);
          vec2 density = texture2D(uClouds, uv).rg + 0.098 * folds + 0.034 * fine;
          vec2 towardSun = texture2D(uClouds, uv + vec2(0.005, 0.054)).rg;
          vec2 diffuse = density - towardSun + 0.21 * folds + 0.09 * fine + (h - 0.15) * 1.2;
          vec2 lit = smoothstep(-0.26, 0.66, diffuse) * 0.52
            + smoothstep(0.02, 0.13, diffuse) * 0.38 + smoothstep(0.30, 0.48, diffuse) * 0.10;
          vec2 rim = (1.0 - smoothstep(0.38, 0.54, density)) * smoothstep(0.0, 0.28, diffuse);
          vec2 cover = smoothstep(0.32, 0.43, density) * smoothstep(0.04, 0.14, h);
          vec3 farBank = mix(uShadow, uLight, 0.32 + 0.68 * lit.g) + uRim * rim.g * 0.23;
          sky = mix(sky, farBank, cover.g * 0.77);
          vec3 nearBank = mix(uShadow, uLight, lit.r) + uRim * (rim.r * 0.28 + halo * 0.16);
          return mix(sky, nearBank, cover.r * 0.97);
        }

        vec3 atmosphere(vec3 dir) {
          float h = dir.y;
          float t = 1.0 - exp(-max(0.0, h + 0.024) * (uNight ? 7.5 : 4.65));
          if (!uNight && !uStudio) t = mix(t, smoothstep(0.02, 0.42, h), 0.55);
          vec3 sky = mix(uBottom, uTop, t);
          if (uStudio || h < 0.0) return sky;
          vec3 delta = dir - uOrb;
          float r2 = dot(delta, delta);
          float halo = 1.0 / (1.0 + 43.0 * r2);
          float disc = 1.0 - smoothstep(0.00074, 0.00088, r2);
          sky += uRim * (0.28 * halo + 0.25 * exp(-r2 * 310.0) + disc);
          if (uNight) {
            vec2 tile = vec2(vLongitude * 320.0, h * 51.0);
            vec2 seed = grain((floor(tile) + 0.5) / 64.0);
            vec2 dist = fract(tile) - 0.5 - seed * 0.68;
            float point = 1.0 - smoothstep(0.0, 0.012, dot(dist, dist));
            sky += vec3(0.79, 0.86, 1.0) * point * smoothstep(0.28, 0.5, seed.y);
          }
          return h < 0.85 ? clouds(sky, h, halo) : sky;
        }

        void main() {
          gl_FragColor = vec4(atmosphere(normalize(vDirection)), 1.0);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.name = 'Sky';
    this.renderOrder = 10;
    this.userData.skipNPR = true;
    this.add(this.mountains);
  }

  setPalette(preset: AtmospherePreset, top: number, bottom: number, park: boolean) {
    const uniforms = this.material.uniforms;
    const [shadow, light, rim, tint] = palette[preset];
    uniforms.uTop.value.setHex(top);
    uniforms.uBottom.value.setHex(bottom);
    uniforms.uShadow.value.setHex(shadow);
    uniforms.uLight.value.setHex(light);
    uniforms.uRim.value.setHex(rim);
    uniforms.uNight.value = preset === 'night';
    uniforms.uStudio.value = preset === 'studio';
    const orb: THREE.Vector3 = uniforms.uOrb.value;
    if (preset === 'night') orb.set(-0.14, 0.31, -1);
    else if (preset === 'sunset') orb.set(-0.06, 0.24, -1);
    else if (preset === 'morning') orb.set(0.1, 0.28, -1);
    else orb.set(9, 15, 7);
    orb.normalize();
    this.mountains.visible = park && preset !== 'studio';
    this.mountains.material.color.setHex(tint);
  }

  update(time: number) {
    this.material.uniforms.uDrift.value = time * 0.00019;
  }
}
