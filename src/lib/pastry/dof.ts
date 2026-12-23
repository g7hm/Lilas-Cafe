import * as THREE from 'three';

/**
 * Depth of field for a transparent canvas. The scene is rendered linear into a multisampled
 * target cleared to (0,0,0,0), so its edges are already premultiplied and blur cleanly against
 * the page. A scatter-as-gather pass then lets each sample spread only as far as its own circle of
 * confusion, and never lets something behind a pixel bleed over it more than that pixel is
 * itself blurred: soft pastry in the distance, crisp type and cake, no halos. Tone mapping and
 * the output colour space are applied in the same pass.
 */
export function createDepthOfField(renderer: THREE.WebGLRenderer) {
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
    depthTexture: new THREE.DepthTexture(1, 1),
  });

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: target.texture },
      tDepth: { value: target.depthTexture },
      texel: { value: new THREE.Vector2() },
      near: { value: 0.1 },
      far: { value: 80 },
      focus: { value: 10 },
      aperture: { value: 0 },
      maxBlur: { value: 1 },
      aoRadius: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>
      uniform sampler2D tColor;
      uniform sampler2D tDepth;
      uniform vec2 texel;
      uniform float near, far, focus, aperture, maxBlur, aoRadius;
      varying vec2 vUv;

      float distAt(vec2 uv) {
        float d = texture2D(tDepth, uv).x;
        return d >= 1.0 ? -1.0 : -perspectiveDepthToViewZ(d, near, far);
      }
      // circle of confusion in pixels; empty pixels have none, so the page never smears
      float cocOf(float dist) {
        return dist < 0.0 ? 0.0 : min(maxBlur, aperture * abs(dist - focus) / dist);
      }

      void main() {
        float cDist = distAt(vUv);
        float cCoc = cocOf(cDist);
        vec4 sum = texture2D(tColor, vUv);
        float wsum = 1.0;
        // halation: the brightest highlights bleed softly, as they do through a real lens
        vec3 glow = vec3(0.0);
        // 40 taps on a golden-angle spiral filling the largest blur disc
        for (int i = 1; i < 40; i++) {
          float fi = float(i);
          float r = sqrt(fi / 40.0) * maxBlur;
          float a = fi * 2.39996323;
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
          float sDist = distAt(uv);
          float sCoc = cocOf(sDist);
          // something behind this pixel spreads over it no more than this pixel is blurred
          bool behind = cDist >= 0.0 && (sDist < 0.0 || sDist > cDist);
          float reach = behind ? min(sCoc, cCoc) : sCoc;
          float w = smoothstep(r - 0.75, r + 0.75, reach);
          vec4 s = texture2D(tColor, uv);
          sum += s * w;
          wsum += w;
          glow += max(s.rgb - vec3(0.85), 0.0);
        }
        vec4 c = sum / wsum;
        c.rgb += glow * (0.35 / 39.0);
        // contact shadow: where a near neighbour stands just in front, less skylight reaches,
        // so pieces sit on the cake rather than hover over it
        if (cDist > 0.0) {
          float occ = 0.0;
          for (int i = 0; i < 16; i++) {
            float fi = float(i);
            float r = (fi + 0.5) / 16.0 * aoRadius;
            float a = fi * 2.39996323 + 0.7;
            float sDist = distAt(vUv + vec2(cos(a), sin(a)) * r * texel);
            float dz = cDist - sDist;
            occ += sDist > 0.0 ? smoothstep(0.015, 0.09, dz) * (1.0 - smoothstep(0.35, 0.8, dz)) : 0.0;
          }
          c.rgb *= 1.0 - 0.55 * occ / 16.0;
        }
        // tone map and encode the colour itself, then weight it by coverage again: encoding the
        // premultiplied value would brighten every soft edge (sRGB is not linear)
        gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // fine, fixed film grain over the pastry only, so it reads photographed rather than rendered
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor.rgb += (n - 0.5) * 0.028;
        gl_FragColor.rgb *= gl_FragColor.a;
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  material.toneMapped = true;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    /** focus: distance along the view direction; aperture: blur in pixels at twice the focus distance. */
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, aperture: number) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      const u = material.uniforms;
      u.texel.value.set(1 / size.x, 1 / size.y);
      u.near.value = camera.near;
      u.far.value = camera.far;
      u.focus.value = focus;
      // blur scales with the drawing buffer, so it reads the same at every pixel ratio
      u.aperture.value = aperture * 2 * renderer.getPixelRatio();
      u.maxBlur.value = Math.max(1, 7 * renderer.getPixelRatio());
      u.aoRadius.value = 22 * renderer.getPixelRatio();
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(previous);
      renderer.render(quadScene, quadCamera);
    },
    dispose() {
      target.depthTexture?.dispose();
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
