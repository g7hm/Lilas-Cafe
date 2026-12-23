import * as THREE from 'three';
import type { PastryKit } from './materials';
import { createCraquelinGeometry, mulberry32, TAU } from './shapes';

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

/** A star-tip piped dollop of buttercream. */
export function buildSwirl(kit: PastryKit, size: 'big' | 'small', material: 'pistachio' | 'rose' = 'pistachio') {
  const g = new THREE.Group();
  const m = material === 'pistachio' ? kit.materials.creamPistachio : kit.materials.creamRose;
  add(g, size === 'big' ? kit.geometries.swirlBig : kit.geometries.swirlSmall, m, {});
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

/** Crackled craquelin choux puff with a piped pistachio crown (diameter ~1.0). */
export function buildChoux(kit: PastryKit): THREE.Group {
  const g = new THREE.Group();
  add(g, kit.geometries.sphere, kit.materials.chouxBase, { scale: [0.5, 0.43, 0.5], pos: [0, 0, 0] });
  const capGeo = createCraquelinGeometry(0.512, 11);
  add(g, capGeo, kit.materials.craquelin, { scale: [1, 0.82, 1], pos: [0, 0.035, 0] });
  const crown = buildSwirl(kit, 'small');
  crown.scale.setScalar(0.85);
  crown.position.set(0, 0.44, 0.0);
  crown.rotation.y = 0.7;
  g.add(crown);
  return g;
}

/** A split pistachio in its shell (roughly 0.44 long). */
export function buildPistachio(kit: PastryKit): THREE.Group {
  const g = new THREE.Group();
  // the shell has cracked along its seam and gapes open over the green kernel
  add(g, kit.geometries.sphere, kit.materials.pistachioShell, {
    pos: [0, 0, 0.055],
    rot: [0.42, 0, 0.12],
    scale: [0.205, 0.135, 0.07],
  });
  add(g, kit.geometries.sphere, kit.materials.pistachioShell, {
    pos: [0, 0, -0.055],
    rot: [-0.42, 0, -0.1],
    scale: [0.2, 0.132, 0.068],
  });
  add(g, kit.geometries.sphere, kit.materials.pistachioKernel, {
    pos: [0, 0.03, 0],
    scale: [0.165, 0.11, 0.1],
  });
  return g;
}

export function buildPetal(kit: PastryKit, variant: 'blush' | 'deep' = 'blush'): THREE.Mesh {
  return add(new THREE.Group(), kit.geometries.petal, variant === 'deep' ? kit.materials.petalDeep : kit.materials.petalMat, {}) as THREE.Mesh;
}

export function buildBlossom(kit: PastryKit): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const petal = add(g, kit.geometries.petal, i % 2 ? kit.materials.petalDeep : kit.materials.petalMat, {
      pos: [Math.cos(a) * 0.06, 0.02, Math.sin(a) * 0.06],
      rot: [Math.PI * 0.24, -a + Math.PI / 2, 0],
      scale: 0.36,
    });
    petal.rotation.order = 'YXZ';
    petal.rotation.set(0.5, -a + Math.PI / 2, 0);
  }
  add(g, kit.geometries.sphere, kit.materials.gold, { pos: [0, 0.06, 0], scale: 0.055 });
  return g;
}

function addPetals(parent: THREE.Group, kit: PastryKit, random: () => number, count: number) {
  for (let i = 0; i < count; i++) {
    const a = random() * TAU;
    const r = 0.25 + random() * 0.82;
    const petal = add(parent, kit.geometries.petal, i % 3 === 0 ? kit.materials.petalDeep : kit.materials.petalMat, {
      pos: [Math.cos(a) * r, 1.1 + random() * 0.05, Math.sin(a) * r],
      rot: [Math.PI * (0.42 + random() * 0.2), random() * TAU, random() * 0.8 - 0.4],
      scale: 0.22 + random() * 0.1,
    });
    petal.rotation.order = 'YXZ';
  }
}

/**
 * Prepares a cake-body geometry for the frosting material: v follows height (the palette-knife
 * marks run around the cake) and the vertex colour is a blush gradient up the side, times the
 * occlusion already baked into the geometry's colour if it has one (the Blender model), else
 * a soft darkening where it meets the plate.
 */
