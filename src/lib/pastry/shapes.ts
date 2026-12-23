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

export function makeBumpTexture(
  seed: number,
  { base = 150, amp = 70, pores = 2200, size = 256, cracks = 0 } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rnd = mulberry32(seed);

  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.max(0, Math.min(255, base + (rnd() - 0.5) * amp));
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  // tiny almond-flour pores
  for (let i = 0; i < pores; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.3 + rnd() * 1.2;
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

export function createShellGeometry(): THREE.LatheGeometry {
  return lathe(SHELL_PROFILE, 96);
}

export function createFootGeometry(ridges = 44, height = 0.155): THREE.BufferGeometry {
  const radial = ridges * 3;
  const rings = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const flare = Math.sin(Math.PI * t);
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * TAU;
      const ruffle =
        Math.cos(ridges * a + 0.35 * Math.sin(3 * a)) * 0.036 + Math.sin(ridges * 0.5 * a) * 0.012;
      const radius = 0.955 + 0.045 * flare + ruffle * (0.35 + 0.65 * flare);
      const y = height * t + Math.sin(ridges * 0.5 * a) * 0.006;
      positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
      uvs.push(i / radial, t);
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
    80,
  );
}

/* ------------------------------------------------------------------ */
/*  Piped pistachio cream rosette (a ridged, tapered spiral)           */
/* ------------------------------------------------------------------ */

type SwirlOptions = {
  radius?: number;
  height?: number;
  turns?: number;
  pipe?: number;
  taper?: number;
  ridges?: number;
  steps?: number;
  sides?: number;
};

export function createSwirlGeometry({
  radius = 0.36,
  height = 0.42,
  turns = 2.35,
  pipe = 0.115,
  taper = 0.52,
  ridges = 6,
  steps = 150,
  sides = 20,
}: SwirlOptions = {}): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * TAU + 0.5;
    const rad = radius * Math.pow(1 - t, 0.85) + 0.028;
    const cy = height * Math.pow(t, 0.9);
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const pr = pipe * (1 - taper * t);

    for (let j = 0; j <= sides; j++) {
      const phi = (j / sides) * TAU;
      const ridge = 1 + 0.15 * Math.cos(ridges * phi + t * 8) + 0.05 * Math.cos(2 * phi + 1);
      const cp = Math.cos(phi) * pr * ridge;
      const sp = Math.sin(phi) * pr * ridge * 0.92;
      positions.push(cx + Math.cos(ang) * cp, cy + sp, cz + Math.sin(ang) * cp);
      uvs.push(j / sides, t);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/*  Rose petal (cupped, gently curled, single-sided geometry)          */
/* ------------------------------------------------------------------ */

export function createPetalGeometry(nu = 9, nv = 14): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.03)), 0.72) * 0.5;
    for (let iu = 0; iu <= nu; iu++) {
      const u = (iu / nu) * 2 - 1;
      const x = u * w * (0.72 + 0.28 * v);
      const y = 0.22 * u * u * (0.4 + 0.6 * v) + 0.16 * v * v - 0.1 * v;
      const z = v * 1.0;
      positions.push(x, y, z);
      uvs.push(iu / nu, v);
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
