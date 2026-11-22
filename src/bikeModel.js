// Wygląd motoru z prostych klocków. Przód motoru jest w stronę -Z.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';

// color = kolor lakieru (nasz motor jest czerwony, motor brata z intro czarny).
export function createBikeModel(scene, color = 0xd00000) {
  const group = new THREE.Group();
  const paint = plainMaterial(color);
  const dark = plainMaterial(0x1e1e1e);
  const chrome = plainMaterial(0xcccccc, { metalness: 0.8, roughness: 0.3 });
  const light = plainMaterial(0xfff6c0, { emissive: 0xffe9a0, emissiveIntensity: 1 });

  const part = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  const wheel = new THREE.CylinderGeometry(0.35, 0.35, 0.15, 16);
  wheel.rotateZ(Math.PI / 2); // koło stoi pionowo
  part(wheel, dark, 0, 0.35, -0.75); // przednie koło
  part(wheel, dark, 0, 0.35, 0.75); // tylne koło

  part(new THREE.BoxGeometry(0.3, 0.35, 1.1), paint, 0, 0.65, 0); // bak i rama
  part(new THREE.BoxGeometry(0.3, 0.12, 0.6), dark, 0, 0.88, 0.35); // siedzenie
  part(new THREE.BoxGeometry(0.1, 0.12, 0.5), chrome, 0.18, 0.4, 0.5); // rura wydechowa
  part(new THREE.BoxGeometry(0.08, 0.7, 0.08), chrome, 0, 0.72, -0.68); // widelec
  part(new THREE.BoxGeometry(0.7, 0.06, 0.06), chrome, 0, 1.08, -0.6); // kierownica
  part(new THREE.SphereGeometry(0.1, 10, 8), light, 0, 0.95, -0.8); // lampa

  scene.add(group);
  return group;
}

export function updateBikeModel(model, bike) {
  model.position.set(bike.x, 0, bike.z);
  model.rotation.y = bike.heading;
}
