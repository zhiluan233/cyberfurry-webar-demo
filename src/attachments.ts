import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';
import type { CharacterController } from './character-controller';

export type PropId = 'hero-sword' | 'mini-shield' | 'glow-wand' | 'flashlight' | 'halo' | 'mini-crown';

export interface PropTransformOffset {
  x: number;
  y: number;
  z: number;
  rx: number; // degrees
  ry: number; // degrees
  rz: number; // degrees
  scale: number;
}

export interface PropDefinition {
  id: PropId;
  label: string;
  bone: VRMHumanBoneName;
  description: string;
}

export const SIMPLE_PROPS: readonly PropDefinition[] = [
  { id: 'hero-sword', label: '勇者小剑', bone: 'rightHand', description: '右手佩戴精致几何小剑，变身小勇者' },
  { id: 'mini-shield', label: '勇者圆盾', bone: 'leftLowerArm', description: '左臂外侧挂载低多边形小圆盾' },
  { id: 'glow-wand', label: '应援荧光棒', bone: 'rightHand', description: '发光荧光棒，夜景挥舞自带柔光' },
  { id: 'flashlight', label: '公园手电筒', bone: 'rightHand', description: '真实聚光手电，夜晚跑步自动照路' },
  { id: 'halo', label: '发光小光环', bone: 'head', description: '悬浮在头顶的柔光金环' },
  { id: 'mini-crown', label: '勇者小皇冠', bone: 'head', description: '简洁几何小金冠' },
];

export const CUSTOM_BONE_SLOTS: ReadonlyArray<{ bone: VRMHumanBoneName; label: string }> = [
  { bone: 'rightHand', label: '右手' },
  { bone: 'leftHand', label: '左手' },
  { bone: 'leftLowerArm', label: '左前臂' },
  { bone: 'head', label: '头顶' },
  { bone: 'chest', label: '胸口/背部' },
  { bone: 'hips', label: '腰部' },
];

export function defaultPropTransform(): PropTransformOffset {
  return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 };
}

/**
 * Builds crisp geometric props oriented in canonical character space (+X left, +Y up, +Z forward).
 * - Right-hand held props sit in the palm (x ≈ -0.055) and extend along +Z (forward / thumb direction).
 * - Left-forearm shield sits on the outer side (+Y) of leftLowerArm facing outward.
 * - Head props sit above head (+Y) facing forward (+Z).
 */
function buildSimplePropMesh(id: PropId): THREE.Group {
  const g = new THREE.Group();
  g.name = `prop:${id}`;

  if (id === 'hero-sword') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe6f2f8, metalness: 0.72, roughness: 0.22 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xf0c259, metalness: 0.65, roughness: 0.3 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.85 });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x45f2b3, emissive: 0x1ea875, emissiveIntensity: 0.7, roughness: 0.2 });

    // Local sword built along +Y, then rotated +90° around X so blade points along +Z (forward out of fist!)
    const sword = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.14, 8), gripMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), guardMat);
    pommel.position.y = -0.08;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.036), guardMat);
    guard.position.y = 0.08;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), gemMat);
    gem.position.set(0, 0.08, 0.018);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.52, 0.014), bladeMat);
    blade.position.y = 0.35;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.12, 4), bladeMat);
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1, 1, 0.32);
    tip.position.y = 0.67;
    sword.add(grip, pommel, guard, gem, blade, tip);
    sword.rotation.set(Math.PI / 2 - 0.12, 0, 0);
    g.add(sword);
    g.position.set(-0.055, -0.018, 0.015);
  } else if (id === 'mini-shield') {
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x2d7b8c, roughness: 0.55, metalness: 0.2 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xefc15b, metalness: 0.68, roughness: 0.28 });
    const emblemMat = new THREE.MeshStandardMaterial({ color: 0x7df7c5, emissive: 0x22996d, emissiveIntensity: 0.35, roughness: 0.3 });
    const shield = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.024, 16), faceMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 8, 20), rimMat);
    rim.rotation.x = Math.PI / 2;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), rimMat);
    boss.scale.y = 0.45;
    boss.position.y = 0.016;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), emblemMat);
    star.scale.y = 0.35;
    star.position.y = 0.035;
    shield.add(plate, rim, boss, star);
    // Cylinder face normal is +Y -> faces outward from outer side of left forearm
    g.add(shield);
    g.position.set(0.11, 0.058, 0.01);
  } else if (id === 'glow-wand') {
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x24343b, roughness: 0.5 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x8dffd1,
      emissive: 0x35f5a9,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const wand = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.12, 10), handleMat);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.24, 12), glowMat);
    tube.position.y = 0.18;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), glowMat);
    star.position.y = 0.32;
    const light = new THREE.PointLight(0x52ffbb, 2.0, 4.2, 1.8);
    light.position.y = 0.25;
    wand.add(handle, tube, star, light);
    wand.rotation.set(Math.PI / 2 - 0.18, 0, 0);
    g.add(wand);
    g.position.set(-0.055, -0.016, 0.015);
  } else if (id === 'flashlight') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x26343c, metalness: 0.5, roughness: 0.45 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffe9a6, emissiveIntensity: 2.4 });
    const lamp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.17, 12), bodyMat);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.021, 0.05, 12), bodyMat);
    head.position.y = 0.105;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.132;
    const spot = new THREE.SpotLight(0xfff1c9, 16, 14, Math.PI / 5, 0.48, 1.3);
    spot.position.set(0, 0.14, 0);
    const target = new THREE.Object3D();
    target.position.set(0, 2.8, 0);
    spot.target = target;
    lamp.add(body, head, lens, spot, target);
    lamp.rotation.set(Math.PI / 2, 0, 0);
    g.add(lamp);
    g.position.set(-0.055, -0.018, 0.015);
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
    g.position.set(0, 0.175, 0.01);
    g.rotation.z = -0.08;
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

