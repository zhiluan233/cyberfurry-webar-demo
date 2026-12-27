import * as THREE from 'three';

export type BuilderPieceKind = 'wall' | 'crate' | 'ramp' | 'arch' | 'platform' | 'planter';

export interface BuilderPieceSpec {
  kind: BuilderPieceKind;
  label: string;
}

export const BUILDER_PIECES: readonly BuilderPieceSpec[] = [
  { kind: 'wall', label: '矮墙 · 绕障用' },
  { kind: 'crate', label: '木箱 · 掩体' },
  { kind: 'ramp', label: '斜坡 · 爬坡' },
  { kind: 'arch', label: '矮拱门 · 蹲行' },
  { kind: 'platform', label: '高台 · 跳台' },
  { kind: 'planter', label: '花箱 · 装饰' },
];

export interface PlacedProp {
  id: string;
  kind: BuilderPieceKind;
  group: THREE.Group;
  colliders: THREE.Mesh[];
}

export class SandboxBuilder {
  readonly root = new THREE.Group();
  readonly items: PlacedProp[] = [];
  selectedId: string | null = null;
  private seq = 1;

  constructor(scene: THREE.Scene) {
    this.root.name = 'Sandbox Builder Props';
    scene.add(this.root);
  }

  get colliders(): THREE.Mesh[] {
    if (!this.root.visible) return [];
    const list: THREE.Mesh[] = [];
    for (const item of this.items) list.push(...item.colliders);
    return list;
  }

  get selected(): PlacedProp | null {
    return this.items.find(i => i.id === this.selectedId) ?? null;
  }

  spawn(kind: BuilderPieceKind, at: THREE.Vector3, yaw = 0): PlacedProp {
    const id = `build-${this.seq++}`;
    const group = new THREE.Group();
    group.name = `sandbox:${kind}:${id}`;
    const colliders: THREE.Mesh[] = [];

    const addBox = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, solid = true, rotX = 0) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.78 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rotX;
      mesh.castShadow = solid;
      mesh.receiveShadow = true;
      mesh.userData.sandboxId = id;
      if (solid) {
        mesh.userData.isEnvironmentCollider = true;
        colliders.push(mesh);
      }
      group.add(mesh);
      return mesh;
    };

    if (kind === 'wall') {
      addBox(0, 0.7, 0, 2.8, 1.4, 0.36, 0x3b5f66);
      addBox(0, 1.43, 0, 2.88, 0.07, 0.42, 0x94d7b9, false);
    } else if (kind === 'crate') {
      addBox(0, 0.48, 0, 0.96, 0.96, 0.96, 0xb37f54);
      addBox(0, 0.97, 0, 0.86, 0.04, 0.86, 0x805638, false);
    } else if (kind === 'ramp') {
      // Gentle walkable ramp (~18 deg) so capsules can smoothly climb up
      addBox(0, 0.32, 0, 2.0, 0.16, 2.5, 0xc7cfbe, true, -0.26);
      addBox(0, 0.32, -1.45, 2.0, 0.64, 0.9, 0xa8b8b3, true);
    } else if (kind === 'arch') {
      addBox(-0.95, 0.72, 0, 0.18, 1.44, 0.32, 0x3f6a6a);
      addBox(0.95, 0.72, 0, 0.18, 1.44, 0.32, 0x3f6a6a);
      addBox(0, 1.52, 0, 2.15, 0.18, 0.42, 0x8fe0bc);
    } else if (kind === 'platform') {
      addBox(0, 0.15, 0.9, 2.2, 0.3, 0.7, 0xbec9c2);
      addBox(0, 0.3, 0, 2.2, 0.6, 1.2, 0xd4dcd2);
    } else if (kind === 'planter') {
      addBox(0, 0.38, 0, 1.4, 0.76, 1.2, 0xd1d8cd);
      addBox(0, 0.84, 0, 1.22, 0.18, 1.0, 0x527e60, false);
      for (let i = -1; i <= 1; i += 1) {
        const flower = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: i === 0 ? 0xfbe285 : 0xe89b79, roughness: 0.65 }),
        );
        flower.position.set(i * 0.36, 1.0, (i % 2) * 0.14);
        group.add(flower);
      }
    }

    group.position.set(at.x, Math.max(0, at.y), at.z);
    group.rotation.y = yaw;
    group.updateMatrixWorld(true);
    this.root.add(group);
    const entry: PlacedProp = { id, kind, group, colliders };
    this.items.push(entry);
    this.selectedId = id;
    return entry;
  }

  rotateSelected(deltaRad = Math.PI / 4): void {
    const item = this.selected;
    if (!item) return;
    item.group.rotation.y += deltaRad;
    item.group.updateMatrixWorld(true);
  }

  deleteSelected(): boolean {
    if (!this.selectedId) return false;
    const idx = this.items.findIndex(i => i.id === this.selectedId);
    if (idx < 0) return false;
    const [removed] = this.items.splice(idx, 1);
    this.disposeProp(removed);
    this.selectedId = this.items.at(-1)?.id ?? null;
    return true;
  }

  clearAll(): void {
    for (const item of this.items) this.disposeProp(item);
    this.items.length = 0;
    this.selectedId = null;
  }

  private disposeProp(item: PlacedProp): void {
    this.root.remove(item.group);
    item.group.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material?.dispose();
      }
    });
  }
}

