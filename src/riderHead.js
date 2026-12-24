// Głowa ridera: twarz, włosy, okulary i ozdoba na czubku. Czapki: riderHats.js, kaski: riderHelmet.js. Przód w stronę -Z.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { closedHelmet } from './outfit.js';
import { buildHat } from './riderHats.js';
import { buildHelmet } from './riderHelmet.js';
import { ball, dome, ramp } from './riderShapes.js';
import { addPart } from './scooterParts.js';

const SKULL = [0.083, 0.116, 0.1];
const bigger = (by) => SKULL.map((v) => v * by);
const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 10);

function buildFace(head, skin, { eyes }) {
  const skull = new THREE.SphereGeometry(1, 40, 30);
  const at = skull.attributes.position;
  for (let i = 0; i < at.count; i++) { // broda węższa niż czoło
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const thin = 1 - 0.26 * ramp(-y, 0.15, 1);
    at.setXYZ(i, x * SKULL[0] * thin, y * SKULL[1], z * SKULL[2] * thin - 0.012 * ramp(-y, 0.2, 0.9));
  }
  skull.computeVertexNormals();
  addPart(head, skull, skin, 0, 0, 0);
  const white = plainMaterial(0xffffff, { roughness: 0.3 });
  const iris = plainMaterial(eyes, { roughness: 0.2 });
  const black = plainMaterial(0x0b0c0f, { roughness: 0.2 });
  const brow = plainMaterial(0x2b1d14);
  for (const x of [-0.031, 0.031]) {
    const side = Math.sign(x);
    addPart(head, ball(0.0155), white, x, 0.008, -0.081).scale.set(1.15, 0.85, 0.8);
    addPart(head, ball(0.0082), iris, x * 0.97, 0.008, -0.0905).scale.z = 0.5;
    addPart(head, ball(0.0042), black, x * 0.97, 0.008, -0.0945).scale.z = 0.4;
    addPart(head, capsule(0.0042, 0.026), brow, x, 0.033, -0.0905, 0, side * -0.3, Math.PI / 2 + side * 0.1);
    addPart(head, ball(0.02), skin, side * 0.079, -0.003, 0.004).scale.set(0.45, 1.1, 0.75); // ucho
  }
  addPart(head, capsule(0.0095, 0.022), skin, 0, -0.012, -0.101, -0.25); // nos
  addPart(head, ball(0.0135), skin, 0, -0.025, -0.105).scale.set(1.15, 0.8, 0.9);
  addPart(head, new THREE.TorusGeometry(0.034, 0.0042, 8, 20, 1.3), plainMaterial(0x9f4a45), 0, -0.026, -0.092, -0.15, 0, -Math.PI / 2 - 0.65); // uśmiech
}

// Linia włosów: nad czołem wysoko, nad uszami niżej, z tyłu do karku. side = kąt od twarzy.
const hairline = (side) => 0.52 - 0.35 * ramp(side, 0.75, 1.15) - 0.72 * ramp(side, 1.35, 1.9);

// covered = na głowie jest czapka albo kask: widać tylko to, co wystaje spod spodu.
function buildHair(head, { hair, hairColor }, covered) {
  if (hair === 'none') return;
  const paint = plainMaterial(hairColor, { roughness: 0.85 });
  addPart(head, dome(bigger(['buzz', 'mohawk'].includes(hair) ? 1.035 : 1.08), hairline), paint, 0, 0, 0.004);
  if (hair === 'long') {
    paint.side = THREE.DoubleSide;
    addPart(head, new THREE.CylinderGeometry(0.086, 0.1, 0.25, 28, 1, true, -1.75, 3.5), paint, 0, -0.1, 0.004).scale.z = 1.22;
  }
  if (hair === 'tail') {
    addPart(head, ball(0.026), paint, 0, 0.02, 0.118);
    addPart(head, capsule(0.024, 0.15), paint, 0, -0.07, 0.15, -0.25);
  }
  if (covered) return;
  if (hair === 'short') { // grzywka w bok
    for (let i = 0; i < 7; i++) addPart(head, capsule(0.015, 0.05), paint, -0.054 + i * 0.018, 0.092 - Math.abs(i - 2) * 0.004, -0.066 + Math.abs(i - 3) * 0.006, 1, 0, 0.6);
  }
  if (hair === 'mohawk') {
    for (let i = 0; i < 9; i++) {
      const a = -0.75 + i * 0.3;
      addPart(head, new THREE.ConeGeometry(0.022, 0.085, 10), paint, 0, Math.cos(a) * 0.15, Math.sin(a) * 0.13, a);
    }
  }
  if (hair === 'curly' || hair === 'afro') { // kulki rozłożone równo po głowie
    const [count, size, out] = hair === 'afro' ? [90, 0.05, 1.42] : [80, 0.023, 1.1];
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / count) * 1.5;
      const turn = i * 2.39996;
      const r = Math.sqrt(1 - y * y);
      const [x, z] = [Math.sin(turn) * r, Math.cos(turn) * r];
      if (y < hairline(Math.atan2(Math.abs(x), -z)) + 0.08) continue;
      addPart(head, new THREE.SphereGeometry(size, 10, 8), paint, x * SKULL[0] * out, y * SKULL[1] * out, z * SKULL[2] * out);
    }
  }
}

