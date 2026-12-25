import * as THREE from 'three';
import gsap from 'gsap';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import wordmarkGlyphs from './wordmark-glyphs.json';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { addFoodSurface, createPetals } from './materials';
import { breathe, createFoodMaps } from './food-maps';
import { ballsFrom, place, separate, solid, type Solid } from './clearance';
import { mulberry32 } from './shapes';

export type PastryScene = {
  /** Settles once everything has loaded (or failed) and the first frame is drawn; false if it could not be. */
  ready: Promise<boolean>;
  /** Plays the centrepiece entrance. Returns the timeline so the hero can offset it. */
  intro: () => gsap.core.Timeline;
  setScroll: (progress: number) => void;
  /** How far the page has scrolled, in screens: the breeze that carries the rose petals. */
  setBreeze: (screens: number) => void;
  /**
   * Renders this element's word inside the scene, locked every frame to where the page lays it
   * out (and wherever its GSAP motion moves it). Returns false when it cannot, so the page keeps
   * showing its own text.
   */
  attachWord: (element: HTMLElement) => boolean;
  /** Already-smoothed pointer influence in [-1, 1], driven by the hero. */
  setPointer: (x: number, y: number) => void;
  resize: () => void;
  renderOnce: () => void;
  start: () => void;
  stop: () => void;
  dispose: () => void;
};

type Floater = {
  outer: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRX: number;
  baseRY: number;
  baseRZ: number;
  bob: number;
  speed: number;
  phase: number;
  sway: number;
  depth: number;
  spin: number;
  /** moved this far to keep clear of the other pieces */
  aside: THREE.Vector3;
  /** entrance offset, added on top of the resting pose and tweened to zero by intro() */
  enter: { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number };
};

/** A rose petal's life on the breeze; its resting pose stays with its floater. */
type Drifter = {
  floater: Floater;
  size: number;
  /** scroll (in screens) as this petal feels it: a damped spring trailing the page */
  s: number;
  v: number;
  /** the petal's own clock: always turning over, faster while the page moves */
  u: number;
  phase: number;
  release: number;
  inertia: number;
  side: number;
  y: number;
  rise: number;
  crossing: number;
  z: number;
  /** how far it has let go of its place in the hero: 0 at rest, 1 on the breeze */
  loose: number;
  /** how far it is held on its own side of the type and the cake while it passes them, 0 to 1 */
  held: number;
  /** drawn on the page layer this frame, past the hero's edges */
  out: boolean;
  /** shied away from the pointer: a screen offset and a whirl, each on a soft spring home */
  ox: number;
  oy: number;
  ovx: number;
  ovy: number;
  whirl: number;
  whirlV: number;
};

type FloaterOptions = {
  pos: [number, number, number];
  rot?: [number, number, number];
  scale?: number;
  bob?: number;
  speed?: number;
  phase?: number;
  sway?: number;
  depth?: number;
  /** a slow turn about its own vertical axis, radians per second, so its volume reads */
  spin?: number;
};

/** file:// pages cannot fetch: the build also writes each model as a script that registers its bytes (scripts/inline-build.mjs). */
function loadModelScript(name: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `models/${name}.glb.js`;
    script.onload = () => {
      script.remove();
      const b64 = (window as unknown as { __lilasModels?: Record<string, string> }).__lilasModels?.[name];
      if (!b64) return reject(new Error(`model ${name} did not register`));
      resolve(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    };
    script.onerror = () => reject(new Error(`model ${name} failed to load`));
    document.head.appendChild(script);
  });
}

/* ------------------------------------------------------------------ */
/*  Studio environment (softboxes rendered into a PMREM cube map)      */
/* ------------------------------------------------------------------ */

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x383034);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const panel = (
    w: number,
    h: number,
    pos: [number, number, number],
    color: [number, number, number],
    target: [number, number, number] = [0, 0, 0],
  ) => {
    const geometry = new THREE.PlaneGeometry(w, h);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setRGB(color[0], color[1], color[2]);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.lookAt(...target);
    env.add(mesh);
    geometries.push(geometry);
    materials.push(material);
  };

  // warm key softbox, upper left front
  panel(7, 5.5, [-5.5, 6.5, 5.5], [7.2, 6.2, 5.3]);
  // mint fill, right
  panel(5.5, 6, [7.5, 2.2, 3.5], [1.9, 2.9, 2.4]);
  // blush bounce, lower left
  panel(6.5, 4, [-6, -2.2, 4], [2.8, 1.6, 1.9]);
  // overhead silk
  panel(8, 8, [0.5, 9.5, 0.5], [2.4, 2.3, 2.2]);
  // neon-rose rim strip, back right
  panel(1.3, 7, [5.5, 3.6, -5.5], [8.5, 2.1, 3.6]);
  // cool ivory kicker, back left
  panel(2.2, 6, [-6.5, 3, -5], [2.6, 2.6, 3.0]);
  // narrow strip light in front for crisp glaze reflections
  panel(1.1, 6.5, [2.5, 3.2, 8.5], [4.6, 4.2, 4.4]);
  // warm floor bounce
  panel(16, 16, [0, -6, 0], [0.34, 0.26, 0.29]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.035);
  pmrem.dispose();
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  return target.texture;
}

/* ------------------------------------------------------------------ */
/*  Scene assembly                                                     */
/* ------------------------------------------------------------------ */

