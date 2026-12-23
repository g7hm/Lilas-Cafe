import * as THREE from 'three';
import type { FoodMaps } from './food-maps';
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
const SSS_TERMS = `${SSS_TARGET}
	float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + sssWrap ) / ( 1.0 + sssWrap ) );
	reflectedLight.directDiffuse += max( wrapNL - dotNL, 0.0 ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directDiffuse += sssBack * saturate( -dot( geometryNormal, directLight.direction ) ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );`;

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
          SSS_TERMS,
        ),
      );
  };
  material.customProgramCacheKey = () => 'food-scatter';
  return material;
}

type FoodSurface = {
  /** the food's own detail, from food-maps.ts */
  map: THREE.Texture;
  /** repeats of the map per model unit (a model's longest side is 1) */
  tiles: number;
  /** the map has a direction to keep (veins): its second, larger layer is not turned across the first */
  along?: boolean;
  /** strength of the relief */
  depth: number;
  /** the marks' colour, as a multiplier, and how much rougher they are */
  mark: [number, number, number];
  markRough?: number;
  /** how far the colour drifts from place to place, 0 to 1, and how many patches per model unit */
  mottle?: number;
  patches?: number;
  /** a wet or waxy skin is smeared, never one even gloss: extra clearcoat roughness, in patches */
  smear?: number;
  /** light scattered under the surface: its colour, and how far past the shadow line it reaches */
  scatter?: number;
  wrap?: number;
  back?: number;
  /** the model has baked occlusion in its vertex colours (scripts/blender/bake_ao.py); this is what
   *  shade does to red, green and blue: a lower power keeps more of that colour in the dark */
  shade?: [number, number, number];
};

/**
 * What a prepared model lacks to read as food: relief, marks and broken shine from a detail map,
 * uneven colour, light under the surface and its baked occlusion. The map is laid on from three
 * sides by the model's own coordinates, since the cake has no UVs, at two sizes so it never
 * visibly repeats.
 */