function buildMask(head, { mask, maskColor, hairColor }) {
  const paint = plainMaterial(maskColor, { roughness: 0.4 });
  const glass = plainMaterial(0x10131a, { roughness: 0.08, metalness: 0.6 });
  if (mask === 'shades') {
    for (const side of [-1, 1]) {
      addPart(head, new THREE.CylinderGeometry(0.025, 0.025, 0.008, 24), glass, side * 0.032, 0.006, -0.106, Math.PI / 2, 0, side * -0.18);
      addPart(head, new THREE.TorusGeometry(0.025, 0.0038, 8, 28), paint, side * 0.032, 0.006, -0.108, 0, side * -0.18);
      addPart(head, new THREE.BoxGeometry(0.005, 0.007, 0.11), paint, side * 0.074, 0.01, -0.05, 0, side * 0.27);
    }
    addPart(head, new THREE.BoxGeometry(0.02, 0.005, 0.005), paint, 0, 0.012, -0.111);
  }
  if (mask === 'goggles') {
    paint.side = THREE.DoubleSide;
    const curve = (r, height, angle) => new THREE.CylinderGeometry(r, r, height, 24, 1, true, Math.PI - angle, angle * 2);
    addPart(head, curve(0.088, 0.066, 1), paint, 0, 0.008, -0.03);
    addPart(head, curve(0.091, 0.046, 0.88), glass, 0, 0.008, -0.03);
    addPart(head, new THREE.CylinderGeometry(1, 1, 0.028, 40, 1, true), paint, 0, 0.008, 0.002).scale.set(0.09, 1, 0.111);
  }
  if (mask === 'bandana' || mask === 'beard') { // dół twarzy: kopuła do góry nogami
    const beard = mask === 'beard';
    const line = beard
      ? (side) => 0.62 - 0.5 * ramp(side, 0.35, 1) + 0.8 * ramp(side, 1.5, 1.8)
      : (side) => 0.1 + 0.25 * ramp(side, 0.6, 2.6);
    const size = beard ? [0.074, 0.126, 0.104] : [0.082, 0.125, 0.112];
    addPart(head, dome(size, line), beard ? plainMaterial(hairColor, { roughness: 0.9 }) : paint, 0, 0, beard ? -0.008 : -0.004).scale.y = -1;
  }
}

// Ozdoba na czubku. x, y, z = jak duża jest głowa razem z kaskiem.
function buildCrest(head, { crest, crestColor }, [x, y, z]) {
  if (crest === 'none') return;
  const paint = plainMaterial(crestColor, { roughness: 0.6 });
  if (crest === 'spikes') {
    for (let i = 0; i < 8; i++) {
      const a = -0.5 + i * 0.28;
      addPart(head, new THREE.ConeGeometry(0.018, 0.075, 8), paint, 0, Math.cos(a) * (y + 0.025), Math.sin(a) * (z + 0.025), a);
    }
    return;
  }
  for (const side of [-1, 1]) {
    if (crest === 'ears') {
      addPart(head, new THREE.ConeGeometry(0.042, 0.09, 4), paint, side * x * 0.62, y * 0.98, 0, 0, Math.PI / 4, side * -0.35).scale.z = 0.5;
      addPart(head, new THREE.ConeGeometry(0.024, 0.058, 4), plainMaterial(0xf9a8d4), side * x * 0.62, y * 0.96, -0.016, 0, Math.PI / 4, side * -0.35).scale.z = 0.5;
      continue;
    }
    for (let i = 0; i < 7; i++) { // róg: coraz cieńszy i coraz bardziej do góry
      const bend = i * 0.24;
      addPart(head, new THREE.CylinderGeometry(0.019 - i * 0.003, 0.022 - i * 0.003, 0.026, 12), paint, side * (x * 0.8 + Math.sin(bend) * 0.06), y * 0.66 + i * 0.019, -0.01, 0, 0, side * (bend - 1.1));
    }
  }
}

// Wszystko, co można założyć na głowę: okulary, kask albo czapka i ozdoba na czubku. Środek głowy w (0, 0, 0).
export function buildHeadwear(head, outfit, real = false) {
  if (!closedHelmet(outfit)) buildMask(head, outfit);
  const helmet = closedHelmet(outfit) || ['jet', 'bmx'].includes(outfit.head);
  if (helmet) buildHelmet(head, outfit);
  else if (outfit.head !== 'bare') buildHat(head, outfit, real);
  buildCrest(head, outfit, helmet ? [0.13, 0.145, 0.15] : [0.085, 0.13, 0.106]);
}

export function buildHead(outfit, skin) {
  const root = new THREE.Group(); // (0, 0, 0) = szyja
  const head = new THREE.Group();
  head.position.set(0, 0.135, -0.015);
  root.add(head);
  const closed = closedHelmet(outfit);
  addPart(root, new THREE.CylinderGeometry(0.052, 0.06, 0.12, 14), closed ? plainMaterial(0x111216, { roughness: 0.8 }) : skin, 0, 0, 0);
  if (!closed) {
    buildFace(head, skin, outfit);
    buildHair(head, outfit, !['bare', 'crown'].includes(outfit.head));
  }
  buildHeadwear(head, outfit);
  return root;
}