interface EquippedPropEntry {
  basisPivot: THREE.Group;
  userOffsetPivot: THREE.Group;
  propGroup: THREE.Group;
  transform: PropTransformOffset;
}

// Cancel the model's import units, preserving the user's independent height control.
function bindBasis(character: CharacterController, bone: THREE.Object3D, pivot: THREE.Group) {
  pivot.quaternion.copy(character.poseBasis);
  const scale = bone.getWorldScale(new THREE.Vector3());
  pivot.scale.setScalar(1 / Math.max(0.05, Math.abs(scale.y) / Math.max(0.4, character.heightScale)));
  if (pivot.parent !== bone) bone.add(pivot);
}

export class AttachmentManager {
  private readonly equipped = new Map<string, Map<PropId, EquippedPropEntry>>();
  private readonly customAttached = new Map<string, { basisPivot: THREE.Group; userOffsetPivot: THREE.Group; bone: VRMHumanBoneName; name: string; transform: PropTransformOffset }>();

  getEquippedIds(characterId: string): PropId[] {
    return [...(this.equipped.get(characterId)?.keys() ?? [])];
  }

  isEquipped(characterId: string, propId: PropId): boolean {
    return this.equipped.get(characterId)?.has(propId) ?? false;
  }

  getPropTransform(characterId: string, propId: PropId): PropTransformOffset {
    const entry = this.equipped.get(characterId)?.get(propId);
    return entry ? { ...entry.transform } : defaultPropTransform();
  }

  setPropTransform(characterId: string, propId: PropId, patch: Partial<PropTransformOffset>): void {
    const entry = this.equipped.get(characterId)?.get(propId);
    if (!entry) return;
    Object.assign(entry.transform, patch);
    this.applyOffsetPivot(entry.userOffsetPivot, entry.transform);
  }

  resetPropTransform(characterId: string, propId: PropId): void {
    this.setPropTransform(characterId, propId, defaultPropTransform());
  }

  private applyOffsetPivot(pivot: THREE.Group, t: PropTransformOffset): void {
    pivot.position.set(t.x, t.y, t.z);
    pivot.rotation.set(
      THREE.MathUtils.degToRad(t.rx),
      THREE.MathUtils.degToRad(t.ry),
      THREE.MathUtils.degToRad(t.rz),
      'YXZ',
    );
    pivot.scale.setScalar(THREE.MathUtils.clamp(t.scale, 0.25, 2.5));
  }

  equipProp(character: CharacterController, propId: PropId, initialTransform?: PropTransformOffset): boolean {
    if (this.isEquipped(character.id, propId)) return true;
    return this.toggleProp(character, propId, initialTransform);
  }

  unequipProp(characterId: string, propId: PropId): void {
    const map = this.equipped.get(characterId);
    const existing = map?.get(propId);
    if (!existing || !map) return;
    existing.basisPivot.parent?.remove(existing.basisPivot);
    disposeObject(existing.basisPivot);
    map.delete(propId);
  }

