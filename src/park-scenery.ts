import * as THREE from 'three';

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const colors = [
  [0x499e83, 0x8ace76, 0xd9e888],
  [0x398b85, 0x77bf86, 0xa2db86],
  [0x618e66, 0xa7cb66, 0xd4dc77],
  [0xbd7498, 0xffadc1, 0xffe3e7],
  [0xc2641e, 0xffbd24, 0xfff492],
].map(row => row.map(c => new THREE.Color(c)));

// One atlas for the whole park. Each cell is a layered brush painting with a cutout
// silhouette. Mipmaps turn the fine leaf marks into broader washes in the distance.
function foliageAtlas(rand: () => number) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const ctx = context;

  function stroke(x: number, y: number, angle: number, length: number, width: number, tint: string) {
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    const tx = -Math.sin(angle) * width;
    const ty = Math.cos(angle) * width;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.3 + tx, y + dy * 0.3 + ty, x + dx, y + dy);
    ctx.quadraticCurveTo(x + dx * 0.64 - tx, y + dy * 0.64 - ty, x, y);
    ctx.fill();
  }
  function blossom(x: number, y: number, r: number, shade: string, tip: string) {
    const turn = rand() * tau;
    for (let i = 0; i < 5; i++) {
      const a = turn + i * tau / 5;
      stroke(x, y, a, r, r * 0.72, shade);
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.61, y + Math.sin(a) * r * 0.61, r * 0.4, r * 0.31, a - 0.1, 0, tau);
      ctx.fill();
    }
    ctx.fillStyle = '#ffc650';
    ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, tau); ctx.fill();
  }

  for (let tile = 0; tile < 16; tile++) {
    ctx.save();
    ctx.translate((tile % 4) * 256, Math.floor(tile / 4) * 256);
    ctx.beginPath(); ctx.rect(0, 0, 256, 256); ctx.clip();
    if (tile < 8) {
      const shades = ['#7b96a3', '#a4b8be', '#cdd5ca', '#f4f2d6', '#fffff2'];
      const cherry = tile === 4 || tile === 5;
      // Opaque underpainting at the heart, then sprays of cooler shadow leaves and warm tips.
      ctx.fillStyle = '#84999f';
      ctx.beginPath(); ctx.ellipse(128, 128, 70, 63, -0.12, 0, tau); ctx.fill();
      for (let i = 0; i < 32; i++) {
        const a = i * 2.4;
        const r = Math.sqrt(1 - i / 32) * 79;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r * 0.91;
        const angle = (rand() - 0.5) * 2.3 + (x < 128 ? Math.PI : 0);
        for (let j = 0; j < 11; j++) {
          const light = Math.min(4, Math.floor(rand() * 2 + (128 - y) * 0.005 + j * 0.24 + 0.41));
          stroke(x + rand() * 18 - 9, y + rand() * 15 - 8, angle + rand() * 3.4 - 1.7,
            18 + rand() * 22, 9 + rand() * 12, shades[light]);
        }
        if (cherry) blossom(x, y, 8 + rand() * 9, '#bab0d6', '#fffaf6');
      }
    } else if (tile < 14) {
      // Curved blades and paired leaves. Flowers share the same stems as the unflowered tufts.
      for (let i = 0; i < 49; i++) {
        const x = 45 + rand() * 166;
        const a = (x - 128) * 0.005 + rand() * 0.54 - 0.27;
        const length = (1 - Math.abs(x - 128) / 160) * (65 + rand() * 156);
        const leaf = ['#376a58', '#508350', '#84ae50', '#aad868'][i % 4];
        stroke(x, 256, a - Math.PI / 2, length, 4 + rand() * 8, leaf);
        if (i % 3 === 0) stroke(x, 252, a + (i % 2 ? -0.92 : -2.22), length * 0.74, 14, '#7aab5b');
      }
      if (tile < 12) {
        const [shade, tip] = [['#f89b72', '#fff4cd'], ['#ef6c7d', '#ffafae'],
          ['#d99032', '#ffde75'], ['#b69ad1', '#fbf6ff']][tile - 8];
        for (let i = 0; i < 5; i++) {
          const x = 45 + i * 41;
          const y = 43 + rand() * 89;
          stroke(x, y, Math.PI / 2, 210, 5, '#659a5a');
          blossom(x, y, 22 + rand() * 14, shade, tip);
        }
      }
    } else {
      ctx.fillStyle = '#825e51';
      ctx.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 140; j++) {
        const tint = j % 2 ? '#5a3f445c' : '#cc926546';
        stroke(rand() * 256, rand() * 372 - 116, 1.57 + (rand() - 0.5) * 0.24, 12 + rand() * 108, 2 + rand() * 16, tint);
      }
    }
    ctx.restore();
  }
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  return atlas;
}

