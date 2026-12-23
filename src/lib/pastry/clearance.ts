import * as THREE from 'three';

/** A solid as a cloud of small balls (x, y, z, radius each), in its own units. */
export type Balls = Float32Array;

/** Covers every vertex: they are grouped into a grid of `cell`-sized boxes, one ball round each group. */
export function ballsFrom(points: Iterable<THREE.Vector3>, cell: number): Balls {
  const groups = new Map<string, THREE.Vector3[]>();
  for (const p of points) {
    const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)},${Math.floor(p.z / cell)}`;
    const group = groups.get(key);
    if (group) group.push(p.clone());
    else groups.set(key, [p.clone()]);
  }
  const out = new Float32Array(groups.size * 4);
  const box = new THREE.Box3();
  const middle = new THREE.Vector3();
  let i = 0;
  for (const group of groups.values()) {
    box.setFromPoints(group).getCenter(middle);
    middle.toArray(out, i);
    out[i + 3] = Math.sqrt(Math.max(...group.map((p) => p.distanceToSquared(middle))));
    i += 4;
  }
  return out;
}

export type Solid = {
  balls: Balls;
  /** where it is this frame, in the space the solids share */
  matrix: THREE.Matrix4;
  /** how readily it gives way: 0 never moves */
  give: number;
  /** how far it has been moved aside; carried from frame to frame, so it slides round and never jumps across */
  offset: THREE.Vector3;
  /** its balls this frame, and a sphere round them all */
  placed: Balls;
  middle: THREE.Vector3;
  reach: number;
};

export function solid(balls: Balls, give: number): Solid {
  return { balls, matrix: new THREE.Matrix4(), give, offset: new THREE.Vector3(), placed: new Float32Array(balls.length), middle: new THREE.Vector3(), reach: 0 };
}

const at = new THREE.Vector3();
const away = new THREE.Vector3();
const between = new THREE.Vector3();
const slide = new THREE.Vector3();

/** Reads the solid's matrix into this frame's balls. */
export function place(s: Solid) {
  const scale = s.matrix.getMaxScaleOnAxis();
  s.middle.set(0, 0, 0);
  for (let i = 0; i < s.balls.length; i += 4) {
    at.fromArray(s.balls, i).applyMatrix4(s.matrix).toArray(s.placed, i);
    s.placed[i + 3] = s.balls[i + 3] * scale;
    s.middle.add(at);
  }
  s.middle.multiplyScalar(4 / Math.max(4, s.balls.length));
  s.reach = 0;
  for (let i = 0; i < s.placed.length; i += 4) s.reach = Math.max(s.reach, at.fromArray(s.placed, i).distanceTo(s.middle) + s.placed[i + 3]);
}

/** How deep a and b are into each other's margin, with the way out for a in `away`. */
function overlap(a: Solid, b: Solid, margin: number) {
  between.copy(a.middle).add(a.offset).sub(b.middle).sub(b.offset);
  if (between.length() > a.reach + b.reach + margin) return 0;
  const ox = a.offset.x - b.offset.x;
  const oy = a.offset.y - b.offset.y;
  const oz = a.offset.z - b.offset.z;
  let deepest = 0;
  away.set(0, 0, 0);
  for (let i = 0; i < a.placed.length; i += 4) {
    const x = a.placed[i] + ox;
    const y = a.placed[i + 1] + oy;
    const z = a.placed[i + 2] + oz;
    const r = a.placed[i + 3] + margin;
    // this ball cannot reach b at all
    if (Math.hypot(x - b.middle.x, y - b.middle.y, z - b.middle.z) > r + b.reach) continue;
    for (let j = 0; j < b.placed.length; j += 4) {
      const dx = x - b.placed[j];
      const dy = y - b.placed[j + 1];
      const dz = z - b.placed[j + 2];
      const need = r + b.placed[j + 3];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= need * need) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const depth = need - d;
      deepest = Math.max(deepest, depth);
      away.x += (dx / d) * depth;
      away.y += (dy / d) * depth;
      away.z += (dz / d) * depth;
    }
  }
  if (deepest > 0) {
    if (away.lengthSq() < 1e-10) away.copy(between);
    away.normalize();
    // met head on, it would only be pushed back the way it came: the farther it is held up, the more
    // it slides up and over
    const held = Math.min(0.8, Math.max(a.offset.length() * a.give, b.offset.length() * b.give));
    const side = a.give >= b.give ? 1 : -1;
    away.addScaledVector(slide.set(0, side, 0).addScaledVector(away, -side * away.y), held).normalize();
  }
  return deepest;
}

/**
 * Moves solids apart until none is within `margin` of another. Each eases home as soon as its own
 * place is free. Call `place` on every solid that moved first; the result is each `offset`.
 */
export function separate(solids: Solid[], margin: number, dt: number, passes = 8) {
  const home = Math.exp(-2.2 * dt);
  for (const s of solids) s.offset.multiplyScalar(home);
  for (let pass = 0; pass < passes; pass++) {
    let clear = true;
    for (let i = 0; i < solids.length; i++)
      for (let j = i + 1; j < solids.length; j++) {
        const a = solids[i];
        const b = solids[j];
        const give = a.give + b.give;
        if (!give) continue;
        const depth = overlap(a, b, margin);
        if (!depth) continue;
        clear = false;
        a.offset.addScaledVector(away, (depth * a.give) / give);
        b.offset.addScaledVector(away, (-depth * b.give) / give);
      }
    if (clear) break;
  }
}