export function createPastryScene(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  reducedMotion: boolean,
  /** how much of the scene is in, 0 to 1 */
  onProgress: (done: number) => void = () => {},
): PastryScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral keeps product colour true: ACES pushed the blush toward salmon, AgX greyed the
  // pastels. Exposure stays under 1 so the key light, not the ambient, models the forms.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  // variance shadows blur into the wide penumbra of a big softbox
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const narrow = window.innerWidth < 760;
  const food = createFoodMaps(renderer, narrow ? 512 : 1024);
  const petalKit = createPetals(food);
  const scene = new THREE.Scene();
  // A photographed studio (CC0, Poly Haven studio_small_08) lights the scene, for real reflections
  // in the glaze and the shells; a generated softbox studio stands in where it cannot be loaded.
  let envTexture: THREE.Texture | null = null;
  let hdrTexture: THREE.Texture | null = null;
  let disposed = false;
  /** Nothing is drawn until every shader is compiled: a draw before that would freeze the page on them. */
  let primed = false;
  const lit = new HDRLoader()
    .loadAsync(new URL('hdr/studio_small_08_1k.hdr', document.baseURI).href)
    .then((hdr) => {
      if (disposed) {
        hdr.dispose();
        return;
      }
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      hdrTexture = hdr;
      scene.environment = hdr;
      // the studio's softboxes do most of the lighting, as in a food shoot
      scene.environmentIntensity = 0.5;
      scene.environmentRotation.set(0, -0.9, 0);
    })
    .catch(() => {
      // file:// builds cannot fetch
      if (disposed) return;
      envTexture = createStudioEnvironment(renderer);
      scene.environment = envTexture;
      scene.environmentIntensity = 0.92;
    });

  /* ---------------- the pâtisserie: real 3D models ----------------
     Prepared in Blender (scripts/blender/prep_*.py) and compressed with meshopt; sources and
     licences in CREDITS.md. The scene lights every piece, so it turns, catches the key light and
     passes behind the letters as a solid object. Each file names its parts and every part is
     shaded here, in the house palette; a scanned surface's own maps are kept. */
  const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const sources = new Map<string, Promise<THREE.Object3D>>();
  const fetchModel = (name: string) => {
    let source = sources.get(name);
    if (!source) {
      source = (
        location.protocol === 'file:'
          ? loadModelScript(name).then((buffer) => gltfLoader.parseAsync(buffer, ''))
          : gltfLoader.loadAsync(new URL(`models/${name}.glb`, document.baseURI).href)
      ).then((gltf) => {
        // undo meshopt's quantisation, so every part shares the model's units and its grain is one size
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const packed = mesh.geometry.attributes.position;
          const at = new THREE.Vector3();
          const plain = new Float32Array(packed.count * 3);
          for (let i = 0; i < packed.count; i++) at.fromBufferAttribute(packed, i).applyMatrix4(mesh.matrixWorld).toArray(plain, i * 3);
          mesh.geometry.setAttribute('position', new THREE.BufferAttribute(plain, 3));
          mesh.geometry.computeBoundingSphere();
          mesh.geometry.computeBoundingBox();
        });
        gltf.scene.traverse((o) => {
          o.position.set(0, 0, 0);
          o.quaternion.identity();
          o.scale.setScalar(1);
        });
        return gltf.scene;
      });
      sources.set(name, source);
    }
    return source;
  };
  const frosting = { roughness: 0.62, sheen: 0.7, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffffff) };
  const shades: Record<string, THREE.MeshPhysicalMaterial> = {
    body: new THREE.MeshPhysicalMaterial({ color: 0xf5d3db, ...frosting }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0xfff4ec, ...frosting, side: THREE.DoubleSide }),
    piping: new THREE.MeshPhysicalMaterial({ color: 0x9fc4a6, ...frosting, roughness: 0.5 }),
    // a cherry is waxed, not lacquered: the skin itself is satin under one thin, smeared gloss
    cherry: new THREE.MeshPhysicalMaterial({ color: 0x9c0b26, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.07 }),
    'cherry/cherry': new THREE.MeshPhysicalMaterial({ color: 0x9c0b26, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.07 }),
    stem: new THREE.MeshPhysicalMaterial({ color: 0x5f4a2a, roughness: 0.65 }),
    // light scatters inside a raspberry and comes back out crimson: a low emissive stands in for
    // that glow, under a soft pink bloom over the model's own drupelet normals
    raspberry: new THREE.MeshPhysicalMaterial({
      color: 0xf03a62,
      emissive: 0x8a0f2c,
      emissiveIntensity: 0.55,
      roughness: 0.46,
      sheen: 0.7,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0xffc2cf),
      normalScale: new THREE.Vector2(0.5, 0.5),
    }),
    // the scan's own photographed petals, lifted out of its dim capture light, with a velvet sheen
    rose: new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(1.45, 1.3, 1.4), roughness: 0.6, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffd0de), side: THREE.DoubleSide }),
  };
  // shade in cream stays warm, in pistachio green, in fruit a deep red
  const cream = { map: food.cream, mark: [0.9, 0.83, 0.8] as [number, number, number], markRough: 0.15 };
  addFoodSurface(shades.body, { ...cream, tiles: 3.2, depth: 0.36, mark: [0.95, 0.86, 0.87], mottle: 0.07, scatter: 0xffb3a8, wrap: 0.35, shade: [0.4, 0.62, 0.52] });
  addFoodSurface(shades.shell, { ...cream, tiles: 4.4, depth: 0.5, mottle: 0.07, scatter: 0xffd2b0, wrap: 0.4, shade: [0.45, 0.62, 0.62] });
  addFoodSurface(shades.piping, { ...cream, tiles: 5.2, depth: 0.5, mark: [0.84, 0.9, 0.82], mottle: 0.13, scatter: 0xc4e6a0, wrap: 0.35, shade: [0.72, 0.5, 0.66] });
  const skin = { map: food.skin, mark: [1.5, 3.2, 2.2] as [number, number, number], markRough: 0.18, depth: 1, mottle: 0.75, smear: 0.16, scatter: 0xff2a3c, wrap: 0.25, shade: [0.8, 1.3, 1.2] as [number, number, number] };
  // the loose cherry's file is one cherry tall, the cake's a whole cake wide: same skin, two scales
  addFoodSurface(shades.cherry, { ...skin, tiles: 4.6, patches: 11 });
  addFoodSurface(shades['cherry/cherry'], { ...skin, tiles: 1.5, patches: 3.6 });
  addFoodSurface(shades.stem, { map: food.petal, tiles: 7, depth: 2.5, mark: [0.6, 0.6, 0.55], mottle: 0.6, patches: 24, shade: [0.7, 0.8, 0.9] });
  addFoodSurface(shades.raspberry, { map: food.berry, tiles: 2.6, depth: 0.85, mark: [1.12, 1.9, 1.6], markRough: 0.3, mottle: 0.45, patches: 7, scatter: 0xff3a4c, wrap: 0.3, shade: [0.6, 1.2, 1] });
  addFoodSurface(shades.rose, { map: food.petal, along: true, tiles: 2.2, depth: 1.1, mark: [0.96, 0.87, 0.91], markRough: 0.05, mottle: 0.1, patches: 6, scatter: 0xff7f9c, wrap: 0.35 });
  const replaced = new Set<THREE.Material>();
  const loading: Promise<unknown>[] = [];
  /**
   * A model in a group. 'sphere': centred, its bounding sphere 1 across, to float and turn about
   * its middle. 'base': as prepared, standing on y = 0. Floating pieces cast no shadow: high above
   * the table theirs would land far off as a loose smudge.
   */
  const model = (name: string, fit: 'sphere' | 'base' = 'sphere', shadows = false) => {
    const group = new THREE.Group();
    loading.push(
      fetchModel(name).then((source) => {
        if (disposed) return;
        const piece = source.clone(true);
        piece.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const own = mesh.material as THREE.MeshStandardMaterial;
          const shade = shades[`${name}/${own.name}`] ?? shades[own.name];
          if (shade) {
            for (const slot of ['map', 'normalMap', 'roughnessMap'] as const)
              if (own[slot] && !shade[slot]) {
                shade[slot] = own[slot];
                shade.needsUpdate = true;
              }
            replaced.add(own);
            mesh.material = shade;
          }
          mesh.castShadow = mesh.receiveShadow = shadows;
        });

        if (fit === 'sphere') {
          piece.updateMatrixWorld(true);
          const sphere = new THREE.Box3().setFromObject(piece).getBoundingSphere(new THREE.Sphere());
          piece.scale.setScalar(0.5 / sphere.radius);
          piece.position.copy(sphere.center).multiplyScalar(-0.5 / sphere.radius);
        }
        group.add(piece);
      }),
    );
    return group;
  };

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const root = new THREE.Group();
  const stage = new THREE.Group();
  root.add(stage);
  scene.add(root);

  /* ---------------- lights ---------------- */
  const hemi = new THREE.HemisphereLight(0xfff4ea, 0xe7b8c4, 0.12);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2e2, 2.9);
  key.position.set(-1.9, 7.4, 4.0);
  key.target.position.set(0, 0.1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(narrow ? 1024 : 2048, narrow ? 1024 : 2048);
  key.shadow.camera.left = -2.8;
  key.shadow.camera.right = 2.8;
  key.shadow.camera.top = 3.2;
  key.shadow.camera.bottom = -2.6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 18;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 14;
  key.shadow.blurSamples = 24;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0xffc4d4, 1.0);
  rim.position.set(4.8, 3.4, -4.2);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xcfe8d2, 0.5);
  fill.position.set(4.6, 0.6, 4.8);
  scene.add(fill);

  /* ---------------- centrepiece: a heart-shaped Lambeth cake ----------------
     Blush sponge under ivory shells, pistachio garlands piped round its sides, cherries on top. */
  const CAKE_W = 2.3;
  const cake = new THREE.Group();
  const cakeModel = model('cake', 'base', true);
  cakeModel.scale.setScalar(CAKE_W);
  cakeModel.position.y = -0.176; // its piped foot on the table
  cake.add(cakeModel);
  const CAKE_SCALE = 1;
  cake.position.set(0.12, -0.88, 0.12);
  cake.rotation.set(0.08, -0.34, 0.06);
  cake.scale.setScalar(CAKE_SCALE);
  stage.add(cake);

  /* ---------------- the table under the cake ----------------
     Invisible except for what lands on it: the key light's shadows (the cake's and the letters')
     and a soft contact pool where the cake meets the table. The table keeps the cake's resting pose
     and never turns: the light and the letters stand still, so the letters' shadow must too. Only
     the contact pool goes with the cake, under its foot. */
  const floorGeo = new THREE.PlaneGeometry(9, 9);
  const floorMat = new THREE.ShadowMaterial({ color: 0x4a3040, opacity: 0.18 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.176;
  floor.receiveShadow = true;
  floorMat.depthWrite = false;
  const table = new THREE.Group();
  const tableTop = new THREE.Group();
  tableTop.position.copy(cake.position);
  tableTop.rotation.copy(cake.rotation);
  tableTop.add(floor);
  table.add(tableTop);
  scene.add(table);

  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = poolCanvas.height = 256;
  const poolCtx = poolCanvas.getContext('2d')!;
  const pool = poolCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
  pool.addColorStop(0, 'rgba(58, 34, 48, 0.55)');
  pool.addColorStop(0.62, 'rgba(58, 34, 48, 0.42)');
  pool.addColorStop(0.74, 'rgba(58, 34, 48, 0.16)');
  pool.addColorStop(1, 'rgba(58, 34, 48, 0)');
  poolCtx.fillStyle = pool;
  poolCtx.fillRect(0, 0, 256, 256);
  const poolTexture = new THREE.CanvasTexture(poolCanvas);
  poolTexture.colorSpace = THREE.SRGBColorSpace;
  const poolGeo = new THREE.PlaneGeometry(3.4, 3.4);
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const contact = new THREE.Mesh(poolGeo, poolMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.174;
  contact.renderOrder = -1;
  cake.add(contact);

  /* ---------------- floating pâtisserie ---------------- */
  const floaters: Floater[] = [];

  const motion = { parallax: 1 };

  const addFloater = (object: THREE.Object3D, o: FloaterOptions) => {
    const outer = new THREE.Group();
    const rot = o.rot ?? [0, 0, 0];
    outer.position.set(...o.pos);
    outer.rotation.set(...rot);
    if (o.scale !== undefined) object.scale.setScalar(o.scale);
    outer.add(object);
    stage.add(outer);
    floaters.push({
      outer,
      baseX: o.pos[0],
      baseY: o.pos[1],
      baseZ: o.pos[2],
      baseRX: rot[0],
      baseRY: rot[1],
      baseRZ: rot[2],
      bob: o.bob ?? 0.06,
      speed: o.speed ?? 1,
      phase: o.phase ?? 0,
      sway: o.sway ?? 0.05,
      depth: o.depth ?? 0.1,
      spin: o.spin ?? 0,
      aside: new THREE.Vector3(),
      enter: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 },
    });
    return outer;
  };

  // a full-blown garden rose, top left, turned to show its open face
  addFloater(model('rose'), {
    pos: [-1.62, 1.5, 0.2],
    rot: [1.15, 0, 0.3],
    scale: 1.55,
    bob: 0.07,
    speed: 0.9,
    phase: 0.4,
    sway: 0.035,
    depth: 0.14,
    spin: 0.1,
  });

  // a cherry on its stem, top right
  addFloater(model('cherry'), {
    pos: [1.22, 1.2, 0.95],
    rot: [0.1, 0, -0.3],
    scale: 0.66,
    bob: 0.085,
    speed: 1.05,
    phase: 1.4,
    sway: 0.07,
    depth: 0.2,
    spin: 0.32,
  });

  // a raspberry floating in front of the wordmark inside the second L's counter (see
  // placeGapPiece): the type sits between it and the cake
  addFloater(model('raspberry'), {
    pos: [-1.38, -0.08, 2.35],
    rot: [0.3, 0, 0.12],
    scale: 0.3,
    bob: 0.075,
    speed: 1.15,
    phase: 2.3,
    sway: 0.08,
    depth: 0.22,
    spin: 0.4,
  });
  const gapFloater = floaters[floaters.length - 1];

  // rose petals
  const petals: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number; deep?: boolean; phase?: number }> = [
    { pos: [-1.96, 0.98, 0.85], rot: [0.9, 0.8, 0.3], s: 0.42, deep: true, phase: 0.2 },
    { pos: [-0.76, 2.32, 0.3], rot: [-0.5, 2.1, 0.7], s: 0.36, phase: 1.1 },
    // tucked behind its raspberry
    { pos: [1.72, 0.2, -0.05], rot: [1.2, 3.6, 0.4], s: 0.4, deep: true, phase: 2.0 },
    // in front of the wordmark, over the foot of the A
    { pos: [0.05, -1.12, 2.3], rot: [0.4, 5.1, 0.5], s: 0.3, phase: 3.3 },
    { pos: [-1.28, -1.08, 0.6], rot: [1.1, 2.6, 0.3], s: 0.3, deep: true, phase: 4.1 },
    { pos: [1.7, 1.55, 0.0], rot: [0.7, 4.2, 0.8], s: 0.36, phase: 5.0 },
    { pos: [-0.12, 1.92, 1.2], rot: [1.3, 1.1, 0.2], s: 0.27, phase: 5.7 },
  ];
  const drifters: Drifter[] = [];
  const breezeRnd = mulberry32(419);
  const letDrift = (size: number, side: number, i: number, phase: number) => {
    drifters.push({
      floater: floaters[floaters.length - 1],
      size,
      s: 0,
      v: 0,
      u: 0,
      phase,
      release: 0.02 + breezeRnd() * 0.28,
      inertia: 0.77 + breezeRnd() * 0.68,
      side,
      // spread down the fall, so only two or three are in view at once
      y: 0.1 + ((i * 3) % 7) * 0.29,
      rise: 0.32 + breezeRnd() * 0.12,
      crossing: 0.34 + breezeRnd() * 0.4,
      z: -9 + breezeRnd() * 6.5,
      loose: 0,
      held: 0,
      out: false,
      ox: 0,
      oy: 0,
      ovx: 0,
      ovy: 0,
      whirl: 0,
      whirlV: 0,
    });
  };
  petals.forEach((p, i) => {
    addFloater(petalKit.build(p.deep), {
      pos: p.pos,
      rot: p.rot,
      scale: p.s,
      bob: 0.09,
      speed: 1.2 + (i % 3) * 0.16,
      phase: p.phase ?? i,
      sway: 0.16,
      depth: 0.18 + (i % 3) * 0.05,
    });
    letDrift(p.s, p.pos[0] < 0 ? -1 : 1, i, breezeRnd() * Math.PI * 2);
  });

  // loose fruit
  const fruit: Array<{ name: 'raspberry' | 'cherry'; pos: [number, number, number]; z: number; s: number; phase: number; spin: number }> = [
    { name: 'raspberry', pos: [-0.05, 2.12, 0.25], z: 0.5, s: 0.6, phase: 0.6, spin: 0.35 },
    { name: 'raspberry', pos: [1.72, 0.5, 0.45], z: -0.4, s: 0.78, phase: 1.8, spin: -0.3 },
    // floats in the first L's counter (see the counter fits below); a cherry's stem would leave its fruit tiny there
    { name: 'raspberry', pos: [-1.98, 0.04, 0.35], z: 0.2, s: 0.3, phase: 2.7, spin: 0.3 },
    { name: 'raspberry', pos: [1.5, -0.6, 1.1], z: 0.3, s: 0.74, phase: 4.8, spin: 0.45 },
  ];
  fruit.forEach((b) => {
    addFloater(model(b.name), {
      pos: b.pos,
      rot: [0.35, 0, b.z],
      scale: b.s,
      bob: 0.08,
      speed: 1.1,
      phase: b.phase,
      sway: 0.12,
      depth: 0.16,
      spin: b.spin,
    });
  });
  const counterBerry = floaters.find((f) => f.baseX === -1.98)!;

  // one more petal, across the stem of the first L: it floats, answers the pointer and leaves on the
  // breeze like the rest, only its place is read off the letter (placeStemPetal)
  const stemPetal = petalKit.build(true);
  addFloater(stemPetal, { pos: [-2, -0.5, 2.2], rot: [0.75, 0.6, 2.2], bob: 0.05, speed: 1.2, phase: 1.7, sway: 0.16, depth: 0.2 });
  const stemFloater = floaters[floaters.length - 1];
  stemFloater.outer.visible = false;
  letDrift(0.3, -1, 7, 2.6);
  const stemDrifter = drifters[drifters.length - 1];

  /* ---------------- keeping clear of each other ----------------
     Every piece bobs, turns and leans by itself, so no arrangement stays clear for long. Each is
     also a cloud of small balls (clearance.ts); a frame's poses are laid out first, then whatever
     touches is moved aside, petals before fruit, and never the cake or the letters. */
  const CLEARANCE = 0.06;
  const solidOf = new Map<Floater, Solid>();
  const letterSolids: Solid[] = [];
  let cakeSolid: Solid | null = null;
  /** The object's surface as points no farther apart than `step`: a letter's long flat sides have no vertices of their own. */
  const pointsOf = (object: THREE.Object3D, step: number) => {
    const points: THREE.Vector3[] = [];
    object.updateWorldMatrix(true, true);
    const toLocal = object.matrixWorld.clone().invert();
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const own = toLocal.clone().multiply(mesh.matrixWorld);
      const position = mesh.geometry.attributes.position;
      const index = mesh.geometry.index;
      const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < (index ?? position).count; i += 3) {
        corner.forEach((c, k) => c.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(own));
        const [a, b, c] = corner;
        const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step));
        for (let u = 0; u <= n; u++)
          for (let v = 0; v <= n - u; v++)
            points.push(new THREE.Vector3().addScaledVector(a, u / n).addScaledVector(b, v / n).addScaledVector(c, (n - u - v) / n));
      }
    });
    return points;
  };
  const addSolid = (object: THREE.Object3D, cell: number, give: number) => {
    return solid(ballsFrom(pointsOf(object, cell), cell), give);
  };
  const buildSolids = async () => {
    const petal = new Set(drifters.map((d) => d.floater));
    for (const f of floaters) {
      await breathe();
      if (disposed) return;
      const held = f === gapFloater || f === counterBerry;
      solidOf.set(f, addSolid(f.outer.children[0], petal.has(f) ? 0.09 : 0.1, petal.has(f) ? 1 : held ? 0 : 0.12));
    }
    await breathe();
    if (!disposed) cakeSolid = addSolid(cakeModel, 0.045, 0);
  };
  const toStage = new THREE.Matrix4();
  const keepClear = (dt: number, passes?: number) => {
    if (!cakeSolid) return;
    stage.updateWorldMatrix(true, true);
    toStage.copy(stage.matrixWorld).invert();
    cakeSolid.matrix.multiplyMatrices(toStage, cakeModel.matrixWorld);
    place(cakeSolid);
    letterSolids.forEach((s, i) => {
      const letter = word!.letters[i];
      letter.updateMatrixWorld();
      s.matrix.multiplyMatrices(toStage, letter.matrixWorld);
      place(s);
    });
    const present = [cakeSolid, ...(wordGroup.visible ? letterSolids : [])];
    solidOf.forEach((s, f) => {
      if (!f.outer.visible) return;
      s.matrix.multiplyMatrices(toStage, f.outer.children[0].matrixWorld);
      place(s);
      present.push(s);
    });
    separate(present, CLEARANCE, dt, passes);
    // shown a beat behind the solver, which feels every ball it slides over
    const ease = dt ? 1 - Math.exp(-32 * dt) : 1;
    solidOf.forEach((s, f) => f.outer.position.add(f.aside.lerp(s.offset, ease)));
  };

  /* ---------------- camera fit & resize ---------------- */
  const finePointer = window.matchMedia('(pointer: fine)');
  let width = 1;
  let height = 1;
  const FIT_HALF_W = 2.34;
  const FIT_HALF_H = 2.28;
  const LOOK_Y = 0.62;
  const V_FOV = THREE.MathUtils.degToRad(28);

  let frameLeft = 0;
  let frameW = 1;

  /* ---------------- the page layer ----------------
     A fixed, click-through canvas over the page. Petals that have left the hero are rendered by
     the same renderer, from the same camera and under the same lights, then copied here, so one
     crossing the hero's edge does not change. */
  const PETAL_LAYER = 1;
  const page = document.createElement('canvas');
  const pageCtx = reducedMotion ? null : page.getContext('2d');
  let pageDrawn = false;
  if (pageCtx) {
    page.className = 'petal-drift';
    page.setAttribute('aria-hidden', 'true');
    document.body.appendChild(page);
    [hemi, key, rim, fill].forEach((light) => light.layers.enable(PETAL_LAYER));
  }

  const setHeroView = () => {
    if (frameLeft > 0) camera.setViewOffset(frameW, height, -frameLeft, 0, width, height);
    else camera.clearViewOffset();
  };

  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    // Zooming in, by browser or by pinch, asks for more pixels per CSS pixel: follow it, or the
    // canvas is stretched and goes soft. Bounded by total pixels (about a 4K screen); phones stay at 2.
    const wanted = (window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1);
    const most = finePointer.matches ? Math.max(2, Math.sqrt(8.3e6 / (width * height))) : 2;
    renderer.setPixelRatio(Math.min(wanted, most));
    renderer.setSize(width, height, false);
    // The canvas spans the whole hero so the wordmark can live in the scene, but the pastry is
    // framed in the part right of --hx-frame-left: the camera is fitted to that frame and the
    // view is extended leftwards over the rest of the canvas.
    const framePct = parseFloat(getComputedStyle(host).getPropertyValue('--hx-frame-left')) || 0;
    frameLeft = (width * framePct) / 100;
    frameW = Math.max(1, width - frameLeft);
    const aspect = frameW / height;
    camera.aspect = aspect;
    const visibleH = Math.max(FIT_HALF_H * 2, (FIT_HALF_W * 2) / aspect);
    const dist = visibleH / 2 / Math.tan(V_FOV / 2);
    camera.position.set(0, LOOK_Y + 1.45, dist);
    camera.lookAt(0, LOOK_Y, 0);
    setHeroView();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (pageCtx) {
      page.width = Math.round(page.clientWidth * renderer.getPixelRatio());
      page.height = Math.round(page.clientHeight * renderer.getPixelRatio());
    }
    if (word) drawWord();
    if (!running) renderFrameStatic();
  };

  /* ---------------- the wordmark, set in the scene ----------------
     Solid letters: Instrument Serif's own outlines (scripts/build-wordmark-glyphs.mjs), extruded
     and bevelled, standing just in front of the cake. Each letter is placed every frame on its
     character in the page's text, so kerning, size and GSAP motion stay the page's own; fruit
     floating nearer the camera passes in front of the letters, and the letters shade the cake. */
  const WORD_ANCHOR = new THREE.Vector3(0.1, -0.45, 1.78);
  const WORD_DEPTH = 0.09; // in em
  const glyphFont = new Font(wordmarkGlyphs as unknown as ConstructorParameters<typeof Font>[0]);
  const glyphGeometries = new Map<string, THREE.BufferGeometry>();
  const glyphGeometry = (ch: string) => {
    let geo = glyphGeometries.get(ch);
    if (!geo) {
      geo = new THREE.ExtrudeGeometry(glyphFont.generateShapes(ch, 1), {
        depth: WORD_DEPTH,
        curveSegments: 14,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.006,
        bevelSegments: 4,
      });
      // the front face lies on the letter's plane; the body runs back, away from the camera
      geo.translate(0, 0, -WORD_DEPTH - 0.012);
      geo.computeVertexNormals();
      glyphGeometries.set(ch, geo);
    }
    return geo;
  };
  const wordMat = new THREE.MeshPhysicalMaterial({
    color: 0x4e3d48,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xc79aae),
  });
  const wordGroup = new THREE.Group();
  wordGroup.visible = false;
  scene.add(wordGroup);
  let word: { el: HTMLElement; text: Text; letters: THREE.Mesh[]; ascent: number; boxEm: number; range: Range } | null = null;
  const tmpV = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const driftAt = new THREE.Vector3();
  const petalMiddle = new THREE.Vector3();

  const drawWord = () => {
    if (!word) return;
    // where the baseline sits inside each character's box: the font's ascent at this size
    const style = getComputedStyle(word.el);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    word.ascent = ctx.measureText(word.text.data).fontBoundingBoxAscent;
  };

  const pointAtDepth = (x: number, y: number, depth: number, out: THREE.Vector3) => {
    tmpDir.set((x / width) * 2 - 1, -(y / height) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    return out.copy(camera.position).addScaledVector(tmpDir, depth / tmpDir.dot(forward));
  };

  /* ---------------- the raspberries in the L's counters ----------------
     The letters follow the page's layout and motion, so a fixed 3D spot cannot stay clear of
     them. The free space right of an L's stem, above its foot and left of the next letter is
     measured from the glyph outlines once, in em, and a raspberry is held in it every frame:
     sized so its bounding sphere, its bob and a margin clear both letters, and in front of them. */
  const GAP_MARGIN = 0.05; // em, also covers the extruded sides perspective reveals
  const GAP_BOB = 0.035; // em, the vertical float inside the counter
  const glyphPolys = new Map<string, THREE.Vector2[][]>();
  const crossings = (ch: string, y: number) => {
    let polys = glyphPolys.get(ch);
    if (!polys) {
      polys = glyphFont.generateShapes(ch, 1).flatMap((sh) => [sh.getPoints(24), ...sh.holes.map((h) => h.getPoints(24))]);
      glyphPolys.set(ch, polys);
    }
    const xs: number[] = [];
    for (const pts of polys)
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
    return xs;
  };
  /** The largest circle (plus bob and margin) that fits between glyph `l` and glyph `r` set `offset` em to its right. */
  const solveGap = (l: string, r: string, offset: number) => {
    for (let R = 0.18; R >= 0.06; R -= 0.005) {
      let best: { cx: number; cy: number; R: number } | null = null;
      for (let cy = 0.2; cy <= 0.62; cy += 0.01) {
        let lo = -Infinity;
        let hi = Infinity;
        let ok = true;
        for (let y = cy - R - GAP_BOB; y <= cy + R + GAP_BOB; y += 0.008) {
          const lx = crossings(l, y);
          // stay inside the L's height: above it the raspberry would drift over the I
          if (!lx.length) {
            ok = false;
            break;
          }
          lo = Math.max(lo, ...lx);
          const rx = crossings(r, y);
          if (rx.length) hi = Math.min(hi, Math.min(...rx) + offset);
        }
        if (!ok || hi - lo < 2 * (R + GAP_MARGIN)) continue;
        if (!best || Math.abs(cy - 0.42) < Math.abs(best.cy - 0.42)) best = { cx: (lo + hi) / 2, cy, R };
      }
      if (best) return best;
    }
    return null;
  };
  // each counter piece: which L it floats in, its bounding radius in its own units, its bob phase
  type CounterFit = { floater: Floater; nth: number; radius: number; phase: number; speed: number };
  const counterFits: CounterFit[] = [
    // a raspberry fills about 0.3 of the radius-0.5 sphere its model is fitted to (its box's corners are empty)
    { floater: gapFloater, nth: 2, radius: 0.31, phase: 2.3, speed: 1.15 },
    { floater: counterBerry, nth: 1, radius: 0.31, phase: 2.7, speed: 1.1 },
  ];
  const gaps: Array<CounterFit & { index: number; cx: number; cy: number; R: number }> = [];
  const gapWorld = new THREE.Vector3();

  const placeGapPiece = (
    gap: (typeof gaps)[number],
    rect: DOMRect,
    hostBox: DOMRect,
    emPx: number,
    baselinePx: number,
    depth: number,
  ) => {
    const gapFloater = gap.floater;
    const e = gapFloater.enter;
    const t = reducedMotion ? 0 : performance.now() / 1000;
    const bob = Math.sin(t * gap.speed + gap.phase) * GAP_BOB;
    const front = depth - 0.45; // just in front of the letters' faces
    const d = front - e.z; // the entrance starts deeper (e.z < 0) and glides forward along the ray
    pointAtDepth(rect.left - hostBox.left + gap.cx * emPx, baselinePx - (gap.cy + bob) * emPx, d, gapWorld);
    const outer = gapFloater.outer;
    outer.parent!.updateWorldMatrix(true, false);
    outer.position.copy(outer.parent!.worldToLocal(gapWorld));
    // world size fixed by the fit at its resting depth; farther away during the entrance, it only shrinks
    const worldR = gap.R * emPx * ((2 * front * Math.tan(V_FOV / 2)) / height);
    outer.children[0].scale.setScalar(worldR / gap.radius);
  };

  /* The petal across the stem of the first L rests nearer the camera than the letter's face, by
     more than it can reach while it turns, so it passes in front of the type and never through it. */
  stemPetal.geometry.computeBoundingSphere();
  const stemPetalBall = stemPetal.geometry.boundingSphere!;
  const STEM_PETAL_EM = 0.24; // petal length as a share of the type size
  const placeStemPetal = () => {
    stemFloater.outer.visible = !!word;
    if (!word) return;
    word.range.setStart(word.text, 0);
    word.range.setEnd(word.text, 1);
    const r = word.range.getBoundingClientRect();
    const hostBox = host.getBoundingClientRect();
    const fontPx = parseFloat(getComputedStyle(word.el).fontSize);
    const scaleK = r.height / (word.boxEm * fontPx);
    const em = fontPx * scaleK;
    camera.getWorldDirection(forward);
    const depth = tmpV.copy(WORD_ANCHOR).sub(camera.position).dot(forward);
    const size = em * STEM_PETAL_EM * ((2 * depth * Math.tan(V_FOV / 2)) / height); // world units
    const scale = size / (stemPetalBall.radius * 2);
    stemPetal.scale.setScalar(scale);
    stemDrifter.size = scale;
    pointAtDepth(r.left - hostBox.left + r.width * 0.36, r.top - hostBox.top + (word.ascent - 0.3 * fontPx) * scaleK, depth - size * 0.75 - 0.12, driftAt);
    stage.updateWorldMatrix(true, false);
    stage.worldToLocal(driftAt);
    // it is held by its middle, not the claw it grew from
    petalMiddle.copy(stemPetalBall.center).multiplyScalar(scale).applyEuler(stemFloater.outer.rotation);
    driftAt.sub(petalMiddle);
    stemFloater.baseX = driftAt.x;
    stemFloater.baseY = driftAt.y;
    stemFloater.baseZ = driftAt.z;
  };

  const placeWord = () => {
    if (!word) return;
    const opacity = parseFloat(getComputedStyle(word.el).opacity);
    const hostBox = host.getBoundingClientRect();
    const fontPx = parseFloat(getComputedStyle(word.el).fontSize);
    wordGroup.visible = opacity > 0.01 && fontPx > 0;
    if (!wordGroup.visible) return;
    wordMat.transparent = opacity < 0.999;
    wordMat.opacity = opacity;
    camera.getWorldDirection(forward);
    const depth = tmpV.copy(WORD_ANCHOR).sub(camera.position).dot(forward);
    const perPx = (2 * depth * Math.tan(V_FOV / 2)) / height;
    word.letters.forEach((letter, i) => {
      word!.range.setStart(word!.text, i);
      word!.range.setEnd(word!.text, i + 1);
      const r = word!.range.getBoundingClientRect();
      // GSAP scales the word: the character box grows with it, so the em follows the box height
      const scaleK = r.height / (word!.boxEm * fontPx);
      pointAtDepth(r.left - hostBox.left, r.top - hostBox.top + word!.ascent * scaleK, depth, letter.position);
      letter.quaternion.copy(camera.quaternion);
      letter.scale.setScalar(fontPx * scaleK * perPx);
      for (const gap of gaps)
        if (i === gap.index) placeGapPiece(gap, r, hostBox, fontPx * scaleK, r.top - hostBox.top + word!.ascent * scaleK, depth);
    });
  };

  const drawHero = () => {
    renderer.render(scene, camera);
  };

  const renderFrameStatic = () => {
    if (!primed) return;
    placeStemPetal();
    for (const f of floaters) f.outer.position.set(f.baseX, f.baseY, f.baseZ);
    placeWord();
    keepClear(0, 40);
    drawHero();
  };

  /* ---------------- motion state ---------------- */
  let running = false;
  let visible = true;
  let scrollP = 0;
  let px = 0;
  let py = 0;
  const timer = new THREE.Timer();
  const BASE_RY = -0.06;

  /* ---------------- petals on the breeze ----------------
     Scroll never places a petal. It pulls on a spring, each petal with its own lag, and stirs the
     petal's own clock; the path is slow, unrelated waves read off that clock. The resting pose
     blends out as a petal lets go and back in on return, so the hero is unchanged at the top. The way
     home has its own pace, however fast the page went: still tumbling, a petal winds in round its
     place and settles, as it would out of a real breeze. */
  const SETTLE = 3.4; // seconds between rest and the open air, either way
  let breeze = 0;
  const { smoothstep, lerp, euclideanModulo, clamp } = THREE.MathUtils;

  /* A petal on the breeze shies from a reaching pointer: pushed a little way off, spun, and
     eased back onto its own path. Fine pointers only, so a tap never chases it. */
  const cursor = { x: 0, y: 0, active: false };
  const onCursor = (e: PointerEvent) => {
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.active = finePointer.matches && e.pointerType === 'mouse';
  };
  const onCursorGone = () => {
    cursor.active = false;
  };
  window.addEventListener('pointermove', onCursor, { passive: true });
  document.addEventListener('pointerleave', onCursorGone);
  const SHY_REACH = 150; // px
  const SHY_PUSH = 2400; // px/s² at a touch
  const SHY_HOME = 7; // spring back
  const shy = (d: Drifter, x: number, y: number, dt: number) => {
    if (cursor.active) {
      const dx = x + d.ox - cursor.x;
      const dy = y + d.oy - cursor.y;
      const dist = Math.hypot(dx, dy);
      if (dist < SHY_REACH) {
        const f = (1 - dist / SHY_REACH) ** 2;
        const n = Math.max(dist, 1);
        d.ovx += (dx / n) * f * SHY_PUSH * dt;
        d.ovy += (dy / n) * f * SHY_PUSH * dt;
        // it whirls the way it is shoved
        d.whirlV += Math.sign(dx || 1) * f * 26 * dt;
      }
    }
    d.ovx += (-SHY_HOME * SHY_HOME * d.ox - 1.6 * SHY_HOME * d.ovx) * dt * 0.25;
    d.ovy += (-SHY_HOME * SHY_HOME * d.oy - 1.6 * SHY_HOME * d.ovy) * dt * 0.25;
    d.ox += d.ovx * dt;
    d.oy += d.ovy * dt;
    d.whirlV += (-9 * d.whirl - 3 * d.whirlV) * dt;
    d.whirl += d.whirlV * dt;
  };

  /* What a passing petal must not fly through: the word and the cake, as one box on the screen and
     the depths of its near and far faces. */
  const setPiece = { left: 0, right: 0, top: 0, bottom: 0, near: 0, word: 0 };
  const cakeBox = new THREE.Box3();
  const measureSetPiece = (hostTop: number) => {
    Object.assign(setPiece, { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, near: Infinity, word: 0 });
    if (cakeBox.isEmpty() && cakeModel.children.length) {
      const [model] = cakeModel.children;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) cakeBox.union(mesh.geometry.boundingBox!);
      });
    }
    if (!cakeBox.isEmpty()) {
      cakeModel.updateWorldMatrix(true, false);
      for (let i = 0; i < 8; i++) {
        driftAt.set(i & 1 ? cakeBox.max.x : cakeBox.min.x, i & 2 ? cakeBox.max.y : cakeBox.min.y, i & 4 ? cakeBox.max.z : cakeBox.min.z).applyMatrix4(cakeModel.matrixWorld);
        setPiece.near = Math.min(setPiece.near, tmpV.copy(driftAt).sub(camera.position).dot(forward));
        driftAt.project(camera);
        const x = ((driftAt.x + 1) / 2) * width;
        const y = ((1 - driftAt.y) / 2) * height + hostTop;
        setPiece.left = Math.min(setPiece.left, x);
        setPiece.right = Math.max(setPiece.right, x);
        setPiece.top = Math.min(setPiece.top, y);
        setPiece.bottom = Math.max(setPiece.bottom, y);
      }
    }
    if (word && wordGroup.visible) {
      const r = word.el.getBoundingClientRect();
      const left = host.getBoundingClientRect().left;
      setPiece.left = Math.min(setPiece.left, r.left - left);
      setPiece.right = Math.max(setPiece.right, r.right - left);
      setPiece.top = Math.min(setPiece.top, r.top);
      setPiece.bottom = Math.max(setPiece.bottom, r.bottom);
      setPiece.word = tmpV.copy(WORD_ANCHOR).sub(camera.position).dot(forward);
      setPiece.near = Math.min(setPiece.near, setPiece.word);
    }
  };
  /** Whether a screen point is within `pad` pixels of the word and the cake. */
  const nearSetPiece = (x: number, y: number, pad: number) =>
    x > setPiece.left - pad && x < setPiece.right + pad && y > setPiece.top - pad && y < setPiece.bottom + pad;

  const driftPetals = (t: number, dt: number) => {
    const hostTop = host.getBoundingClientRect().top;
    // once the hero has gone the camera stops following it, or petals would be seen edge-on
    const viewY = Math.min(-hostTop, height);
    const pageW = page.clientWidth;
    const pageH = page.clientHeight;
    const gust = 0.24 + 0.1 * Math.sin(t * 0.23) + 0.06 * Math.sin(t * 0.61 + 2);
    camera.getWorldDirection(forward);
    stage.updateWorldMatrix(true, false);
    measureSetPiece(hostTop);

    for (const d of drifters) {
      d.v += (d.inertia * d.inertia * (breeze - d.s) - 2 * d.inertia * d.v) * dt;
      d.s += d.v * dt;
      d.u += (gust + Math.min(Math.abs(d.v), 2) * 0.2) * dt;
      const goal = clamp((d.s - d.release) / 0.55, 0, 1);
      d.loose = clamp(goal, d.loose - dt / SETTLE, d.loose + dt / SETTLE);
      const w = smoothstep(d.loose, 0, 1);
      const settling = 4 * w * (1 - w);
      d.u += settling * 0.9 * dt;
      const tumble = smoothstep(w, 0, 0.5);
      d.out = false;
      if (w === 0) continue;

      const { u, phase } = d;
      const { position, rotation } = d.floater.outer;
      const swing = u * 0.9 + phase;

      // the resting pose, as a place on the screen
      stage.localToWorld(driftAt.copy(position));
      const restDepth = tmpV.copy(driftAt).sub(camera.position).dot(forward);
      driftAt.project(camera);
      const restX = ((driftAt.x + 1) / 2) * width;
      const restY = ((1 - driftAt.y) / 2) * height + hostTop;

      // the open air: mostly down the page's margins, now and then carried across
      const lane = 0.5 + d.side * 0.46 * Math.tanh(4 * Math.cos(Math.max(0, d.s - 0.6) * d.crossing));
      const airX = lane + 0.045 * Math.sin(swing) + 0.025 * Math.sin(u * 0.53 + phase * 2.3);
      // falling more slowly than the page passes; it re-enters from below, out of sight. A petal
      // hangs a little higher at each end of its swing
      const fall = euclideanModulo(d.y - d.rise * d.s + 0.3, 2.2) - 0.3;
      const airY = fall + 0.035 * Math.sin(u * 0.41 + phase) + 0.016 * Math.cos(swing * 2);
      // stays near while the hero is in view, then finds its own distance
      const away = d.z + 0.9 * Math.sin(u * 0.31 + phase);
      const airDepth = camera.position.z - lerp(1.9, away, smoothstep(d.s, 1, 1.75));

      let depth = lerp(restDepth, airDepth, smoothstep(w, 0, 0.6));
      // the straight way home, wound into a spiral that tightens as it closes, with a flutter on top
      const wind = d.side * 2.3 * (1 - w);
      const wayX = (airX * pageW - restX) * w;
      const wayY = (airY * pageH - restY) * w;
      const flutter = settling * Math.min(pageW, pageH) * 0.05;
      let x = restX + wayX * Math.cos(wind) - wayY * Math.sin(wind) + flutter * Math.sin(u * 2.3 + phase);
      let y = restY + wayX * Math.sin(wind) + wayY * Math.cos(wind) + flutter * 0.5 * Math.cos(u * 4.6 + phase);
      shy(d, x, y, dt);
      x += d.ox * w;
      y += d.oy * w;

      // past the word and the cake it keeps to the viewer's side of them, or behind the letters if
      // that is where it rests, and changes depth only in the open
      const px1 = (height / (2 * depth * Math.tan(V_FOV / 2))) * d.size;
      const near = nearSetPiece(x, y, px1 + 170);
      d.held += ((near ? 1 : 0) - d.held) * (1 - Math.exp(-(near ? 16 : 5) * dt));
      const behind = setPiece.word > 0 && restDepth > setPiece.word && nearSetPiece(restX, restY, 0);
      const kept = behind ? Math.max(depth, setPiece.word + 0.2 + d.size * 0.6) : Math.min(depth, setPiece.near - 0.16 - d.size * 0.75);
      depth = lerp(depth, kept, d.held * smoothstep(w, 0, 0.04));

      // leaning into each swing, rolling over slowly
      rotation.x += tumble * (0.75 * Math.sin(u * 0.67 + phase) + 0.3 * Math.sin(u * 1.43 + phase * 1.9));
      rotation.y += tumble * (0.7 * Math.sin(u * 0.37 + phase * 0.7) + d.s * 0.55 * d.side) + d.side * Math.PI * 2 * w;
      rotation.z += tumble * 0.55 * Math.cos(swing) + w * d.whirl - d.side * Math.PI * 2 * w;
      rotation.x += w * 0.5 * d.whirl;

      stage.worldToLocal(pointAtDepth(x, y + viewY, depth, driftAt));
      // in the air it turns about its middle, not its claw
      petalMiddle.set(0, 0, d.size / 2).applyEuler(rotation);
      position.copy(driftAt).addScaledVector(petalMiddle, -w);

      const reach = (d.size * height) / (2 * depth * Math.tan(V_FOV / 2));
      const onPage = y > -reach && y < pageH + reach;
      d.out = onPage && (y - hostTop < reach || y - hostTop > height - reach);
    }
    for (const d of drifters) {
      d.floater.outer.children[0].layers.set(d.out ? PETAL_LAYER : 0);
    }
    return viewY;
  };

  const renderPage = (viewY: number) => {
    if (!pageCtx) return;
    const any = drifters.some((d) => d.out);
    if (!any && !pageDrawn) return;
    pageCtx.clearRect(0, 0, page.width, page.height);
    pageDrawn = any;
    if (!any) return;

    camera.layers.set(PETAL_LAYER);
    renderer.shadowMap.autoUpdate = false;
    // in bands of the hero canvas's height, which on phones is shorter than the screen
    for (let top = 0; top < page.clientHeight; top += height) {
      camera.setViewOffset(frameW, height, -frameLeft, viewY + top, width, height);
      renderer.render(scene, camera);
      pageCtx.drawImage(canvas, 0, Math.round(top * renderer.getPixelRatio()));
    }
    renderer.shadowMap.autoUpdate = true;
    camera.layers.set(0);
    setHeroView();
    camera.updateProjectionMatrix();
    renderer.clear();
  };

  const renderFrame = () => {
    timer.update();
    if (!primed) return;
    const t = timer.getElapsed();

    // the pointer parallax eases in as the entrance settles, so nothing jumps when it takes over
    const ppx = px * motion.parallax;
    const ppy = py * motion.parallax;
    root.rotation.y = BASE_RY + ppx * 0.17 + Math.sin(t * 0.28) * 0.022;
    root.rotation.x = ppy * 0.11;
    root.position.y = -scrollP * 0.28;
    table.rotation.y = BASE_RY;
    table.position.y = root.position.y;

    if (visible) placeStemPetal();
    for (const f of floaters) {
      const e = f.enter;
      f.outer.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * f.bob + e.y;
      f.outer.position.x = f.baseX + Math.sin(t * 0.3 + f.phase * 1.7) * 0.045 + ppx * f.depth + e.x;
      f.outer.position.z = f.baseZ + e.z;
      f.outer.rotation.z = f.baseRZ + Math.sin(t * f.speed * 0.72 + f.phase) * f.sway + e.rz;
      f.outer.rotation.y = f.baseRY + t * f.spin + Math.sin(t * 0.34 + f.phase * 0.6) * 0.1 + ppx * 0.16 + e.ry;
      f.outer.rotation.x = f.baseRX + Math.sin(t * 0.43 + f.phase) * 0.055 + ppy * 0.07 + e.rx;
      f.outer.scale.setScalar(e.s);
    }

    const dt = Math.min(timer.getDelta(), 0.05);
    if (visible) placeWord();
    const viewY = driftPetals(t, dt);
    if (visible) keepClear(dt);
    renderPage(viewY);
    if (visible) drawHero();
  };

  const start = () => {
    if (reducedMotion) {
      renderFrameStatic();
      return;
    }
    if (!running) {
      running = true;
      timer.update();
    }
    visible = true;
    renderer.setAnimationLoop(renderFrame);
  };

  const stop = () => {
    visible = false;
  };

  const renderOnce = () => {
    renderFrameStatic();
  };

  /**
   * The cinematic arrival. Everything starts deeper in the scene, smaller and off its mark, and
   * glides toward the viewer on its own curved path (x, y and z on different eases, so the path
   * bends), turning a little as it comes and decelerating into its exact resting pose; only the
   * entrance offsets are tweened, so the final composition is untouched. The cake lands first
   * and heaviest; the floaters follow in an order and pace of their own.
   */
  const intro = () => {
    const tl = gsap.timeline();
    if (reducedMotion) return tl;
    const rnd = mulberry32(2021);

    // a slow dolly of the whole set, not a zoom
    gsap.set(stage.position, { z: -1.6, y: -0.16 });
    gsap.set(stage.rotation, { y: 0.16 });
    tl.to(stage.position, { z: 0, duration: 3.6, ease: 'power2.out' }, 0)
      .to(stage.position, { y: 0, duration: 2.6, ease: 'power2.out' }, 0)
      .to(stage.rotation, { y: 0, duration: 3.4, ease: 'power3.out' }, 0);

    // the cake: the main arrival, from deep and low, turning a quarter-step into place
    const cakeRest = { y: cake.position.y, z: cake.position.z, ry: cake.rotation.y };
    gsap.set(cake.position, { z: cakeRest.z - 4.2, y: cakeRest.y - 0.5 });
    gsap.set(cake.rotation, { y: cakeRest.ry - 0.55 });
    gsap.set(cake.scale, { x: CAKE_SCALE * 0.74, y: CAKE_SCALE * 0.74, z: CAKE_SCALE * 0.74 });
    tl.to(cake.position, { z: cakeRest.z, duration: 2.9, ease: 'power3.out' }, 0.05)
      .to(cake.position, { y: cakeRest.y, duration: 2.5, ease: 'power2.out' }, 0.05)
      .to(cake.rotation, { y: cakeRest.ry, duration: 3.2, ease: 'power3.out' }, 0.05)
      .to(cake.scale, { x: CAKE_SCALE, y: CAKE_SCALE, z: CAKE_SCALE, duration: 2.8, ease: 'power3.out' }, 0.05);

    // the table waits for the cake: its shadows come in as the cake settles
    tl.from(floorMat, { opacity: 0, duration: 1.4, ease: 'sine.out' }, 1.5);

    // floaters: farther back and pushed outward from where they rest, each on its own beat
    floaters.forEach((f, i) => {
      const out = Math.hypot(f.baseX, f.baseY) || 1;
      const push = 0.45 + rnd() * 0.4;
      const e = f.enter;
      e.x = (f.baseX / out) * push + (rnd() - 0.5) * 0.3;
      e.y = (f.baseY / out) * push * 0.7 - 0.25 - rnd() * 0.25;
      e.z = -(3.4 + rnd() * 2.2);
      e.rx = (rnd() - 0.5) * 0.7;
      e.ry = (rnd() - 0.5) * 0.9;
      e.rz = (rnd() - 0.5) * 0.5;
      e.s = 0.45 + rnd() * 0.2;
      // nearer pieces (larger baseZ) arrive later, the way a camera pass reveals depth
      const at = 0.3 + i * 0.08 + Math.max(0, f.baseZ) * 0.14 + rnd() * 0.2;
      const dur = 2.3 + rnd() * 0.8;
      tl.to(e, { z: 0, s: 1, duration: dur, ease: 'power3.out' }, at)
        .to(e, { x: 0, duration: dur * 0.9, ease: 'power3.out' }, at)
        .to(e, { y: 0, duration: dur * 1.05, ease: 'power2.out' }, at)
        .to(e, { rx: 0, ry: 0, rz: 0, duration: dur * 1.1, ease: 'power3.out' }, at);
    });

    // the petal on the L comes in from the viewer's side: from behind, it would pass through the letter
    stemFloater.enter.z = 0.9;

    // hand the scene to the pointer once the last piece is nearly home
    motion.parallax = 0;
    tl.to(motion, { parallax: 1, duration: 1.4, ease: 'sine.inOut' }, '-=1.6');
    return tl;
  };

  resize();

  // a pinch zoom does not resize the window; redraw once it settles, not on every step of it
  let pinch = window.visualViewport?.scale ?? 1;
  let pinchTimer = 0;
  const onPinch = () => {
    const scale = window.visualViewport!.scale;
    if (scale === pinch) return;
    pinch = scale;
    window.clearTimeout(pinchTimer);
    pinchTimer = window.setTimeout(resize, 160);
  };
  window.visualViewport?.addEventListener('resize', onPinch);

  const attachWord = (element: HTMLElement) => {
    // measured at rest: on a page opened part-way down, the scroll has already moved and scaled it
    const moved = element.style.transform;
    element.style.transform = 'none';
    const hostBox = host.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const text = element.firstChild;
    element.style.transform = moved;
    // the word must lie on the canvas, or part of it would vanish
    if (!(text instanceof Text) || box.left < hostBox.left - 1 || box.right > hostBox.right + 1 || box.bottom > hostBox.bottom + 1) return false;
    const chars = [...text.data];
    if (!chars.every((c) => c in wordmarkGlyphs.glyphs)) return false;
    const letters = chars.map((c) => {
      const m = new THREE.Mesh(glyphGeometry(c), wordMat);
      m.castShadow = true;
      m.receiveShadow = true;
      wordGroup.add(m);
      return m;
    });
    word = { el: element, text, letters, ascent: 0, boxEm: 1, range: document.createRange() };
    letters.forEach((m) => letterSolids.push(solid(ballsFrom(pointsOf(m, 0.07), 0.07), 0)));
    drawWord();
    element.style.transform = 'none';
    // a character box's height at scale 1, in em, so GSAP's scale can be read off the box
    word.range.setStart(text, 0);
    word.range.setEnd(text, 1);
    word.boxEm = word.range.getBoundingClientRect().height / parseFloat(getComputedStyle(element).fontSize);
    // each piece's L and the letter after it: their spacing in em comes from the page's own layout
    const fontPx = parseFloat(getComputedStyle(element).fontSize);
    const leftOf = (i: number) => {
      word!.range.setStart(text, i);
      word!.range.setEnd(text, i + 1);
      return word!.range.getBoundingClientRect().left;
    };
    gaps.length = 0;
    for (const c of counterFits) {
      const li = chars.reduce<number[]>((acc, ch, i) => (ch === 'L' ? [...acc, i] : acc), [])[c.nth - 1];
      if (li === undefined || !chars[li + 1]) continue;
      const fit = solveGap(chars[li], chars[li + 1], (leftOf(li + 1) - leftOf(li)) / fontPx);
      if (fit) gaps.push({ ...c, index: li, ...fit });
    }
    element.style.transform = moved;
    placeWord();
    if (!running) renderFrameStatic();
    return true;
  };

  /** Loads, compiles and measures everything in small pieces, then draws the first frame. */
  const prime = async () => {
    // StrictMode throws its first scene away at once: spend nothing on that one
    await Promise.resolve();
    if (disposed) return false;
    const parts: Promise<unknown>[] = [food.paint(), lit, document.fonts.ready, ...sources.values()];
    const steps = parts.length + 2;
    let done = 0;
    const step = () => {
      if (!disposed) onProgress(++done / steps);
    };
    parts.forEach((part) => part.then(step, step));
    await Promise.allSettled([...parts, ...loading]);
    if (disposed) return false;
    wordMat.transparent = true; // the word fades in, so that is the variant to have ready
    await renderer.compileAsync(scene, camera);
    step();
    await buildSolids();
    if (disposed) return false;
    primed = true;
    renderFrameStatic();
    step();
    return true;
  };

  return {
    ready: prime().catch(() => false),
    intro,
    attachWord,
    setScroll: (p) => {
      scrollP = p;
    },
    setBreeze: (screens) => {
      breeze = screens;
    },
    setPointer: (x, y) => {
      px = x;
      py = y;
    },
    resize,
    renderOnce,
    start,
    stop,
    dispose: () => {
      renderer.setAnimationLoop(null);
      page.remove();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh || (obj as THREE.LineSegments).isLineSegments) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      petalKit.dispose();
      food.dispose();
      disposed = true;
      envTexture?.dispose();
      hdrTexture?.dispose();
      poolTexture.dispose();
      glyphGeometries.forEach((g) => g.dispose());
      window.removeEventListener('pointermove', onCursor);
      window.visualViewport?.removeEventListener('resize', onPinch);
      window.clearTimeout(pinchTimer);
      document.removeEventListener('pointerleave', onCursorGone);
      replaced.forEach((m) => m.dispose());
      Object.values(shades).forEach((m) => m.dispose());
      sources.forEach((source) =>
        source
          .then((root) =>
            root.traverse((o) => {
              const mesh = o as THREE.Mesh;
              if (!mesh.isMesh) return;
              mesh.geometry.dispose();
              const mat = mesh.material as THREE.MeshStandardMaterial;
              [mat.map, mat.normalMap, mat.roughnessMap].forEach((t) => t?.dispose());
            }),
          )
          .catch(() => {}),
      );
      wordMat.dispose();
      renderer.dispose();
      if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
    },
  };
}
