// Drobiazgi na ulicach: latarnie, drzewa i mur dookoła miasta (auta jeżdżą — trafficFlow.js).
import * as THREE from 'three';
import { addBox, plainMaterial } from './builders.js';
import { CITY_HALF, ROADS } from './layout.js';
import { GATE_WIDTH } from './fortuna.js';

const SIDEWALK = 5.6; // odległość od środka ulicy do miejsca na chodniku

// Miejsca wzdłuż ulicy co 12 m (±6, ±18, ...), z pominięciem skrzyżowań z ulicami w drugą stronę.
function spotsAlong(axis) {
  const crossings = ROADS.filter((r) => r.axis !== axis).map((r) => r.at);
  const spots = [];
  for (let s = 6; s <= CITY_HALF - 6; s += 12) spots.push(-s, s);
  return spots.filter((s) => crossings.every((at) => Math.abs(s - at) >= 8));
}

// Latarnie stoją wzdłuż ulic wschód-zachód.
function addLamps(scene, solids) {
  const pole = plainMaterial(0x333333);
  const bulb = plainMaterial(0xfff2c0, { emissive: 0xffe08a, emissiveIntensity: 1 });
  for (const road of ROADS.filter((r) => r.axis === 'x')) {
    for (const x of spotsAlong('x')) for (const z of [road.at - SIDEWALK, road.at + SIDEWALK]) {
      addBox(scene, solids, { x, y: 0, z, w: 0.25, h: 4.5, d: 0.25 }, pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), bulb);
      head.position.set(x, 4.7, z);
      scene.add(head);
    }
  }
}

// Drzewa rosną wzdłuż ulic północ-południe.
function addTrees(scene, solids) {
  const trunk = plainMaterial(0x7a5230);
  const leaves = plainMaterial(0x3f8f3a, { flatShading: true });
  for (const road of ROADS.filter((r) => r.axis === 'z')) {
    for (const z of spotsAlong('z')) for (const x of [road.at - SIDEWALK, road.at + SIDEWALK]) {
      addBox(scene, solids, { x, y: 0, z, w: 0.4, h: 2.2, d: 0.4 }, trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), leaves);
      crown.position.set(x, 3.2, z);
      crown.castShadow = true;
      scene.add(crown);
    }
  }
}

function addCityWall(scene, solids) {
  const wall = plainMaterial(0x8d7b68);
  const len = CITY_HALF * 2 + 2;
  const edge = CITY_HALF + 0.5;
  addBox(scene, solids, { x: 0, y: 0, z: -edge, w: len, h: 3, d: 1 }, wall);
  addBox(scene, solids, { x: 0, y: 0, z: edge, w: len, h: 3, d: 1 }, wall);
  addBox(scene, solids, { x: -edge, y: 0, z: 0, w: 1, h: 3, d: len }, wall);
  // We wschodnim murze jest brama na autostradę (na wysokości głównej ulicy).
  const part = (len - GATE_WIDTH) / 2;
  for (const side of [-1, 1]) {
    addBox(scene, solids, { x: edge, y: 0, z: side * (GATE_WIDTH + part) / 2, w: 1, h: 3, d: part }, wall);
  }
}

export function addProps(scene, solids) {
  addLamps(scene, solids);
  addTrees(scene, solids);
  addCityWall(scene, solids);
}
