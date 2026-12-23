import * as THREE from 'three';
import {
  createCakeGeometry,
  createDollopGeometry,
  createShadedFillingGeometry,
  createFootGeometry,
  createPetalGeometry,
  mulberry32,
  createPlateGeometry,
  createShellGeometry,
  makeBumpTexture,
  makeStreakTexture,
} from './shapes';

export type PastryKit = ReturnType<typeof createPastryKit>;

const SSS_TARGET = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';

/**
 * Light that enters cream, almond shell or frosting scatters and comes back out past the
 * shadow line, tinted by the food. three has no subsurface model for MeshPhysicalMaterial,
 * so the direct-light falloff is wrapped around the form and the wrapped band is tinted:
 * the usual real-time stand-in, and what keeps food from reading as hard plastic.
 */
/** `back`: light passing through a thin sheet from behind (petals); 0 for solid food. */
function addScatter(material: THREE.MeshPhysicalMaterial, tint: number, wrap = 0.5, back = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sssTint = { value: new THREE.Color(tint) };
    shader.uniforms.sssWrap = { value: wrap };
    shader.uniforms.sssBack = { value: back };
    shader.fragmentShader =
      'uniform vec3 sssTint;\nuniform float sssWrap;\nuniform float sssBack;\n' +
      shader.fragmentShader.replace(
        '#include <lights_physical_pars_fragment>',
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          SSS_TARGET,
          `${SSS_TARGET}
	float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + sssWrap ) / ( 1.0 + sssWrap ) );
	reflectedLight.directDiffuse += max( wrapNL - dotNL, 0.0 ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directDiffuse += sssBack * saturate( -dot( geometryNormal, directLight.direction ) ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );`,
        ),
      );
  };
  material.customProgramCacheKey = () => 'food-scatter';
  return material;
}

type FoodSurface = {
  /** grains per model unit (a model's longest side is 1) */
  grain: number;
  /** how far the grain tips the surface, 0 to 1 */
  depth: number;
  /** how far the colour drifts from place to place, 0 to 1 */
  mottle: number;
  /** what baked shade does to red, green and blue: a lower power keeps more of that colour in the dark */
  shade: [number, number, number];
};

/**
 * What a prepared model lacks to read as food: its baked occlusion (vertex colours,
 * scripts/blender/bake_ao.py), a fine grain and uneven colour. The noise is read off the model's
 * own coordinates, since the cake has no UVs, and fades out before it is finer than a pixel.
 */
