// The hero's pieces keep clear of each other: `node scripts/clearance-check.ts`
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ballsFrom, place, separate, solid } from '../src/lib/pastry/clearance.ts';

const sphere = (r: number) => {
  const p = new THREE.SphereGeometry(r, 24, 16).attributes.position;
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
};
const points = sphere(0.3);
const balls = ballsFrom(points, 0.1);
for (const p of points) {
  let covered = false;
  for (let i = 0; i < balls.length; i += 4) covered ||= Math.hypot(p.x - balls[i], p.y - balls[i + 1], p.z - balls[i + 2]) <= balls[i + 3] + 1e-6;
  assert(covered, 'every vertex is inside a ball');
}

// a petal-light piece carried straight through a fixed one goes round it, smoothly, and comes home
const fixed = solid(balls, 0);
const light = solid(balls, 1);
place(fixed);
const now = new THREE.Vector3();
const last = new THREE.Vector3();
let closest = Infinity;
let jump = 0;
for (let i = 0; i <= 600; i++) {
  light.matrix.makeTranslation(-1.5 + i * 0.005, 0.02, 0);
  place(light);
  separate([fixed, light], 0.02, 1 / 60);
  now.setFromMatrixPosition(light.matrix).add(light.offset);
  closest = Math.min(closest, now.length());
  if (i) jump = Math.max(jump, now.distanceTo(last));
  last.copy(now);
}
assert(closest > 0.6, `they touch at ${closest.toFixed(3)}`);
assert(jump < 0.08, `it jumps ${jump.toFixed(3)} in a frame`);
assert(fixed.offset.length() === 0, 'the fixed piece stays');
assert(light.offset.length() < 0.1, 'it drifts home once past');
console.log(`clear: never nearer than ${closest.toFixed(3)} (touching is 0.6), largest step ${jump.toFixed(3)}`);
