// Peron z mapy: płyta z kostki, betonowe boki, wiata, ławki, lampy i tablica z nazwą stacji.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { deckHeight, railNear } from './railway.js';
import { box } from './scooterFrame.js';
import { addPart, mergeParts } from './scooterParts.js';
import { terrainAt } from './terrain.js';

const shared = {};
const once = (name, make) => (shared[name] ??= make());
const boards = new Map(); // nazwa stacji → jeden wspólny napis

function furniture({ name, ref, x, z }, y) {
  const group = new THREE.Group(); // X = wzdłuż toru
  group.position.set(x, y, z);
  group.rotation.y = (railNear(x, z, 14)?.heading ?? 0) + Math.PI / 2;
  const [blue, wood, steel] = [once('blue', () => plainMaterial(0x1b3f7a, { roughness: 0.5 })), once('wood', () => plainMaterial(0x8a5a34)), once('steel', () => plainMaterial(0x5b646b, { roughness: 0.5, metalness: 0.3 }))];
  const glass = once('glass', () => new THREE.MeshStandardMaterial({ color: 0x9fb6c4, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide }));
  for (const side of [-3.4, 0, 3.4]) addPart(group, box(0.09, 2.5, 0.09), steel, side, 1.25, 0);
  addPart(group, box(7.4, 0.08, 1.9), blue, 0, 2.54, 0);
  addPart(group, box(6.8, 1.7, 0.03), glass, 0, 1.35, 0);
  for (const side of [-1, 1]) addPart(group, box(5, 0.06, 0.38), wood, 0, 0.48, side * 0.34);
  for (const at of [-22, -11, 11, 22]) { // lampy
    addPart(group, box(0.1, 4.4, 0.1), steel, at, 2.2, 0);
    addPart(group, box(0.18, 0.08, 1.5), steel, at, 4.4, 0);
  }
  if (!boards.has(name)) boards.set(name, new THREE.MeshBasicMaterial({ map: makeSignTexture(name, '#12336e', '#ffffff') }));
  for (const at of [-14, 6.5, 26]) {
    for (const side of [-1.3, 1.3]) addPart(group, box(0.07, 3.1, 0.07), steel, at + side, 1.55, 0);
    for (const way of [1, -1]) {
      addPart(group, new THREE.PlaneGeometry(2.9, 0.72), boards.get(name), at, 2.8, way * 0.05, 0, way > 0 ? 0 : Math.PI);
    }
  }
  mergeParts(group);
  return group;
}

// paving, plain = wspólne zbiorniki trójkątów z railwayModel.js.
export function buildPlatform(group, deck, { paving, plain }) {
  const { ring } = deck;
  const top = ring.map(([x, z]) => deckHeight(deck, x, z));
  const flat = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) for (const i of [a, c, b]) paving.point(ring[i][0], top[i], ring[i][1], [0, 1, 0], ring[i][0] / 2, ring[i][1] / 2, 0xd8d3c8);
  ring.forEach(([ax, az], i) => {
    const j = (i + 1) % ring.length;
    const [bx, bz] = ring[j];
    const far = Math.hypot(bx - ax, bz - az) || 1;
    const out = Math.sign((bz - az) * ((ax + bx) / 2 - deck.x) - (bx - ax) * ((az + bz) / 2 - deck.z)) || 1;
    const normal = [(out * (bz - az)) / far, 0, (-out * (bx - ax)) / far];
    const low = (x, z, y) => Math.min(terrainAt(x, z), y - 0.9) - 0.2;
    const [a, b, c, d] = [[ax, top[i], az], [bx, top[j], bz], [bx, low(bx, bz, top[j]), bz], [ax, low(ax, az, top[i]), az]];
    for (const p of [a, b, c, a, c, d]) plain.point(...p, normal, 0, 0, 0x9c978d);
  });
  group.add(furniture(deck, deckHeight(deck, deck.x, deck.z)));
}
