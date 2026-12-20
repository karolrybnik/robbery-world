// Dodatki ridera na tułowiu: plecak, łańcuch, peleryna i skrzydła. Przód w stronę -Z. Każdy ma swój kolor albo go nie ma (null).
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { ball, torsoShape } from './riderShapes.js';
import { addPart } from './scooterParts.js';

function buildBackpack(torso, color) {
  const cloth = plainMaterial(color, { roughness: 0.85 });
  const dark = plainMaterial(0x16181d, { roughness: 0.8 });
  addPart(torso, new THREE.CapsuleGeometry(0.115, 0.14, 8, 20), cloth, 0, 0.25, 0.185).scale.set(1.15, 1, 0.75);
  addPart(torso, new THREE.CapsuleGeometry(0.065, 0.05, 6, 16), cloth, 0, 0.17, 0.262, 0, 0, Math.PI / 2).scale.z = 0.5; // kieszeń
  addPart(torso, new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI), dark, 0, 0.42, 0.16);
  for (const side of [-1, 1]) addPart(torso, torsoShape({ from: 0.08, to: 0.5, middle: Math.PI + side * 0.75, half: 0.14, grow: 0.008 }), dark, 0, 0, 0); // szelki
}

function buildChain(torso, color) {
  const metal = plainMaterial(color, { metalness: 0.5, roughness: 0.22 });
  for (let i = 0; i <= 22; i++) { // ogniwa od karku do mostka
    const a = (i / 22 - 0.5) * 2.5;
    const drop = Math.max(0, Math.cos(a * 1.25));
    addPart(torso, new THREE.TorusGeometry(0.011, 0.0042, 6, 12), metal, Math.sin(a) * 0.105, 0.5 - 0.19 * drop, -0.085 - 0.058 * drop, 0, i % 2 ? 1 : 0, a);
  }
  addPart(torso, new THREE.CylinderGeometry(0.026, 0.026, 0.01, 24), metal, 0, 0.285, -0.15, Math.PI / 2);
}

// Płachta od ramion do kolan, na dole szersza i odwiana do tyłu.
function buildCape(torso, color) {
  const sheet = new THREE.PlaneGeometry(1, 1, 18, 12);
  const at = sheet.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, down] = [at.getX(i) * 2, 0.5 - at.getY(i)];
    at.setXYZ(i, x * (0.17 + 0.13 * down), 0.49 - down * 0.72, 0.1 + 0.04 * Math.min(1, down * 6) + 0.2 * down * down - 0.06 * x * x * (1 - down) + 0.014 * Math.sin(x * 9) * down);
  }
  sheet.computeVertexNormals();
  addPart(torso, sheet, plainMaterial(color, { roughness: 0.8, side: THREE.DoubleSide }), 0, 0, 0);
  for (const side of [-1, 1]) addPart(torso, ball(0.018), plainMaterial(0xfacc15, { metalness: 0.5, roughness: 0.3 }), side * 0.12, 0.49, -0.04);
}

function buildWings(torso, color) {
  const feather = plainMaterial(color, { roughness: 0.7 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) { // pióra: coraz krótsze i coraz niżej
      const long = 0.46 - i * 0.032;
      const angle = 0.75 - i * 0.22;
      addPart(torso, ball(1), feather, side * (0.06 + Math.cos(angle) * long * 0.55), 0.34 + Math.sin(angle) * long * 0.55 - i * 0.008, 0.16 + i * 0.006, 0, side * -0.35, side * angle).scale.set(long * 0.5, 0.036, 0.012);
    }
  }
}

const EXTRAS = { backpack: buildBackpack, chain: buildChain, cape: buildCape, wings: buildWings };
export function addRiderExtras(torso, outfit) {
  for (const [id, build] of Object.entries(EXTRAS)) if (outfit[id] !== null) build(torso, outfit[id]);
}
