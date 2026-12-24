// Stary ratusz na Rynku i dworzec PKP. Ściany z oknami rysuje districtModel.js, tu są wieża, portyk, zegary i zadaszenia.
import * as THREE from 'three';
import { clockFace, face, place, round } from './placeParts.js';
import { bothSidesLit, createBatch } from './batch.js';

const WHITE = 0xf4efe2;
const YELLOW = 0xecd79c;
const COPPER = 0x6f9f8b;
const PI = Math.PI;

let trim = null;
const plasterTrim = () => (trim ??= bothSidesLit(new THREE.MeshStandardMaterial({ roughness: 0.85 })));
const dome = new THREE.LatheGeometry([[0, 1], [0.09, 0.93], [0.2, 0.84], [0.36, 0.7], [0.5, 0.52], [0.66, 0.38], [0.86, 0.22], [1, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 4);
const drum = new THREE.CylinderGeometry(1, 1, 1, 8);

// Układ frontu: x wzdłuż ściany, z na zewnątrz to wartości ujemne. edge = [a, b] ściany frontowej.
function frontPlace(scene, [a, b], base) {
  const m = place(scene, a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), base);
  return { ...m, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

// Zegar z obwódką. yaw = w którą stronę patrzy (PI = na zewnątrz frontu).
function clock({ put }, [x, y, z], size, yaw) {
  const out = (d) => [x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d];
  round(put, out(0.03), size * 1.16, yaw, 0x6d5a35);
  round(put, out(0.07), size, yaw, 0xffffff, clockFace());
}

export function townHall(scene, b, ring, base) {
  const m = frontPlace(scene, [ring[0], ring[3]], base); // front od strony Rynku ma na mapie cztery punkty
  const { box, put, root, length } = m;
  const mid = length / 2;
  const wall = b.h;
  const batch = createBatch();
  // Portyk: cztery pilastry, belkowanie i trójkątny naczółek.
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    box([mid + x, 0.35, -0.32], [0.92, 0.7, 0.62], 0xb9ae98);
    box([mid + x, wall / 2, -0.26], [0.62, wall - 0.6, 0.42], WHITE);
    box([mid + x, wall - 0.5, -0.3], [0.86, 0.36, 0.56], WHITE);
  }
  box([mid, wall + 0.08, -0.32], [9.6, 0.75, 0.75], WHITE);
  face(batch, [[mid - 4.9, wall + 0.45, -0.42], [mid + 4.9, wall + 0.45, -0.42], [mid, wall + 2.9, -0.42]], YELLOW);
  for (const side of [-1, 1]) {
    const tilt = Math.atan2(2.45, 4.9);
    box([mid + side * 2.45, wall + 1.72, -0.5], [5.7, 0.26, 0.6], WHITE, [0, 0, -side * tilt]);
  }
  round(put, [mid, wall + 1.35, -0.47], 1.2, PI, 0xb23a30);
  // Drzwi z łukiem i balkon nad nimi.
  box([mid, 1.5, -0.12], [2.1, 3, 0.24], WHITE);
  box([mid, 1.42, -0.26], [1.6, 2.84, 0.08], 0x4b3222);
  box([mid, 1.42, -0.31], [0.05, 2.84, 0.06], 0x2d1d12);
  box([mid, 3.75, -0.85], [4.4, 0.2, 1.5], WHITE);
  for (let i = 0; i <= 12; i++) box([mid - 2.1 + i * 0.35, 4.28, -1.52], [0.06, 0.9, 0.06], 0x2f3335);
  box([mid, 4.74, -1.52], [4.4, 0.07, 0.09], 0x2f3335);
  box([mid, 0.12, -1], [5, 0.24, 1.8], 0x9f978a);
  // Gzymsy na całej długości frontu.
  box([mid, 3.45, -0.06], [length, 0.22, 0.26], WHITE);
  box([mid, wall - 0.08, -0.14], [length + 0.3, 0.3, 0.42], WHITE);

  // Wieża zegarowa: trzon, dzwonnica z żaluzjami, miedziany hełm i latarnia.
  const [t] = b.t;
  const [dx, dz] = [t.at[0] - ring[0][0], t.at[1] - ring[0][1]];
  const turn = Math.atan2(ring[3][1] - ring[0][1], ring[3][0] - ring[0][0]);
  const [x, z] = [dx * Math.cos(turn) + dz * Math.sin(turn), dz * Math.cos(turn) - dx * Math.sin(turn)];
  const half = 2.55;
  box([x, 9.5, z], [half * 2, 19, half * 2], YELLOW);
  for (const [y, wide, high] of [[11.6, 0.55, 0.4], [15.4, 0.4, 0.28], [19, 0.85, 0.5]]) box([x, y, z], [half * 2 + wide, high, half * 2 + wide], WHITE);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box([x + sx * half, 9.6, z + sz * half], [0.55, 18.6, 0.55], WHITE);
  for (let i = 0; i < 4; i++) {
    const yaw = (i * PI) / 2;
    const at = (y, d = half) => [x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d];
    clock(m, at(17.2), 2.5, yaw);
    box(at(13.5), [1.35, 2.5, 0.16], WHITE, [0, yaw, 0]);
    box(at(13.5, half + 0.08), [1, 2.15, 0.08], 0x2c2b28, [0, yaw, 0]);
    for (let k = 0; k < 7; k++) box(at(12.6 + k * 0.3, half + 0.13), [1, 0.05, 0.12], 0x6b6252, [0, yaw, 0]);
  }
  put(dome, [x, 19.2, z], [half * 1.5, 3.9, half * 1.5], COPPER, [0, PI / 4, 0]);
  put(drum, [x, 23.3, z], [0.85, 1.7, 0.85], WHITE);
  for (let i = 0; i < 8; i++) box([x + Math.sin((i * PI) / 4) * 0.82, 23.3, z + Math.cos((i * PI) / 4) * 0.82], [0.3, 1.2, 0.06], 0x2c2b28, [0, (i * PI) / 4, 0]);
  put(dome, [x, 24.1, z], [1.35, 2, 1.35], COPPER, [0, PI / 4, 0]);
  box([x, 27, z], [0.09, 2.4, 0.09], 0xc9a545);
  put(drum, [x, 26.4, z], [0.2, 0.36, 0.2], 0xc9a545);
  batch.addTo(root, plasterTrim(), { shadow: true });
  return m.done();
}

// Dworzec: wejście z zadaszeniem, duży zegar i gzymsy na froncie od miasta.
export function station(scene, b, edge, base) {
  const m = frontPlace(scene, edge, base);
  const { box, length } = m;
  const mid = length / 2;
  const wide = Math.min(length - 0.6, 13);
  box([mid, 3.65, -1.9], [wide, 0.24, 3.9], 0x3b4247);
  box([mid, 3.82, -1.9], [wide + 0.2, 0.1, 4.1], 0x9ba3a6);
  for (const x of [-0.46, -0.16, 0.16, 0.46]) {
    box([mid + x * wide, 1.8, -3.5], [0.17, 3.6, 0.17], 0x3b4247);
    box([mid + x * wide, 3.3, -2.9], [0.09, 0.09, 1.3], 0x3b4247, [0.5, 0, 0]);
  }
  for (const x of [-1.5, 0, 1.5]) {
    box([mid + x, 1.35, -0.1], [1.3, 2.7, 0.18], 0x514a40);
    box([mid + x, 1.5, -0.21], [1.02, 2.1, 0.05], 0x8fa3ad);
  }
  box([mid, b.h + 0.4, -0.2], [4.2, 2.6, 0.7], 0xd9ccb4);
  box([mid, b.h + 1.8, -0.2], [4.6, 0.3, 0.95], WHITE);
  clock(m, [mid, b.h + 0.45, -0.55], 1.9, PI);
  box([mid, b.h - 0.15, -0.12], [length, 0.35, 0.4], WHITE);
  return m.done();
}
