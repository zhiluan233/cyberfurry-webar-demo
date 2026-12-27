import * as THREE from 'three';
import type { CharacterController } from './character-controller';
import { destination, MAP_LIST, type MapId } from './map-catalog';

const STORAGE_KEY = 'cyberfurry.passport.v1';

/** Stamps are local to this browser. A blocked or full store still allows a session passport. */
export class Passport {
  private stamps = new Set<MapId>();
  constructor() {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      if (Array.isArray(ids)) for (const map of MAP_LIST) if (ids.includes(map.id)) this.stamps.add(map.id);
    } catch { /* private browsing or a corrupt old entry */ }
  }
  has(id: MapId) { return this.stamps.has(id); }
  get size() { return this.stamps.size; }
  collect(id: MapId) {
    if (this.has(id)) return false;
    this.stamps.add(id);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.stamps])); } catch { /* session only */ }
    return true;
  }
}

export function createAtlas(container: HTMLElement, select: HTMLSelectElement, passport: Passport, travel: (id: MapId) => void) {
  const cards = MAP_LIST.map(map => {
    select.add(new Option(map.label, map.id));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.map = map.id;
    btn.style.setProperty('--stamp', map.color);
    const image = new Image();
    image.alt = '';
    image.width = 336;
    image.height = 224;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = './assets/maps/' + map.id + '.webp';
    const caption = document.createElement('span');
    caption.textContent = map.short;
    const seal = document.createElement('i');
    seal.textContent = '✓';
    seal.setAttribute('aria-hidden', 'true');
    btn.append(image, caption, seal);
    container.append(btn);
    btn.addEventListener('click', () => travel(map.id));
    return { map, btn, seal };
  });
  select.addEventListener('change', () => travel(select.value as MapId));
  return (id: MapId, hidden: boolean) => {
    select.value = id;
    for (const { map, btn, seal } of cards) {
      const has = passport.has(map.id);
      btn.setAttribute('aria-pressed', String(map.id === id && !hidden));
      btn.title = map.label + (has ? ' · 已收集' : ' · 待收集') + '「' + map.stamp + '」';
      btn.setAttribute('aria-label', btn.title);
      seal.hidden = !has;
    }
    const map = destination(id);
    const count = document.getElementById('stamp-count')!;
    count.textContent = '印章 ' + passport.size + ' / ' + MAP_LIST.length;
    count.classList.toggle('complete', passport.size === MAP_LIST.length);
    document.getElementById('map-description')!.textContent = hidden ? '选择一张地图，回到旅行模式' : map.description;
    document.getElementById('scenic-actions')!.hidden = hidden;
    const eventButton = document.getElementById('map-event')!;
    eventButton.hidden = !map.event;
    eventButton.textContent = map.event ?? '';
    document.getElementById('stamp-stop')!.textContent = passport.has(id) ? '重游拍照' : '前往打卡';
    document.getElementById('stop-name')!.textContent = map.stamp;
  };
}

/** A short, cancellable walk driven by the same controller as the park routes. */
export function startScenicWalk(actor: CharacterController, id: MapId) {
  const [x, z] = destination(id).spot;
  const point = new THREE.Vector3(x, 0, z);
  const nav = actor.navigationMode;
  actor.setNavigationMode('pathfinding');
  actor.startRoute([actor.position.clone(), point]);
  let best = Infinity, stalled = 0;
  return {
    actor, id, point,
    get distance() { return point.distanceTo(actor.position); },
    step(delta: number) {
      if (actor.joystick.lengthSq() > .0064 || actor.manipulating) return 'cancelled';
      const d = this.distance;
      if (d <= .43 && Math.abs(actor.position.y - point.y) < .24) return 'arrived';
      if (!actor.routeActive) return 'cancelled';
      if (d < best - .045) {
        stalled = 0;
        best = d;
      }
      stalled += delta;
      return stalled > 8 ? 'blocked' : 'moving';
    },
    end() {
      if (actor.routeActive) actor.cancelRoute();
      if (actor.navigationMode !== nav) actor.setNavigationMode(nav);
    },
  };
}

export function createWaypoint() {
  const group = new THREE.Group();
  const gold = new THREE.MeshBasicMaterial({ color: 0xffc343, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: .89 });
  const pearl = new THREE.MeshBasicMaterial({ color: 0xfffaeb, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(.37, .44, 40), gold);
  ring.rotation.x = -Math.PI / 2;
  const light = new THREE.Mesh(new THREE.RingGeometry(.295, .305, 40), pearl);
  light.rotation.x = -Math.PI / 2;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.125), gold);
  star.scale.y = 1.6;
  group.add(ring, light, star);
  group.visible = false;
  return {
    group,
    update(point: THREE.Vector3, t: number) {
      group.visible = true;
      group.position.copy(point).y += .037;
      ring.scale.setScalar(1 + .083 * Math.sin(t * 4.6));
      star.position.y = 1.53 + .092 * Math.sin(t * 4.6);
      star.rotation.y = t * 1.2;
    },
  };
}