// A single indexed mesh per movable canopy or planter. Each leaf card is lit by
// the surrounding volume's interpolated normals instead of its flat face normal.
class FoliageBatch {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  private vertex(point: THREE.Vector3, normal: THREE.Vector3, color: THREE.Color, tile: number, u: number, t: number) {
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r, color.g, color.b);
    this.uvs.push((tile % 4 + 0.02 + u * 0.96) / 4, 1 - (Math.floor(tile / 4) + 0.98 - t * 0.96) / 4);
  }

  card(center: THREE.Vector3, facing: THREE.Vector3, width: number, height: number,
       tile: number, color: THREE.Color, bank = 0) {
    const right = up.clone().cross(facing).normalize().applyAxisAngle(facing, bank);
    const vertical = facing.clone().cross(right);
    const start = this.positions.length / 3;
    const normal = facing.clone().lerp(up, tile < 8 ? 0.38 : 0.73).normalize();
    for (let j = 0; j < 4; j++) {
      const x = j % 2 - 0.5;
      const y = Math.floor(j / 2) - 0.5;
      const p = center.clone().addScaledVector(right, x * width).addScaledVector(vertical, y * height);
      const n = normal.clone().addScaledVector(right, x * 0.55).addScaledVector(vertical, y * 0.56).normalize();
      this.vertex(p, n, color, tile, x + 0.5, y + 0.5);
    }
    this.indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  }

  branch(root: THREE.Vector3, end: THREE.Vector3, bend: number) {
    const white = new THREE.Color();
    const cross = up.clone().cross(end.clone().sub(root)).normalize();
    const curve = new THREE.CatmullRomCurve3([
      root,
      root.clone().lerp(end, 0.24).addScaledVector(cross, bend).addScaledVector(up, 0.12),
      root.clone().lerp(end, 0.7).addScaledVector(cross, bend * 0.6).addScaledVector(up, -0.095),
      end,
    ]);
    const rings = 5;
    const segments = 7;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const point = curve.getPoint(t);
      const axis = curve.getTangent(t);
      const tangent = cross.clone().projectOnPlane(axis).normalize();
      for (let k = 0; k <= segments; k++) {
        const n = tangent.clone().applyAxisAngle(axis, k * tau / segments);
        const index = this.positions.length / 3;
        this.vertex(point.clone().addScaledVector(n, 0.102 - t * 0.076), n, white, 15, k / segments, t);
        if (k && i) {
          const prev = index - segments - 1;
          this.indices.push(prev - 1, prev, index, index, index - 1, prev - 1);
        }
      }
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}