  toggleProp(character: CharacterController, propId: PropId, initialTransform?: PropTransformOffset): boolean {
    let map = this.equipped.get(character.id);
    if (!map) {
      map = new Map();
      this.equipped.set(character.id, map);
    }
    const existing = map.get(propId);
    if (existing) {
      existing.basisPivot.parent?.remove(existing.basisPivot);
      disposeObject(existing.basisPivot);
      map.delete(propId);
      return false;
    }
    const def = SIMPLE_PROPS.find(p => p.id === propId);
    if (!def) return false;
    // Attach to normalized bone so axes strictly follow canonical poseBasis across VRM 0.x, VRM 1.0, and Demo rig!
    const bone = character.getBone(def.bone) ?? character.getRawBone(def.bone);
    if (!bone) return false;

    const basisPivot = new THREE.Group();
    basisPivot.name = `prop-basis:${propId}`;
    const userOffsetPivot = new THREE.Group();
    userOffsetPivot.name = `prop-offset:${propId}`;
    const transform = initialTransform ? { ...initialTransform } : defaultPropTransform();
    this.applyOffsetPivot(userOffsetPivot, transform);

    const propGroup = buildSimplePropMesh(propId);
    userOffsetPivot.add(propGroup);
    basisPivot.add(userOffsetPivot);
    bindBasis(character, bone, basisPivot);

    map.set(propId, { basisPivot, userOffsetPivot, propGroup, transform });
    return true;
  }

  setLoadout(character: CharacterController, propIds: readonly PropId[]): void {
    const current = this.getEquippedIds(character.id);
    for (const id of current) {
      if (!propIds.includes(id)) this.unequipProp(character.id, id);
    }
    for (const id of propIds) {
      if (!this.isEquipped(character.id, id)) this.equipProp(character, id);
    }
  }

  async attachCustomGLB(
    character: CharacterController,
    file: File,
    boneName: VRMHumanBoneName,
    scale = 1,
    offsetY = 0,
  ): Promise<void> {
    const bone = character.getBone(boneName) ?? character.getRawBone(boneName);
    if (!bone) throw new Error('当前角色缺少该挂载骨骼');
    const url = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      this.removeCustom(character.id);

      const basisPivot = new THREE.Group();
      basisPivot.name = `custom-prop:${file.name}`;
      const userOffsetPivot = new THREE.Group();
      const transform = { ...defaultPropTransform(), y: offsetY, scale };
      this.applyOffsetPivot(userOffsetPivot, transform);

      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(0.01, size.x, size.y, size.z);
      const center = box.getCenter(new THREE.Vector3());
      const norm = 0.35 / maxDim;
      model.scale.setScalar(norm);
      model.position.set(-center.x * norm, -center.y * norm, -center.z * norm);
      userOffsetPivot.add(model);
      basisPivot.add(userOffsetPivot);
      bindBasis(character, bone, basisPivot);
      this.customAttached.set(character.id, { basisPivot, userOffsetPivot, bone: boneName, name: file.name, transform });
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
    entry.basisPivot.parent?.remove(entry.basisPivot);
    disposeObject(entry.basisPivot);
    this.customAttached.delete(characterId);
  }

  // Keep both user-provided GLBs and built-in props alive while the old VRM is disposed.
  detachAll(id: string): void {
    this.equipped.get(id)?.forEach(entry => entry.basisPivot.removeFromParent());
    this.customAttached.get(id)?.basisPivot.removeFromParent();
  }

  rebindAll(character: CharacterController): void {
    const bind = (name: VRMHumanBoneName, pivot: THREE.Group) => {
      const bone = character.getBone(name) ?? character.getRawBone(name);
      if (!bone) return;
      bindBasis(character, bone, pivot);
    };
    this.equipped.get(character.id)?.forEach((entry, id) => {
      const def = SIMPLE_PROPS.find(prop => prop.id === id);
      if (def) bind(def.bone, entry.basisPivot);
    });
    const custom = this.customAttached.get(character.id);
    if (custom) bind(custom.bone, custom.basisPivot);
  }

  clearCharacter(characterId: string): void {
    const map = this.equipped.get(characterId);
    if (map) {
      for (const entry of map.values()) {
        entry.basisPivot.parent?.remove(entry.basisPivot);
        disposeObject(entry.basisPivot);
      }
      map.clear();
      this.equipped.delete(characterId);
    }
    this.removeCustom(characterId);
  }
}
