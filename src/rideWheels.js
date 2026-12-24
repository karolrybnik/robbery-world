// Koła hulajnóg i crossów: osobne bryły ze środkiem w (0, 0, 0), żeby mogły się kręcić wokół osi X.
import * as THREE from 'three';
import { Kit, disc } from './rideKit.js';

const TAU = Math.PI * 2;
// Przekrój opony od brzegu felgi przez czoło do drugiego brzegu: [w bok (1 = szerokość), w górę (1 = wysokość gumy)].
const SIDE = [[-0.3, 0], [-0.45, 0.12], [-0.5, 0.45], [-0.47, 0.75], [-0.37, 0.92], [-0.2, 0.985], [-0.07, 1]];
const PROFILE = [...SIDE, ...SIDE.map(([x, y]) => [-x, y]).reverse()];

// Opona z bieżnikiem: rowki ukośnie od środka na boki.
function tyre(kit, radius, wide, inner, { blocks, depth }) {
  const around = kit.fine ? blocks * 4 : 18;
  const profile = kit.fine ? PROFILE : PROFILE.filter((_, i) => i % 3 === 0 || i === PROFILE.length - 1);
  const shape = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(inner + (radius - inner) * y, x * wide)), around);
  const at = shape.attributes.position;
  if (kit.fine) {
    for (let i = 0; i < at.count; i++) {
      const across = Math.abs(profile[i % profile.length][0]);
      if (across > 0.4) continue;
      const step = Math.floor(i / profile.length);
      const groove = (step + Math.round(across * 6)) % 4 === 0 || (across < 0.1 && step % 4 === 2);
      if (!groove) continue;
      const k = 1 - depth / radius;
      at.setX(i, at.getX(i) * k);
      at.setZ(i, at.getZ(i) * k);
    }
    shape.computeVertexNormals();
  }
  kit.add(shape.rotateZ(-Math.PI / 2), 'rubber');
}

function buildScooterWheel(fine, { wheel, tire, slim }, rear) {
  const kit = new Kit(fine);
  const inner = wheel * (slim ? 0.68 : 0.6);
  tyre(kit, wheel, tire, inner, { blocks: slim ? 20 : 15, depth: slim ? 0.002 : 0.005 });
  const lip = tire * 0.33;
  for (const s of [-1, 1]) kit.turned([[s * lip * 0.8, inner - 0.012], [s * (lip + 0.004), inner - 0.006], [s * (lip + 0.004), inner + 0.005], [s * lip * 0.9, inner + 0.007]], 'steel');
  kit.turned([[-lip, inner - 0.004], [lip, inner - 0.004]], 'dark');
  const face = tire / 2 + 0.002; // tu kończy się pokrywa silnika
  const motor = !(slim && rear); // lekka hulajnoga ma silnik tylko z przodu
  if (motor) {
    for (const s of [-1, 1]) {
      kit.turned([[s * lip * 0.8, inner - 0.012], [s * face * 0.82, inner * 0.8], [s * face, inner * 0.66], [s * face, inner * 0.3], [s * (face + 0.006), inner * 0.27], [s * (face + 0.006), 0]], slim ? 'accent' : 'plastic');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        kit.box([0.004, inner * 0.36, 0.011], slim ? 'plastic' : 'steel', s * (face + 0.0005), Math.cos(a) * inner * 0.49, Math.sin(a) * inner * 0.49, a);
      }
      kit.bolts(5, inner * 0.38, s * (face + 0.001), 0.004, 'chrome');
    }
  } else {
    kit.turned([[-face * 0.8, 0], [-face * 0.8, 0.022], [face * 0.8, 0.022], [face * 0.8, 0]], 'dark');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      kit.block([tire * 0.34, inner - 0.022, 0.016], 'dark', 0, Math.cos(a) * inner * 0.56, Math.sin(a) * inner * 0.56, a);
    }
  }
  if (fine && (rear || !slim)) {
    kit.add(disc(inner * 0.92, inner * 0.5, 0.003, { holes: 15 }), 'steel', -face - 0.009);
    kit.bolts(5, inner * 0.42, -face - 0.009, 0.004, 'dark');
  }
  if (fine) kit.rod([lip * 0.5, inner * 0.98, 0], [lip + 0.012, inner * 0.8, 0], 0.003, 'chrome', 6); // wentyl
  return kit.geometry();
}