export function createParkFoliage(rand: () => number) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, alphaTest: 0.27, map: foliageAtlas(rand),
    alphaToCoverage: typeof matchMedia !== 'undefined' && !matchMedia('(pointer: coarse)').matches,
  });
  const mesh = (batch: FoliageBatch) => {
    const result = new THREE.Mesh(batch.geometry(), material);
    result.castShadow = result.receiveShadow = true;
    return result;
  };

  const barkOffset = (t: number, phase: number) =>
    v(Math.sin(phase), 0, Math.cos(phase)).multiplyScalar(Math.sin(t * 5.87) * 0.105);

  function canopy(palette: number, detailed: boolean, trunkHeight: number, scale: number, phase: number) {
    const batch = new FoliageBatch();
    const [shadow, mid, light] = colors[palette];
    const count = detailed ? 34 : 20;
    for (let i = 0; i < 8; i++) {
      const angle = i * 2.39996 + phase + (rand() - 0.5) * 0.37;
      const direction = v(Math.cos(angle), 0, Math.sin(angle));
      const height = (i < 5 ? i * 0.135 : 1.27) + (rand() - 0.5) * 0.44;
      const center = direction.clone().multiplyScalar((i < 5 ? 0.84 : 0.37) + rand() * 0.25).setY(height);
      if (i < 5) {
        const base = -0.95 + i * 0.151 + rand() * 0.14;
        const origin = barkOffset(1 + base * scale / trunkHeight, phase).divideScalar(scale).setY(base);
        batch.branch(origin, center, (rand() - 0.5) * 0.37);
      }
      // Fibonacci sampling gives an even shell without visible rings or camera-dependent rotation.
      for (let j = 0; j < count; j++) {
        const y = (j + 0.5) * 2 / count - 1;
        const a = j * 2.39996 + angle;
        const r = Math.sqrt(1 - y * y);
        const n = v(Math.cos(a) * r, y, Math.sin(a) * r);
        const p = center.clone().addScaledVector(n, 0.61 + rand() * 0.19);
        const brightness = THREE.MathUtils.clamp((p.y + 0.78) / 2.8 + (rand() - 0.5) * 0.22, 0, 1);
        const color = brightness < 0.48 ? shadow.clone().lerp(mid, brightness / 0.48)
          : mid.clone().lerp(light, (brightness - 0.48) / 0.52);
        const size = (detailed ? 1.08 : 1.34) * (0.86 + rand() * 0.28);
        const cell = palette === 3 ? 4 + (j % 2) : j % 4;
        batch.card(p, n, size, size * 0.91, cell, color, rand() - 0.5);
      }
    }
    return mesh(batch);
  }

  function hedgeTrim(width: number, height: number, depth: number) {
    const batch = new FoliageBatch();
    const count = Math.ceil(width / 0.23);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * width / count - width / 2;
      for (const side of [-1, 1]) {
        const z = side * (depth * 0.5 + 0.04);
        const rows = Math.ceil(height / 0.27);
        for (let row = 0; row < rows; row++) {
          const t = (row + rand() * 0.55 + 0.21) / rows;
          const color = colors[0][0].clone().lerp(colors[0][2], t * 0.82);
          const center = v(x + (rand() - 0.5) * 0.14, height * t, z + side * rand() * 0.05);
          // Vary the plane itself so neighbouring leaf clusters cannot overlap
          // at almost identical depth when viewed along a hedge.
          batch.card(center, v(.075 * Math.sin(i * 2.1 + row), .21, side).normalize(), 0.61, 0.52, 6 + i % 2, color, rand() - 0.5);
        }
      }
      batch.card(v(x, height + rand() * 0.04, 0), v(0, 1, .10 + .035 * Math.cos(i * 1.7)).normalize(), .51, depth * 1.63,
        6, colors[2][2], rand() * 0.16);
    }
    for (const side of [-1, 1]) {
      for (let y = 0.14; y < height + 0.1; y += 0.21) {
        batch.card(v(side * (width / 2 + 0.04), y, 0), v(side, 0.12, 0).normalize(), depth + 0.32, 0.56,
          6, colors[0][1], rand() - 0.5);
      }
    }
    return mesh(batch);
  }

  function flowerBed(width: number, depth: number) {
    const batch = new FoliageBatch();
    const white = new THREE.Color();
    const columns = Math.ceil(width / 0.22);
    const rows = Math.ceil(depth / 0.29);
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const x = ((i + rand() * 0.75) / columns - 0.5) * width;
        const z = ((j + 0.5) / rows - 0.5) * depth;
        const h = 0.35 + rand() * 0.21;
        for (const side of [-1, 1]) {
          const n = v(rand() - 0.5, 0.29, side).normalize();
          const tile = j === 1 || rand() > 0.52 ? 8 + i % 4 : 12;
          batch.card(v(x, h * 0.44, z), n, 0.56, h, tile, white, rand() * 0.42 - 0.21);
        }
        const side = j < rows / 2 ? -1 : 1;
        batch.card(v(x, h * 0.34, z), v(rand() - 0.5, 0.75, side * 0.56).normalize(),
          0.49, 0.42, 6, colors[0][1], rand());
      }
    }
    return mesh(batch);
  }

  function tuft(flowers: boolean) {
    const batch = new FoliageBatch();
    const height = flowers ? 0.34 : 0.24;
    for (let i = 0; i < 4; i++) {
      const dir = v(Math.cos(i * Math.PI / 2), 0.22, Math.sin(i * Math.PI / 2)).normalize();
      batch.card(v(0, height * 0.46, 0).addScaledVector(dir, 0.024), dir, 0.39, height,
        flowers ? 8 + i : 12 + i % 2, new THREE.Color());
    }
    return batch.geometry();
  }

  function trunk(height: number, phase: number) {
    const geometry = new THREE.CylinderGeometry(0.093, 0.164, height, 12, 8);
    const { position, uv } = geometry.attributes;
    const tint = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const t = position.getY(i) / height + 0.5;
      const width = (t < 0.01 ? 1.45 : 1) + 0.075 * Math.cos(6 * tau * uv.getX(i));
      const bend = barkOffset(t, phase);
      position.setX(i, position.getX(i) * width + bend.x);
      position.setZ(i, position.getZ(i) * width + bend.z);
      uv.setXY(i, 0.51 + uv.getX(i) * 0.23, 0.01 + uv.getY(i) * 0.23);
      const value = 0.78 + 0.22 * Math.sin(t * Math.PI);
      tint.setXYZ(i, value, value, 1);
    }
    geometry.setAttribute('color', tint);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }

  return { material, canopy, trunk, hedgeTrim, flowerBed, tuft };
}
