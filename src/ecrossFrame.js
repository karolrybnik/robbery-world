// Wygląd e-crossa (elektryczny motocykl crossowy): koła ze szprychami, rama, siedzenie, błotniki i widelec. Wymiary każdego modelu są w scooterTypes.js (look).
// Punkty podajemy jako [z, y]: z = do tyłu, y = wysokość (metry).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { plainMaterial } from './builders.js';
import { addPart, mergeParts, stemLabel } from './scooterParts.js';
import { labelColor } from './studio.js';

const RAKE = 0.27; // o tyle przednie koło wystaje przed główkę ramy
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tube = (r, length) => new THREE.CylinderGeometry(r, r, length, 12);

// Najważniejsze miejsca motocykla. Korzystają z nich też dodatki ze studia (ecrossExtras.js).
export function ecrossShape({ base, rear, seatY, barY }) {
  const head = [RAKE - base, barY - 0.14]; // główka ramy: tu skręca kierownica
  const pivot = [0.1, rear + 0.1]; // tu zaczyna się wahacz tylnego koła
  return {
    head, pivot, rake: RAKE,
    panel: [[head[0] + 0.07, head[1] - 0.05], [0.03, seatY - 0.1], [0.07, seatY - 0.19], [-0.07, pivot[1] + 0.13], [head[0] + 0.15, pivot[1] + 0.15]],
    panelX: 0.118, // boki wystają najdalej, na nich są naklejki
    plate: { y: head[1] - 0.02, z: -0.085, tilt: 0.35 }, // przednia tablica (skręca z kierownicą)
  };
}

// Płaska bryła wycięta z kształtu widzianego z boku.
function slab(points, width) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  return mergeVertices(geometry.translate(0, 0, -width / 2).rotateY(-Math.PI / 2));
}

// Belka albo rura między dwoma punktami [z, y]. x = jak daleko od środka.
function link(parent, geometryOf, axis, material, x, [z1, y1], [z2, y2]) {
  const way = new THREE.Vector3(0, y2 - y1, z2 - z1);
  const part = addPart(parent, geometryOf(way.length()), material, x, (y1 + y2) / 2, (z1 + z2) / 2);
  part.quaternion.setFromUnitVectors(axis, way.normalize());
  return part;
}
const ALONG = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const beam = (parent, w, h, ...rest) => link(parent, (length) => box(w, h, length), ALONG, ...rest);
const rod = (parent, r, ...rest) => link(parent, (length) => tube(r, length), UP, ...rest);

// Koło terenowe: opona z klockami, felga, szprychy i tarcza hamulca.
function addWheel(parent, { radius, tire, z }, { rubber, rims, grey, black }) {
  const ring = (r, thick, material) => addPart(parent, new THREE.TorusGeometry(r, thick, 8, 32), material, 0, radius, z, 0, Math.PI / 2);
  ring(radius - tire / 2, tire / 2 - 0.004, rubber);
  ring(radius - tire - 0.004, 0.013, rims);
  const around = (count, r, geometry, material, x, shift = 0) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + shift) / count) * Math.PI * 2;
      addPart(parent, geometry(), material, x, radius + Math.cos(a) * r, z + Math.sin(a) * r, a);
    }
  };
  for (const side of [-1, 1]) around(24, radius - 0.008, () => box(tire * 0.36, 0.018, 0.028), rubber, side * tire * 0.24, side * 0.25);
  const spoke = radius - tire - 0.03;
  for (const side of [-1, 1]) around(10, spoke / 2 + 0.015, () => box(0.004, spoke, 0.004), rims, side * 0.015, side * 0.25);
  addPart(parent, tube(0.03, 0.11), black, 0, radius, z, 0, 0, Math.PI / 2);
  addPart(parent, tube(radius * 0.36, 0.005), grey, -0.052, radius, z, 0, 0, Math.PI / 2);
}