export function frostCake(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const baked = geometry.attributes.color as THREE.BufferAttribute | undefined;
  const uv = new Float32Array(pos.count * 2);
  const colors = new Float32Array(pos.count * 3);
  const low = new THREE.Color(0xe9a3b4);
  const mid = new THREE.Color(0xf3b9c6);
  const high = new THREE.Color(0xf8d0d9);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // around the cake, seam at the back (-z) where the camera never looks
    uv[i * 2] = 0.5 + Math.atan2(pos.getX(i), pos.getZ(i)) / (2 * Math.PI);
    uv[i * 2 + 1] = y * 0.32;
    const t = Math.min(1, Math.max(0, y / 1.085));
    if (t < 0.55) tmp.copy(low).lerp(mid, t / 0.55);
    else tmp.copy(mid).lerp(high, (t - 0.55) / 0.45);
    tmp.multiplyScalar(baked ? baked.getX(i) : 0.66 + 0.34 * Math.min(1, Math.max(0, y / 0.16)) ** 0.7);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * The entremet: mirror-glazed blush mousse, ivory ribbon, piped pistachio
 * rosettes, fresh raspberries, a mint macaron, petals and gold leaf on a
 * gold-rimmed porcelain plate. Base sits at y = 0, top decorations ≈ 1.6.
 */
export function buildCake(kit: PastryKit): THREE.Group {
  const g = new THREE.Group();
  const { geometries: geo, materials: mat } = kit;
  const random = mulberry32(2024);

  /* plate */
  // baked occlusion: the plate darkens in a soft ring where the cake stands on it
  const platePos = geo.plate.attributes.position as THREE.BufferAttribute;
  const plateShade = new Float32Array(platePos.count * 3);
  for (let i = 0; i < platePos.count; i++) {
    const r = Math.hypot(platePos.getX(i), platePos.getZ(i));
    const v = 1 - 0.42 * Math.exp(-(((r - 1.3) / 0.16) ** 2)) * (r > 1.3 ? 1 : 0.5);
    plateShade[i * 3] = plateShade[i * 3 + 1] = plateShade[i * 3 + 2] = v;
  }
  geo.plate.setAttribute('color', new THREE.BufferAttribute(plateShade, 3));
  mat.plateMat.vertexColors = true;
  const plate = add(g, geo.plate, mat.plateMat, { pos: [0, -0.078, 0], receive: true });
  plate.castShadow = true;
  const rimGeo = new THREE.TorusGeometry(1.755, 0.013, 10, 150);
  add(g, rimGeo, mat.gold, { pos: [0, -0.048, 0], rot: [Math.PI / 2, 0, 0], shadow: false });

  /* frosted body, with a vertical blush gradient baked into vertex colours */
  const cakeGeo = frostCake(geo.cake.clone());
  add(g, cakeGeo, mat.glaze, { pos: [0, 0.02, 0], receive: true }).name = 'cakeBody';

  /* satin ivory ribbon around the base */
  const bandGeo = new THREE.CylinderGeometry(1.3095, 1.3125, 0.072, 128, 1, true);
  add(g, bandGeo, mat.ivoryBand, { pos: [0, 0.105, 0], shadow: false });

  /* piped pistachio cream */
  const top = 1.085;
  const center = buildSwirl(kit, 'big');
  center.position.set(-0.04, top, 0.02);
  center.scale.setScalar(1.12);
  center.rotation.y = 0.5;
  g.add(center);

  const ringAngles = [0.22, 0.98, 1.72, 2.48, 3.2, 3.95, 4.68, 5.42];
  ringAngles.forEach((a, i) => {
    const r = 0.84 + (i % 2) * 0.06;
    const s = buildSwirl(kit, 'small', i % 3 === 1 ? 'rose' : 'pistachio');
    s.position.set(Math.cos(a) * r, top - 0.006, Math.sin(a) * r);
    s.scale.setScalar(0.82 + (i % 3) * 0.08);
    s.rotation.y = i * 1.27;
    g.add(s);
  });

  /* fresh raspberries */
  const berries: Array<[number, number, number, number]> = [
    [-0.66, 1.15, 0.3, 1.2],
    [-0.28, 1.13, -0.66, 1.06],
    [0.78, 1.11, -0.34, 1.0],
    [0.34, 1.15, 0.78, 1.16],
    [-0.86, 1.12, -0.42, 0.95],
  ];
  berries.forEach(([x, y, z, s], i) => {
    const berry = buildRaspberry(kit, 7 + i * 5);
    berry.position.set(x, y, z);
    berry.scale.setScalar(s);
    berry.rotation.set(0.18 * i, i * 1.4, 0.1);
    g.add(berry);
  });

  /* macarons tipped on their sides so the ruffled feet and filling show */
  const macBlush = buildMacaron(kit, 'blush');
  macBlush.position.set(0.74, 1.34, 0.44);
  macBlush.rotation.set(1.05, -0.55, 0.32);
  macBlush.scale.setScalar(0.3);
  g.add(macBlush);

  const macMint = buildMacaron(kit, 'mint');
  macMint.position.set(-0.68, 1.3, 0.5);
  macMint.rotation.set(0.95, 0.5, -0.42);
  macMint.scale.setScalar(0.27);
  g.add(macMint);

  /* petals, blossom & gold leaf */
  addPetals(g, kit, random, 8);

  const blossom = buildBlossom(kit);
  blossom.position.set(-0.34, 1.14, 0.62);
  blossom.rotation.set(0.2, 0.6, -0.12);
  blossom.scale.setScalar(1.15);
  g.add(blossom);

  const flakeGeo = new THREE.PlaneGeometry(0.088, 0.052);
  for (let i = 0; i < 16; i++) {
    const a = random() * TAU;
    const r = 0.1 + random() * 1.02;
    add(g, flakeGeo, mat.gold, {
      pos: [Math.cos(a) * r, top + 0.035, Math.sin(a) * r],
      rot: [-Math.PI / 2 + (random() - 0.5) * 0.7, random() * TAU, (random() - 0.5) * 0.5],
      scale: 0.55 + random() * 0.7,
      shadow: false,
    });
  }

  /* chopped pistachio crumbs */
  const crumbs = new THREE.InstancedMesh(geo.crumb, mat.crumbMat, 26);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < 26; i++) {
    const a = random() * TAU;
    const r = 0.15 + random() * 1.0;
    dummy.position.set(Math.cos(a) * r, top + 0.03 + random() * 0.035, Math.sin(a) * r);
    dummy.scale.setScalar(0.022 + random() * 0.024);
    dummy.rotation.set(random() * 3, random() * 3, random() * 3);
    dummy.updateMatrix();
    crumbs.setMatrixAt(i, dummy.matrix);
    c.set(random() > 0.35 ? 0xa9c487 : 0xf1dcc2);
    crumbs.setColorAt(i, c);
  }
  crumbs.instanceMatrix.needsUpdate = true;
  if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true;
  crumbs.castShadow = false;
  g.add(crumbs);

  return g;
}
