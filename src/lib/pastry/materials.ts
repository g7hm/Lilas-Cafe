import * as THREE from 'three';
import type { FoodMaps } from './food-maps';
import { createPetalGeometry, makeStreakTexture } from './shapes';

/**
 * Light that enters food scatters and comes back out past the shadow line, tinted by it. three has
 * no subsurface model for MeshPhysicalMaterial, so the direct-light falloff is wrapped around the
 * form and the wrapped band is tinted: what keeps food from reading as hard plastic. sssBack is
 * light passing through a thin sheet from behind (petals); 0 for solid food.
 */
const SSS_TARGET = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const SSS_TERMS = `${SSS_TARGET}
	float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + sssWrap ) / ( 1.0 + sssWrap ) );
	reflectedLight.directDiffuse += max( wrapNL - dotNL, 0.0 ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directDiffuse += sssBack * saturate( -dot( geometryNormal, directLight.direction ) ) * directLight.color * sssTint * BRDF_Lambert( material.diffuseColor );`;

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

/** The rose petals' shared geometry and materials; `build` makes one petal. */
export function createPetals(food: FoodMaps) {
  const geometry = createPetalGeometry();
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

  return {
    // no shadows either way: petals float far above the table, where theirs would land as a loose
    // grey smudge, and under VSM a receiver is also drawn into the shadow map, so it would still cast
    build: (deep = false) => new THREE.Mesh(geometry, deep ? petalDeep : petalMat),
    dispose: () => veins.dispose(),
  };
}
