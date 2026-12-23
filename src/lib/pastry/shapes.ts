import * as THREE from 'three';

/**
 * Procedural geometry for the "Le Jardin Pistache" centrepiece.
 * Everything is measured in "pastry units": a macaron shell is 1 unit in
 * radius, the entremet is ~1.3 units in radius, and the assemblers scale
 * those primitives down into world space.
 */

export const TAU = Math.PI * 2;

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

export function lathe(profile: Array<[number, number]>, segments = 96): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)),
    segments,
  );
}

/* ------------------------------------------------------------------ */
/*  Procedural bump maps (canvas -> texture, no external files)        */
/* ------------------------------------------------------------------ */

/**
 * Palette-knife marks on smoothed buttercream: soft bands that run around the cake (along u),
 * varying up its side (along v), with a few fine air-pocket pores.
 */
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

export function makeBumpTexture(
  seed: number,
  { base = 150, amp = 70, pores = 2200, size = 512, cracks = 0, poreSize = 1.2 } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rnd = mulberry32(seed);

  // Layered smooth noise (5 octaves, upscaled with smoothing) reads as a surface; per-pixel
  // static reads as sandpaper.
  ctx.fillStyle = `rgb(${base},${base},${base})`;
  ctx.fillRect(0, 0, size, size);
  const octave = document.createElement('canvas');
  const octx = octave.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  [8, 16, 32, 64, 128].forEach((cells, k) => {
    octave.width = octave.height = cells;
    const img = octx.createImageData(cells, cells);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.max(0, Math.min(255, base + (rnd() - 0.5) * amp * 2));
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.globalAlpha = [0.5, 0.36, 0.26, 0.2, 0.16][k];
    ctx.drawImage(octave, 0, 0, size, size);
  });
  ctx.globalAlpha = 1;

  // tiny almond-flour pores
  for (let i = 0; i < pores; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.3 + rnd() * poreSize;
    const v = base + (rnd() > 0.45 ? 1 : -1) * (18 + rnd() * 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  // optional craquelin cracks (for the choux cap)
  for (let i = 0; i < cracks; i++) {
    let x = rnd() * size;
    let y = rnd() * size;
    ctx.strokeStyle = `rgba(${base - 55},${base - 55},${base - 55},0.8)`;
    ctx.lineWidth = 1 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 4 + Math.floor(rnd() * 4);
    for (let s = 0; s < steps; s++) {
      x += (rnd() - 0.5) * 34;
      y += (rnd() - 0.5) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/*  Macaron shells, ruffled feet, cream filling                        */
/* ------------------------------------------------------------------ */

const SHELL_PROFILE: Array<[number, number]> = [
  [0.0, 0.0],
  [0.5, 0.0],
  [0.8, 0.006],
  [0.93, 0.026],
  [0.99, 0.072],
  [1.0, 0.13],
  [0.992, 0.19],
  [0.972, 0.252],
  [0.935, 0.312],
  [0.875, 0.362],
  [0.79, 0.406],
  [0.67, 0.44],
  [0.52, 0.462],
  [0.34, 0.475],
  [0.16, 0.482],
  [0.0, 0.484],
];

/** Writes a grey vertex colour per vertex: a baked ambient-occlusion term the material multiplies in. */
function bakeShade(geometry: THREE.BufferGeometry, shade: (x: number, y: number, z: number) => number) {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = shade(pos.getX(i), pos.getY(i), pos.getZ(i));
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = v;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createShellGeometry(): THREE.LatheGeometry {
  const geometry = lathe(SHELL_PROFILE, 128);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    // piped by hand: never quite round, the dome a touch lopsided
    const r = 1 + 0.014 * Math.sin(3 * a + 0.7) + 0.008 * Math.sin(5 * a + 2.1);
    // the lopsided swell fades out toward the crown, so the pole stays one smooth point
    const h = 1 + 0.045 * Math.sin(2 * a + 1.3) * smoothstep(0.1, 0.48, y) * smoothstep(0.05, 0.5, Math.hypot(x, z));
    pos.setXYZ(i, x * r, y * h, z * r);
    // project the grain from above, so it never pinches at the dome's crown
    uv.setXY(i, x * 0.5 + 0.5, z * 0.5 + 0.5);
  }
  geometry.computeVertexNormals();
  // the rim that meets the foot sits in shadow; the crown catches the light
  bakeShade(geometry, (_x, y) => 0.72 + 0.28 * smoothstep(0.0, 0.16, y));
  return geometry;
}

export function createFootGeometry(ridges = 46, height = 0.155): THREE.BufferGeometry {
  const radial = ridges * 4;
  const rings = 14;
  // batter bubbles burst at random: a wrapped value-noise table breaks the regular frill
  const rnd = mulberry32(97);
  const cells = ridges * 2;
  const table = Array.from({ length: cells * 4 }, () => rnd());
  const bubbles = (a: number, t: number) => {
    const row = Math.min(3, Math.floor(t * 4));
    const f = ((a / TAU) * cells + cells) % cells;
    const k = Math.floor(f);
    const w = f - k;
    const s = w * w * (3 - 2 * w);
    return table[row * cells + k] * (1 - s) + table[row * cells + ((k + 1) % cells)] * s;
  };
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const flare = Math.sin(Math.PI * t);
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * TAU;
      // batter bubbles: whole-number frequencies only (so the frill closes seamlessly), with
      // frequency modulation for uneven spacing and a slow swell for uneven size
      const spacing = a * ridges + 0.9 * Math.sin(5 * a + 0.6) + 0.5 * Math.sin(11 * a + 2.2);
      const size = 0.72 + 0.28 * Math.sin(9 * a + 1.1) * Math.sin(4 * a + 0.3);
      const lump =
        Math.pow(0.5 + 0.5 * Math.sin(spacing), 0.8) * size * 0.75 +
        (0.5 + 0.5 * Math.sin(83 * a + 1.3 + t * 2.4)) * 0.25;
      const ruffle = (lump - 0.45) * 0.045 + (bubbles(a, t) - 0.5) * 0.05;
      const radius = 0.95 + 0.05 * flare + ruffle * (0.25 + 0.75 * flare);
      const y = height * t + (lump - 0.45) * 0.014 * flare + Math.sin(3 * a + 0.4) * 0.004;
      positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
      uvs.push(Math.cos(a) * radius * 0.5 + 0.5, Math.sin(a) * radius * 0.5 + 0.5 + t * 0.08);
    }
  }

  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // tucked under the shell above and below, and deep in the valleys between ridges
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  for (let j = 0; j <= rings; j++) {
    const edge = Math.sin(Math.PI * (j / rings));
    for (let i = 0; i <= radial; i++) {
      const idx = j * (radial + 1) + i;
      const r = Math.hypot(posAttr.getX(idx), posAttr.getZ(idx));
      const valley = smoothstep(0.93, 1.0, r);
      const v = (0.5 + 0.5 * Math.pow(edge, 0.6)) * (0.78 + 0.22 * valley);
      colors[idx * 3] = colors[idx * 3 + 1] = colors[idx * 3 + 2] = v;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function createFillingGeometry(): THREE.LatheGeometry {
  return lathe(
    [
      [0.0, 0.0],
      [0.7, 0.0],
      [0.86, 0.014],
      [0.925, 0.056],
      [0.942, 0.115],
      [0.928, 0.176],
      [0.878, 0.214],
      [0.74, 0.228],
      [0.0, 0.228],
    ],
    96,
  );
}

export function createShadedFillingGeometry(): THREE.LatheGeometry {
  const geometry = createFillingGeometry();
  // pressed between two shells: dark where it meets them, lit at its bulging waist
  bakeShade(geometry, (_x, y) => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / 0.228))));
  return geometry;
}

/**
 * A star-tip piped dollop: a turned bulb that tapers to a curled tip, scored by the nozzle's
 * teeth into ridges that twist as the bag is lifted. Replaces the old spiral tube, whose turns
 * had to intersect to look full.
 */
export function createDollopGeometry({
  radius = 0.36,
  height = 0.42,
  ridges = 8,
  twist = 1.5,
  radial = 192,
  rings = 56,
} = {}): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    // bulb that swells just above the base, then draws up to a point
    const body = Math.pow(1 - t, 1.05) * (1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.25)));
    const groove = 1 - 0.55 * t; // the teeth marks soften toward the tip
    const lean = 0.18 * height * t * t * t; // the tip curls over as the bag lifts away
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * TAU;
      const tooth = 0.5 + 0.5 * Math.cos(ridges * (a + twist * t));
      const r = radius * body * (0.9 + 0.17 * Math.pow(tooth, 1.6) * groove);
      positions.push(Math.cos(a) * r + lean, height * t, Math.sin(a) * r);
      uvs.push((a / TAU) * 2, t);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // the grooves between ridges and the foot of the dollop sit in shadow
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * TAU;
      const tooth = 0.5 + 0.5 * Math.cos(ridges * (a + twist * t));
      const v = (0.74 + 0.26 * Math.pow(tooth, 0.6)) * (0.7 + 0.3 * smoothstep(0, 0.14, t));
      const k = (j * (radial + 1) + i) * 3;
      colors[k] = colors[k + 1] = colors[k + 2] = v;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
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

/* ------------------------------------------------------------------ */
/*  Entremet body, plate, choux craquelin cap                         */
/* ------------------------------------------------------------------ */

export function createCakeGeometry(): THREE.LatheGeometry {
  return lathe(
    [
      [0.0, 0.0],
      [1.0, 0.0],
      [1.235, 0.0],
      [1.285, 0.02],
      [1.3, 0.075],
      [1.305, 0.24],
      [1.302, 0.68],
      [1.292, 0.88],
      [1.266, 0.965],
      [1.205, 1.03],
      [1.085, 1.066],
      [0.9, 1.079],
      [0.5, 1.084],
      [0.0, 1.085],
    ],
    128,
  );
}

export function createPlateGeometry(): THREE.LatheGeometry {
  return lathe(
    [
      [0.0, -0.062],
      [1.2, -0.066],
      [1.52, -0.09],
      [1.71, -0.094],
      [1.775, -0.072],
      [1.78, -0.048],
      [1.73, -0.026],
      [1.56, 0.0],
      [1.2, 0.006],
      [0.0, 0.008],
    ],
    128,
  );
}

/** A craquelin dome with organic, slightly blistered bumps. */
export function createCraquelinGeometry(radius = 0.512, seed = 11): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(radius, 52, 30, 0, TAU, 0, Math.PI * 0.6);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const rnd = mulberry32(seed);
  const phases = Array.from({ length: 11 }, () => rnd() * TAU);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const wobble =
      Math.sin(x * 24 + phases[0]) * Math.cos(z * 21 + phases[1]) * 0.5 +
      Math.sin(y * 30 + phases[2]) * Math.sin(x * 17 + z * 19) * 0.5;
    const k = 1 + wobble * 0.028;
    pos.setXYZ(i, (x / len) * radius * k, (y / len) * radius * k, (z / len) * radius * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}