export function addFoodSurface(material: THREE.MeshPhysicalMaterial, o: FoodSurface) {
  const baked = !!o.shade;
  if (baked) material.vertexColors = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      foodMap: { value: o.map },
      foodRelief: { value: new THREE.Vector4(o.tiles, o.depth, o.markRough ?? 0, o.smear ?? 0) },
      foodMark: { value: new THREE.Vector3(...o.mark) },
      foodDrift: { value: new THREE.Vector2(o.mottle ?? 0, o.patches ?? 9) },
      foodShade: { value: new THREE.Vector3(...(o.shade ?? [1, 1, 1])) },
      sssTint: { value: new THREE.Color(o.scatter ?? 0) },
      sssWrap: { value: o.wrap ?? 0 },
      sssBack: { value: o.back ?? 0 },
    });
    shader.vertexShader =
      'varying vec3 vFood;\nvarying vec3 vFoodNormal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFood = position;\n\tvFoodNormal = normal;');
    shader.fragmentShader =
      `uniform mat3 normalMatrix;
uniform sampler2D foodMap;
uniform vec4 foodRelief;
uniform vec3 foodMark;
uniform vec2 foodDrift;
uniform vec3 foodShade;
uniform vec3 sssTint;
uniform float sssWrap;
uniform float sssBack;
varying vec3 vFood;
varying vec3 vFoodNormal;
float foodHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float foodNoise( vec3 x ) {
	vec3 i = floor( x ), f = fract( x );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix(
		mix( mix( foodHash( i ), foodHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( foodHash( i + vec3( 0, 1, 0 ) ), foodHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( foodHash( i + vec3( 0, 0, 1 ) ), foodHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( foodHash( i + vec3( 0, 1, 1 ) ), foodHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
// the map from three sides: slope in model space, marks, and the slope lost to distance
vec3 foodTap( vec3 p, vec3 side, out vec2 rest ) {
	vec4 x = texture2D( foodMap, p.yz ) * side.x, y = texture2D( foodMap, p.xz + 0.37 ) * side.y, z = texture2D( foodMap, p.xy + 0.71 ) * side.z;
	vec3 slope = vec3( 0.0, x.xy ) + vec3( y.x, 0.0, y.y ) + vec3( z.xy, 0.0 );
	rest = vec2( x.z + y.z + z.z, max( 0.0, x.w + y.w + z.w - dot( slope, slope ) ) );
	return slope;
}
` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `${
            baked
              ? '// shade is baked for the outside; the underside of a thin frill gets an even one\n\tfloat foodAO = gl_FrontFacing ? vColor.r : 0.5;\n\tdiffuseColor.rgb *= pow( vec3( foodAO ), foodShade );'
              : '#include <color_fragment>\n\tfloat foodAO = 1.0;'
          }
	vec3 foodSide = pow( abs( normalize( vFoodNormal ) ), vec3( 5.0 ) );
	foodSide /= foodSide.x + foodSide.y + foodSide.z;
	vec2 fineRest, broadRest;
	vec3 fineSlope = foodTap( vFood * foodRelief.x, foodSide, fineRest );
	vec3 broadSlope = ${o.along ? 'foodTap( vFood * foodRelief.x * 0.31, foodSide, broadRest )' : 'foodTap( vFood.zxy * foodRelief.x * 0.31, foodSide.zxy, broadRest ).yzx'};
	float foodPatch = foodNoise( vFood * foodDrift.y + 3.1 ) + 0.5 * foodNoise( vFood * foodDrift.y * 2.7 ) - 0.75;
	float foodMarks = min( 1.0, fineRest.x + 0.3 * broadRest.x );
	diffuseColor.rgb *= mix( vec3( 1.0 ), foodMark, foodMarks ) * ( 1.0 + foodDrift.x * foodPatch );`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
	roughnessFactor = clamp( roughnessFactor + foodRelief.z * foodMarks + 0.12 * foodPatch, 0.04, 1.0 );
	// relief finer than a pixel no longer bends the light, it scatters it
	float foodLost = foodRelief.y * foodRelief.y * ( fineRest.y + 0.2 * broadRest.y );
	roughnessFactor = pow( min( 1.0, pow( roughnessFactor, 4.0 ) + min( 0.35, foodLost ) ), 0.25 );`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
	normal = normalize( normal - foodRelief.y * ( mat3( normalize( normalMatrix[ 0 ] ), normalize( normalMatrix[ 1 ] ), normalize( normalMatrix[ 2 ] ) ) * ( fineSlope + 0.45 * broadSlope ) ) );`,
        )
        .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n#ifdef USE_CLEARCOAT\n\tclearcoatNormal = normal;\n#endif')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= foodAO;')
        .replace(
          '#include <lights_physical_pars_fragment>',
          THREE.ShaderChunk.lights_physical_pars_fragment.replace(SSS_TARGET, SSS_TERMS),
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
	material.clearcoatRoughness = min( 1.0, material.clearcoatRoughness + sqrt( min( 0.2, foodLost ) ) * 0.5 + foodRelief.w * smoothstep( -0.25, 0.45, foodPatch ) + 0.25 * foodRelief.w * foodMarks );
#endif`,
        )
        // a groove that sees no sky has no sky to reflect
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.indirectSpecular *= foodAO;');
  };
  material.customProgramCacheKey = () => `food-surface-${baked}-${!!o.along}`;
  return material;
}

/**
 * Shared geometry + physically based materials. Keeping one kit per scene
 * lets every macaron reuse the same buffers and textures and makes disposal
 * deterministic.
 */
export function createPastryKit(food: FoodMaps) {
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
  const petalSkin = { map: food.petal, along: true, tiles: 1.1, depth: 1.3, mark: [0.93, 0.8, 0.85] as [number, number, number], markRough: 0.08, mottle: 0.16, patches: 3, wrap: 0.7, back: 0.85 };
  addFoodSurface(petalMat, { ...petalSkin, scatter: 0xff7f9c });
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
  addFoodSurface(petalDeep, { ...petalSkin, scatter: 0xff5f86 });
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
