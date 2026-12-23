import * as THREE from 'three';
import type { PastryKit } from './materials';

type MeshOptions = {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: number | [number, number, number];
  shadow?: boolean;
  receive?: boolean;
};

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, o: MeshOptions = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.scale !== undefined) {
    if (typeof o.scale === 'number') m.scale.setScalar(o.scale);
    else m.scale.set(...o.scale);
  }
  m.castShadow = o.shadow ?? true;
  // every surface takes shadows: a macaron in a stack must darken the one beneath it
  m.receiveShadow = o.receive ?? true;
  parent.add(m);
  return m;
}

export function buildPetal(kit: PastryKit, variant: 'blush' | 'deep' = 'blush'): THREE.Mesh {
  // petals float far above the table, where their shadow would land as a loose grey smudge.
  // receive is off too: under VSM a receiver is also drawn into the shadow map, so it would still cast
  return add(new THREE.Group(), kit.geometries.petal, variant === 'deep' ? kit.materials.petalDeep : kit.materials.petalMat, { shadow: false, receive: false }) as THREE.Mesh;
}
