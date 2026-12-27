import * as THREE from 'three';
import { destination, type MapId } from '../map-catalog';
import type { ThemedMapResult } from '../themed-maps';
import type { BenchSpot, MovableItem, SurfaceType } from '../nature-scene';
import { Brush, type Point, seeded } from './brush';

type Tick = (time: number, dt: number, wind: number, night: boolean, eventAge: number) => void;

export class Site {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Mesh[] = [];
  readonly benches: BenchSpot[] = [];
  readonly movables = new Map<string, MovableItem>();
  readonly random: () => number;
  readonly animate: Tick[] = [];
  private readonly obstacleMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private eventAge = Infinity;

  constructor(readonly id: MapId, readonly compact: boolean, seed: number) {
    this.group.name = destination(id).label;
    this.random = seeded(seed);
  }

  obstacle(center: Point, size: Point, parent: THREE.Object3D = this.group, yaw = 0) {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(...size), this.obstacleMaterial);
    proxy.name = 'Collision';
    proxy.position.set(...center);
    proxy.rotation.y = yaw;
    proxy.visible = false;
    proxy.userData.isEnvironmentCollider = true;
    this.colliders.push(proxy);
    parent.add(proxy);
    return proxy;
  }

  perimeter(width: number, depth: number, z: number) {
    this.obstacle([0, -.16, z], [width, .32, depth]);
    for (const s of [-1, 1]) {
      this.obstacle([s * width / 2, .75, z], [.14, 1.5, depth]);
      this.obstacle([0, .75, z + s * depth / 2], [width, 1.5, .14]);
    }
  }

  movable(object: THREE.Object3D, label: string) {
    const id = this.id + '-' + this.movables.size;
    object.traverse(node => { if (node instanceof THREE.Mesh) node.userData.movableId = id; });
    this.movables.set(id, { id, label, object });
    this.group.add(object);
  }

  bench(x: number, z: number, angle: number, label: string, seat: number, frame: number, trim: number) {
    const a = new Brush();
    for (let i = -2; i <= 2; ++i) {
      a.box(seat, 0, .455, i * .105, 1.75, .07, .098);
      a.box(trim, 0, .493, i * .105 - .044, 1.75, .006, .009);
    }
    for (const s of [-1, 1]) {
      const t = s * .698;
      a.box(frame, t, .386, 0, .08, .09, .55);
      for (const dir of [-1, 1]) {
        a.line(frame, [t, .41, dir * .14], [t, 0, dir * .23], .065);
        a.post(trim, t, .07, dir * .225, .074, .052);
      }
      a.line(frame, [t, .42, -.18], [t, 1.034, -.302], .048);
      a.oval(trim, t, 1.065, -.302, .065, .085, .065, 8);
      a.curve(frame, [[t, .5, .2], [t, .69, .17], [t, .72, -.04], [t, .7, -.24]], .032);
    }
    for (let i = 0; i < 3; i++) {
      a.box(seat, 0, .66 + i * .13, -.182 - i * .026, 1.72, .116, .065);
      for (const s of [-1, 1]) a.oval(trim, s * .7, .66 + i * .13, -.15 - i * .026, .018, .018, .01, 6);
    }
    const root = new THREE.Group();
    const visual = a.mesh(label);
    root.add(visual);
    root.position.set(x, 0, z);
    root.rotation.y = angle;
    const id = this.id + '-seat-' + this.benches.length;
    visual.userData.benchId = id;
    this.obstacle([0, .24, 0], [1.75, .48, .52], root).userData.benchId = id;
    this.obstacle([0, .76, -.23], [1.75, .56, .1], root).userData.benchId = id;
    this.movable(root, label);
    this.benches.push({ id, label, position: new THREE.Vector3(x + .24 * Math.sin(angle), .49, z + .24 * Math.cos(angle)), yaw: angle });
  }

  finish(preset: ThemedMapResult['suggestedAtmosphere'], surface: SurfaceType): ThemedMapResult {
    this.group.updateMatrixWorld(true);
    return {
      id: this.id, label: this.group.name, group: this.group, suggestedAtmosphere: preset,
      colliders: this.colliders, benches: this.benches, movables: this.movables,
      getSurfaceType: () => surface,
      celebrate: () => { this.eventAge = 0; },
      update: (time, delta, wind, night) => {
        this.eventAge += delta;
        for (const tick of this.animate) tick(time, delta, wind, night, this.eventAge);
      },
    };
  }
}

/** Tileable hand-drawn surface with a different grain in each board or flagstone. */
export function paving(site: Site, kind: 'oak' | 'quartz' | 'slate' | 'brick', width: number, depth: number, z: number) {
  const wood = kind === 'oak';
  const palette = {
    oak: ['#cc9460', '#c68a58', '#d7a571', '#d69a68', '#d8a975', '#d19a69'],
    quartz: ['#c4d4ea', '#d3dcef', '#e4e8f5', '#c3d6e1', '#a1c1d9', '#bdcce7'],
    slate: ['#9ca6ae', '#a9b2b2', '#b8bdb5', '#b0b6b1', '#b1b4b1', '#9ca7ac'],
    brick: ['#e3b992', '#f5cc99', '#dbb18b', '#e1bf9e', '#edceaa', '#d7ad8f'],
  }[kind];
  let map: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    const rand = seeded(1489);
    const w = wood ? 256 : 128, h = wood ? 32 : 64;
    ctx.fillStyle = wood ? '#704955' : '#737988';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += h) {
      for (let x = -(y / h % 2) * w / 2; x < 512; x += w) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.beginPath();
        ctx.roundRect(x + .6, y + .7, w - 1, h - 1.2, wood ? 1 : 4);
        ctx.fill();
        const shade = ctx.createLinearGradient(x, y, x, y + h);
        shade.addColorStop(0, '#55374333');
        shade.addColorStop(.24, '#fffaeb03');
        shade.addColorStop(1, '#fff6d428');
        ctx.fillStyle = shade;
        ctx.fillRect(x + 2, y + 1, w - 4, h - 2);
        ctx.fillStyle = '#ffefcc79';
        ctx.fillRect(x + 2, y + h - 2, w - 4, 1);
        ctx.fillRect(x + 1, y + 4, 1, h - 8);
        for (let k = 0; k < 108; k++) {
          ctx.fillStyle = rand() > .5 ? '#342a4817' : '#ffffda2e';
          ctx.fillRect(x + rand() * (w - 13), y + rand() * h, (wood ? 33 : 5) * rand(), 1 + rand());
        }
        if (wood) {
          for (const dx of [7, 249]) for (const dy of [6, 26]) {
            ctx.fillStyle = '#61403599';
            ctx.beginPath();
            ctx.arc(x + dx, y + dy, 1.52, 0, Math.PI * 2);
            ctx.fill();
          }
          if (rand() > .65) {
            ctx.strokeStyle = '#87473060';
            const nx = x + 35 + rand() * 180;
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.ellipse(nx, y + 16, 5 + i * 6, 1 + i * 2, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }
    }
    map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(width / 5.6, depth / (wood ? 4.35 : 5));
    map.anisotropy = site.compact ? 2 : 6;
    map.colorSpace = THREE.SRGBColorSpace;
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({
    map, color: map ? 0xffffff : palette[0], roughness: .91,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = z;
  floor.receiveShadow = true;
  floor.name = kind;
  site.group.add(floor);
  site.perimeter(width, depth, z);
  return floor;
}
