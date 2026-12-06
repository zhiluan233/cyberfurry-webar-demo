import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';
import type { CharacterController } from './character-controller';

export type PropId = 'hero-sword' | 'mini-shield' | 'glow-wand' | 'flashlight' | 'halo' | 'mini-crown';

export interface PropDefinition {
  id: PropId;
  label: string;
  bone: VRMHumanBoneName;
  description: string;
}

export const SIMPLE_PROPS: readonly PropDefinition[] = [
  { id: 'hero-sword', label: '勇者小剑', bone: 'rightHand', description: '右手佩戴精致几何小剑，变身小勇者' },
  { id: 'mini-shield', label: '勇者圆盾', bone: 'leftLowerArm', description: '左臂挂载低多边形小圆盾' },
  { id: 'glow-wand', label: '应援荧光棒', bone: 'rightHand', description: '发光荧光棒，夜景挥舞自带柔光' },
  { id: 'flashlight', label: '公园手电筒', bone: 'rightHand', description: '真实聚光手电，夜晚跑步自动照路' },
  { id: 'halo', label: '发光小光环', bone: 'head', description: '悬浮在头顶的柔光金环' },
  { id: 'mini-crown', label: '勇者小皇冠', bone: 'head', description: '简洁几何小金冠' },
];

export const CUSTOM_BONE_SLOTS: ReadonlyArray<{ bone: VRMHumanBoneName; label: string }> = [
  { bone: 'rightHand', label: '右手' },
  { bone: 'leftHand', label: '左手' },
  { bone: 'head', label: '头顶' },
  { bone: 'chest', label: '胸口/背部' },
  { bone: 'hips', label: '腰部' },
];

function buildSimplePropMesh(id: PropId): THREE.Group {
  const g = new THREE.Group();
  g.name = `prop:${id}`;

  if (id === 'hero-sword') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe6f2f8, metalness: 0.72, roughness: 0.22 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xf0c259, metalness: 0.65, roughness: 0.3 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.85 });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x45f2b3, emissive: 0x1ea875, emissiveIntensity: 0.7, roughness: 0.2 });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.14, 8), gripMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), guardMat);
    pommel.position.y = -0.08;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.036), guardMat);
    guard.position.y = 0.08;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), gemMat);
    gem.position.set(0, 0.08, 0.018);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.56, 0.014), bladeMat);
    blade.position.y = 0.37;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 4), bladeMat);
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1, 1, 0.32);
    tip.position.y = 0.71;
    g.add(grip, pommel, guard, gem, blade, tip);
    g.position.set(0.02, -0.02, 0.04);
    g.rotation.set(Math.PI / 2, 0, 0);
  } else if (id === 'mini-shield') {
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x2d7b8c, roughness: 0.55, metalness: 0.2 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xefc15b, metalness: 0.68, roughness: 0.28 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.026, 16), faceMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 20), rimMat);
    rim.rotation.x = Math.PI / 2;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), rimMat);
    boss.scale.y = 0.5;
    boss.position.y = 0.016;
    g.add(plate, rim, boss);
    g.position.set(0.07, 0.06, 0);
    g.rotation.set(0, 0, -Math.PI / 2);
  } else if (id === 'glow-wand') {
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x24343b, roughness: 0.5 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x8dffd1,
      emissive: 0x35f5a9,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 10), handleMat);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 12), glowMat);
    tube.position.y = 0.19;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glowMat);
    star.position.y = 0.34;
    const light = new THREE.PointLight(0x52ffbb, 2.2, 4.5, 1.8);
    light.position.y = 0.26;
    g.add(handle, tube, star, light);
    g.position.set(0.02, -0.02, 0.03);
    g.rotation.set(Math.PI / 2, 0, 0);
  } else if (id === 'flashlight') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x26343c, metalness: 0.5, roughness: 0.45 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffe9a6, emissiveIntensity: 2.4 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 12), bodyMat);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.05, 12), bodyMat);
    head.position.y = 0.11;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 12), lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.136;
    const spot = new THREE.SpotLight(0xfff1c9, 16, 14, Math.PI / 5, 0.48, 1.3);
    spot.position.set(0, 0.14, 0);
    const target = new THREE.Object3D();
    target.position.set(0, 2.5, 0);
    spot.target = target;
    g.add(body, head, lens, spot, target);
    g.position.set(0.02, -0.02, 0.03);
    g.rotation.set(Math.PI / 2, 0, 0);
  } else if (id === 'halo') {
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc94d,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 10, 28), haloMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.position.set(0, 0.34, 0);
  } else if (id === 'mini-crown') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c94c, metalness: 0.72, roughness: 0.25 });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x5cf2c2, emissive: 0x2cc295, emissiveIntensity: 0.55 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.078, 0.04, 10, 1, true), goldMat);
    band.material.side = THREE.DoubleSide;
    g.add(band);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 4), goldMat);
      peak.position.set(Math.cos(a) * 0.08, 0.045, Math.sin(a) * 0.08);
      g.add(peak);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), gemMat);
    jewel.position.set(0, 0.005, 0.084);
    g.add(jewel);
    g.position.set(0, 0.22, 0.01);
    g.rotation.z = -0.14;
  }

  g.traverse(obj => {
    if (obj instanceof THREE.Mesh) obj.castShadow = true;
  });
  return g;
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
      else obj.material?.dispose();
    }
  });
}