function buildCrossWheel(fine, { radius, tire }, rear) {
  const kit = new Kit(fine);
  const inner = radius - tire * 0.95;
  const crown = radius - 0.012;
  kit.turned(PROFILE.map(([x, y]) => [x * tire * 0.94, inner + (crown - inner) * y]), 'rubber', [], { smooth: true, segments: fine ? 40 : 18 });
  // Klocki terenowe: dwa rzędy na środku i po jednym na barkach.
  const count = fine ? 25 : 15;
  for (let i = 0; i < count; i++) {
    const knob = (shift, x, r, size, tilt) => {
      const a = ((i + shift) / count) * TAU;
      kit.box(size, 'rubber', x, Math.cos(a) * r, Math.sin(a) * r, a, 0, tilt);
    };
    const long = (TAU * radius) / count;
    for (const s of [-1, 1]) knob(0, s * tire * 0.13, radius - 0.007, [tire * 0.2, 0.016, long * 0.5], 0);
    for (const s of [-1, 1]) knob(0.5, s * tire * 0.36, radius - 0.018, [tire * 0.22, 0.02, long * 0.46], -s * 0.62);
  }
  const lip = tire * 0.3;
  kit.turned([[-lip, inner + 0.004], [-lip, inner - 0.008], [-lip * 0.6, inner - 0.016], [lip * 0.6, inner - 0.016], [lip, inner - 0.008], [lip, inner + 0.004]], 'rims', [], { segments: fine ? 40 : 18 });
  // Szprychy krzyżują się między piastą a felgą.
  const spokes = fine ? 40 : 20;
  for (let i = 0; i < spokes; i++) {
    const s = i % 2 ? 1 : -1;
    const [a, b] = [(i / spokes) * TAU, ((i + (i % 4 < 2 ? 2.6 : -2.6) * (spokes / 40)) / spokes) * TAU];
    kit.rod([s * 0.03, Math.cos(b) * 0.032, Math.sin(b) * 0.032], [s * 0.006, Math.cos(a) * (inner - 0.013), Math.sin(a) * (inner - 0.013)], 0.0021, 'rims', 5);
  }
  kit.turned([[-0.05, 0], [-0.05, 0.022], [-0.036, 0.038], [-0.028, 0.038], [-0.022, 0.024], [0.022, 0.024], [0.028, 0.038], [0.036, 0.038], [0.05, 0.022], [0.05, 0]], 'dark');
  kit.add(disc(radius * 0.4, radius * 0.25, 0.004, { holes: fine ? 25 : 0, hole: 0.0045, segments: fine ? 36 : 14 }), 'steel', -0.056);
  for (let i = 0; i < 5; i++) kit.box([0.004, radius * 0.25, 0.012], 'dark', -0.054, Math.cos((i / 5) * TAU) * radius * 0.15, Math.sin((i / 5) * TAU) * radius * 0.15, (i / 5) * TAU);
  if (rear) kit.add(disc(radius * 0.42, radius * 0.2, 0.005, { holes: fine ? 10 : 0, hole: 0.011, teeth: fine ? 40 : 15 }), 'steel', 0.062);
  return kit.geometry();
}

const made = new Map();
const remember = (key, build) => made.get(key) ?? made.set(key, build()).get(key);

// Kształt koła: ten sam dla wszystkich pojazdów o takich samych wymiarach.
export const scooterWheel = (fine, look, rear) => remember(`${fine} ${look.wheel} ${look.tire} ${look.slim} ${rear}`, () => buildScooterWheel(fine, look, rear));
export const crossWheel = (fine, radius, tire, rear) => remember(`${fine} ${radius} ${tire} ${rear} x`, () => buildCrossWheel(fine, { radius, tire }, rear));
