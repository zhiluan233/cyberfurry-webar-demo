import * as THREE from 'three';
import type { VRMHumanBoneName } from '@pixiv/three-vrm';

/** Apply a visual adjustment after either the mixer or the procedural pose. */
export class ArmSpread {
  private readonly arms: {
    bone: THREE.Object3D;
    shoulder: THREE.Object3D | null;
    unadjusted: THREE.Quaternion;
    originalShoulder: THREE.Quaternion;
    axis: THREE.Vector3;
    outward: THREE.Vector3;
  }[] = [];
  private readonly rotation = new THREE.Quaternion();
  private readonly direction = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private applied = false;
  private degrees = 0;

  constructor(getBone: (name: VRMHumanBoneName) => THREE.Object3D | null, basis: THREE.Quaternion) {
    this.up.applyQuaternion(basis);
    for (const side of ['left', 'right'] as const) {
      const bone = getBone(`${side}UpperArm`);
      if (bone) {
        const sign = side === 'left' ? 1 : -1;
        this.arms.push({
          bone, shoulder: getBone(`${side}Shoulder`),
          unadjusted: new THREE.Quaternion(), originalShoulder: new THREE.Quaternion(),
          axis: new THREE.Vector3(0, 0, sign).applyQuaternion(basis),
          outward: new THREE.Vector3(sign, 0, 0).applyQuaternion(basis),
        });
      }
    }
  }

  restore(): void {
    if (!this.applied) return;
    for (const { bone, unadjusted, shoulder, originalShoulder } of this.arms) {
      bone.quaternion.copy(unadjusted);
      shoulder?.quaternion.copy(originalShoulder);
    }
    this.applied = false;
  }

  apply(fitGuide = false, clearance = .18): void {
    if ((!this.degrees && !fitGuide) || this.applied) return;
    for (const { bone, unadjusted, axis, outward, shoulder, originalShoulder } of this.arms) {
      unadjusted.copy(bone.quaternion);
      if (shoulder) originalShoulder.copy(shoulder.quaternion);
      let spread = THREE.MathUtils.degToRad(this.degrees);
      if (fitGuide && shoulder) {
        const height = this.direction.copy(outward).applyQuaternion(unadjusted).applyQuaternion(originalShoulder).dot(this.up);
        // Make room for a wide waist, a flared jacket or a pleated skirt.
        spread += clearance * THREE.MathUtils.smoothstep(-height, .79, .98);
        // Rotate the clavicle into a raised pose. Undo that rotation on the
        // humerus so the arm keeps the direction specified by the pose editor.
        const lift = .34 * THREE.MathUtils.smoothstep(height, -.38, .6);
        this.rotation.setFromAxisAngle(axis, lift);
        shoulder.quaternion.multiply(this.rotation);
        spread -= lift;
      }
      bone.quaternion.premultiply(this.rotation.setFromAxisAngle(axis, spread));
    }
    this.applied = true;
  }

  set(degrees: number): void {
    this.restore();
    this.degrees = THREE.MathUtils.clamp(Number.isFinite(degrees) ? degrees : 0, 0, 40);
    this.apply();
  }
}