interface BallState {
  id: string;
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  radius: number;
  kickCooldown: number;
  paused: boolean;
}

const scratchBallDiff = new THREE.Vector3();
const scratchRollAxis = new THREE.Vector3();

function createBallTexture(primary: string, secondary: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const stripes = 6;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    ctx.fillRect((i / stripes) * 256, 0, 256 / stripes + 1, 128);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 56, 256, 16);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BallToyManager {
  readonly root = new THREE.Group();
  readonly balls: BallState[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'Interactive Park Balls';
    scene.add(this.root);
    this.resetBalls();
  }

  resetBalls(): void {
    while (this.balls.length) {
      const b = this.balls.pop()!;
      this.root.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.MeshStandardMaterial).map?.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.spawnBall(new THREE.Vector3(1.6, 0.32, 1.4), '#ff8668', '#fff5e6', 0.28);
    this.spawnBall(new THREE.Vector3(-2.1, 0.32, -1.6), '#52e3a8', '#e8fff5', 0.25);
  }

  spawnBall(pos: THREE.Vector3, colorA = '#ff8668', colorB = '#fff5e6', radius = 0.27): void {
    const tex = createBallTexture(colorA, colorB);
    const mat = new THREE.MeshStandardMaterial(
      tex ? { color: 0xffffff, map: tex, roughness: 0.42 } : { color: colorA, roughness: 0.42 },
    );
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), mat);
    mesh.position.copy(pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const id = `ball-${this.balls.length + 1}`;
    mesh.userData.isParkBall = true;
    mesh.userData.ballId = id;
    this.root.add(mesh);
    this.balls.push({ id, mesh, velocity: new THREE.Vector3(), radius, kickCooldown: 0, paused: false });
  }

  findById(id: string): BallState | null {
    return this.balls.find(b => b.id === id) ?? null;
  }

  setBallPaused(id: string, paused: boolean): void {
    const b = this.findById(id);
    if (!b) return;
    b.paused = paused;
    if (paused) b.velocity.set(0, 0, 0);
  }

  getNearestBall(from: THREE.Vector3): THREE.Vector3 | null {
    if (!this.balls.length || !this.root.visible) return null;
    let best = this.balls[0].mesh.position;
    let bestDist = from.distanceToSquared(best);
    for (let i = 1; i < this.balls.length; i += 1) {
      const d = from.distanceToSquared(this.balls[i].mesh.position);
      if (d < bestDist) {
        bestDist = d;
        best = this.balls[i].mesh.position;
      }
    }
    return best;
  }

  update(
    delta: number,
    actors: ReadonlyArray<{ position: THREE.Vector3; radius: number }>,
    onKick?: (pos: THREE.Vector3) => void,
  ): void {
    if (!this.root.visible) return;
    const dt = Math.min(delta, 0.05);
    for (const ball of this.balls) {
      if (ball.paused) continue;
      ball.kickCooldown = Math.max(0, ball.kickCooldown - dt);
      ball.velocity.y -= 12.5 * dt;
      ball.mesh.position.addScaledVector(ball.velocity, dt);

      // Ground bounce + rolling friction
      if (ball.mesh.position.y < ball.radius) {
        ball.mesh.position.y = ball.radius;
        if (ball.velocity.y < -0.6) {
          ball.velocity.y = -ball.velocity.y * 0.62;
        } else {
          ball.velocity.y = 0;
        }
        const drag = Math.exp(-1.7 * dt);
        ball.velocity.x *= drag;
        ball.velocity.z *= drag;
      }

      // Park perimeter boundary bounce
      const limit = 19.6 - ball.radius;
      if (Math.abs(ball.mesh.position.x) > limit) {
        ball.mesh.position.x = Math.sign(ball.mesh.position.x) * limit;
        ball.velocity.x *= -0.72;
      }
      if (Math.abs(ball.mesh.position.z) > limit) {
        ball.mesh.position.z = Math.sign(ball.mesh.position.z) * limit;
        ball.velocity.z *= -0.72;
      }

      // Visual rolling spin
      const horizSpeed = Math.hypot(ball.velocity.x, ball.velocity.z);
      if (horizSpeed > 0.03) {
        scratchRollAxis.set(ball.velocity.z, 0, -ball.velocity.x).normalize();
        ball.mesh.rotateOnWorldAxis(scratchRollAxis, (horizSpeed * dt) / ball.radius);
      }

      // Character kick interaction
      for (const actor of actors) {
        scratchBallDiff.subVectors(ball.mesh.position, actor.position);
        scratchBallDiff.y = 0;
        const dist = scratchBallDiff.length();
        const hitDist = ball.radius + actor.radius + 0.14;
        if (dist < hitDist && dist > 0.001 && Math.abs(actor.position.y) < 1.2) {
          scratchBallDiff.divideScalar(dist);
          ball.mesh.position.x = actor.position.x + scratchBallDiff.x * hitDist;
          ball.mesh.position.z = actor.position.z + scratchBallDiff.z * hitDist;
          if (ball.kickCooldown <= 0) {
            const kickPower = 4.2 + Math.random() * 1.8;
            ball.velocity.x = scratchBallDiff.x * kickPower;
            ball.velocity.z = scratchBallDiff.z * kickPower;
            ball.velocity.y = Math.max(ball.velocity.y, 2.1 + Math.random() * 1.0);
            ball.kickCooldown = 0.25;
            onKick?.(ball.mesh.position);
          }
        }
      }
    }
  }
}

