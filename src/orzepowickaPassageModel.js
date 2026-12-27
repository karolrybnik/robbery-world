// Rzeczy na ziemi przy przejeździe między blokami Orzepowicka 20 i 22: krawężniki, podesty ze schodami, słupki, donice,
// rower, lustro i plac zabaw. Położenie i wymiary: orzepowickaPassage.js.
import * as THREE from 'three';
import { landmark, painted, randomSequence } from './landmark.js';
import { place } from './placeParts.js';
import { streetBike } from './streetBike.js';
import {
  BOLLARDS, DECK, ENTRIES, GAS, GUARD, LANE, LOW_RAIL, MIRROR, PLANTERS, PLAYGROUND, RACK, TURN, deckLevel, edgeOf, playFence, playPoint, railings, stairsOf, wallPoint,
} from './orzepowickaPassage.js';
import { terrainAt } from './terrain.js';

const [RED, WHITE] = [0xc4202b, 0xf1efe9];
const BROWN = 0x59443a; // stal i deski podestu
const KERB = [0x9c9b97, 0xa7a5a0, 0x949390, 0xa19f99];
const GREEN = 0x3fae3f;
const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
const disc = new THREE.CircleGeometry(0.5, 28);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Krawężniki z kawałków po metrze, po obu stronach kostki.
function kerbs({ box }) {
  const lines = [edgeOf(1, LANE.w / 2 + 0.07).slice(1, -1), edgeOf(-1, LANE.w / 2 + 0.07).slice(1, 10)];
  for (const line of lines) line.slice(1).forEach((b, i) => {
    const a = line[i];
    const count = Math.max(1, Math.round(long(a, b)));
    for (let k = 0; k < count; k++) {
      const [from, to] = [mix(a, b, k / count), mix(a, b, (k + 1) / count)];
      const [x, z] = mix(from, to, 0.5);
      const [low, high] = [terrainAt(...from), terrainAt(...to)];
      const turn = new THREE.Euler(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(high - low, long(from, to)), 'YZX'); // leży równo z ziemią
      box([x, (low + high) / 2 - terrainAt(x, z) + 0.02, z], [long(from, to) + 0.02, 0.2, 0.15], KERB[(i + k) % 4], new THREE.Quaternion().setFromEuler(turn));
    }
  });
}

// Podest przy wejściu do bloku 20, schody i balustrada z pionowych desek. Układ: x = metry od rogu bloku, z = metry od ściany, y od poziomu morza gry.
function entries(parent) {
  const { box, beam, done } = place(parent, ...wallPoint(0), TURN, 0);
  const level = deckLevel();
  const under = (s, d) => terrainAt(...wallPoint(s, d));
  const { deep, half } = DECK;
  for (const entry of ENTRIES) {
    const { s, deck: [from, to] } = entry;
    const { count, run, foot } = stairsOf(entry);
    const [middle, wide] = [(from + to) / 2, to - from];
    box([middle, level - 0.04, deep / 2], [wide, 0.08, deep], 0x54443a);
    box([middle, level - 0.2, deep - 0.05], [wide, 0.26, 0.1], BROWN);
    for (const x of [from, to]) box([x, level - 0.2, deep / 2], [0.1, 0.26, deep], BROWN);
    const posts = Math.max(2, Math.ceil(wide / 3.2) + 1);
    for (let i = 0; i < posts; i++) {
      const x = from + 0.06 + ((wide - 0.12) * i) / (posts - 1);
      const low = under(x, deep) - 0.2;
      box([x, (level + low) / 2, deep - 0.06], [0.11, level - low, 0.11], BROWN);
    }
    const high = level - foot;
    for (let i = 0; i < count - 1; i++) {
      const top = level - (high * (i + 1)) / count;
      box([s, top - 0.03, deep + (i + 0.5) * DECK.step], [half * 2, 0.06, DECK.step + 0.02], 0x6d5a4c);
    }
    for (const side of [-1, 1]) { // policzki schodów
      const angle = Math.atan2(high, run);
      box([s + side * half, level - high / 2 - 0.12, deep + run / 2], [0.06, 0.26, Math.hypot(high, run)], BROWN, [angle, 0, 0]);
    }
  }
  for (const [[s0, d0], [s1, d1]] of railings()) {
    const slope = d1 > deep + 0.01; // przy schodach poręcz schodzi razem z nimi
    const length = Math.hypot(s1 - s0, d1 - d0);
    const entry = ENTRIES.reduce((best, e) => (Math.abs(e.s - s0) < Math.abs(best.s - s0) ? e : best));
    const fall = slope ? level - stairsOf(entry).foot : 0;
    const at = (t) => [s0 + (s1 - s0) * t, level - fall * t, d0 + (d1 - d0) * t];
    const lift = ([x, y, z], h) => [x, y + h, z];
    for (const h of [0.12, 1]) beam(lift(at(0), h), lift(at(1), h), 0.028, BROWN, true);
    const slats = Math.max(2, Math.round(length / 0.15));
    for (let i = 0; i <= slats; i++) {
      const edge = i === 0 || i === slats;
      box(lift(at(i / slats), 0.53), edge ? [0.08, 1.06, 0.08] : d0 === d1 ? [0.085, 0.95, 0.025] : [0.025, 0.95, 0.085], edge ? 0x2a1d19 : BROWN);
    }
  }
  done();
}

