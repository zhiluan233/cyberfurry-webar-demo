import { Euler, Quaternion, Vector3 } from 'three';
import type { Companion } from './companions';
import type { PoseController, PosePresetId } from './pose-editor';

type Direction = [number, number, number];
type ArmLine = [Direction, Direction];

// Directions from shoulder to elbow and from elbow to wrist in body space.
// X is outward on either side. The fitted sleeves put each elbow at a
// different distance from the shoulder, so a generic bend misses the waist.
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

// Short forearms need to reach around the hood, apron or skirt. Keep the
// elbow away from the ribs and bring the paw forward of the clothing.
function poseLines(id: PosePresetId, member?: Companion) {
  const name = member?.id;
  const padded = name === 'puff' || name === 'ishi';
  if (padded && id === 'arms-crossed') {
    return {
      left: [[.11, -.54, .84], [-.78, -.11, .62]] as ArmLine,
      right: [[.14, .16, .97], [-.8, -.13, .59]] as ArmLine,
    };
  }
  if (padded && id === 'shy') {
    const hands: ArmLine = [[.41, -.58, .71], [-.43, -.41, .81]];
    return { left: hands, right: hands };
  }
  if (name === 'puff' && id === 'wave') {
    return { left: relaxed, right: [[.81, .04, .58], [.67, .68, .31]] as ArmLine };
  }
  const pattern = lines[id];
  if (!pattern || !member || (pattern.left !== hip && pattern.right !== hip)) return pattern;
  const waist: ArmLine = padded ? [[.97, .13, .02], [.02, -.86, .5]]
    : name === 'natsu' || name === 'nagi' || name === 'luna'
      ? [[.96, .04, .13], [-.12, -.87, .49]]
      : [[.93, -.02, .15], [-.24, -.89, .4]];
  return { left: waist, right: pattern.right === hip ? waist : pattern.right };
}

/** Apply to built-ins. Arbitrary imported skeletons keep the regular presets. */
export function applyPortraitPose(pose: PoseController, id: PosePresetId, member?: Companion) {
  pose.applyPreset(id);
  const arms = poseLines(id, member);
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
