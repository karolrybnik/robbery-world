// Odłamki na ekranie: blachy i koła z aut, a przy burzeniu domów kawałki ścian. Ruch liczy stepPiece z carWreck.js.
import * as THREE from 'three';
import { stepPiece } from './carWreck.js';

const FADE = 2.5; // tyle sekund kawałek maleje, zanim zniknie
const dummy = new THREE.Object3D();
const color = new THREE.Color();

// Pula kawałków jednego kształtu. count = ile naraz, starsze ustępują nowym.
export function createDebris(scene, { count, geometry = new THREE.BoxGeometry(1, 1, 1), material, groundAt }) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.setColorAt(0, color.set(0xffffff)); // od razu z kolorami, żeby materiał nie kompilował się dwa razy
  scene.add(mesh);
  let pieces = [];
  return {
    get count() { return pieces.length; },
    // size = [x, y, z] w metrach, v = [x, y, z] prędkość.
    throw({ x, y, z }, v, size, { hex = 0x777777, life = 20, bounce = 0.3, spin = 7 } = {}) {
      if (pieces.length >= count) pieces.shift();
      const turn = () => (Math.random() - 0.5) * 2 * spin;
      pieces.push({ x, y, z, vx: v[0], vy: v[1], vz: v[2], rx: Math.random() * 3, ry: Math.random() * 6.28, rz: Math.random() * 3, wx: turn(), wz: turn(), size, thick: size[1] / 2, bounce, left: life, hex, still: false });
    },
    clear() { pieces = []; mesh.count = 0; },
    update(dt) {
      if (!pieces.length) return;
      const parts = Math.max(1, Math.ceil(dt / 0.025));
      for (const piece of pieces) {
        piece.left -= dt;
        for (let i = 0; i < parts; i++) stepPiece(piece, dt / parts, groundAt);
      }
      pieces = pieces.filter((piece) => piece.left > 0);
      pieces.forEach((piece, i) => {
        dummy.position.set(piece.x, piece.y, piece.z);
        dummy.rotation.set(piece.rx, piece.ry, piece.rz, 'YXZ');
        dummy.scale.set(...piece.size).multiplyScalar(Math.min(1, piece.left / FADE));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.setHex(piece.hex));
      });
      mesh.count = pieces.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}
