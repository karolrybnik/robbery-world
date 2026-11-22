// Wygląd samochodu z klocków (wspólny dla aut na ulicach i radiowozów).
// Przód auta jest w stronę -Z, środek auta w punkcie (0, 0, 0) na ziemi.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { CAR_SIZE } from './layout.js';

// Rodzaje aut: wymiary karoserii i kabiny. cabinZ = przesunięcie kabiny (+ do tyłu), wheelZ = gdzie koła.
export const CAR_SHAPES = {
  sedan: { ...CAR_SIZE, cabinZ: 0, wheelZ: 1.3 },
  hatchback: { ...CAR_SIZE, length: 3.6, cabinLength: 2, cabinHeight: 0.75, cabinZ: 0.4, wheelZ: 1.1 },
  sport: { ...CAR_SIZE, bodyHeight: 0.55, cabinHeight: 0.5, cabinLength: 1.7, cabinZ: 0.3, wheelZ: 1.35, spoiler: true },
  pickup: { ...CAR_SIZE, length: 4.8, cabinLength: 1.5, cabinHeight: 0.8, cabinZ: -0.7, wheelZ: 1.6, bed: true },
  van: { ...CAR_SIZE, length: 4.6, cabinLength: 3.6, cabinHeight: 1.2, cabinWidth: 1.85, cabinZ: 0.4, wheelZ: 1.5 },
};

const glass = plainMaterial(0x2b3a4a);
const tire = plainMaterial(0x111111);
const front = plainMaterial(0xfff4c2, { emissive: 0x665a20 }); // reflektory
const back = plainMaterial(0xb91c1c, { emissive: 0x400000 }); // światła z tyłu
const wheelGeometry = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12).rotateZ(Math.PI / 2);

export function createCarGroup({ color, type = 'sedan' }) {
  const s = CAR_SHAPES[type] ?? CAR_SHAPES.sedan;
  const paint = plainMaterial(color);
  const group = new THREE.Group();
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const top = s.bodyBottom + s.bodyHeight; // wysokość maski
  add(new THREE.BoxGeometry(s.width, s.bodyHeight, s.length), paint, 0, s.bodyBottom + s.bodyHeight / 2, 0);
  add(new THREE.BoxGeometry(s.cabinWidth, s.cabinHeight, s.cabinLength), glass, 0, top + s.cabinHeight / 2, s.cabinZ);
  add(new THREE.BoxGeometry(s.cabinWidth + 0.04, 0.06, s.cabinLength + 0.04), paint, 0, top + s.cabinHeight, s.cabinZ); // dach

  for (const z of [-s.wheelZ, s.wheelZ]) {
    for (const x of [-0.95, 0.95]) add(wheelGeometry, tire, x, 0.4, z);
  }
  for (const x of [-0.65, 0.65]) {
    add(new THREE.BoxGeometry(0.4, 0.16, 0.05), front, x, top - 0.2, -s.length / 2 - 0.01);
    add(new THREE.BoxGeometry(0.35, 0.14, 0.05), back, x, top - 0.2, s.length / 2 + 0.01);
  }
  if (s.spoiler) {
    add(new THREE.BoxGeometry(s.width - 0.2, 0.06, 0.35), paint, 0, top + 0.28, s.length / 2 - 0.2);
    for (const x of [-0.6, 0.6]) add(new THREE.BoxGeometry(0.06, 0.25, 0.1), paint, x, top + 0.13, s.length / 2 - 0.2);
  }
  if (s.bed) {
    // Paka pickupa: niskie ścianki dookoła tyłu.
    const bedStart = s.cabinZ + s.cabinLength / 2;
    const bedLength = s.length / 2 - bedStart;
    for (const x of [-s.width / 2 + 0.05, s.width / 2 - 0.05]) {
      add(new THREE.BoxGeometry(0.1, 0.35, bedLength), paint, x, top + 0.17, bedStart + bedLength / 2);
    }
    add(new THREE.BoxGeometry(s.width, 0.35, 0.1), paint, 0, top + 0.17, s.length / 2 - 0.05);
  }
  return { group, add, shape: s };
}
