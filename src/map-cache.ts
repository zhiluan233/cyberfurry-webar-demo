import * as THREE from 'three';
import type { MapId } from './map-catalog';
import type { ThemedMapResult } from './themed-maps';

type Theme = Exclude<MapId, 'park'>;

function remember(map: ThemedMapResult) {
  return {
    items: [...map.movables].map(([id, { object }]) => ({
      id, position: object.position.clone(), rotation: object.quaternion.clone(), scale: object.scale.clone(),
    })),
    benches: map.benches.map(b => ({ id: b.id, yaw: b.yaw, position: b.position.clone() })),
  };
}

function release(root: THREE.Group) {
  root.removeFromParent();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const geometry = new Set<THREE.BufferGeometry>();
  root.traverse(node => {
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (node instanceof THREE.Light) node.dispose();
    if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line || node instanceof THREE.Sprite) {
      if (!(node instanceof THREE.Sprite)) geometry.add(node.geometry);
      const group = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of group) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const buffer of geometry) buffer.dispose();
}

/** Map assets are owned by their map. Keep edits, never inactive scene hierarchies, in the render loop. */
export class MapCache {
  readonly maps = new Map<Theme, ThemedMapResult>();
  private readonly edits = new Map<Theme, ReturnType<typeof remember>>();
  constructor(private readonly limit: number) { }

  insert(id: Theme, map: ThemedMapResult) {
    const saved = this.edits.get(id);
    if (saved) {
      for (const item of saved.items) {
        const object = map.movables.get(item.id)?.object;
        if (!object) continue;
        object.position.copy(item.position);
        object.quaternion.copy(item.rotation);
        object.scale.copy(item.scale);
      }
      for (const seat of saved.benches) {
        const bench = map.benches.find(b => b.id === seat.id);
        if (bench) {
          bench.position.copy(seat.position);
          bench.yaw = seat.yaw;
        }
      }
      this.edits.delete(id);
    }
    map.group.updateMatrixWorld(true);
    this.maps.set(id, map);
  }

  activate(id: MapId, scene: THREE.Scene, hidden: boolean) {
    const active = id === 'park' ? undefined : this.maps.get(id);
    if (active && id !== 'park') {
      this.maps.delete(id);
      this.maps.set(id, active);
    }
    while (this.maps.size > this.limit) {
      const oldest = this.maps.keys().next().value!;
      const map = this.maps.get(oldest)!;
      this.edits.set(oldest, remember(map));
      this.maps.delete(oldest);
      release(map.group);
    }
    for (const map of this.maps.values()) {
      map.group.visible = active === map && !hidden;
      if (map.group.visible) {
        if (map.group.parent !== scene) scene.add(map.group);
      } else map.group.removeFromParent();
    }
  }
}
