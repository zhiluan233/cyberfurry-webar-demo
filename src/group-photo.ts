import type { Companion } from './companions';
import { applyPortraitPose } from './portrait-poses';
import type { PerspectiveCamera, Vector3 } from 'three';
import type { CharacterController } from './character-controller';
import type { PoseController, PosePresetId } from './pose-editor';

type Subject = { controller: CharacterController; pose: PoseController; companion?: Companion };
const poses: PosePresetId[] = ['wave', 'head-tilt', 'shy', 'hips', 'salute', 'peace-idol', 'cheer', 'arms-crossed', 'hero-ready'];

// Back to front. An odd row behind an even row places the back row's
// faces between heads in front. Equal-size rows get a half-slot stagger.
function rowsFor(count: number, aspect: number) {
  if (aspect < .74 && count >= 6 && count <= 10) {
    return [[2, 2, 2], [2, 3, 2], [3, 2, 3], [2, 3, 2, 2], [3, 2, 3, 2]][count - 6];
  }
  if (count === 10 && aspect >= .74 && aspect < 1.22) return [3, 4, 3];
  const columns = aspect < .74 ? 3 : aspect < 1.22 ? 4 : 5;
  const rows = Math.ceil(count / columns);
  return Array.from({ length: rows }, (_, i) => Math.floor(count / rows) + Number(i < count % rows));
}

/** Calculate the frame in world units. Stagger rows on narrow screens so faces stay readable. */
export function photoLayout(heights: number[], aspect: number, fov: number) {
  const count = heights.length;
  const rows = rowsFor(count, aspect);
  const size = Math.max(.2, ...heights) / 1.65;
  const tan = Math.tan(fov * Math.PI / 360);
  const slope = rows.length < 2 ? .04 : Math.min(.58, .115 + rows.length * .078);
  const lift = size * .17;
  const pitch = size * (rows.length > 2 ? .89 : .93);
  const gap = size * (rows.length > 2 ? 1.18 : 1.14);
  const order = heights.map((_, i) => i).sort((a, b) => heights[b] - heights[a]);
  const plan: { index: number; offset: number; z: number }[] = [];
  rows.forEach((total, r) => {
    const neighbour = rows[r + 1] === total || rows[r - 1] === total;
    const stagger = neighbour && total > 1 ? (r % 2 ? .25 : -.25) : 0;
    for (let i = 0; i < total; ++i) {
      const offset = i - (total - 1) * .5 + stagger;
      const z = (r - (rows.length - 1) * .5) * gap + Math.abs(offset) * size * .075;
      plan.push({ index: order[plan.length], offset, z });
    }
  });
  // A fixed world grid compresses the back row into the centre of the picture.
  // Spread those seats at their projected face depth and solve the margins
  // again as the camera recedes. Keep actors within the map's landing area.
  const positions = new Array<{ x: number; z: number }>(count);
  let distance = size * (1.27 + .41 * Math.max(0, rows.length - 1)) / tan;
  for (let pass = 0; pass < 5; ++pass) {
    let fit = distance;
    const cos = 1 / Math.hypot(1, slope + lift / distance);
    for (const { index, offset, z } of plan) {
      const depth = distance / cos - z * cos - .55 * size * slope;
      const spread = Math.max(.79, Math.min(1.22, 1 - z * cos * cos / distance));
      const x = offset * pitch * spread;
      positions[index] = { x, z };
      const required = (Math.abs(x) + size * .50) / (Math.max(.12, aspect) * tan * .94);
      fit = Math.max(fit, distance + (required - depth) * cos);
    }
    if (fit - distance < .001) break;
    distance = fit;
  }
  return { positions, distance, targetY: size * (rows.length > 2 ? .77 : .86), lift: lift + distance * slope };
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
    const layout = photoLayout(people.map(s => s.controller.visualHeight), camera.aspect, camera.fov);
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
    const aim = scenic ? (people.length > 5 ? 1.06 : people.length > 2 ? 1.14 : 1.26) : 1;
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
      if (companion) {
        applyPortraitPose(pose, preset, companion);
        // Lift the gaze for the elevated group camera.
        if (people.length > 5) pose.state.joints.head[0] -= .15;
      } else pose.applyPreset(preset);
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
