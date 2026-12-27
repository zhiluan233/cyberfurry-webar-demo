import { Box3, type Mesh } from 'three';
import type { CollisionWorld } from './app-types';

// Only used for built-in scenery. Rebuild after a gizmo edit. Navigation, AR,
// long displacements and user-provided maps always retain their complete mesh list.
export function staticCollisionWorld(meshes: Mesh[]): CollisionWorld {
  const size = 2;
  const margin = 1.25;
  const regions = new Map<string, Mesh[]>();
  const bounds = meshes.map(mesh => {
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return new Box3().copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld);
  });

  return {
    meshes,
    nearby(position, reach) {
      if (reach > margin) return meshes;
      const x = Math.floor(position.x / size) * size;
      const z = Math.floor(position.z / size) * size;
      const key = x + ',' + z;
      const cached = regions.get(key);
      if (cached) return cached;
      // Preserve mesh ordering for equal-height surfaces. Don't discard any vertical layers.
      const local = meshes.filter((_, i) => {
        const { min, max } = bounds[i];
        return max.x >= x - margin && min.x <= x + size + margin &&
          max.z >= z - margin && min.z <= z + size + margin;
      });
      if (regions.size >= 512) regions.clear();
      regions.set(key, local);
      return local;
    },
  };
}
