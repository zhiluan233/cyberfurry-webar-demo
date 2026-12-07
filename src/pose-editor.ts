import * as THREE from 'three';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';

export type PoseJointName =
  | 'head'
  | 'spine'
  | 'leftUpperArm'
  | 'rightUpperArm'
  | 'leftLowerArm'
  | 'rightLowerArm'
  | 'leftUpperLeg'
  | 'rightUpperLeg';

export type PosePresetId =
  | 'none'
  | 'hero-ready'
  | 'wave'
  | 'hips'
  | 'head-tilt'
  | 'arms-crossed'
  | 'cheer'
  | 'shy'
  | 'peace-idol'
  | 'salute';

export interface PoseJointSpec {
  bone: PoseJointName;
  label: string;
  upperBody: boolean;
}

export const POSE_JOINTS: readonly PoseJointSpec[] = [
  { bone: 'head', label: '头部', upperBody: true },
  { bone: 'spine', label: '脊柱', upperBody: true },
  { bone: 'leftUpperArm', label: '左上臂', upperBody: true },
  { bone: 'rightUpperArm', label: '右上臂', upperBody: true },
  { bone: 'leftLowerArm', label: '左前臂', upperBody: true },
  { bone: 'rightLowerArm', label: '右前臂', upperBody: true },
  { bone: 'leftUpperLeg', label: '左大腿', upperBody: false },
  { bone: 'rightUpperLeg', label: '右大腿', upperBody: false },
];

export type PoseOffsets = Partial<Record<PoseJointName, [number, number, number]>>;

/**
 * Authored in canonical T-pose bone space (+X left, +Y up, +Z forward) where
 * arms extend laterally in rest pose (left +X, right -X), so lower arm down is z = -1.43 (left) / +1.43 (right).
 * Replacing bone orientation cleanly from rest avoids accumulating or twitching against idle/walk arm swings!
 */
export const POSE_PRESETS: ReadonlyArray<{ id: PosePresetId; label: string; joints: PoseOffsets }> = [
  { id: 'none', label: '自然默认', joints: {} },
  {
    id: 'hero-ready',
    label: '勇者持剑备战',
    joints: {
      spine: [0.06, -0.18, 0],
      head: [-0.04, 0.18, -0.04],
      rightUpperArm: [-0.55, 0.18, 0.92],
      rightLowerArm: [0, 1.05, 0],
      leftUpperArm: [-0.42, -0.25, -1.05],
      leftLowerArm: [0, -1.18, 0],
    },
  },
  {
    id: 'wave',
    label: '单手热情招手',
    joints: {
      head: [-0.05, 0.08, 0.14],
      spine: [-0.02, 0, -0.04],
      rightUpperArm: [-0.15, 0.12, -0.58],
      rightLowerArm: [0, 0.68, -0.55],
      leftUpperArm: [-0.04, 0, -1.36],
      leftLowerArm: [0, -0.18, 0],
    },
  },
  {
    id: 'hips',
    label: '得意叉腰',
    joints: {
      spine: [-0.05, 0, 0],
      head: [-0.06, 0.1, -0.07],
      leftUpperArm: [0.1, 0.12, -0.95],
      leftLowerArm: [0, -1.28, -0.25],
      rightUpperArm: [0.1, -0.12, 0.95],
      rightLowerArm: [0, 1.28, 0.25],
    },
  },
  {
    id: 'head-tilt',
    label: '歪头卖萌',
    joints: {
      head: [0.05, 0.08, 0.30],
      spine: [0.03, 0, 0.06],
      leftUpperArm: [-0.36, 0.12, -1.15],
      leftLowerArm: [0, -1.35, 0],
      rightUpperArm: [-0.36, -0.12, 1.15],
      rightLowerArm: [0, 1.35, 0],
    },
  },
  {
    id: 'arms-crossed',
    label: '抱胸耍酷',
    joints: {
      spine: [-0.04, 0.1, 0],
      head: [0.03, -0.1, 0.05],
      leftUpperArm: [-0.48, -0.35, -1.08],
      leftLowerArm: [0, -1.42, 0],
      rightUpperArm: [-0.52, 0.35, 1.08],
      rightLowerArm: [0, 1.42, 0],
    },
  },
  {
    id: 'cheer',
    label: '双手举高应援',
    joints: {
      head: [-0.12, 0, 0],
      spine: [-0.06, 0, 0],
      leftUpperArm: [-0.18, 0, 0.65],
      leftLowerArm: [0, -0.35, 0],
      rightUpperArm: [-0.18, 0, -0.65],
      rightLowerArm: [0, 0.35, 0],
    },
  },
  {
    id: 'shy',
    label: '害羞内收',
    joints: {
      head: [0.14, -0.12, 0.12],
      spine: [0.08, 0, 0],
      leftUpperArm: [-0.28, -0.25, -1.25],
      leftLowerArm: [0, -1.05, 0],
      rightUpperArm: [-0.28, 0.25, 1.25],
      rightLowerArm: [0, 1.05, 0],
    },
  },
  {
    id: 'peace-idol',
    label: '偶像营业比耶',
    joints: {
      head: [-0.04, -0.08, -0.16],
      spine: [-0.03, 0.1, 0.05],
      rightUpperArm: [-0.38, 0.18, 0.68],
      rightLowerArm: [0, 1.48, -0.25],
      leftUpperArm: [0.12, 0.1, -0.98],
      leftLowerArm: [0, -1.18, -0.2],
    },
  },
  {
    id: 'salute',
    label: '小骑士敬礼',
    joints: {
      spine: [-0.04, 0, 0],
      head: [-0.03, 0, 0],
      rightUpperArm: [-0.28, 0.25, 0.35],
      rightLowerArm: [0, 1.62, -0.2],
      leftUpperArm: [-0.04, 0, -1.4],
      leftLowerArm: [0, -0.2, 0],
    },
  },
];

