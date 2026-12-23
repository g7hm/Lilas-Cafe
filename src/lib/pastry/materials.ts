import * as THREE from 'three';
import {
  createCakeGeometry,
  createDollopGeometry,
  createShadedFillingGeometry,
  createFootGeometry,
  createPetalGeometry,
  createPlateGeometry,
  createShellGeometry,
  makeBumpTexture,
} from './shapes';

export type PastryKit = ReturnType<typeof createPastryKit>;

/**
 * Shared geometry + physically based materials. Keeping one kit per scene
 * lets every macaron reuse the same buffers and textures and makes disposal
 * deterministic.
 */
export function createPastryKit() {
  const bumpFine = makeBumpTexture(7, { base: 150, amp: 60, pores: 7000 });
  bumpFine.repeat.set(3, 3);
  // long, soft swells across the glaze: a poured surface is never optically flat
  const glazeSwell = makeBumpTexture(53, { base: 140, amp: 90, pores: 0 });
  glazeSwell.repeat.set(1, 1);
  // almond-flour grain: smooth undulation with fine pores, projected from above (repeat 2)
  const bumpShell = makeBumpTexture(23, { base: 140, amp: 46, pores: 5200, poreSize: 2.4 });
  bumpShell.repeat.set(4, 4);
  const bumpCake = makeBumpTexture(41, { base: 150, amp: 34, pores: 900 });
  bumpCake.repeat.set(2, 1);

  /* ---------------- geometry ---------------- */
  const shell = createShellGeometry();
  const foot = createFootGeometry();
  const filling = createShadedFillingGeometry();
  const swirlBig = createDollopGeometry({ radius: 0.34, height: 0.5, ridges: 9, twist: 1.7 });
  const swirlSmall = createDollopGeometry({ radius: 0.24, height: 0.34, ridges: 8, twist: 1.4 });
  const petal = createPetalGeometry();
  const cake = createCakeGeometry();
  const plate = createPlateGeometry();
  const sphere = new THREE.SphereGeometry(1, 24, 18);
  const drupelet = new THREE.SphereGeometry(1, 12, 10);
  const crumb = new THREE.IcosahedronGeometry(1, 0);
  const leafCone = new THREE.ConeGeometry(0.05, 0.2, 6);

  /* ---------------- shells ---------------- */
  const shellMint = new THREE.MeshPhysicalMaterial({
    color: 0xb3d2ab,
    vertexColors: true,
    roughness: 0.68,
    sheen: 0.28,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xeaf5e2),
    specularIntensity: 0.55,
    bumpMap: bumpShell,
    bumpScale: 1.7,
    envMapIntensity: 0.9,
  });
  const shellBlush = new THREE.MeshPhysicalMaterial({
    color: 0xf2adbc,
    vertexColors: true,
    roughness: 0.68,
    sheen: 0.28,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffe6ec),
    specularIntensity: 0.55,
    bumpMap: bumpShell,
    bumpScale: 1.7,
    envMapIntensity: 0.9,
  });
  const shellIvory = new THREE.MeshPhysicalMaterial({
    color: 0xf5e3c9,
    vertexColors: true,
    roughness: 0.68,
    sheen: 0.28,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff3e4),
    specularIntensity: 0.55,
    bumpMap: bumpShell,
    bumpScale: 1.7,
    envMapIntensity: 0.9,
  });

  const footMint = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xc4dcbc,
    roughness: 0.86,
    bumpMap: bumpFine,
    bumpScale: 1.4,
    envMapIntensity: 0.55,
  });
  const footBlush = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf5bfc9,
    roughness: 0.86,
    bumpMap: bumpFine,
    bumpScale: 1.4,
    envMapIntensity: 0.55,
  });
  const footIvory = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf9ead5,
    roughness: 0.86,
    bumpMap: bumpFine,
    bumpScale: 1.4,
    envMapIntensity: 0.5,
  });

  /* ---------------- fillings & cream ---------------- */
  const fillPistachio = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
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
    vertexColors: true,
    color: 0xffe6d8,
    roughness: 0.36,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xfff3ea),
    envMapIntensity: 0.7,
  });
  const fillBlush = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf6c3ce,
    roughness: 0.38,
    clearcoat: 0.22,
    clearcoatRoughness: 0.5,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xffe9ee),
    envMapIntensity: 0.7,
  });

  // buttercream is satin, not lacquer: soft sheen, no clearcoat
  const creamPistachio = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xc9dcb0,
    roughness: 0.52,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xeef6e2),
    specularIntensity: 0.6,
    bumpMap: bumpFine,
    bumpScale: 0.5,
    envMapIntensity: 0.9,
  });
  // buttercream is satin, not lacquer: soft sheen, no clearcoat
  const creamRose = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf8d4d8,
    roughness: 0.52,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xfff0f2),
    specularIntensity: 0.6,
    bumpMap: bumpFine,
    bumpScale: 0.5,
    envMapIntensity: 0.9,
  });

  /* ---------------- entremet, plate & props ---------------- */
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.16,
    roughnessMap: bumpCake,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
    bumpMap: glazeSwell,
    bumpScale: 0.35,
    ior: 1.47,
    specularIntensity: 0.9,
    sheen: 0.25,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(0xffd6df),
    envMapIntensity: 1.1,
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

  const textures = [bumpFine, bumpShell, bumpCake, glazeSwell];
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
