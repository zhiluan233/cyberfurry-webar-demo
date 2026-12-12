import * as THREE from 'three';

export interface InspectedMaterial {
  material: THREE.Material;
  label: string;
  isOutline: boolean;
}

export interface InspectedMesh {
  mesh: THREE.Mesh;
  label: string;
}

export interface CharacterInspection {
  materials: InspectedMaterial[];
  meshes: InspectedMesh[];
}

function isAttachedPropNode(object: THREE.Object3D): boolean {
  return object.name.startsWith('prop-basis:') || object.name.startsWith('custom-prop:');
}

/**
 * Collects every unique material ball and mesh belonging to the character's visual root,
 * skipping externally attached bone props so the debug lists stay focused on the character itself.
 */
export function collectCharacterInspection(root: THREE.Object3D | null): CharacterInspection {
  const materials: InspectedMaterial[] = [];
  const meshes: InspectedMesh[] = [];
  if (!root) return { materials, meshes };

  const seenMaterials = new Set<THREE.Material>();

  const visit = (object: THREE.Object3D): void => {
    if (isAttachedPropNode(object)) return;
    if (object instanceof THREE.Mesh) {
      const rawName = object.name.trim();
      meshes.push({
        mesh: object,
        label: rawName || `Mesh #${meshes.length + 1}`,
      });
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of list) {
        if (!mat || seenMaterials.has(mat)) continue;
        seenMaterials.add(mat);
        const isOutline = Boolean((mat as { isOutline?: boolean }).isOutline);
        const rawMatName = mat.name.trim();
        let label = rawMatName || `材质 #${materials.length + 1}`;
        if (isOutline && !/outline|描边/i.test(label)) {
          label = `${label} (描边)`;
        }
        materials.push({ material: mat, label, isOutline });
      }
    }
    for (const child of object.children) visit(child);
  };

  visit(root);
  return { materials, meshes };
}