// group = cały motocykl, front = część, która skręca razem z kierownicą. Zwraca funkcję, która go maluje.
export function buildEcross(group, front, { brand, look }) {
  const { wheel, rear, tire, base, seatY, barY } = look;
  const { head, pivot, rake, panel, panelX, plate } = ecrossShape(look);
  const black = plainMaterial(0x1c1c1f, { roughness: 0.6 });
  const rubber = plainMaterial(0x0d0d0e, { roughness: 0.95 });
  const grey = plainMaterial(0x8b9098, { metalness: 0.6, roughness: 0.35 });
  const lamp = plainMaterial(0xfff6c0, { emissive: 0xffe9a0, emissiveIntensity: 1 });
  const tail = plainMaterial(0xb91c1c, { emissive: 0x7f1010 });
  const paints = { // nazwy takie jak PAINTS w studio.js
    body: plainMaterial(look.body, { metalness: 0.4, roughness: 0.4 }),
    accent: plainMaterial(look.accent, { roughness: 0.45 }),
    stem: plainMaterial(look.stem, { metalness: 0.5, roughness: 0.35 }),
    seat: plainMaterial(look.seat, { roughness: 0.85 }),
    fender: plainMaterial(look.fender, { roughness: 0.45 }),
    rims: plainMaterial(look.rims, { metalness: 0.4, roughness: 0.4 }),
  };
  const { body, accent, stem, seat, fender, rims } = paints;

  // Przód: koło, widelec, błotnik, tablica z lampą.
  addWheel(front, { radius: wheel, tire, z: -rake }, { rubber, rims, grey, black });
  const axle = [-rake, wheel];
  const top = [0.01, barY - 0.07];
  const at = (k) => [axle[0] + (top[0] - axle[0]) * k, axle[1] + (top[1] - axle[1]) * k];
  for (const x of [-0.08, 0.08]) {
    rod(front, 0.026, stem, x, axle, at(0.5));
    rod(front, 0.018, grey, x, at(0.45), at(0.65));
    rod(front, 0.024, stem, x, at(0.6), top);
    rod(front, 0.012, black, x * 0.5, top, [0.03, barY]);
  }
  for (const k of [0.68, 0.98]) addPart(front, box(0.21, 0.035, 0.07), black, 0, at(k)[1], at(k)[0] + 0.01, 0.35);
  const guard = wheel * 2 + 0.05;
  addPart(front, slab([[-0.62, guard - 0.07], [-0.35, guard + 0.025], [-0.02, guard + 0.02], [0.02, guard - 0.03], [-0.02, guard + 0.005], [-0.35, guard + 0.005]], 0.11), fender, 0, 0, 0);
  addPart(front, box(0.17, 0.2, 0.014), accent, 0, plate.y, plate.z, plate.tilt);
  addPart(front, new THREE.SphereGeometry(0.036, 12, 8), lamp, 0, plate.y - 0.12, plate.z - 0.06);

  // Tył: koło, wahacz z łańcuchem i sprężyna.
  addWheel(group, { radius: rear, tire: tire * 1.1, z: base }, { rubber, rims, grey, black });
  for (const x of [-0.078, 0.078]) beam(group, 0.024, 0.05, body, x, pivot, [base + 0.03, rear]);
  addPart(group, tube(rear * 0.4, 0.006), grey, 0.062, rear, base, 0, 0, Math.PI / 2); // zębatka
  for (const y of [-0.05, 0.05]) beam(group, 0.008, 0.012, grey, 0.063, [pivot[0], pivot[1] + y * 0.6], [base, rear + y * 1.6]);
  const [low, high] = [[0.25, pivot[1] + 0.03], [0.13, seatY - 0.12]];
  rod(group, 0.014, grey, 0, low, high);
  for (let k = 0.15; k < 0.9; k += 0.12) {
    const coil = [low[0] + (high[0] - low[0]) * k, low[1] + (high[1] - low[1]) * k];
    addPart(group, new THREE.TorusGeometry(0.032, 0.008, 6, 14), accent, 0, coil[1], coil[0], Math.PI / 2 + 0.4);
  }

  // Rama, bateria, silnik i podnóżki.
  const [spine, belly] = [[0.12, seatY - 0.11], [-0.2, pivot[1] + 0.02]];
  for (const x of [-0.088, 0.088]) {
    beam(group, 0.03, 0.075, body, x, head, spine);
    beam(group, 0.03, 0.06, body, x, [head[0] + 0.01, head[1] - 0.06], belly);
    beam(group, 0.03, 0.06, body, x, belly, [pivot[0] + 0.03, pivot[1] - 0.02]);
    beam(group, 0.03, 0.07, body, x, spine, pivot);
    beam(group, 0.018, 0.03, body, x * 0.8, [0.1, seatY - 0.17], [0.55, seatY + 0.02]);
  }
  addPart(group, tube(0.04, 0.16), body, 0, head[1], head[0] + 0.01, 0.35);
  addPart(group, slab([[head[0] + 0.05, head[1] - 0.05], [0.1, seatY - 0.12], [0.07, pivot[1]], [-0.2, pivot[1] + 0.02]], 0.15), black, 0, 0, 0);
  addPart(group, slab(panel, panelX * 2), accent, 0, 0, 0);
  addPart(group, tube(0.085, 0.2), black, 0, pivot[1] - 0.01, 0, 0, 0, Math.PI / 2);
  addPart(group, tube(0.05, 0.215), grey, 0, pivot[1] - 0.01, 0, 0, 0, Math.PI / 2);
  addPart(group, tube(0.014, 0.44), grey, 0, pivot[1] - 0.07, 0.13, 0, 0, Math.PI / 2);
  for (const x of [-0.19, 0.19]) addPart(group, box(0.09, 0.018, 0.045), black, x, pivot[1] - 0.06, 0.13);

  // Siedzenie, tylny błotnik i światło.
  const s = seatY;
  const front0 = head[0] + 0.1;
  addPart(group, slab([[front0, head[1] - 0.005], [front0 + 0.12, s + 0.01], [0.12, s], [0.5, s + 0.045], [0.5, s + 0.015], [0.12, s - 0.08], [front0 + 0.08, s - 0.07]], 0.15), seat, 0, 0, 0);
  addPart(group, slab([[0.4, s + 0.028], [0.5, s + 0.05], [base + 0.27, s + 0.12], [base + 0.25, s + 0.1], [0.5, s], [0.36, s - 0.03]], 0.125), fender, 0, 0, 0);
  addPart(group, box(0.08, 0.025, 0.012), tail, 0, s + 0.104, base + 0.262, 0.3);

  // Napis z marką na obu bokach.
  const label = stemLabel(brand);
  for (const x of [-1, 1]) {
    const name = addPart(group, new THREE.PlaneGeometry(0.2, 0.042), label, x * (panelX + 0.002), seatY - 0.145, (panel[0][0] + panel[1][0]) / 2 + 0.01, 0, (x * Math.PI) / 2);
    name.castShadow = false;
  }
  mergeParts(group);
  mergeParts(front);

  return function paint(colors) {
    for (const [id, material] of Object.entries(paints)) material.color.set(colors[id]);
    label.color.set(labelColor(colors.accent));
  };
}
