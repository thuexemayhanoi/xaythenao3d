// Section caps without stencils: every closed mesh gets a twin that draws only its back faces in a flat cut colour.
// Back faces are hidden behind front faces until a clipping plane opens the mesh; then the twin shows through the
// opening and reads as a solid cut face (Jared Owen style). Call once after the group is built.
import * as THREE from 'three';

export function addSectionCaps(group, clip, { color = 0xff9a3c, skip = () => false } = {}) {
  const cap = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, clippingPlanes: clip });
  const meshes = [];
  group.traverse(o => { if (o.isMesh && !o.userData.isCap && !skip(o) && o.material.side !== THREE.DoubleSide && !o.material.transparent) meshes.push(o); });
  for (const o of meshes) {
    const twin = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, cap, o.count) : new THREE.Mesh(o.geometry, cap);
    if (o.isInstancedMesh) { twin.instanceMatrix = o.instanceMatrix; }
    twin.userData.isCap = true;
    twin.castShadow = false;
    o.add(twin);  // inherits the transform; instanced twins share the same instance matrices
  }
  return cap;  // keep it: setCut must switch its clippingPlanes too
}