export class AttachmentManager {
  private readonly equipped = new Map<string, Map<PropId, THREE.Group>>();
  private readonly customAttached = new Map<string, { group: THREE.Group; bone: VRMHumanBoneName; name: string }>();

  getEquippedIds(characterId: string): PropId[] {
    return [...(this.equipped.get(characterId)?.keys() ?? [])];
  }

  isEquipped(characterId: string, propId: PropId): boolean {
    return this.equipped.get(characterId)?.has(propId) ?? false;
  }

  toggleProp(character: CharacterController, propId: PropId): boolean {
    let map = this.equipped.get(character.id);
    if (!map) {
      map = new Map();
      this.equipped.set(character.id, map);
    }
    const existing = map.get(propId);
    if (existing) {
      existing.parent?.remove(existing);
      disposeObject(existing);
      map.delete(propId);
      return false;
    }
    const def = SIMPLE_PROPS.find(p => p.id === propId);
    if (!def) return false;
    const bone = character.getRawBone(def.bone) ?? character.getBone(def.bone);
    if (!bone) return false;
    const mesh = buildSimplePropMesh(propId);
    // Compensate parent world scale so props remain natural human-sized across any VRM export scale
    const boneScale = bone.getWorldScale(new THREE.Vector3());
    const invScale = 1 / Math.max(0.05, Math.abs(boneScale.y) / Math.max(0.4, character.heightScale));
    mesh.scale.setScalar(invScale);
    bone.add(mesh);
    map.set(propId, mesh);
    return true;
  }

  async attachCustomGLB(
    character: CharacterController,
    file: File,
    boneName: VRMHumanBoneName,
    scale = 1,
    offsetY = 0,
  ): Promise<void> {
    const bone = character.getRawBone(boneName) ?? character.getBone(boneName);
    if (!bone) throw new Error('当前角色缺少该挂载骨骼');
    const url = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      this.removeCustom(character.id);
      const container = new THREE.Group();
      container.name = `custom-prop:${file.name}`;
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(0.01, size.x, size.y, size.z);
      const center = box.getCenter(new THREE.Vector3());
      const norm = 0.35 / maxDim;
      model.scale.setScalar(norm);
      model.position.set(-center.x * norm, -center.y * norm, -center.z * norm);
      container.add(model);

      const boneScale = bone.getWorldScale(new THREE.Vector3());
      const invScale = 1 / Math.max(0.05, Math.abs(boneScale.y) / Math.max(0.4, character.heightScale));
      container.scale.setScalar(invScale * scale);
      container.position.y = offsetY * invScale;
      bone.add(container);
      this.customAttached.set(character.id, { group: container, bone: boneName, name: file.name });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  getCustomInfo(characterId: string): { bone: VRMHumanBoneName; name: string } | null {
    const entry = this.customAttached.get(characterId);
    return entry ? { bone: entry.bone, name: entry.name } : null;
  }

  removeCustom(characterId: string): void {
    const entry = this.customAttached.get(characterId);
    if (!entry) return;
    entry.group.parent?.remove(entry.group);
    disposeObject(entry.group);
    this.customAttached.delete(characterId);
  }

  rebindAll(character: CharacterController): void {
    const ids = this.getEquippedIds(character.id);
    this.clearCharacter(character.id);
    for (const id of ids) this.toggleProp(character, id);
  }

  clearCharacter(characterId: string): void {
    const map = this.equipped.get(characterId);
    if (map) {
      for (const grp of map.values()) {
        grp.parent?.remove(grp);
        disposeObject(grp);
      }
      map.clear();
      this.equipped.delete(characterId);
    }
    this.removeCustom(characterId);
  }
}
