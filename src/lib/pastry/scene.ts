import * as THREE from 'three';
import gsap from 'gsap';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import wordmarkGlyphs from './wordmark-glyphs.json';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createPastryKit } from './materials';
import { buildMacaron, buildPetal, buildPlate, buildRaspberry } from './builders';
import { createDepthOfField } from './dof';
import { mulberry32 } from './shapes';

export type PastryScene = {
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
};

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

  const kit = createPastryKit();
  const scene = new THREE.Scene();
  // The generated softbox studio lights the first frame; a photographed studio (CC0, Poly Haven
  // studio_small_08) replaces it once loaded, for real reflections in the glaze and the shells.
  const envTexture = createStudioEnvironment(renderer);
  scene.environment = envTexture;
  scene.environmentIntensity = 0.92;
  let hdrTexture: THREE.Texture | null = null;
  let disposed = false;
  new HDRLoader()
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
      if (!running) renderFrameStatic();
    })
    .catch(() => {
      // file:// builds cannot fetch: the generated studio stays
    });

  // Sculpted macaron shell and foot (scripts/blender/macaron.py: bubbled Voronoi feet, AO baked
  // in context). They replace the coded shapes in every macaron once loaded.
  let modelGeometries: THREE.BufferGeometry[] = [];
  new GLTFLoader()
    .loadAsync(new URL('models/macaron.glb', document.baseURI).href)
    .then((gltf) => {
      const byName = (n: string) => (gltf.scene.getObjectByName(n) as THREE.Mesh | undefined)?.geometry;
      const shellGeo = byName('Shell');
      const footGeo = byName('Foot');
      if (disposed || !shellGeo || !footGeo) return;
      modelGeometries = [shellGeo, footGeo];
      stage.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if (m.geometry === kit.geometries.shell) m.geometry = shellGeo;
        else if (m.geometry === kit.geometries.foot) m.geometry = footGeo;
      });
      if (!running) renderFrameStatic();
    })
    .catch(() => {
      // offline or file:// builds keep the coded shapes
    });
  // A photogrammetry scan of a real macaron (angela135, "macarons", CC BY 4.0; cut out and
  // decimated by scripts/blender/scan_macaron.py) replaces every coded macaron once loaded. Its
  // photographed surface comes as luminance, tinted with each flavour's shell colour.
  const scanMaterials: THREE.Material[] = [];
  Promise.all([
    new GLTFLoader().loadAsync(new URL('models/macaron_scan.glb', document.baseURI).href),
    new THREE.TextureLoader().loadAsync(new URL('textures/macaron_scan_lum_1k.jpg', document.baseURI).href),
  ])
    .then(([gltf, lum]) => {
      let geometry: THREE.BufferGeometry | undefined;
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !geometry) geometry = (o as THREE.Mesh).geometry;
      });
      if (disposed || !geometry) return lum.dispose();
      lum.colorSpace = THREE.SRGBColorSpace;
      lum.flipY = false; // glTF texture coordinates
      lum.anisotropy = renderer.capabilities.getMaxAnisotropy();
      modelGeometries.push(geometry);
      const m = kit.materials;
      const byFlavour: Record<string, THREE.MeshPhysicalMaterial> = {};
      for (const [flavour, shell] of [
        ['mint', m.shellMint],
        ['blush', m.shellBlush],
        ['ivory', m.shellIvory],
      ] as const) {
        const mat = shell.clone();
        mat.onBeforeCompile = shell.onBeforeCompile;
        mat.customProgramCacheKey = shell.customProgramCacheKey;
        mat.vertexColors = false;
        mat.map = lum;
        // the scan carries its own crust and feet; no drawn bump or flour map on top
        mat.bumpMap = null;
        mat.normalMap = null;
        byFlavour[flavour] = mat;
        scanMaterials.push(mat);
      }
      scanMaterials.push(lum as unknown as THREE.Material);
      stage.traverse((o) => {
        const flavour = o.userData.macaron as string | undefined;
        if (!flavour || !byFlavour[flavour]) return;
        for (const child of o.children) child.visible = false;
        const scan = new THREE.Mesh(geometry, byFlavour[flavour]);
        scan.castShadow = scan.receiveShadow = true;
        o.add(scan);
      });
      if (!running) renderFrameStatic();
    })
    .catch(() => {});
  // A scanned raspberry (cut off Pawel Walasiewicz's "Cupcake with a raspberry", BlenderKit,
  // Royalty Free; scripts/blender/scan_raspberry.py) replaces the coded berries on the cake.
  Promise.all([
    new GLTFLoader().loadAsync(new URL('models/raspberry_scan.glb', document.baseURI).href),
    new THREE.TextureLoader().loadAsync(new URL('textures/raspberry_scan_col.jpg', document.baseURI).href),
    new THREE.TextureLoader().loadAsync(new URL('textures/raspberry_scan_nor.jpg', document.baseURI).href),
  ])
    .then(([gltf, col, nor]) => {
      let geometry: THREE.BufferGeometry | undefined;
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !geometry) geometry = (o as THREE.Mesh).geometry;
      });
      if (disposed || !geometry) return [col, nor].forEach((t) => t.dispose());
      for (const t of [col, nor]) {
        t.flipY = false;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      col.colorSpace = THREE.SRGBColorSpace;
      modelGeometries.push(geometry);
      const base = kit.materials.berry;
      const mat = base.clone();
      mat.onBeforeCompile = base.onBeforeCompile;
      mat.customProgramCacheKey = base.customProgramCacheKey;
      mat.color.set(0xffffff);
      mat.map = col;
      mat.normalMap = nor;
      mat.side = THREE.DoubleSide;
      scanMaterials.push(mat, col as unknown as THREE.Material, nor as unknown as THREE.Material);
      stage.traverse((o) => {
        if (!o.userData.raspberry) return;
        for (const child of o.children) child.visible = false;
        const scan = new THREE.Mesh(geometry, mat);
        scan.castShadow = true;
        // sized to the coded berry's drupelets, its hidden underside just in the cream
        scan.scale.setScalar(1.5);
        scan.position.y = 0.05;
        o.add(scan);
      });
      if (!running) renderFrameStatic();
    })
    .catch(() => {});
  // Photographed almond-flour grain (Poly Haven macro_flour, CC0) for the macaron crust and feet,
  // in place of the drawn bump.
  let flourNormal: THREE.Texture | null = null;
  new THREE.TextureLoader()
    .loadAsync(new URL('textures/macro_flour_nor_gl_1k.jpg', document.baseURI).href)
    .then((tex) => {
      if (disposed) return tex.dispose();
      flourNormal = tex;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const m = kit.materials;
      for (const [mat, k] of [
        [m.shellMint, 0.6], [m.shellBlush, 0.6], [m.shellIvory, 0.6],
        [m.footMint, 0.9], [m.footBlush, 0.9], [m.footIvory, 0.9],
      ] as const) {
        mat.bumpMap = null;
        mat.normalMap = tex;
        mat.normalScale.set(k, k);
        mat.needsUpdate = true;
      }
      if (!running) renderFrameStatic();
    })
    .catch(() => {});
  // The centrepiece: a photogrammetry scan of a real raspberry tartelette ("Raspberry cake" by
  // Emm edemaistre, CC BY 4.0; centred and scaled by scripts/blender/scan_tart.py), standing on
  // the plate with its own photographed crust and icing sugar.
  const TART_DIAMETER = 2.05;
  new GLTFLoader()
    .loadAsync(new URL('models/tart_scan.glb', document.baseURI).href)
    .then((gltf) => {
      if (disposed) return;
      const tart = gltf.scene;
      tart.scale.setScalar(TART_DIAMETER);
      tart.rotation.y = 2.4; // the fullest side of the berry dome to the camera
      tart.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        // the scan ships unlit; light it, keeping its photograph as the colour
        const map = (m.material as THREE.MeshBasicMaterial).map;
        (m.material as THREE.Material).dispose();
        if (map) map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const mat = new THREE.MeshPhysicalMaterial({
          map,
          // the photograph already holds real light: part of it shows through unshaded, so the
          // crust stays golden and the berries red under the scene's restrained pastel key
          emissiveMap: map,
          emissive: 0x6b6b6b,
          // icing sugar on the berries and a short crust: matte, the berries' juice catching the key
          roughness: 0.58,
          clearcoat: 0.12,
          clearcoatRoughness: 0.45,
          side: THREE.DoubleSide,
        });
        m.material = mat;
        if (map) scanMaterials.push(map as unknown as THREE.Material);
        modelGeometries.push(m.geometry);
      });
      cake.add(tart);
      if (!running) renderFrameStatic();
    })
    .catch(() => {});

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
  const narrow = typeof window !== 'undefined' && window.innerWidth < 760;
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

  /* ---------------- centrepiece: tartelette aux framboises ---------------- */
  const cake = buildPlate(kit);
  const CAKE_SCALE = 1;
  cake.position.set(0.12, -0.88, 0.12);
  cake.rotation.set(0.08, -0.34, 0.06);
  cake.scale.setScalar(CAKE_SCALE);
  stage.add(cake);

  /* ---------------- the table under the plate ----------------
     Invisible except for what lands on it: the key light's shadows (the plate's, and the
     floating pieces' falling onto the same surface) and a soft contact pool where plate meets
     table. It lives in the cake's group, so it tilts with the plate and touches it exactly. */
  const floorGeo = new THREE.PlaneGeometry(9, 9);
  const floorMat = new THREE.ShadowMaterial({ color: 0x4a3040, opacity: 0.18 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.176;
  floor.receiveShadow = true;
  cake.add(floor);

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
  const poolGeo = new THREE.PlaneGeometry(4.3, 4.3);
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
      enter: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 },
    });
    return outer;
  };

  // three-macaron cloud: pistachio, blush, ivory
  const stack = new THREE.Group();
  const stackSpecs: Array<{ flavour: 'mint' | 'blush' | 'ivory'; y: number; x: number; z: number; ry: number }> = [
    { flavour: 'mint', y: 0, x: 0, z: 0, ry: 0.25 },
    { flavour: 'blush', y: 0.7, x: 0.05, z: 0.03, ry: -0.32 },
    { flavour: 'ivory', y: 1.4, x: -0.05, z: -0.03, ry: 0.55 },
  ];
  stackSpecs.forEach((s) => {
    const m = buildMacaron(kit, s.flavour);
    m.position.set(s.x, s.y, s.z);
    m.rotation.y = s.ry;
    stack.add(m);
  });
  addFloater(stack, {
    pos: [-1.44, 1.42, 0.35],
    rot: [0.12, 0.5, 0.24],
    scale: 0.48,
    bob: 0.07,
    speed: 0.9,
    phase: 0.4,
    sway: 0.045,
    depth: 0.14,
  });

  // single blush macaron, top right
  addFloater(buildMacaron(kit, 'blush'), {
    pos: [1.12, 1.12, 0.95],
    rot: [0.5, -0.45, -0.42],
    scale: 0.45,
    bob: 0.085,
    speed: 1.05,
    phase: 1.4,
    sway: 0.07,
    depth: 0.2,
  });

  // single mint macaron, floating in front of the wordmark inside the second L's counter (see
  // placeGapMacaron): the type sits between it and the cake, and it shades the letterforms
  addFloater(buildMacaron(kit, 'mint'), {
    pos: [-1.38, -0.08, 2.35],
    rot: [0.36, 0.5, 0.56],
    scale: 0.24,
    bob: 0.075,
    speed: 1.15,
    phase: 2.3,
    sway: 0.08,
    depth: 0.22,
  });
  const gapFloater = floaters[floaters.length - 1];

  // rose petals
  const petals: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number; deep?: boolean; phase?: number }> = [
    { pos: [-1.96, 0.98, 0.85], rot: [0.9, 0.8, 0.3], s: 0.42, deep: true, phase: 0.2 },
    { pos: [-0.76, 2.32, 0.3], rot: [-0.5, 2.1, 0.7], s: 0.36, phase: 1.1 },
    { pos: [1.72, 0.2, 0.55], rot: [1.2, 3.6, 0.4], s: 0.4, deep: true, phase: 2.0 },
    // in front of the wordmark, over the foot of the A
    { pos: [0.05, -1.12, 2.3], rot: [0.4, 5.1, 0.5], s: 0.3, phase: 3.3 },
    { pos: [-1.28, -1.08, 0.6], rot: [1.1, 2.6, 0.3], s: 0.3, deep: true, phase: 4.1 },
    { pos: [1.7, 1.55, 0.0], rot: [0.7, 4.2, 0.8], s: 0.36, phase: 5.0 },
    { pos: [-0.12, 1.92, 1.2], rot: [1.3, 1.1, 0.2], s: 0.27, phase: 5.7 },
  ];
  const drifters: Drifter[] = [];
  const breezeRnd = mulberry32(419);
  petals.forEach((p, i) => {
    addFloater(buildPetal(kit, p.deep ? 'deep' : 'blush'), {
      pos: p.pos,
      rot: p.rot,
      scale: p.s,
      bob: 0.09,
      speed: 1.2 + (i % 3) * 0.16,
      phase: p.phase ?? i,
      sway: 0.16,
      depth: 0.18 + (i % 3) * 0.05,
    });
    drifters.push({
      floater: floaters[floaters.length - 1],
      size: p.s,
      s: 0,
      v: 0,
      u: 0,
      phase: breezeRnd() * Math.PI * 2,
      release: 0.02 + breezeRnd() * 0.28,
      inertia: 1.7 + breezeRnd() * 1.5,
      side: p.pos[0] < 0 ? -1 : 1,
      // spread down the fall, so only two or three are in view at once
      y: 0.1 + ((i * 3) % 7) * 0.29,
      rise: 0.32 + breezeRnd() * 0.12,
      crossing: 0.34 + breezeRnd() * 0.4,
      z: -9 + breezeRnd() * 6.5,
      out: false,
      ox: 0,
      oy: 0,
      ovx: 0,
      ovy: 0,
      whirl: 0,
      whirlV: 0,
    });
  });

  // loose raspberries (the coded berry, replaced by the scan once loaded)
  const berries: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number; phase: number }> = [
    { pos: [-1.16, 2.3, 0.25], rot: [0.3, 0.9, 0.5], s: 0.85, phase: 0.6 },
    { pos: [1.72, 0.56, 0.45], rot: [1.2, 0.2, -0.4], s: 0.95, phase: 1.8 },
    // floats in the first L's counter (see the counter fits below)
    { pos: [-1.98, 0.04, 0.35], rot: [0.7, 2.2, 0.2], s: 0.9, phase: 2.7 },
    { pos: [1.34, -1.02, 1.1], rot: [2.2, 0.5, 0.3], s: 0.8, phase: 4.8 },
    { pos: [1.85, -0.42, 0.65], rot: [0.55, 0.7, -0.45], s: 0.9, phase: 1.2 },
  ];
  berries.forEach((b, i) => {
    addFloater(buildRaspberry(kit, 31 + i * 7), {
      pos: b.pos,
      rot: b.rot,
      scale: b.s,
      bob: 0.08,
      speed: 1.1,
      phase: b.phase,
      sway: 0.12,
      depth: 0.16,
    });
  });
  const counterBerry = floaters.find((f) => f.baseX === -1.98)!;

  /* ---------------- sugar dust & crumbs ---------------- */
  const dustCount = narrow ? 34 : 58;
  const dust = new THREE.InstancedMesh(kit.geometries.sphere, kit.materials.crumbMat, dustCount);
  const rnd = mulberry32(77);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < dustCount; i++) {
    dummy.position.set(
      (rnd() - 0.5) * 4.7,
      -1.5 + rnd() * 4.1,
      (rnd() - 0.5) * 2.4,
    );
    dummy.scale.setScalar(0.012 + rnd() * 0.022);
    dummy.updateMatrix();
    dust.setMatrixAt(i, dummy.matrix);
    const pick = rnd();
    tint.set(pick > 0.66 ? 0xffc6d3 : pick > 0.33 ? 0xd6e6cf : 0xfff4e6);
    dust.setColorAt(i, tint);
  }
  dust.instanceMatrix.needsUpdate = true;
  if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  stage.add(dust);

  /* ---------------- camera fit & resize ---------------- */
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
    const dprCap = narrow ? 1.75 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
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
     character in the page's text, so kerning, size and GSAP motion stay the page's own; macarons
     floating nearer the camera pass in front of the letters and shade them, and they shade the glaze. */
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

  /* ---------------- the mint macaron in the second L's counter ----------------
     The letters follow the page's layout and motion, so a fixed 3D spot cannot stay clear of
     them. The free space right of the second L's stem, above its foot and left of the A is
     measured from the glyph outlines once, in em, and the macaron is held in it every frame:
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
          // stay inside the L's height: above it the macaron would drift over the I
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
    { floater: gapFloater, nth: 2, radius: 1.03, phase: 2.3, speed: 1.15 }, // macaron: disc 1, half-height 0.25
    { floater: counterBerry, nth: 1, radius: 0.26, phase: 2.7, speed: 1.1 }, // raspberry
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

  /* A rose petal drifting across the stem of the first L, always nearer the camera than the
     letter's face, so it passes in front of the type and never through it. */
  const stemPetal = buildPetal(kit, 'deep');
  stemPetal.geometry.computeBoundingSphere();
  const STEM_PETAL_EM = 0.24; // petal length as a share of the type size
  stemPetal.visible = false;
  scene.add(stemPetal);
  const stemPetalMid = new THREE.Vector3();
  const placeStemPetal = (r: DOMRect, hostBox: DOMRect, em: number, baseline: number, depth: number, perPx: number) => {
    const t = performance.now() / 1000;
    const size = em * STEM_PETAL_EM * perPx; // world units
    const reach = stemPetal.geometry.boundingSphere!.radius * 2;
    stemPetal.scale.setScalar(size / reach);
    // slow drift across the stem and back, a little rise and fall, tumbling as it goes
    const x = r.left - hostBox.left + r.width * (0.36 + 0.12 * Math.sin(t * 0.33));
    const y = baseline - em * (0.3 + 0.05 * Math.sin(t * 0.51 + 1.2));
    // in front of the letter's face by more than the petal's own reach while it turns
    pointAtDepth(x, y, depth - size * 0.75 - 0.04, stemPetal.position);
    stemPetal.quaternion.copy(camera.quaternion);
    stemPetal.rotateX(0.9 + 0.35 * Math.sin(t * 0.41));
    stemPetal.rotateY(0.6 + 0.5 * Math.sin(t * 0.29 + 0.7));
    stemPetal.rotateZ(2.2 + 0.4 * Math.sin(t * 0.37 + 2.1));
    // turn about its middle, not the claw it grew from
    stemPetalMid.copy(stemPetal.geometry.boundingSphere!.center).multiplyScalar(stemPetal.scale.x).applyQuaternion(stemPetal.quaternion);
    stemPetal.position.sub(stemPetalMid);
    stemPetal.visible = wordGroup.visible;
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
      if (i === 0) placeStemPetal(r, hostBox, fontPx * scaleK, r.top - hostBox.top + word!.ascent * scaleK, depth, perPx);
    });
  };

  // A shallow focus on the wordmark and the cake, as a food photographer would set it: the stack
  // at the back and the far pieces fall gently soft.
  const dof = createDepthOfField(renderer);
  const APERTURE = 4;
  const cakeCentre = new THREE.Vector3();
  const drawHero = () => {
    camera.getWorldDirection(forward);
    // focus midway between the letters' faces and the cake's centre: both read sharp
    const wordD = tmpV.copy(WORD_ANCHOR).sub(camera.position).dot(forward);
    const cakeD = cake.getWorldPosition(cakeCentre).sub(camera.position).dot(forward);
    dof.render(scene, camera, (wordD + cakeD) / 2, APERTURE);
  };

  const renderFrameStatic = () => {
    placeWord();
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
     blends out as a petal lets go and back in on return, so the hero is unchanged at the top. */
  let breeze = 0;
  const driftAt = new THREE.Vector3();
  const petalMiddle = new THREE.Vector3();
  const { smoothstep, lerp, euclideanModulo } = THREE.MathUtils;

  /* A petal on the breeze shies from a reaching pointer: pushed a little way off, spun, and
     eased back onto its own path. Fine pointers only, so a tap never chases it. */
  const cursor = { x: 0, y: 0, active: false };
  const finePointer = window.matchMedia('(pointer: fine)');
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

  const driftPetals = (t: number, dt: number) => {
    const hostTop = host.getBoundingClientRect().top;
    // once the hero has gone the camera stops following it, or petals would be seen edge-on
    const viewY = Math.min(-hostTop, height);
    const pageW = page.clientWidth;
    const pageH = page.clientHeight;
    const gust = 0.24 + 0.1 * Math.sin(t * 0.23) + 0.06 * Math.sin(t * 0.61 + 2);
    camera.getWorldDirection(forward);
    stage.updateWorldMatrix(true, false);

    for (const d of drifters) {
      d.v += (d.inertia * d.inertia * (breeze - d.s) - 2 * d.inertia * d.v) * dt;
      d.s += d.v * dt;
      d.u += (gust + Math.min(Math.abs(d.v), 2) * 0.8) * dt;
      const w = smoothstep(d.s, d.release, d.release + 0.55);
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
      // lifts clear of the cake first, then finds its own distance
      const away = d.z + 0.9 * Math.sin(u * 0.31 + phase);
      const airDepth = camera.position.z - lerp(1.9, away, smoothstep(d.s, 0.65, 1.4));

      const depth = lerp(restDepth, airDepth, smoothstep(w, 0, 0.6));
      let x = lerp(restX, airX * pageW, w);
      let y = lerp(restY, airY * pageH, w);
      shy(d, x, y, dt);
      x += d.ox * w;
      y += d.oy * w;

      // leaning into each swing, rolling over slowly
      rotation.x += w * (0.75 * Math.sin(u * 0.67 + phase) + 0.3 * Math.sin(u * 1.43 + phase * 1.9));
      rotation.y += w * (0.7 * Math.sin(u * 0.37 + phase * 0.7) + d.s * 0.55 * d.side);
      rotation.z += w * (0.55 * Math.cos(swing) + d.whirl);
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
    const t = timer.getElapsed();

    // the pointer parallax eases in as the entrance settles, so nothing jumps when it takes over
    const ppx = px * motion.parallax;
    const ppy = py * motion.parallax;
    root.rotation.y = BASE_RY + ppx * 0.17 + Math.sin(t * 0.28) * 0.022;
    root.rotation.x = ppy * 0.11;
    root.position.y = -scrollP * 0.28;

    for (const f of floaters) {
      const e = f.enter;
      f.outer.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * f.bob + e.y;
      f.outer.position.x = f.baseX + Math.sin(t * 0.3 + f.phase * 1.7) * 0.045 + ppx * f.depth + e.x;
      f.outer.position.z = f.baseZ + e.z;
      f.outer.rotation.z = f.baseRZ + Math.sin(t * f.speed * 0.72 + f.phase) * f.sway + e.rz;
      f.outer.rotation.y = f.baseRY + Math.sin(t * 0.34 + f.phase * 0.6) * 0.1 + ppx * 0.16 + e.ry;
      f.outer.rotation.x = f.baseRX + Math.sin(t * 0.43 + f.phase) * 0.055 + ppy * 0.07 + e.rx;
      f.outer.scale.setScalar(e.s);
    }
    dust.rotation.y = Math.sin(t * 0.12) * 0.05;

    renderPage(driftPetals(t, Math.min(timer.getDelta(), 0.05)));
    if (!visible) return;
    placeWord();
    drawHero();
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

    // a slow dolly of the whole set (it carries the dust), not a zoom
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

    // hand the scene to the pointer once the last piece is nearly home
    motion.parallax = 0;
    tl.to(motion, { parallax: 1, duration: 1.4, ease: 'sine.inOut' }, '-=1.6');
    return tl;
  };

  resize();

  const attachWord = (element: HTMLElement) => {
    const hostBox = host.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const text = element.firstChild;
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
    drawWord();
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
    placeWord();
    if (!running) renderFrameStatic();
    return true;
  };

  return {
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
      kit.textures.forEach((t) => t.dispose());
      kit.geometries.crumb.dispose();
      disposed = true;
      envTexture.dispose();
      hdrTexture?.dispose();
      poolTexture.dispose();
      glyphGeometries.forEach((g) => g.dispose());
      dof.dispose();
      window.removeEventListener('pointermove', onCursor);
      document.removeEventListener('pointerleave', onCursorGone);
      flourNormal?.dispose();
      scanMaterials.forEach((x) => x.dispose());
      modelGeometries.forEach((g) => g.dispose());
      wordMat.dispose();
      renderer.dispose();
      if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
    },
  };
}