// Rura w biało-czerwone pasy, prowadzona przez kolejne punkty.
function striped(beam, points, r, first = 0, step = 0.3) {
  let count = first;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const parts = Math.max(1, Math.round(Math.hypot(...b.map((v, k) => v - a[k])) / step));
    for (let k = 0; k < parts; k++) beam(mix(a, b, k / parts), mix(a, b, (k + 1) / parts), r, count++ % 2 ? WHITE : RED);
  }
}

// Tarcza lustra z namalowanym odbiciem: niebo, dwa bloki i szara droga, wygięte jak w wypukłym szkle.
const mirrorFace = () => painted('lustro20', 128, 128, (c) => {
  c.fillStyle = '#c4d3dc';
  c.fillRect(0, 0, 128, 128);
  for (const [color, x, turn] of [['#7c8480', 8, -0.22], ['#5f8f73', 92, 0.22]]) {
    c.save();
    c.translate(x + 14, 90);
    c.rotate(turn);
    c.fillStyle = color;
    c.fillRect(-16, -62, 32, 70);
    c.restore();
  }
  c.fillStyle = '#6d7173';
  c.beginPath();
  c.ellipse(64, 122, 78, 42, 0, 0, 7);
  c.fill();
  c.fillStyle = '#4e6b41';
  c.fillRect(0, 84, 26, 9);
}, { roughness: 0.25 });

function street({ box, beam, put, panel }, random) {
  for (const [x, z] of BOLLARDS) {
    for (const [from, to, color] of [[0, 0.3, WHITE], [0.3, 0.55, RED], [0.55, 0.82, WHITE], [0.82, 1.06, RED]]) beam([x, from, z], [x, to, z], 0.036, color);
  }
  // Barierka: rama z zaokrąglonymi rogami i poprzeczka.
  const [a, b] = GUARD;
  const along = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
  striped(beam, [along(0, 0), along(0, 0.95), along(0.04, 1.06), along(0.1, 1.1), along(0.9, 1.1), along(0.96, 1.06), along(1, 0.95), along(1, 0)], 0.03, 1);
  striped(beam, [along(0, 0.6), along(1, 0.6)], 0.024);
  const [c, d] = LOW_RAIL;
  const count = 3;
  for (let i = 0; i <= count; i++) {
    const [x, z] = mix(c, d, i / count);
    box([x, 0.5, z], [0.08, 1.1, 0.08], BROWN, [0, -TURN, 0]);
    if (i < count) for (const y of [0.35, 0.68, 1.0]) {
      const [u, v] = mix(c, d, (i + 0.5) / count);
      box([u, y, v], [long(c, d) / count, 0.1, 0.04], 0x4a332b, [0, -TURN, 0]);
    }
  }
  // Żółta skrzynka gazowa na nóżce.
  const [gx, gz] = GAS;
  box([gx, 0.86, gz], [0.46, 0.58, 0.26], 0xe0b416, [0, -TURN, 0]);
  box([gx, 1.16, gz], [0.5, 0.03, 0.3], 0xc79d10, [0, -TURN, 0]);
  beam([gx, 0, gz], [gx, 0.6, gz], 0.03, 0xd8cf9a);
  // Betonowe donice z suchymi krzakami.
  for (const [i, [x, z]] of PLANTERS.entries()) {
    put(drum, [x, 0.2, z], [0.74, 0.48, 0.74], 0x4c4e51);
    put(drum, [x, 0.42, z], [0.66, 0.06, 0.66], 0x3a2f26);
    const tall = i === PLANTERS.length - 1 ? 1.25 : 0.45; // ta najbliżej drogi ma duży krzak
    for (let k = 0; k < tall * 26; k++) {
      const turn = random() * Math.PI * 2;
      const lean = random() * 0.55 * tall;
      const foot = [x + Math.cos(turn) * 0.12, 0.42, z + Math.sin(turn) * 0.12];
      const tip = [x + Math.cos(turn) * (0.12 + lean), 0.42 + tall * (0.5 + random() * 0.5), z + Math.sin(turn) * (0.12 + lean)];
      const fork = mix(foot, tip, 0.55);
      beam(foot, tip, 0.006, 0x4b3a30);
      beam(fork, [fork[0] + (random() - 0.5) * 0.4 * tall, tip[1] * (0.8 + random() * 0.2), fork[2] + (random() - 0.5) * 0.4 * tall], 0.004, 0x5d483b);
    }
  }
  // Stojak na rowery: rząd niskich pałąków.
  const [sin, cos] = [Math.sin(RACK.turn), Math.cos(RACK.turn)];
  const rack = (u, y, v) => [RACK.x - 0.45 * cos + u * cos + v * sin, y, RACK.z - u * sin + v * cos];
  for (const v of [-0.95, -0.45]) beam(rack(-0.5, 0.05, v), rack(1.2, 0.05, v), 0.02, 0xaab0b3);
  for (let u = -0.45; u < 1.2; u += 0.2) {
    beam(rack(u, 0.05, -0.95), rack(u, 0.42, -0.8), 0.011, 0xb9bfc2);
    beam(rack(u, 0.42, -0.8), rack(u, 0.42, -0.6), 0.011, 0xb9bfc2);
    beam(rack(u, 0.42, -0.6), rack(u, 0.05, -0.45), 0.011, 0xb9bfc2);
  }
  // Lustro drogowe: wypukła tarcza w obwódce, patrzy na wjazd z ulicy.
  const [mx, mz] = MIRROR;
  const face = Math.atan2(-120 - mx, -165 - mz);
  beam([mx, 0, mz], [mx, 2.75, mz], 0.038, 0x8d9396);
  const out = (t) => [mx + Math.sin(face) * t, 2.45, mz + Math.cos(face) * t];
  put(drum, out(0.07), [0.84, 0.05, 0.84], 0xb8b7a4, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, face, 0, 'YXZ')));
  put(disc, out(0.1), [0.74, 0.74, 1], 0xffffff, [0, face, 0], mirrorFace(), false);
  // Właz na środku jezdni.
  put(drum, [-117.6, 0.012, -163.9], [0.74, 0.03, 0.74], 0x55534f);
  // Ogrodzenie placu zabaw z zielonej siatki.
  const net = painted('siatka20', 256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1f5a3a';
    for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 1.5, h);
    for (let y = 0; y < h; y += 26) g.fillRect(0, y, w, 3);
  }, { transparent: true, depthWrite: false });
  for (const [from, to] of playFence()) {
    const n = Math.max(1, Math.round(long(from, to) / 2.5));
    for (let i = 0; i <= n; i++) {
      const [x, z] = mix(from, to, i / n);
      box([x, 0.65, z], [0.06, 1.4, 0.06], 0x1b4a31, [0, -PLAYGROUND.turn, 0]);
      if (i === n) continue;
      const [u, v] = mix(from, to, (i + 0.5) / n);
      panel([u, 0.68, v], long(from, to) / n, 1.2, net, 0xffffff, -Math.atan2(to[1] - from[1], to[0] - from[0]));
    }
  }
}

