import * as THREE from 'three';

/** Lets the browser draw a frame, so long work never holds the page still. */
export const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/**
 * Tiling surface detail for each kind of food, painted once on the GPU: nothing to download, and
 * it works from file://, where image textures are refused. Each texel holds the relief's slope
 * (rg), the marks that differ in colour and shine (b: air bubbles, lenticels, bloom, veins) and
 * the squared slope (a). Averaged down by the mipmaps, a against rg says how rough the relief too
 * fine to see still is, so a surface seen from afar turns satin instead of going plastic-smooth.
 */
const NOISE = /* glsl */ `
float hash( vec2 p, float n ) { p = mod( p, n ); vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) + SEED ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float noise( vec2 uv, vec2 cells ) {
	vec2 p = uv * cells, i = floor( p ), f = fract( p ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	vec2 a = mod( i, cells ), b = mod( i + 1.0, cells );
	return mix( mix( hash( a, 4096.0 ), hash( vec2( b.x, a.y ), 4096.0 ), f.x ), mix( hash( vec2( a.x, b.y ), 4096.0 ), hash( b, 4096.0 ), f.x ), f.y );
}
float fbm( vec2 uv, float cells ) { float s = 0.0, k = 0.5; for ( int i = 0; i < 4; i ++ ) { s += k * noise( uv, vec2( cells ) ); cells *= 2.0; k *= 0.5; } return s; }
// scattered round spots: x how deep inside one (0 to 1), y its radius in tiles
vec2 spots( vec2 uv, float cells, float share, float small, float large ) {
	vec2 p = uv * cells, i = floor( p ), best = vec2( 0.0 );
	for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
		vec2 c = i + vec2( x, y ), id = mod( c, cells );
		if ( hash( id + 11.0, 4096.0 ) > share ) continue;
		float r = mix( small, large, pow( hash( id + 47.0, 4096.0 ), 3.0 ) );
		vec2 at = c + 0.5 + 0.8 * ( vec2( hash( id + 71.0, 4096.0 ), hash( id + 97.0, 4096.0 ) ) - 0.5 );
		float wobble = 1.0 + 0.25 * ( noise( uv, vec2( cells * 4.0 ) ) - 0.5 );
		float k = 1.0 - length( p - at ) / ( r * wobble );
		if ( k > best.x ) best = vec2( k, r / cells );
	}
	return best;
}`;

// each returns ( height in tiles, mark )
const RELIEF = {
  // whipped fat and sugar: burst air bubbles of three sizes, lines dragged by nozzle and knife, fine grain
  cream: /* glsl */ `
	vec2 a = spots( uv, 26.0, 0.1, 0.08, 0.34 ), b = spots( uv + 0.31, 64.0, 0.16, 0.12, 0.4 ), c = spots( uv + 0.67, 140.0, 0.3, 0.2, 0.45 );
	float pits = sqrt( a.x ) * a.y + sqrt( b.x ) * b.y + 0.8 * sqrt( c.x ) * c.y;
	float drag = noise( uv + 0.02 * fbm( uv, 4.0 ), vec2( 5.0, 110.0 ) ) + 0.5 * noise( uv, vec2( 9.0, 230.0 ) );
	float knife = noise( uv + vec2( 0.0, 0.05 * fbm( uv, 3.0 ) ), vec2( 2.0, 17.0 ) );
	return vec2( 0.03 * fbm( uv, 7.0 ) + 0.014 * knife * knife + 0.0026 * drag + 0.004 * fbm( uv, 90.0 ) - 0.75 * pits, max( smoothstep( 0.0, 0.5, a.x ), max( smoothstep( 0.0, 0.6, b.x ), 0.7 * smoothstep( 0.0, 0.7, c.x ) ) ) );`,
  // cherry: taut skin, faintly uneven, freckled with pale lenticels
  skin: /* glsl */ `
	vec2 a = spots( uv, 30.0, 0.55, 0.07, 0.17 ), b = spots( uv + 0.43, 58.0, 0.4, 0.08, 0.16 );
	float dots = max( smoothstep( 0.0, 0.7, a.x ), 0.8 * smoothstep( 0.0, 0.7, b.x ) );
	return vec2( 0.022 * fbm( uv, 5.0 ) + 0.0016 * fbm( uv, 70.0 ) + 0.0007 * dots, dots );`,
  // raspberry: thin skin, puckered between the seeds, with a broken powdery bloom
  berry: /* glsl */ `
	float ridge = 1.0 - abs( 2.0 * fbm( uv + 0.05 * fbm( uv, 6.0 ), 15.0 ) - 0.95 );
	float bloom = smoothstep( 0.42, 0.62, fbm( uv, 9.0 ) ) * ( 0.45 + 0.55 * noise( uv, vec2( 210.0 ) ) );
	return vec2( 0.03 * fbm( uv, 9.0 ) + 0.007 * ridge + 0.003 * fbm( uv, 80.0 ), bloom );`,
  // petals and stems: veins that wander along the length, joined by a net of finer ones, over plump cells
  petal: /* glsl */ `
	vec2 w = uv + vec2( 0.035 * ( fbm( uv, 4.0 ) - 0.5 ), 0.0 );
	float main = pow( 1.0 - abs( 2.0 * noise( w, vec2( 22.0, 3.0 ) ) - 1.0 ), 9.0 );
	float net = pow( 1.0 - abs( 2.0 * noise( w + 0.02 * fbm( uv, 16.0 ), vec2( 44.0, 18.0 ) ) - 1.0 ), 7.0 );
	float cells = spots( uv, 150.0, 1.0, 0.5, 0.6 ).x;
	return vec2( 0.012 * fbm( uv, 6.0 ) - 0.0022 * main - 0.0006 * net + 0.0007 * sqrt( cells ), max( main, 0.3 * net ) );`,
};

