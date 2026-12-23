import * as THREE from 'three';
import type { PastryKit } from './materials';
import { mulberry32, TAU } from './shapes';

type MeshOptions = {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: number | [number, number, number];
  shadow?: boolean;
  receive?: boolean;
};

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, o: MeshOptions = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.scale !== undefined) {
    if (typeof o.scale === 'number') m.scale.setScalar(o.scale);
    else m.scale.set(...o.scale);
  }
  m.castShadow = o.shadow ?? true;
  // every surface takes shadows: a macaron in a stack must darken the one beneath it
  m.receiveShadow = o.receive ?? true;
  parent.add(m);
  return m;
}

export type MacaronFlavour = 'mint' | 'blush' | 'ivory';

/** A macaron in unit space: shell radius 1, total height ~0.76. */
export function buildMacaron(kit: PastryKit, flavour: MacaronFlavour): THREE.Group {
  const g = new THREE.Group();
  const { geometries: geo, materials: mat } = kit;
  const shell = flavour === 'mint' ? mat.shellMint : flavour === 'blush' ? mat.shellBlush : mat.shellIvory;
  const foot = flavour === 'mint' ? mat.footMint : flavour === 'blush' ? mat.footBlush : mat.footIvory;
  const fill = flavour === 'mint' ? mat.fillPistachio : flavour === 'blush' ? mat.fillBlush : mat.fillRose;

  // bottom shell (dome facing down)
  add(g, geo.shell, shell, { rot: [Math.PI, 0, 0], pos: [0, 0, 0] });
  // ruffled feet on both inner edges
  add(g, geo.foot, foot, { pos: [0, -0.012, 0] });
  // cream filling
  add(g, geo.filling, fill, { pos: [0, 0.018, 0] });
  // top shell (dome facing up)
  add(g, geo.foot, foot, { pos: [0, 0.244, 0] });
  add(g, geo.shell, shell, { pos: [0, 0.256, 0] });
  // lets the scene swap in the scanned macaron when it has loaded
  g.userData.macaron = flavour;
  return g;
}

/** A fresh raspberry built from instanced drupelets (roughly 0.36 wide). */
export function buildRaspberry(kit: PastryKit, seed = 1): THREE.Group {
  const g = new THREE.Group();
  g.userData.raspberry = true;
  const rnd = mulberry32(seed);
  const count = 38;
  const mesh = new THREE.InstancedMesh(kit.geometries.drupelet, kit.materials.berry, count);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count;
    const y = 1 - 2 * k;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963 + seed;
    const taper = 0.82 + 0.18 * (1 - (y + 1) / 2);
    const s = 0.056 + rnd() * 0.02;
    const push = 1 + (rnd() - 0.5) * 0.12;
    dummy.position.set(
      Math.cos(theta) * r * 0.1 * taper * push,
      y * 0.125 + (rnd() - 0.5) * 0.008,
      Math.sin(theta) * r * 0.1 * taper * push,
    );
    // each drupelet a slightly swollen, uneven bead pointing outward, not a stamped sphere
    dummy.lookAt(dummy.position.clone().multiplyScalar(2));
    dummy.scale.set(s * (0.9 + rnd() * 0.15), s * (0.9 + rnd() * 0.15), s * (1.05 + rnd() * 0.2));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    // ripeness varies bead to bead: some deeper crimson, a few paler towards the tip
    const ripe = rnd();
    tint.setRGB(0.82 + ripe * 0.22, 0.72 + ripe * 0.2 - (y < -0.6 ? 0 : 0.06), 0.78 + ripe * 0.2);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  g.add(mesh);

  // the fine pale hairs between the drupelets that catch the light on a real raspberry
  const hair: number[] = [];
  const dir = new THREE.Vector3();
  for (let i = 0; i < 70; i++) {
    const y = 1 - 2 * rnd();
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = rnd() * TAU;
    dir.set(Math.cos(a) * r, y * 1.25, Math.sin(a) * r).normalize();
    const base = dir.clone().multiply(new THREE.Vector3(0.105, 0.13, 0.105));
    const len = 0.035 + rnd() * 0.03;
    const tip = base.clone().addScaledVector(dir, len).add(new THREE.Vector3((rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012));
    hair.push(base.x, base.y, base.z, tip.x, tip.y, tip.z);
  }
  const hairGeo = new THREE.BufferGeometry();
  hairGeo.setAttribute('position', new THREE.Float32BufferAttribute(hair, 3));
  g.add(new THREE.LineSegments(hairGeo, kit.materials.berryHair));

  // little green calyx on top
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    add(g, kit.geometries.leafCone, kit.materials.berryLeaf, {
      pos: [Math.cos(a) * 0.035, 0.14, Math.sin(a) * 0.035],
      rot: [Math.PI * 0.42, -a, Math.PI * 0.32],
      scale: 0.42,
      shadow: false,
    });
  }
  return g;
}

export function buildPetal(kit: PastryKit, variant: 'blush' | 'deep' = 'blush'): THREE.Mesh {
  return add(new THREE.Group(), kit.geometries.petal, variant === 'deep' ? kit.materials.petalDeep : kit.materials.petalMat, {}) as THREE.Mesh;
}

/**
 * The porcelain plate and gold rim the scanned tartelette stands on (it loads into the group's
 * centre), with a few raspberries fallen beside it. The plate darkens in a soft ring under the tart.
 */
export function buildPlate(kit: PastryKit): THREE.Group {
  const g = new THREE.Group();
  const { geometries: geo, materials: mat } = kit;

  const platePos = geo.plate.attributes.position as THREE.BufferAttribute;
  const plateShade = new Float32Array(platePos.count * 3);
  for (let i = 0; i < platePos.count; i++) {
    const r = Math.hypot(platePos.getX(i), platePos.getZ(i));
    const v = 1 - 0.42 * Math.exp(-(((r - 1.12) / 0.18) ** 2)) * (r > 1.12 ? 1 : 0.5);
    plateShade[i * 3] = plateShade[i * 3 + 1] = plateShade[i * 3 + 2] = v;
  }
  geo.plate.setAttribute('color', new THREE.BufferAttribute(plateShade, 3));
  mat.plateMat.vertexColors = true;
  const plate = add(g, geo.plate, mat.plateMat, { pos: [0, -0.078, 0], receive: true });
  plate.castShadow = true;
  const rimGeo = new THREE.TorusGeometry(1.755, 0.013, 10, 150);
  add(g, rimGeo, mat.gold, { pos: [0, -0.048, 0], rot: [Math.PI / 2, 0, 0], shadow: false });

  // [angle, distance from centre, turn]: fallen on their sides, out in front where they show
  const fallen: Array<[number, number, number]> = [
    [1.05, 1.42, 0.4],
    [1.5, 1.5, 2.1],
    [2.35, 1.38, 4.0],
  ];
  fallen.forEach(([a, r, turn], i) => {
    const berry = buildRaspberry(kit, 7 + i * 5);
    berry.position.set(Math.cos(a) * r, 0.16, Math.sin(a) * r);
    berry.rotation.set(Math.PI / 2 - 0.25, turn, 0.3 * i);
    g.add(berry);
  });
  return g;
}
