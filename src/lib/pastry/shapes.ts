import * as THREE from 'three';

const TAU = Math.PI * 2;

export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/*  Procedural bump maps (canvas -> texture, no external files)        */
/* ------------------------------------------------------------------ */

/** Soft bands along u, varying along v, with a few fine pores: the veins of a petal. */
export function makeStreakTexture(seed: number, size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rnd = mulberry32(seed);
  ctx.fillStyle = 'rgb(150,150,150)';
  ctx.fillRect(0, 0, size, size);
  const octave = document.createElement('canvas');
  const octx = octave.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  [
    [3, 24, 0.5],
    [5, 60, 0.34],
    [8, 140, 0.2],
  ].forEach(([w, h, alpha]) => {
    octave.width = w;
    octave.height = h;
    const img = octx.createImageData(w, h);
    for (let k = 0; k < img.data.length; k += 4) {
      const v = 150 + (rnd() - 0.5) * 120;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(octave, 0, 0, size, size);
  });
  ctx.globalAlpha = 1;
  for (let k = 0; k < 600; k++) {
    const v = 110 + rnd() * 30;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.beginPath();
    ctx.ellipse(rnd() * size, rnd() * size, 0.6 + rnd() * 1.6, 0.4 + rnd(), 0, 0, TAU);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Rose petal (cupped, gently curled, single-sided geometry)          */
/* ------------------------------------------------------------------ */

export function createPetalGeometry(nu = 30, nv = 40): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];

  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    // heart-shaped outline: narrow claw at the base, broad and slightly notched at the tip
    const notch = 1 - 0.12 * Math.exp(-(((v - 1) / 0.06) ** 2));
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)), 0.62) * 0.52 * notch;
    for (let iu = 0; iu <= nu; iu++) {
      const u = (iu / nu) * 2 - 1;
      const edge = Math.abs(u);
      // the margin ripples, and the tip rolls back as a real petal does
      const ripple = Math.sin(u * 9 + v * 4) * 0.018 * Math.pow(edge, 2) * v;
      const x = u * w * (0.72 + 0.28 * v);
      const y = 0.24 * u * u * (0.4 + 0.6 * v) + 0.16 * v * v - 0.1 * v - 0.12 * Math.pow(v, 6) + ripple;
      const z = v * 1.0;
      positions.push(x, y, z);
      uvs.push(iu / nu, v);
      // deeper at the claw, lighter toward the thin margin, with fine veins fanning out
      const vein = 0.96 + 0.04 * Math.cos(u * 26 * (0.4 + 0.6 * v));
      const shade = (0.78 + 0.22 * Math.min(1, v * 1.6)) * (1 + 0.06 * edge * v) * vein;
      colors.push(shade, shade, shade);
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * (nu + 1) + iu;
      const b = a + nu + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
