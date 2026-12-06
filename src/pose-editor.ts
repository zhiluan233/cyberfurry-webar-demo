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

export type PosePresetId = 'none' | 'hero-ready' | 'wave' | 'hips' | 'head-tilt' | 'arms-crossed' | 'cheer' | 'shy';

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

export const POSE_PRESETS: ReadonlyArray<{ id: PosePresetId; label: string; joints: PoseOffsets }> = [
  { id: 'none', label: '自然默认', joints: {} },
  {
    id: 'hero-ready',
    label: '勇者持剑备战',
    joints: {
      spine: [0.08, -0.22, 0],
      head: [-0.04, 0.22, -0.05],
      rightUpperArm: [-0.85, 0.28, 0.55],
      rightLowerArm: [0, 0.72, 0],
      leftUpperArm: [-0.55, -0.35, -0.68],
      leftLowerArm: [0, -0.95, 0],
    },
  },
  {
    id: 'wave',
    label: '单手热情招手',
    joints: {
      head: [-0.04, 0.08, 0.14],
      rightUpperArm: [-0.35, 0.1, -0.75],
      rightLowerArm: [0, 1.38, 0],
      leftUpperArm: [0.05, 0, -0.2],
    },
  },
  {
    id: 'hips',
    label: '得意叉腰',
    joints: {
      spine: [-0.05, 0, 0],
      head: [-0.06, 0.1, -0.08],
      leftUpperArm: [0.18, 0.15, -0.62],
      leftLowerArm: [0, -1.25, 0],
      rightUpperArm: [0.18, -0.15, 0.62],
      rightLowerArm: [0, 1.25, 0],
    },
  },
  {
    id: 'head-tilt',
    label: '歪头卖萌',
    joints: {
      head: [0.06, 0.08, 0.34],
      spine: [0.04, 0, 0.07],
      leftUpperArm: [-0.32, 0.2, -0.45],
      leftLowerArm: [0, -1.15, 0],
      rightUpperArm: [-0.32, -0.2, 0.45],
      rightLowerArm: [0, 1.15, 0],
    },
  },
  {
    id: 'arms-crossed',
    label: '抱胸耍酷',
    joints: {
      spine: [-0.04, 0.12, 0],
      head: [0.03, -0.12, 0.06],
      leftUpperArm: [-0.62, -0.45, -0.82],
      leftLowerArm: [0, -1.42, 0],
      rightUpperArm: [-0.68, 0.45, 0.82],
      rightLowerArm: [0, 1.42, 0],
    },
  },
  {
    id: 'cheer',
    label: '双手举高应援',
    joints: {
      head: [-0.14, 0, 0],
      spine: [-0.08, 0, 0],
      leftUpperArm: [-0.25, 0, 1.12],
      leftLowerArm: [0, -0.35, 0],
      rightUpperArm: [-0.25, 0, -1.12],
      rightLowerArm: [0, 0.35, 0],
    },
  },
  {
    id: 'shy',
    label: '害羞内收',
    joints: {
      head: [0.14, -0.12, 0.12],
      spine: [0.08, 0, 0],
      leftUpperArm: [-0.25, -0.25, -0.92],
      leftLowerArm: [0, -0.85, 0],
      rightUpperArm: [-0.25, 0.25, 0.92],
      rightLowerArm: [0, 0.85, 0],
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
    if (!this.hasActivePose) return;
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
      node.quaternion.multiply(scratchQuat);
    }
  }
}
