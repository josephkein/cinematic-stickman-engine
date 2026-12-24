import * as T from 'three';
import { sampleCameraMovement, frameSubject, constrainCameraDistance } from './camera.mjs';

const point = (x, y, z = 0) => new T.Vector3(x, y, z);
const ease = (x) => T.MathUtils.smoothstep(x, 0, 1);

// Each tuple describes a moving point of interest and its required physical width and height.
export function shotTargets(action, u, [x, y, z]) {
  const t = ease(u);
  switch (action) {
    case 'tall':
      return [
        [x, y + 0.81, z, 0.7, 1.64],
        [0.61, 1.1 + 1.99 * t, -0.12, 0.26, 0.22],
      ];
    case 'roots':
      return [[0.61, -0.39 - 0.19 * t, 0, 1.67, 2.4]];
    case 'split':
      return [[0.61, 1.93 - 1.3 * t, 0, 0.76, 1.11]];
    case 'detail':
      return [[x + 0.16, y + 0.84, z, 0.52, 0.66]];
    case 'shock':
      return [[x, y + 1.07, z, 0.69, 0.83]];
    case 'climb':
      return [
        [x, y + 0.75, z, 0.79, 1.72],
        [0.4, y + 0.87, z, 0.21, 0.35],
      ];
    case 'pick':
      return [
        [x, y + 0.96, z, 0.68, 1.11],
        [0.34, y + 0.82, z, 0.24, 0.42],
      ];
    case 'grow':
    case 'bend':
    case 'fall':
    case 'reveal':
    case 'rain':
      return [
        [x, y + 0.76, z, 0.74, 1.6],
        [0.61, 1.47, 0, 0.64, 3.32],
      ];
    default:
      return [[x, y + 0.75, z, 0.86, 1.76]];
  }
}

function clearPath(origin, direction, obstacles, distance) {
  const ray = new T.Raycaster(origin, direction, 0.001, distance + 0.12);
  return ray.intersectObjects(obstacles, true)[0]?.distance ?? Infinity;
}

export function placeCamera(camera, cue, u, targets, obstacles = []) {
  if (!targets.length) throw Error('Missing camera target');
  const box = new T.Box3();
  for (const [x, y, z, w, h] of targets) {
    box.expandByPoint(point(x - w / 2, y - h / 2, z - 0.1));
    box.expandByPoint(point(x + w / 2, y + h / 2, z + 0.1));
  }
  const aim = box.getCenter(point()),
    size = box.getSize(point());
  const { movement, intensity, view = {} } = cue;
  const m = sampleCameraMovement(movement, u, intensity);
  camera.fov = (view.fov ?? 41) + m.fov;
  camera.updateProjectionMatrix();
  const base = frameSubject({
    ...{ width: size.x, height: size.y, depth: size.z },
    aspect: camera.aspect,
    near: camera.near,
    fov: camera.fov,
    fill: view.fill ?? 0.81,
  }).distance;
  const yaw = (view.yaw ?? -0.085) + m.x / base;
  const pitch = (view.pitch ?? 0.045) + m.y / base;
  // Reserve travel room for a push so clamping never cancels the move.
  const travel = movement === 'dolly-push' ? 0.65 * (intensity ?? 1) : 0;
  const desired = base + travel + m.z;
  for (const object of obstacles) object.updateWorldMatrix(true, true);
  let fit, axis, minimum;
  for (const turn of [0, 0.24, -0.24, 0.48, -0.48]) {
    axis = point(
      Math.sin(yaw + turn) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw + turn) * Math.cos(pitch),
    );
    camera.position.copy(aim).add(axis);
    camera.lookAt(aim);
    camera.rotateZ(m.roll);
    const inverse = camera.quaternion.clone().invert();
    const tan = Math.tan((camera.fov * Math.PI) / 360) * (view.fill ?? 0.81);
    minimum = base;
    for (const cx of [box.min.x, box.max.x])
      for (const cy of [box.min.y, box.max.y])
        for (const cz of [box.min.z, box.max.z]) {
          const p = point(cx, cy, cz).sub(aim).applyQuaternion(inverse);
          minimum = Math.max(minimum, p.z + Math.max(Math.abs(p.x) / camera.aspect, Math.abs(p.y)) / tan);
        }
    const obstruction = clearPath(aim, axis, obstacles, Math.max(minimum, desired));
    fit = constrainCameraDistance(desired, { minimum, obstruction });
    if (fit.fits) break;
  }
  camera.position.copy(aim).addScaledVector(axis, fit.distance);
  camera.updateMatrixWorld();
  return { ...fit, aim, focus: fit.distance * (1 - 0.22 * m.focus) };
}

export function reviewFrame(camera, fit, anchors, contacts = {}, obstacles = []) {
  const issues = [];
  if (!fit.fits) issues.push('No clear camera lane');
  for (const [name, anchor] of Object.entries(anchors)) {
    const p = anchor.clone().project(camera);
    if (
      !p.toArray().every(Number.isFinite) ||
      Math.abs(p.x) > 0.96 ||
      Math.abs(p.y) > 0.96 ||
      Math.abs(p.z) > 1
    )
      issues.push(name + ' outside safe frame');
    const dir = anchor.clone().sub(camera.position),
      length = dir.length();
    if (clearPath(camera.position, dir.normalize(), obstacles, length) < length - 0.04)
      issues.push(name + ' occluded');
  }
  for (const [key, gap] of Object.entries(contacts))
    if (!Number.isFinite(gap) || gap > 0.095)
      issues.push(key + ' misses contact by ' + gap.toFixed(3) + ' m');
  return issues;
}
