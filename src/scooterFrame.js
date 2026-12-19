// Rama hulajnogi: koła, wahacze, podest i kolumna kierownicy. Wygląd każdego modelu jest w scooterTypes.js (look).
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { WHEEL_Z } from './scooterTricks.js';
import { addPart, mergeParts, stemLabel } from './scooterParts.js';
import { labelColor } from './studio.js';

export const BAR_HEIGHT = 1.22;
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const tube = (r, length) => new THREE.CylinderGeometry(r, r, length, 12);

// group = cała hulajnoga, front = część, która skręca razem z kierownicą. Zwraca funkcję, która maluje hulajnogę na inne kolory.
export function buildFrame(group, front, { brand, look }) {
  const black = plainMaterial(0x1c1c1f, { roughness: 0.6 });
  const rubber = plainMaterial(0x0d0d0e, { roughness: 0.95 });
  const grey = plainMaterial(0x5b5f66, { metalness: 0.5, roughness: 0.4 });
  const body = plainMaterial(look.body, { roughness: 0.55 });
  const accent = plainMaterial(look.accent, { metalness: 0.3, roughness: 0.4 });
  const stem = plainMaterial(look.stem, { metalness: 0.3, roughness: 0.45 });
  const lamp = plainMaterial(0xfff6c0, { emissive: 0xffe9a0, emissiveIntensity: 1 });
  const tail = plainMaterial(0xb91c1c, { emissive: 0x7f1010 });
  const R = look.wheel;
  const side = look.tire / 2 + 0.028; // wahacze tuż obok opony

  // Koło z obręczą i tarczą, wahacze i sprężyny po bokach, błotnik. Lekka hulajnoga ma tylko cienki widelec.
  const addWheel = (parent, z, back) => {
    addPart(parent, tube(R, look.tire), rubber, 0, R, z, 0, 0, Math.PI / 2);
    addPart(parent, tube(R * 0.62, look.tire + 0.006), grey, 0, R, z, 0, 0, Math.PI / 2);
    addPart(parent, tube(R * 0.3, look.tire + 0.016), look.slim ? accent : black, 0, R, z, 0, 0, Math.PI / 2);
    for (const x of [-side, side]) {
      if (look.slim) addPart(parent, box(0.018, 0.03, 0.2), body, x, R + 0.02, z - back * 0.09, back * 0.2);
      else {
        addPart(parent, box(0.025, 0.045, 0.2), accent, x, R + 0.035, z - back * 0.08, back * 0.35);
        addPart(parent, tube(0.017, 0.13), accent, x, R + 0.1, z - back * 0.11, back * -0.7);
      }
    }
    addPart(parent, box(look.tire + 0.025, 0.02, 0.26), black, 0, R * 2 + 0.035, z, back * 0.12);
  };
  addWheel(front, 0, -1);
  addWheel(group, WHEEL_Z, 1);

  // Podest z matą, na którym się stoi, i światło z tyłu.
  const thick = look.slim ? 0.06 : 0.09;
  addPart(group, box(look.deck, thick, 0.66), body, 0, 0.23 - thick / 2, 0.02);
  addPart(group, box(look.deck - 0.04, 0.008, 0.54), rubber, 0, 0.234, 0.02);
  addPart(group, box(0.1, 0.03, 0.01), tail, 0, 0.25 + (R - 0.13) * 2, WHEEL_Z + 0.13);
  addPart(group, box(0.09, 0.16, 0.2), body, 0, 0.27, -0.36, 0.5);
  if (!look.slim) addPart(group, box(look.deck - 0.01, 0.05, 0.16), black, 0, 0.27, 0.36, -0.5); // oparcie na tylną nogę
  for (const x of [-1, 1]) {
    const edge = x * (look.deck / 2 + 0.004);
    if (!look.slim) addPart(group, box(0.006, 0.018, 0.5), accent, edge, 0.2, 0.02);
    if (look.rails) { // rama z rur: od kolumny, nad podestem, do tylnego koła
      addPart(group, tube(0.017, 0.8), body, x * (look.deck / 2 + 0.015), 0.235, 0.04, Math.PI / 2);
      addPart(group, tube(0.017, 0.34), body, x * 0.06, 0.37, -0.37, -0.58);
      addPart(group, tube(0.017, 0.24), accent, x * (look.deck / 2 - 0.02), 0.27, 0.47, 1.2);
    }
  }

  // Kolumna kierownicy z napisem i lampa. Kaabo Wolf ma dwie rury, po jednej z każdej strony koła.
  const low = look.twin ? R : R * 2 - 0.02;
  const length = BAR_HEIGHT - low;
  if (look.twin) {
    for (const x of [-0.1, 0.1]) addPart(front, tube(look.column, length), stem, x, low + length / 2, 0.02 + 0.015);
    for (const y of [0.42, 0.72, 1.12]) addPart(front, box(0.25, 0.05, 0.06), black, 0, y, 0.035);
  } else {
    addPart(front, tube(look.column, length), stem, 0, low + length / 2, 0.05);
    addPart(front, tube(look.column + 0.012, 0.09), black, 0, 0.42, 0.05); // zawias do składania
  }
  const label = stemLabel(brand);
  for (const s of [-1, 1]) {
    const x = s * ((look.twin ? 0.1 : 0) + look.column + 0.002);
    addPart(front, new THREE.PlaneGeometry(0.3, 0.055), label, x, 0.82, look.twin ? 0.035 : 0.05, 0, (s * Math.PI) / 2, Math.PI / 2)
      .rotation.order = 'YXZ';
  }
  for (const x of look.twin ? [-0.05, 0.05] : [0]) addPart(front, new THREE.SphereGeometry(0.035, 10, 8), lamp, x, 0.52, look.twin ? -0.01 : 0.02 - look.column);
  mergeParts(group);
  mergeParts(front);

  return function paint(colors) {
    body.color.set(colors.body);
    accent.color.set(colors.accent);
    stem.color.set(colors.stem);
    label.color.set(labelColor(colors.stem));
  };
}
