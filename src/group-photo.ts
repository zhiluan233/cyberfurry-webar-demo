import type { Companion } from './companions';
import { applyPortraitPose } from './portrait-poses';
import type { PerspectiveCamera, Vector3 } from 'three';
import type { CharacterController } from './character-controller';
import type { PoseController, PosePresetId } from './pose-editor';

type Subject = { controller: CharacterController; pose: PoseController; companion?: Companion };
const poses: PosePresetId[] = ['wave', 'head-tilt', 'shy', 'hips', 'salute', 'peace-idol', 'cheer', 'arms-crossed', 'hero-ready'];

/** Calculate the frame in world units. Stagger rows on narrow screens so faces stay readable. */
export function photoLayout(heights: number[], aspect: number, fov: number) {
  const count = heights.length;
  const narrow = aspect < .84;
  const rows = Math.ceil(count / (narrow ? 3 : 6));
  const size = Math.max(.2, ...heights) / 1.65;
  const positions: { x: number; z: number }[] = [];
  const tan = Math.tan(fov * Math.PI / 360);
  let distance = size * (1.27 + .42 * (rows - 1)) / tan;
  for (let r = 0; r < rows; ++r) {
    const total = Math.ceil((count - positions.length) / (rows - r));
    const shift = rows > 1 && total > 1 ? (r % 2 ? .22 : -.22) : 0;
    for (let i = 0; i < total; ++i) {
      const offset = i - (total - 1) * .5 + shift;
      const x = offset * size * (narrow ? .83 : .93);
      const z = ((r - (rows - 1) * .5) * 1.26 + Math.abs(offset) * .14) * size;
      positions.push({ x, z });
      distance = Math.max(distance, z + (Math.abs(x) + size * .53) / (aspect * tan * .93));
    }
  }
  return { positions, distance, targetY: size * .86, lift: size * .24 + distance * (rows > 1 ? .32 : .04) };
}

// Use the front spot nearest the camera axis for the active actor, even after a map change.
export function arrivalLayout(heights: number[], active: number, aspect: number, fov: number) {
  const layout = photoLayout(heights, aspect, fov);
  const { positions } = layout;
  if (positions[active]) {
    const score = ({ x, z }: { x: number; z: number }) => z - .6 * Math.abs(x);
    const front = positions.reduce((best, p, i) => score(p) > score(positions[best]) ? i : best, 0);
    [positions[active], positions[front]] = [positions[front], positions[active]];
  }
  return layout;
}

/** A temporary formation only. Never clear a route, replace a user pose or reset a camera on exit. */
export function stageGroupPhoto(slots: Subject[], camera: PerspectiveCamera, target: Vector3, center: Vector3, scenicYaw?: number, openingPose: PosePresetId = 'wave') {
  const people = slots.filter(s => s.controller.loaded);
  const saved = people.map(({ controller: c, pose }) => ({
    position: c.position.clone(), facing: c.root.quaternion.clone(), pose: { ...pose.state },
  }));
  const previous = { position: camera.position.clone(), rotation: camera.quaternion.clone(), target: target.clone() };
  function frame() {
    const layout = photoLayout(people.map(({ controller: c }) =>
      c.config.character.visualHeightMeters * c.heightScale), camera.aspect, camera.fov);
    const scenic = scenicYaw !== undefined;
    const angle = scenicYaw ?? 0;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    // The phone landscape toolbar occupies a larger fraction of the viewport.
    const short = typeof innerHeight === 'number' ? Math.max(0, Math.min(1, (570 - innerHeight) / 175)) : 0;
    const distance = layout.distance * (scenic && people.length <= 2 ? 1.15 : 1) * (1 + short * .105);
    people.forEach(({ controller: c }, i) => {
      const { x, z } = layout.positions[i];
      c.position.set(x * cos + z * sin, 0, z * cos - x * sin).add(center);
      c.root.rotation.y = angle - Math.atan2(x, distance - z) * .82;
    });
    target.copy(center);
    const aim = scenic ? (people.length > 2 ? 1.14 : 1.26) : 1;
    target.y += layout.targetY * (aim - short * .15);
    camera.position.copy(target);
    camera.position.x += distance * sin;
    camera.position.z += distance * cos;
    camera.position.y += layout.lift * (scenic && people.length < 3 ? .39 : 1);
    camera.lookAt(target);
  }
  let variation = Math.max(0, poses.indexOf(openingPose));
  function changePose() {
    people.forEach(({ pose, companion }, i) => {
      const preset = poses[(i + variation) % poses.length];
      if (companion) applyPortraitPose(pose, preset);
      else pose.applyPreset(preset);
    });
    variation++;
  }
  changePose();
  frame();
  return {
    frame,
    changePose,
    restore() {
      people.forEach(({ controller: c, pose }, i) => {
        c.position.copy(saved[i].position);
        c.root.quaternion.copy(saved[i].facing);
        pose.restore();
        Object.assign(pose.state, saved[i].pose);
      });
      target.copy(previous.target);
      camera.position.copy(previous.position);
      camera.quaternion.copy(previous.rotation);
    },
  };
}
