// Wygląd toru: łąka, asfalt z liniami, bariery (w zakrętach czerwono-białe), drzewa i brama startu.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { bothSidesLit, createBatch, flatShape, wallPiece } from './batch.js';
import { addDashes, addStrip, addTrees } from './marokoModel.js';
import { addPart } from './scooterParts.js';
import { START, TRACK, barriers, centerLine, sideLine, trackTrees } from './track.js';

const MEADOW = 600; // tyle metrów trawy jest dookoła toru (dalej i tak jest mgła)
const PANEL = 12; // długość jednego kawałka bariery

const closed = (line) => [...line, line[0]];

function addBarriers(scene, line) {
  const batch = createBatch();
  for (const ring of barriers(line)) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const bend = a[2] === b[2]; // oba punkty z tego samego zakrętu
      const parts = bend ? 1 : Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PANEL);
      const at = (k) => [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts];
      for (let k = 0; k < parts; k++) {
        const colors = bend ? [0xdc2626, 0xffffff] : [0x9ca3af, 0xd1d5db];
        wallPiece(batch, { a: at(k), b: at(k + 1), y: [0, bend ? 1.8 : 0.9], u: [0, 1], v: [0, 1] }, colors[(bend ? i : k) % 2]);
      }
    });
  }
  batch.addTo(scene, bothSidesLit(plainMaterial(0xffffff, { roughness: 0.7 })));
}

function addGate(scene) {
  const group = new THREE.Group();
  group.position.set(START.x, 0, START.z - 25);
  const post = plainMaterial(0x1f2937);
  for (const side of [-1, 1]) addPart(group, new THREE.BoxGeometry(0.4, 6, 0.4), post, side * (TRACK.width / 2 + 0.4), 3, 0);
  addPart(group, new THREE.BoxGeometry(TRACK.width + 1.2, 0.3, 0.3), post, 0, 6, -0.2);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2.5),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('START', '#111827', '#ffffff'), side: THREE.DoubleSide }),
  );
  sign.position.y = 6;
  group.add(sign);
  scene.add(group);
}

export function buildTrack(scene) {
  const line = centerLine();
  const layers = { grass: createBatch(), asphalt: createBatch(), lines: createBatch() };
  const xs = line.map((p) => p[0]);
  const zs = line.map((p) => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs) - MEADOW, Math.max(...xs) + MEADOW, Math.min(...zs) - MEADOW, Math.max(...zs) + MEADOW];
  flatShape(layers.grass, [[left, top], [right, top], [right, bottom], [left, bottom]], 0, TILE.trawnik);
  addStrip(layers.asphalt, closed(line), TRACK.width, 0.02, TILE.asfalt);
  addDashes(layers.lines, closed(line), 0.03);
  for (const side of [-1, 1]) addStrip(layers.lines, closed(sideLine(line, side * TRACK.line)), 0.25, 0.03, 1);
  addStrip(layers.lines, [[START.x - TRACK.line, START.z - 25], [START.x + TRACK.line, START.z - 25]], 1, 0.03, 1);
  const extra = { depthWrite: false }; // ta sama kolejność warstw co na ulicach miasta
  layers.grass.addTo(scene, texturedMaterial('trawnik', 1, 1, 0xe4e8d0, extra), { order: -4 });
  layers.asphalt.addTo(scene, texturedMaterial('asfalt', 1, 1, 0xffffff, extra), { order: -2 });
  layers.lines.addTo(scene, plainMaterial(0xffffff, extra), { order: -1 });
  addBarriers(scene, line);
  addTrees(scene, trackTrees(line));
  addGate(scene);
}
