import * as THREE from 'three';

export type Point = [number, number, number];
export const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry();
const templates = new Map<number, THREE.BufferGeometry>();

function roundTemplate(sides: number, sphere: boolean) {
  const key = sphere ? -sides : sides;
  if (!templates.has(key)) templates.set(key, sphere
    ? new THREE.SphereGeometry(1, sides, Math.max(4, Math.floor(sides * .63)))
    : new THREE.CylinderGeometry(1, 1, 1, sides));
  return templates.get(key)!;
}

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

/** Bake local frames and paint into a single indexed mesh per moving part.
 * Small fittings share geometry templates and never become scene graph nodes. */
export class Brush {
  private vertices: number[] = [];
  private colors: number[] = [];
  private normals: number[] = [];
  private indices: number[] = [];
  private frame = new THREE.Matrix4();
  private point = new THREE.Vector3();
  private normal = new THREE.Vector3();
  private color = new THREE.Color();
  private normalMatrix = new THREE.Matrix3();

  at(origin: Point, yaw: number, draw: () => void, scale = 1, pitch = 0, roll = 0) {
    const saved = this.frame;
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    local.scale(new THREE.Vector3(scale, scale, scale)).setPosition(...origin);
    this.frame = new THREE.Matrix4().multiplyMatrices(saved, local);
    draw();
    this.frame = saved;
  }

  private imprint(source: THREE.BufferGeometry, tint: number, local?: THREE.Matrix4) {
    const transform = local ? new THREE.Matrix4().multiplyMatrices(this.frame, local) : this.frame;
    this.normalMatrix.getNormalMatrix(transform);
    const start = this.vertices.length / 3;
    const { position, normal, color } = source.attributes;
    this.color.setHex(tint);
    for (let i = 0; i < position.count; i++) {
      const p = this.point.fromBufferAttribute(position, i).applyMatrix4(transform);
      const n = this.normal.fromBufferAttribute(normal, i).applyNormalMatrix(this.normalMatrix);
      this.vertices.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      if (color) this.colors.push(color.getX(i), color.getY(i), color.getZ(i));
      else this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    const index = source.index;
    if (index) {
      for (let i = 0; i < index.count; ++i) this.indices.push(start + index.getX(i));
    } else {
      for (let i = 0; i < position.count; ++i) this.indices.push(start + i);
    }
  }

  box(tint: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.imprint(cube, tint, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  }

  /** Trapezoidal masonry block, with a separate flat normal on each face. */
  wedge(tint: number, base: number, top: number, height: number, depth: number) {
    const stone = new THREE.BoxGeometry(1, height, depth);
    const p = stone.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getY(i) < 0 ? base : top));
    stone.computeVertexNormals();
    this.imprint(stone, tint);
  }

  oval(tint: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, sides = 10) {
    this.imprint(roundTemplate(sides, true), tint, new THREE.Matrix4().makeScale(rx, ry, rz).setPosition(x, y, z));
  }

  post(tint: number, x: number, y: number, z: number, radius: number, height: number, sides = 10) {
    this.imprint(roundTemplate(sides, false), tint, new THREE.Matrix4().makeScale(radius, height, radius).setPosition(x, y, z));
  }

  /** Sections revolved around Y. The outer profile runs from bottom to top. */
  turn(tint: number, x: number, z: number, profile: [number, number][], sides = 24) {
    const geo = new THREE.LatheGeometry(profile.map(([y, radius]) => new THREE.Vector2(radius, y)), sides);
    this.imprint(geo, tint, new THREE.Matrix4().makeTranslation(x, 0, z));
  }

  line(tint: number, a: Point, b: Point, radius: number, sides = 6) {
    const delta = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const length = delta.length();
    if (length < 1e-6) return;
    const transform = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()));
    transform.scale(new THREE.Vector3(radius, length, radius));
    transform.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.imprint(sides ? roundTemplate(sides, false) : cube, tint, transform);
  }

  /** Thin open tubes for rigging, tree branches, filigree and roof ribs. */
  curve(tint: number, points: Point[], radius: number, segments = 10, sides = 4) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    this.imprint(new THREE.TubeGeometry(curve, segments, radius, sides), tint);
  }

  ring(tint: number, x: number, y: number, z: number, radius: number, tube: number, sides = 24) {
    this.imprint(new THREE.TorusGeometry(radius, tube, 5, sides), tint, new THREE.Matrix4().makeTranslation(x, y, z));
  }

  /** Normalized UV patch with a per-vertex wash. U cross V is the front face. */
  surface(cols: number, rows: number, sample: (u: number, v: number) => [number, number, number, number]) {
    const vertices: number[] = [], colors: number[] = [], faces: number[] = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, tint] = sample(i / cols, j / rows);
        vertices.push(x, y, z);
        this.color.setHex(tint);
        colors.push(this.color.r, this.color.g, this.color.b);
        const k = j * (cols + 1) + i;
        if (i < cols && j < rows) faces.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    this.imprint(geo, 0xffffff);
  }

  mesh(name: string, cast = true, material: THREE.Material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .86, side: THREE.DoubleSide,
  })) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    return mesh;
  }
}
