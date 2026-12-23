import * as THREE from 'three';
import {
  createCakeGeometry,
  createFillingGeometry,
  createFootGeometry,
  createPetalGeometry,
  createPlateGeometry,
  createShellGeometry,
  createSwirlGeometry,
  makeBumpTexture,
} from './shapes';

export type PastryKit = ReturnType<typeof createPastryKit>;

/**
 * Shared geometry + physically based materials. Keeping one kit per scene
 * lets every macaron reuse the same buffers and textures and makes disposal
 * deterministic.
 */
export function createPastryKit() {
  const bumpFine = makeBumpTexture(7, { base: 150, amp: 65, pores: 2600 });
  bumpFine.repeat.set(3, 2);
  const bumpShell = makeBumpTexture(23, { base: 138, amp: 84, pores: 1500 });
  bumpShell.repeat.set(4, 3);
  const bumpCake = makeBumpTexture(41, { base: 150, amp: 34, pores: 900 });
  bumpCake.repeat.set(2, 1);

  /* ---------------- geometry ---------------- */
  const shell = createShellGeometry();
  const foot = createFootGeometry();
  const filling = createFillingGeometry();
  const swirlBig = createSwirlGeometry({ radius: 0.37, height: 0.44, pipe: 0.118, turns: 2.35 });
  const swirlSmall = createSwirlGeometry({
    radius: 0.26,
    height: 0.3,
    pipe: 0.088,
    turns: 2.1,
    steps: 120,
  });
  const petal = createPetalGeometry();
  const cake = createCakeGeometry();
  const plate = createPlateGeometry();
  const sphere = new THREE.SphereGeometry(1, 24, 18);
  const drupelet = new THREE.SphereGeometry(1, 12, 10);
  const crumb = new THREE.IcosahedronGeometry(1, 0);
  const leafCone = new THREE.ConeGeometry(0.05, 0.2, 6);

  /* ---------------- shells ---------------- */
  const shellMint = new THREE.MeshPhysicalMaterial({
    color: 0xb5d3ae,
    roughness: 0.56,
    clearcoat: 0.34,
    clearcoatRoughness: 0.52,
    sheen: 0.55,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xe4f2dc),
    bumpMap: bumpShell,
    bumpScale: 0.24,
    envMapIntensity: 0.85,
  });
  const shellBlush = new THREE.MeshPhysicalMaterial({
    color: 0xf0afbd,
    roughness: 0.54,
    clearcoat: 0.36,
    clearcoatRoughness: 0.5,
    sheen: 0.6,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xffe2e8),
    bumpMap: bumpShell,
    bumpScale: 0.24,
    envMapIntensity: 0.85,
  });
  const shellIvory = new THREE.MeshPhysicalMaterial({
    color: 0xf6e4cb,
    roughness: 0.6,
    clearcoat: 0.28,
    clearcoatRoughness: 0.55,
    sheen: 0.5,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xfff5e6),
    bumpMap: bumpShell,
    bumpScale: 0.24,
    envMapIntensity: 0.8,
  });

  const footMint = new THREE.MeshPhysicalMaterial({
    color: 0xc4dcbc,
    roughness: 0.78,
    clearcoat: 0.06,
    bumpMap: bumpFine,
    bumpScale: 0.42,
    envMapIntensity: 0.55,
  });
  const footBlush = new THREE.MeshPhysicalMaterial({
    color: 0xf5bfc9,
    roughness: 0.78,
    clearcoat: 0.06,
    bumpMap: bumpFine,
    bumpScale: 0.42,
    envMapIntensity: 0.55,
  });
  const footIvory = new THREE.MeshPhysicalMaterial({
    color: 0xf9ead5,
    roughness: 0.8,
    clearcoat: 0.05,
    bumpMap: bumpFine,
    bumpScale: 0.42,
    envMapIntensity: 0.5,
  });

  /* ---------------- fillings & cream ---------------- */
  const fillPistachio = new THREE.MeshPhysicalMaterial({
    color: 0xc4d9a6,
    roughness: 0.36,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xe6f2d2),
    bumpMap: bumpFine,
    bumpScale: 0.08,
    envMapIntensity: 0.7,
  });
  const fillRose = new THREE.MeshPhysicalMaterial({
    color: 0xffe6d8,
    roughness: 0.36,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xfff3ea),
    envMapIntensity: 0.7,
  });
  const fillBlush = new THREE.MeshPhysicalMaterial({
    color: 0xf6c3ce,
    roughness: 0.38,
    clearcoat: 0.22,
    clearcoatRoughness: 0.5,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xffe9ee),
    envMapIntensity: 0.7,
  });

  const creamPistachio = new THREE.MeshPhysicalMaterial({
    color: 0xbfd6a2,
    roughness: 0.4,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    sheen: 0.65,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xe9f3d9),
    bumpMap: bumpFine,
    bumpScale: 0.14,
    envMapIntensity: 0.9,
  });
  const creamRose = new THREE.MeshPhysicalMaterial({
    color: 0xf7cfd3,
    roughness: 0.4,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xffeef0),
    bumpMap: bumpFine,
    bumpScale: 0.14,
    envMapIntensity: 0.9,
  });

  /* ---------------- entremet, plate & props ---------------- */
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.1,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.045,
    roughnessMap: bumpCake,
    ior: 1.48,
    specularIntensity: 1,
    envMapIntensity: 1.22,
  });
  const ivoryBand = new THREE.MeshPhysicalMaterial({
    color: 0xfff6ea,
    roughness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1,
  });
  const plateMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8ef,
    roughness: 0.2,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xffeef2),
    envMapIntensity: 1.05,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe7b877,
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.5,
  });
  const berry = new THREE.MeshPhysicalMaterial({
    color: 0xda5574,
    roughness: 0.3,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffc3d0),
    envMapIntensity: 0.9,
  });
  const berryLeaf = new THREE.MeshStandardMaterial({
    color: 0x7fa270,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: 0xf3b0c0,
    roughness: 0.5,
    clearcoat: 0.17,
    clearcoatRoughness: 0.6,
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffdbe4),
    side: THREE.DoubleSide,
    envMapIntensity: 0.8,
  });
  const petalDeep = new THREE.MeshPhysicalMaterial({
    color: 0xea95ad,
    roughness: 0.48,
    clearcoat: 0.2,
    clearcoatRoughness: 0.55,
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffc9d8),
    side: THREE.DoubleSide,
    envMapIntensity: 0.8,
  });
  const chouxBase = new THREE.MeshPhysicalMaterial({
    color: 0xf3dcc3,
    roughness: 0.8,
    clearcoat: 0.08,
    bumpMap: bumpFine,
    bumpScale: 0.5,
    envMapIntensity: 0.6,
  });
  const craquelin = new THREE.MeshPhysicalMaterial({
    color: 0xef9fb2,
    roughness: 0.62,
    clearcoat: 0.2,
    clearcoatRoughness: 0.5,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xffd6df),
    bumpMap: bumpShell,
    bumpScale: 0.5,
    side: THREE.DoubleSide,
    envMapIntensity: 0.75,
  });
  const pistachioShell = new THREE.MeshPhysicalMaterial({
    color: 0xf0dcc6,
    roughness: 0.7,
    clearcoat: 0.12,
    bumpMap: bumpFine,
    bumpScale: 0.3,
    envMapIntensity: 0.6,
  });
  const pistachioKernel = new THREE.MeshPhysicalMaterial({
    color: 0xa8c184,
    roughness: 0.55,
    clearcoat: 0.2,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xe1eccb),
    envMapIntensity: 0.7,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    envMapIntensity: 0.6,
  });

  const textures = [bumpFine, bumpShell, bumpCake];
  const geometries = {
    shell,
    foot,
    filling,
    swirlBig,
    swirlSmall,
    petal,
    cake,
    plate,
    sphere,
    drupelet,
    crumb,
    leafCone,
  };
  const materials = {
    shellMint,
    shellBlush,
    shellIvory,
    footMint,
    footBlush,
    footIvory,
    fillPistachio,
    fillRose,
    fillBlush,
    creamPistachio,
    creamRose,
    glaze,
    ivoryBand,
    plateMat,
    gold,
    berry,
    berryLeaf,
    petalMat,
    petalDeep,
    chouxBase,
    craquelin,
    pistachioShell,
    pistachioKernel,
    crumbMat,
  };

  return { geometries, materials, textures };
}