function playground({ box, beam }) {
  const at = (u, y, v) => { const [x, z] = playPoint(u, v); return [x, y, z]; };
  const turn = (rx = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, -PLAYGROUND.turn, 0, 'YXZ'));
  // Huśtawka: białe nogi, zielona belka i dwa siedzenia.
  for (const v of [-4, -0.6]) for (const side of [-1, 1]) beam(at(-3.5 + side * 0.95, 0, v), at(-3.5, 2.35, v), 0.05, WHITE);
  beam(at(-3.5, 2.35, -4.2), at(-3.5, 2.35, -0.4), 0.06, GREEN);
  for (const v of [-3.1, -1.5]) {
    for (const side of [-0.22, 0.22]) beam(at(-3.5, 2.35, v + side), at(-3.5, 0.55, v + side), 0.012, 0x8d9396);
    box(at(-3.5, 0.53, v), [0.22, 0.05, 0.5], 0x25282a, turn());
  }
  // Zjeżdżalnia: zielona rynna, podest i drabinka.
  const [top, low] = [1.75, 0.35];
  const [from, to] = [3.1, 0.7];
  const angle = Math.atan2(top - low, from - to);
  const slide = Math.hypot(top - low, from - to);
  box(at(-4.2, (top + low) / 2, (from + to) / 2), [0.55, 0.05, slide], GREEN, turn(-angle));
  for (const side of [-0.28, 0.28]) box(at(-4.2 + side, (top + low) / 2 + 0.1, (from + to) / 2), [0.04, 0.22, slide], GREEN, turn(-angle));
  box(at(-4.2, low - 0.02, to - 0.25), [0.55, 0.05, 0.55], GREEN, turn());
  box(at(-4.2, top, from + 0.4), [0.7, 0.06, 0.8], 0x6b5540, turn());
  for (const side of [-0.33, 0.33]) for (const v of [from + 0.05, from + 0.78]) beam(at(-4.2 + side, 0, v), at(-4.2 + side, 2.6, v), 0.035, GREEN);
  for (let i = 1; i < 6; i++) beam(at(-4.53, i * 0.3, from + 0.85), at(-3.87, i * 0.3, from + 0.85), 0.02, WHITE);
  // Ławka.
  for (let i = 0; i < 3; i++) box(at(3, 0.46, -3.6 + i * 0.14), [1.8, 0.05, 0.11], 0x8a5f3c, turn());
  for (const u of [2.3, 3.7]) box(at(u, 0.23, -3.46), [0.08, 0.46, 0.4], 0x55595c, turn());
}

export function buildPassage(parent) {
  const model = landmark(parent, 0, 0);
  kerbs(model);
  street(model, randomSequence(2022));
  playground(model);
  model.finish();
  entries(parent);
  const { group } = streetBike(0.92, 3);
  group.position.set(RACK.x, terrainAt(RACK.x, RACK.z), RACK.z);
  group.rotation.set(0, RACK.turn, 0.06, 'YXZ');
  parent.add(group);
}