export class LaserPointer {
  enabled = false;
  active = false;
  readonly position = new THREE.Vector3();
  readonly dot: THREE.Mesh;
  readonly ring: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff3b5c }),
    );
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.14, 24),
      new THREE.MeshBasicMaterial({ color: 0xff5978, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.dot.visible = false;
    this.ring.visible = false;
    scene.add(this.dot, this.ring);
  }

  updateHit(point: THREE.Vector3 | null, time: number): void {
    const show = this.enabled && point !== null;
    this.active = show;
    this.dot.visible = show;
    this.ring.visible = show;
    if (show && point) {
      this.position.copy(point);
      this.dot.position.set(point.x, point.y + 0.04, point.z);
      this.ring.position.set(point.x, point.y + 0.025, point.z);
      const pulse = 1 + Math.sin(time * 14) * 0.22;
      this.ring.scale.setScalar(pulse);
    }
  }
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
  kind: 'dust' | 'splash' | 'heart' | 'sparkle';
}

export class ParticlePool {
  readonly root = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly sphereGeo = new THREE.SphereGeometry(0.055, 6, 6);
  private readonly ringGeo = new THREE.RingGeometry(0.08, 0.14, 16);
  private readonly octGeo = new THREE.OctahedronGeometry(0.085, 0);

  constructor(scene: THREE.Scene) {
    this.root.name = 'Park Particle Pool';
    scene.add(this.root);
    this.ringGeo.rotateX(-Math.PI / 2);
  }

  emitDust(pos: THREE.Vector3): void {
    for (let i = 0; i < 2; i += 1) {
      this.spawn('dust', pos, new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.35, (Math.random() - 0.5) * 0.7), 0.45, 0xddd6c2, 0.85);
    }
  }

  emitSplash(pos: THREE.Vector3): void {
    this.spawn('splash', new THREE.Vector3(pos.x, 0.37, pos.z), new THREE.Vector3(0, 0, 0), 0.55, 0xbef5ff, 1.0);
    for (let i = 0; i < 3; i += 1) {
      this.spawn('dust', new THREE.Vector3(pos.x, 0.38, pos.z), new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 1.1), 0.42, 0x99ecff, 0.6);
    }
  }

  emitHearts(pos: THREE.Vector3): void {
    for (let i = 0; i < 4; i += 1) {
      this.spawn(
        'heart',
        new THREE.Vector3(pos.x + (Math.random() - 0.5) * 0.35, pos.y + 0.1, pos.z + (Math.random() - 0.5) * 0.35),
        new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.85 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4),
        0.95,
        0xff75a0,
        0.9,
      );
    }
  }

  emitSparkles(pos: THREE.Vector3, count = 8): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      this.spawn(
        'sparkle',
        pos,
        new THREE.Vector3(Math.cos(a) * 1.5, 1.2 + Math.random() * 1.2, Math.sin(a) * 1.5),
        0.75,
        i % 2 ? 0xffe478 : 0x75f7b8,
        1.1,
      );
    }
  }

  private spawn(
    kind: Particle['kind'],
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    color: number,
    baseScale: number,
  ): void {
    if (this.particles.length >= 48) {
      const oldest = this.particles.shift()!;
      this.root.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }
    const geo = kind === 'splash' ? this.ringGeo : kind === 'dust' ? this.sphereGeo : this.octGeo;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(baseScale);
    this.root.add(mesh);
    this.particles.push({ mesh, vel, age: 0, life, baseScale, kind });
  }

  update(delta: number): void {
    const dt = Math.min(delta, 0.05);
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.root.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      if (p.kind === 'splash') {
        p.mesh.scale.setScalar(p.baseScale * (1 + t * 4.2));
      } else {
        if (p.kind !== 'heart') p.vel.y -= 2.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.y += dt * 4;
        p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.7));
      }
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.9);
    }
  }
}