export interface CharacterPoseState {
  preset: PosePresetId;
  upperBodyOnly: boolean;
  joints: Record<PoseJointName, [number, number, number]>;
}

function emptyJoints(): Record<PoseJointName, [number, number, number]> {
  return {
    head: [0, 0, 0],
    spine: [0, 0, 0],
    leftUpperArm: [0, 0, 0],
    rightUpperArm: [0, 0, 0],
    leftLowerArm: [0, 0, 0],
    rightLowerArm: [0, 0, 0],
    leftUpperLeg: [0, 0, 0],
    rightUpperLeg: [0, 0, 0],
  };
}

const scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const scratchQuat = new THREE.Quaternion();
const scratchInvBasis = new THREE.Quaternion();

export class PoseController {
  readonly state: CharacterPoseState = {
    preset: 'none',
    upperBodyOnly: true,
    joints: emptyJoints(),
  };
  private readonly saved = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly smoothed = new Map<PoseJointName, THREE.Quaternion>();

  get hasActivePose(): boolean {
    for (const key of Object.keys(this.state.joints) as PoseJointName[]) {
      const [x, y, z] = this.state.joints[key];
      if (Math.abs(x) > 0.001 || Math.abs(y) > 0.001 || Math.abs(z) > 0.001) return true;
    }
    return false;
  }

  applyPreset(id: PosePresetId): void {
    const preset = POSE_PRESETS.find(p => p.id === id) ?? POSE_PRESETS[0];
    this.state.preset = preset.id;
    this.state.joints = emptyJoints();
    for (const [k, v] of Object.entries(preset.joints) as Array<[PoseJointName, [number, number, number]]>) {
      this.state.joints[k] = [v[0], v[1], v[2]];
    }
  }

  setJointAxis(joint: PoseJointName, axis: 0 | 1 | 2, radians: number): void {
    this.state.joints[joint][axis] = THREE.MathUtils.clamp(radians, -1.8, 1.8);
    this.state.preset = 'none';
  }

  mirrorLeftRight(): void {
    const neg = (v: number) => (v === 0 ? 0 : -v);
    const pairs: Array<[PoseJointName, PoseJointName]> = [
      ['leftUpperArm', 'rightUpperArm'],
      ['leftLowerArm', 'rightLowerArm'],
      ['leftUpperLeg', 'rightUpperLeg'],
    ];
    for (const [l, r] of pairs) {
      const lv = [...this.state.joints[l]] as [number, number, number];
      const rv = [...this.state.joints[r]] as [number, number, number];
      this.state.joints[l] = [rv[0], neg(rv[1]), neg(rv[2])];
      this.state.joints[r] = [lv[0], neg(lv[1]), neg(lv[2])];
    }
    this.state.joints.head[1] = neg(this.state.joints.head[1]);
    this.state.joints.head[2] = neg(this.state.joints.head[2]);
    this.state.joints.spine[1] = neg(this.state.joints.spine[1]);
    this.state.joints.spine[2] = neg(this.state.joints.spine[2]);
  }

  reset(): void {
    this.applyPreset('none');
    this.smoothed.clear();
  }

  exportJSON(): string {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(raw: string): void {
    const parsed = JSON.parse(raw) as Partial<CharacterPoseState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.joints) throw new Error('无效的姿势 JSON');
    const next = emptyJoints();
    for (const spec of POSE_JOINTS) {
      const val = parsed.joints[spec.bone];
      if (Array.isArray(val) && val.length === 3 && val.every(n => typeof n === 'number' && Number.isFinite(n))) {
        next[spec.bone] = [
          THREE.MathUtils.clamp(val[0], -1.8, 1.8),
          THREE.MathUtils.clamp(val[1], -1.8, 1.8),
          THREE.MathUtils.clamp(val[2], -1.8, 1.8),
        ];
      }
    }
    this.state.joints = next;
    this.state.upperBodyOnly = Boolean(parsed.upperBodyOnly ?? true);
    this.state.preset = 'none';
  }

  restore(): void {
    for (const [node, quat] of this.saved) node.quaternion.copy(quat);
    this.saved.clear();
  }

  apply(getBone: (name: VRMHumanBoneName) => THREE.Object3D | null, basis: THREE.Quaternion, moving: boolean): void {
    if (!this.hasActivePose) {
      this.smoothed.clear();
      return;
    }
    scratchInvBasis.copy(basis).invert();
    for (const spec of POSE_JOINTS) {
      if (moving && this.state.upperBodyOnly && !spec.upperBody) continue;
      const [x, y, z] = this.state.joints[spec.bone];
      if (Math.abs(x) < 0.001 && Math.abs(y) < 0.001 && Math.abs(z) < 0.001) continue;
      const node = getBone(spec.bone);
      if (!node) continue;
      if (!this.saved.has(node)) this.saved.set(node, node.quaternion.clone());
      scratchEuler.set(x, y, z, 'YXZ');
      scratchQuat.setFromEuler(scratchEuler).premultiply(basis).multiply(scratchInvBasis);
      // Smoothly converge from previous applied pose without fighting walking/idle arm swings
      let cur = this.smoothed.get(spec.bone);
      if (!cur) {
        cur = scratchQuat.clone();
        this.smoothed.set(spec.bone, cur);
      } else {
        cur.slerp(scratchQuat, 0.32);
      }
      node.quaternion.copy(cur);
    }
  }
}