export function addFoodSurface(material: THREE.MeshPhysicalMaterial, o: FoodSurface) {
  material.vertexColors = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.foodGrain = { value: new THREE.Vector3(o.grain, o.depth, o.mottle) };
    shader.uniforms.foodShade = { value: new THREE.Vector3(...o.shade) };
    shader.vertexShader =
      'varying vec3 vFood;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFood = position;');
    shader.fragmentShader =
      `uniform mat3 normalMatrix;
uniform vec3 foodGrain;
uniform vec3 foodShade;
varying vec3 vFood;
float foodHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
// value noise in x, its gradient in yzw
vec4 foodNoise( vec3 x ) {
	vec3 i = floor( x ), w = fract( x );
	vec3 u = w * w * ( 3.0 - 2.0 * w ), du = 6.0 * w * ( 1.0 - w );
	float a = foodHash( i ), b = foodHash( i + vec3( 1, 0, 0 ) ), c = foodHash( i + vec3( 0, 1, 0 ) ), d = foodHash( i + vec3( 1, 1, 0 ) );
	float e = foodHash( i + vec3( 0, 0, 1 ) ), f = foodHash( i + vec3( 1, 0, 1 ) ), g = foodHash( i + vec3( 0, 1, 1 ) ), h = foodHash( i + vec3( 1, 1, 1 ) );
	float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
	return vec4(
		a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
		du * vec3( k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y ) );
}
` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `// shade is baked for the outside; the underside of a thin frill gets an even one
	float foodAO = gl_FrontFacing ? vColor.r : 0.5;
	vec4 fineGrain = foodNoise( vFood * foodGrain.x );
	vec4 broadGrain = foodNoise( vFood * foodGrain.x * 0.37 + 7.3 );
	float drift = foodNoise( vFood * 9.0 + 3.1 ).x - 0.5;
	float pixel = length( fwidth( vFood ) ) * foodGrain.x;
	diffuseColor.rgb *= pow( vec3( foodAO ), foodShade ) * ( 1.0 + foodGrain.z * ( 1.4 * drift + 0.5 * ( broadGrain.x - 0.5 ) ) );`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor *= 1.0 + 0.5 * foodGrain.z * ( broadGrain.x - 0.5 );')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
	vec3 tip = fineGrain.yzw * ( 1.0 - smoothstep( 0.35, 1.0, pixel ) ) + broadGrain.yzw * ( 1.0 - smoothstep( 0.35, 1.0, pixel * 0.37 ) );
	normal = normalize( normal - foodGrain.y * length( tip ) * normalize( normalMatrix * tip + 1e-5 ) );`,
        )
        .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n#ifdef USE_CLEARCOAT\n\tclearcoatNormal = normal;\n#endif')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= foodAO;')
        // a groove that sees no sky has no sky to reflect
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.indirectSpecular *= foodAO;');
  };
  material.customProgramCacheKey = () => 'food-surface';
  return material;
}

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
  // almond-flour mottling and flecks in the baked shell's colour, never one flat tint
  const shellMottle = makeBumpTexture(61, { base: 246, amp: 9, pores: 2600, poreSize: 0.9 });
  shellMottle.colorSpace = THREE.SRGBColorSpace;
  shellMottle.repeat.set(3, 3);
  // palette-knife marks around the frosted cake
  const knife = makeStreakTexture(77);
  knife.repeat.set(3, 1);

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
  // a crushed-pistachio crumb: a rounded, irregular nugget, never a cut gem
  const crumb = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = crumb.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + 0.22 * Math.sin(v.x * 3.1 + 1.2) * Math.sin(v.y * 2.7 + 0.4) + 0.12 * Math.sin(v.z * 5.3 + v.x * 2.1);
      p.setXYZ(i, v.x * n * 1.15, v.y * n * 0.8, v.z * n);
    }
    crumb.computeVertexNormals();
  }
  const leafCone = new THREE.ConeGeometry(0.05, 0.2, 6);

  /* ---------------- shells ---------------- */
  const shellMint = new THREE.MeshPhysicalMaterial({
    color: 0xb3d2ab,
    vertexColors: true,
    roughness: 0.62,
    map: shellMottle,
    sheen: 0.12,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xeaf5e2),
    specularIntensity: 0.5,
    bumpMap: bumpShell,
    bumpScale: 0.55,
    envMapIntensity: 0.75,
  });
  const shellBlush = new THREE.MeshPhysicalMaterial({
    color: 0xf2adbc,
    vertexColors: true,
    roughness: 0.62,
    map: shellMottle,
    sheen: 0.12,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffe6ec),
    specularIntensity: 0.5,
    bumpMap: bumpShell,
    bumpScale: 0.55,
    envMapIntensity: 0.75,
  });
  const shellIvory = new THREE.MeshPhysicalMaterial({
    color: 0xf5e3c9,
    vertexColors: true,
    roughness: 0.62,
    map: shellMottle,
    sheen: 0.12,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff3e4),
    specularIntensity: 0.5,
    bumpMap: bumpShell,
    bumpScale: 0.55,
    envMapIntensity: 0.75,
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
    roughness: 0.48,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xe6f2d2),
    bumpMap: bumpFine,
    bumpScale: 0.08,
    envMapIntensity: 0.7,
  });
  const fillRose = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffe6d8,
    roughness: 0.48,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xfff3ea),
    envMapIntensity: 0.7,
  });
  const fillBlush = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf6c3ce,
    roughness: 0.5,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xffe9ee),
    envMapIntensity: 0.7,
  });

  // the star nozzle drags fine lines up each piped ridge; they also break the satin sheen
  const drag = makeStreakTexture(211);
  drag.center.set(0.5, 0.5);
  drag.rotation = Math.PI / 2;
  drag.repeat.set(1, 7);
  // buttercream is satin, not lacquer: soft sheen, no clearcoat
  const creamPistachio = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xc9dcb0,
    roughness: 0.78, // × the drag map (~0.6): a satin ~0.47 broken along the lines
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xeef6e2),
    specularIntensity: 0.6,
    bumpMap: drag,
    bumpScale: 1.1,
    roughnessMap: drag,
    envMapIntensity: 0.9,
  });
  // buttercream is satin, not lacquer: soft sheen, no clearcoat
  const creamRose = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf8d4d8,
    roughness: 0.78, // × the drag map (~0.6): a satin ~0.47 broken along the lines
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xfff0f2),
    specularIntensity: 0.6,
    bumpMap: drag,
    bumpScale: 1.1,
    roughnessMap: drag,
    envMapIntensity: 0.9,
  });

  /* ---------------- entremet, plate & props ---------------- */
  // buttercream is never one flat colour: soft tonal patches where it was worked, and pinprick
  // air pores the palette knife opened
  const frostMottle = makeBumpTexture(97, { base: 238, amp: 16, pores: 5200, poreSize: 1.0 });
  frostMottle.colorSpace = THREE.SRGBColorSpace;
  frostMottle.repeat.set(4, 1.6);
  // smoothed buttercream frosting: satin, with palette-knife marks and soft light in the fat
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: frostMottle,
    vertexColors: true,
    roughness: 0.4,
    roughnessMap: knife,
    metalness: 0,
    bumpMap: knife,
    bumpScale: 2.2,
    ior: 1.45,
    specularIntensity: 0.7,
    sheen: 0.25,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffe3ea),
    envMapIntensity: 0.8,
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
    // deeper crimson with a dusty bloom: a fresh berry is moist, not lacquered
    color: 0xc23a58,
    roughness: 0.42,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
    sheen: 0.6,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xf0b8c4),
    envMapIntensity: 0.9,
  });
  const berryHair = new THREE.LineBasicMaterial({ color: 0xfff0f3, transparent: true, opacity: 0.9 });
  const berryLeaf = new THREE.MeshStandardMaterial({
    color: 0x7fa270,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  // fine veins running the petal's length (the streaks turned a quarter)
  const veins = makeStreakTexture(131);
  veins.center.set(0.5, 0.5);
  veins.rotation = Math.PI / 2;
  veins.repeat.set(1, 2.5);
  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xf3b0c0,
    roughness: 0.5,
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffdbe4),
    bumpMap: veins,
    bumpScale: 0.6,
    side: THREE.DoubleSide,
    envMapIntensity: 0.8,
  });
  addScatter(petalMat, 0xff7f9c, 0.7, 0.85);
  const petalDeep = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xea95ad,
    roughness: 0.48,
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffc9d8),
    bumpMap: veins,
    bumpScale: 0.6,
    side: THREE.DoubleSide,
    envMapIntensity: 0.8,
  });
  addScatter(petalDeep, 0xff5f86, 0.7, 0.85);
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
  // a real pistachio: tan shell flecked darker, kernel half-wrapped in a papery purple-brown skin
  const blotches = (seed: number, base: string, marks: Array<[string, number, number, number]>) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const rnd = mulberry32(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (const [colour, count, size, blur] of marks) {
      ctx.filter = `blur(${blur}px)`;
      ctx.fillStyle = colour;
      for (let i = 0; i < count; i++) {
        const x = rnd() * 256;
        const y = rnd() * 256;
        const r = size * (0.4 + rnd());
        ctx.beginPath();
        ctx.ellipse(x, y, r * (1.4 + rnd()), r, rnd() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        // wrap around u so the sphere seam does not show
        if (x < r * 3) { ctx.beginPath(); ctx.ellipse(x + 256, y, r * 1.6, r, 0, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    ctx.filter = 'none';
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  };
  const nutSkin = blotches(17, '#a3c070', [
    ['rgba(122,74,86,0.55)', 22, 20, 8],
    ['rgba(150,102,84,0.55)', 40, 9, 3],
    ['rgba(196,214,140,0.5)', 30, 12, 5],
  ]);
  const nutShell = blotches(29, '#efdcc4', [
    ['rgba(196,160,122,0.35)', 40, 14, 6],
    ['rgba(150,112,84,0.55)', 160, 1.6, 0.6],
  ]);
  const pistachioShell = new THREE.MeshPhysicalMaterial({
    map: nutShell,
    color: 0xffffff,
    roughness: 0.7,
    clearcoat: 0.12,
    bumpMap: bumpFine,
    bumpScale: 0.3,
    envMapIntensity: 0.6,
  });
  const pistachioKernel = new THREE.MeshPhysicalMaterial({
    map: nutSkin,
    color: 0xffffff,
    roughness: 0.7,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xe1eccb),
    envMapIntensity: 0.7,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    envMapIntensity: 0.6,
  });

  const textures = [bumpFine, bumpShell, bumpCake, glazeSwell, shellMottle, knife, veins, drag, frostMottle, nutSkin, nutShell];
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
    berryHair,
    petalMat,
    petalDeep,
    chouxBase,
    craquelin,
    pistachioShell,
    pistachioKernel,
    crumbMat,
  };

  // the tint is the colour light takes on inside each ingredient: richer than its surface
  addScatter(shellMint, 0x9fd08f);
  addScatter(shellBlush, 0xff8fa8);
  addScatter(shellIvory, 0xffcf9e);
  [footMint, footBlush, footIvory].forEach((m) => addScatter(m, 0xffe2c8, 0.4));
  addScatter(fillPistachio, 0xb6dc84, 0.6);
  addScatter(fillRose, 0xffc9b0, 0.6);
  addScatter(fillBlush, 0xff9fb4, 0.6);
  addScatter(creamPistachio, 0xb8de8a, 0.6);
  addScatter(creamRose, 0xffa9b8, 0.6);
  addScatter(glaze, 0xff8fa6, 0.55);
  addScatter(pistachioKernel, 0xb4d27a, 0.5);
  // raspberry flesh is deeply translucent: light comes back out a rich red
  addScatter(berry, 0xff3050, 0.8);

  return { geometries, materials, textures };
}