export type FoodMap = keyof typeof RELIEF;
export type FoodMaps = Record<FoodMap, THREE.Texture> & {
  /** Paints the maps; until it resolves they are blank. */
  paint: () => Promise<void>;
  dispose: () => void;
};

export function createFoodMaps(renderer: THREE.WebGLRenderer, size: number): FoodMaps {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plane = new THREE.PlaneGeometry(2, 2);
  const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
  const flat = { vertexShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending };
  let disposed = false;
  // The relief is drawn once as heights and its slope read off neighbouring texels: working the relief
  // out four times over in one shader took the graphics driver over ten seconds to compile.
  const heights = new THREE.WebGLRenderTarget(size, size, {
    // some phones cannot draw into full floats
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType,
    depthBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const slope = new THREE.ShaderMaterial({
    ...flat,
    uniforms: { heights: { value: heights.texture } },
    fragmentShader: `uniform sampler2D heights;
vec2 at( ivec2 d ) { return texelFetch( heights, ( ivec2( gl_FragCoord.xy ) + d + ${size} ) % ${size}, 0 ).xy; }
void main() {
	vec2 slope = vec2( at( ivec2( 1, 0 ) ).x - at( ivec2( -1, 0 ) ).x, at( ivec2( 0, 1 ) ).x - at( ivec2( 0, -1 ) ).x ) * ${(size / 2).toFixed(1)};
	slope = clamp( slope, -3.0, 3.0 );
	gl_FragColor = vec4( slope, at( ivec2( 0 ) ).y, dot( slope, slope ) );
}`,
  });
  const targets = (Object.keys(RELIEF) as FoodMap[]).map((name, i) => {
    const target = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 4,
    });
    const relief = new THREE.ShaderMaterial({
      ...flat,
      defines: { SEED: (0.13 * (i + 1)).toFixed(3) },
      fragmentShader: `varying vec2 vUv;
${NOISE}
vec2 relief( vec2 uv ) {${RELIEF[name]}
}
void main() { gl_FragColor = vec4( relief( vUv ), 0.0, 1.0 ); }`,
    });
    return { name, target, relief };
  });
  const release = () => {
    heights.dispose();
    slope.dispose();
    targets.forEach(({ relief }) => relief.dispose());
    plane.dispose();
  };
  const paint = async () => {
    const quads = [slope, ...targets.map((t) => t.relief)].map((material) => new THREE.Mesh(plane, material));
    const [slopeQuad, ...reliefQuads] = quads;
    // a program is made for what it draws into, so the target is set while they are compiled
    renderer.setRenderTarget(heights);
    const compiled = renderer.compileAsync(new THREE.Scene().add(...quads), camera);
    renderer.setRenderTarget(null);
    await compiled;
    for (const [i, { target }] of targets.entries()) {
      if (disposed) return;
      renderer.setRenderTarget(heights);
      renderer.render(reliefQuads[i], camera);
      renderer.setRenderTarget(target);
      renderer.render(slopeQuad, camera);
      renderer.setRenderTarget(null);
      await breathe();
    }
    release();
  };
  return {
    ...(Object.fromEntries(targets.map(({ name, target }) => [name, target.texture])) as Record<FoodMap, THREE.Texture>),
    paint,
    dispose: () => {
      disposed = true;
      release();
      targets.forEach(({ target }) => target.dispose());
    },
  };
}
