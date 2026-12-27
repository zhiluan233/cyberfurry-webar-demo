import { Euler, Quaternion, Vector3 } from 'three';
import type { PoseController, PosePresetId } from './pose-editor';

type Direction = [number, number, number];
type ArmLine = [Direction, Direction];

// Directions from shoulder to elbow and from elbow to wrist in body space.
// X is outward on either side. Our short upper sleeves are 128 mm long,
// with 225.5 mm forearms, so a generic elbow bend puts the paws too far forward.
const relaxed: ArmLine = [[.51, -.86, .02], [.12, -.98, .17]];
const hip: ArmLine = [[.94, -.33, -.02], [-.13, -.94, .26]];
const clasp: ArmLine = [[.34, -.88, .31], [-.37, -.68, .63]];
const lines: Partial<Record<PosePresetId, { left: ArmLine; right: ArmLine }>> = {
  'arms-crossed': {
    left: [[.23, -.79, .63], [-.873, -.022, .488]],
    right: [[.19, -.305, .94], [-.96, .02, .28]],
  },
  'head-tilt': { left: [[.78, -.16, .6], [.07, .92, .37]], right: relaxed },
  hips: { left: hip, right: hip },
  salute: { left: relaxed, right: [[.92, -.02, .38], [-.08, .93, .36]] },
  'peace-idol': { left: hip, right: [[.76, -.4, .52], [.32, .86, .38]] },
  shy: { left: clasp, right: clasp },
  'hero-ready': { left: hip, right: [[.71, -.44, .55], [-.38, .72, .59]] },
};

function angles(q: Quaternion): Direction {
  const e = new Euler().setFromQuaternion(q, 'YXZ');
  return [e.x, e.y, e.z];
}

/** Photograph only. Keep manual presets and arbitrary imported skeletons untouched. */
export function applyPortraitPose(pose: PoseController, id: PosePresetId) {
  pose.applyPreset(id);
  const arms = lines[id];
  if (!arms) return;
  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? 1 : -1;
    const basis = new Vector3(sign, 0, 0);
    const aim = ([x, y, z]: Direction) => new Vector3(x * sign, y, z).normalize();
    const [elbow, paw] = arms[side];
    const upper = new Quaternion().setFromUnitVectors(basis, aim(elbow));
    // Solve the forearm relative to the rotated upper arm, keeping axial twist minimal.
    const local = aim(paw).applyQuaternion(upper.clone().invert());
    pose.state.joints[`${side}UpperArm`] = angles(upper);
    pose.state.joints[`${side}LowerArm`] = angles(new Quaternion().setFromUnitVectors(basis, local));
  }
}
