// Stadion Miejski: tor z sypkiej nawierzchni, murawa, banda z reklamami i obok bieżnia lekkoatletyczna.
// Trybuny rysuje stadiumStands.js, a budynki stadiumBuildings.js. Wszystko stoi w układzie z stadium.js i leży na terenie gry.
import * as THREE from 'three';
import { painted } from './landmark.js';
import { createBatch } from './batch.js';
import { place, repeated } from './placeParts.js';
import { terrainAt } from './terrain.js';
import { texturedMaterial } from './textures.js';
import { BOARD, BOARDS, CAGE, COVERS, DRIVE, FIELD, GATE, INNER, LANES, OUTER, PROMENADE, STADIUM, STANDS, alongStands, ovalAt, steps } from './stadium.js';
import { concrete, floodlit, grain, groundOf, painting, patch, plaster, ridge, strip } from './stadiumShapes.js';
import { buildStands } from './stadiumStands.js';
import { buildClub } from './stadiumBuildings.js';

const LOOP = steps(0, 4, 0.03);
const START = 3; // linia startu na zachodniej prostej, przed krytą trybuną
const ADS = [['ESCOOTER LIFE', '#0f7d78'], ['RYBNIK', '#1f6b46'], ['PUMPTRACK', '#c2410c'], ['STADION MIEJSKI', '#1e3a8a'], ['SKATEPARK', '#7c2d92'], ['ROBBERY WORLD', '#b91c1c'], ['KAMPUS', '#334155'], ['ŻUŻEL', '#a16207']];
const flat = { depthWrite: false }; // jak ulice: rysowane po kolei, bez migotania
const around = (shape, d = 0) => (t) => ovalAt(shape, t, d);
const metres = (v, u) => [v / 6, u / 6];

let shared = null;
function looks() {
  return shared ??= {
    // Obrazek toru: u = wzdłuż (15 m), v = od murawy do bandy. Koleiny biegną wzdłuż jazdy.
    dirt: floodlit(repeated(painted('tor-zuzlowy', 1024, 1024, (c, w, h, random) => {
      c.fillStyle = '#b89a76';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const y = random() * h;
        c.fillStyle = `rgba(${random() < 0.5 ? '96,72,48' : '226,204,172'},${0.05 + random() * 0.13})`;
        c.fillRect(0, y, w, 1 + random() * 9);
      }
      for (const [y, tall, ink] of [[0.78, 0.17, '110,84,56'], [0.93, 0.07, '120,92,64'], [0, 0.2, '226,206,176']]) { // przyczepny ślad przy murawie, luźna nawierzchnia przy bandzie
        c.fillStyle = `rgba(${ink},.26)`;
        c.fillRect(0, y * h, w, tall * h);
      }
      grain(c, w, h, random, 40000, false);
    }, { roughness: 0.97, ...flat }))),
    grass: floodlit(texturedMaterial('grass', 1, 1, 0x7cb868, { roughness: 0.95, ...flat })),
    paving: concrete(flat),
    // Tartan: u = wzdłuż, v = od środka na zewnątrz, z białymi liniami torów.
    lanes: repeated(painted('bieznia', 512, 1024, (c, w, h, random) => {
      c.fillStyle = '#a3473a';
      c.fillRect(0, 0, w, h);
      grain(c, w, h, random, 12000);
      c.fillStyle = '#f3ece4';
      for (let i = 0; i <= LANES.count; i++) c.fillRect(0, Math.min(h - 9, (h * i) / LANES.count), w, 9);
    }, { roughness: 0.95, ...flat })),
    rubber: repeated(painted('tartan', 512, 512, (c, w, h, random) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      grain(c, w, h, random, 12000);
    }, { roughness: 0.95, ...flat })),
    paint: floodlit(new THREE.MeshStandardMaterial({ roughness: 0.8, ...flat })),
    ads: floodlit(repeated(painted('banda', 2048, 80, (c, w, h) => {
      const wide = w / ADS.length;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      ADS.forEach(([text, color], i) => {
        c.fillStyle = i % 2 ? color : '#eeeeea';
        c.fillRect(i * wide, 0, wide, h);
        c.fillStyle = i % 2 ? '#ffffff' : color;
        c.font = '800 40px system-ui, sans-serif';
        c.fillText(text, (i + 0.5) * wide, h / 2 + 2, wide - 26);
      });
    }))),
    net: painted('siatka-klatki', 128, 256, (c, w, h) => {
      c.strokeStyle = '#2f6f70';
      c.lineWidth = 2;
      for (let i = 0; i <= w; i += 16) { c.moveTo(i, 0); c.lineTo(i, h); }
      for (let j = 0; j <= h; j += 16) { c.moveTo(0, j); c.lineTo(w, j); }
      c.stroke();
    }, { transparent: true, depthWrite: false }),
  };
}

// Długość owalu od t = 0, w metrach, żeby obrazek wzdłuż toru się nie rozciągał. Po całym kółku wychodzi pełna liczba powtórzeń.
function along(shape, tile) {
  const straight = 2 * shape.half;
  const bend = Math.PI * shape.r;
  const at = (t) => Math.floor(t / 2) * (straight + bend) + Math.min(1, t % 2) * straight + Math.max(0, (t % 2) - 1) * bend;
  const scale = Math.round(at(4) / tile) / at(4);
  return (t) => at(t) * scale;
}

const mown = (v, u) => { // koszona trawa ma jaśniejsze i ciemniejsze plamy
  const tone = 0.9 + 0.07 * Math.sin(v * 0.21 + Math.sin(u * 0.13) * 1.7) + 0.05 * Math.sin(u * 0.47 + v * 0.09);
  return new THREE.Color(tone * 0.97, tone, tone * 0.94);
};

function speedway({ root, box, beam }, ground) {
  const { dirt, grass, paving, paint, ads } = looks();
  const [track, lawn, stone, lines, white, boards] = Array.from({ length: 6 }, createBatch);
  const length = along({ half: 39.5, r: 39 }, 15);
  strip(track, ground, around(INNER), around(OUTER), LOOP, { parts: 6, y: 0.03, uv: (v, u, t, s) => [length(t), 1 - s] });
  strip(lawn, ground, () => [0, 0], around(INNER), LOOP, { parts: 14, uv: metres, paint: mown });
  strip(lawn, ground, (q) => alongStands(q, 0.2), (q) => alongStands(q, 5), steps(-56, 190, 2.5), { parts: 2, uv: metres, paint: mown });
  // Beton: przejście przed trybunami, promenada za łukiem, plac przed klubem i dojazd do bramy.
  const slab = (q0, q1, d0, d1, y = 0.04) => strip(stone, ground, (q) => alongStands(q, d0), (q) => alongStands(q, d1), steps(q0, q1, 1.5), { parts: Math.ceil((d1 - d0) / 1.5), y, uv: metres });
  for (const s of STANDS) slab(s.from, s.to, s.from < 190 ? 5 : 0.2, s.near);
  slab(190, 204, 0.2, 5);
  slab(244.5, 251, 0.2, 20);
  slab(279, 279 + 2, 0.2, 9);
  for (const place of PROMENADE) slab(...place, 0.1);
  strip(stone, ground, around(OUTER, 0.2), around(OUTER, 9.5), steps(3, 4, 0.03), { parts: 3, y: 0.04, uv: metres });
  patch(stone, ground, DRIVE.v, DRIVE.u, { y: 0.045, uv: metres });
  // Linia startu i cztery pola.
  patch(lines, ground, [-OUTER.r + 0.2, -INNER.r - 0.2], [START - 0.08, START + 0.08], { y: 0.05, uv: metres });
  for (let i = 1; i < 4; i++) {
    const v = -INNER.r - ((OUTER.r - INNER.r) * i) / 4;
    patch(lines, ground, [v - 0.05, v + 0.05], [START, START + 1.6], { y: 0.05, uv: metres });
  }
  ridge(white, ground, around(INNER, -0.1), around(INNER, 0.08), LOOP, 0.07, { color: 0xf4f2ea });
  ridge(white, ground, around(OUTER), around(OUTER, 0.28), steps(GATE.to, 4 + GATE.from, 0.03), 1.2, { color: 0xe2e1da, inner: boards, along: along(OUTER, 32) });
  stone.addTo(root, paving, { order: -3 });
  lawn.addTo(root, grass, { order: -3 });
  track.addTo(root, dirt, { order: -2 });
  lines.addTo(root, paint, { order: -1 });
  white.addTo(root, plaster(), { shadow: true });
  boards.addTo(root, ads);
  // Maszyna startowa: dwa słupki i podniesione taśmy.
  const [a, b] = [-INNER.r - 0.3, -OUTER.r + 0.35];
  for (const v of [a, b]) box([v, ground(v, START) + 1.55, START], [0.16, 3.1, 0.16], 0xd23b2f);
  for (const h of [2.55, 2.8, 3.05]) beam([a, ground(a, START) + h, START], [b, ground(b, START) + h, START], 0.02, 0xffffff);
  for (const q of BOARDS) { // żółte tablice, trochę odchylone do tyłu
    const [v, u] = alongStands(q, BOARD.d);
    const [w, z] = alongStands(q, BOARD.d + 1);
    box([v, ground(v, u) + 0.12 + BOARD.high / 2, u], [BOARD.wide, BOARD.high, 0.07], 0xf0cf2e, [0, Math.atan2(w - v, z - u), 0]);
  }
  for (const side of [GATE.from, GATE.to]) { // skrzydła bramy otwarte na zewnątrz
    const [[v, u], [w, z]] = [ovalAt(OUTER, side, 0.1), ovalAt(OUTER, side, 4.4)];
    box([(v + w) / 2, ground(v, u) + 0.65, (u + z) / 2], [0.12, 1.2, 4.2], 0xd9d8d0, [0, Math.atan2(w - v, z - u), 0]);
  }
}

// Stadion lekkoatletyczny: bieżnia 400 m, boisko, skocznie w dal i klatka do rzutów.
function athletics(parent) {
  const base = terrainAt(FIELD[0], FIELD[1]);
  const m = place(parent, ...FIELD, base);
  const ground = groundOf(FIELD, base);
  const { lanes, rubber, grass, net } = looks();
  const [red, zones, lawn] = Array.from({ length: 3 }, createBatch);
  const wide = LANES.count * LANES.width;
  const length = along(LANES, 6);
  strip(red, ground, around(LANES), around(LANES, wide), LOOP, { parts: 3, y: 0.05, uv: (v, u, t, s) => [length(t), s] });
  patch(red, ground, [-LANES.r - wide, -LANES.r], [LANES.half, LANES.half + 17], { y: 0.045, uv: (v, u) => [u / 6, (-v - LANES.r) / wide] }); // prosta do sprintu
  strip(lawn, ground, () => [0, 0], around(LANES), LOOP, { parts: 14, uv: metres, paint: mown });
  const zone = (color, vs, us, y = 0.04) => patch(zones, ground, vs, us, { y, uv: metres, paint: () => color });
  const bend = (from, to, color) => strip(zones, ground, () => [0, from < 2 ? LANES.half : -LANES.half], around(LANES), steps(from, to, 0.05), { parts: 10, y: 0.035, uv: metres, paint: () => color });
  bend(3, 4, 0x9c4a45); // cały północny łuk
  bend(1, 1.5, 0x9c4a45); // i połowa południowego, przy klatce
  zone(0x7c3b3c, [-34.5, -27], [-42, 40]); // rozbiegi
  for (const [u, v] of [[-39, -34], [-31, -30.6], [28, -34], [36, -30.6]]) {
    zone(0xe9e5da, [v - 0.2, v + 3.2], [u - 4.2, u + 4.2], 0.05);
    zone(0xdcc59a, [v, v + 3], [u - 4, u + 4], 0.055);
  }
  strip(zones, ground, (a) => [20 + Math.sin(a) * 21, 53 - Math.cos(a) * 21], (a) => [20 + Math.sin(a) * 42, 53 - Math.cos(a) * 42], steps(-1.1, -0.65, 0.05), { parts: 8, y: 0.045, uv: metres, paint: () => 0xb5825c }); // sektor rzutów
  lawn.addTo(m.root, grass, { order: -3 });
  zones.addTo(m.root, rubber, { order: -2 });
  red.addTo(m.root, lanes, { order: -1 });
  CAGE.forEach(([v, u], i) => {
    m.beam([v, ground(v, u) - 0.2, u], [v, ground(v, u) + 5.4, u], 0.07, 0x2f9a98);
    if (!i) return;
    const [w, z] = CAGE[i - 1];
    m.panel([(v + w) / 2, ground(v, u) + 2.8, (u + z) / 2], Math.hypot(v - w, u - z), 5, net, 0xffffff, Math.atan2(-(u - z), v - w));
  });
  for (const { v, u, h } of COVERS) {
    const [cv, cu] = [(v[0] + v[1]) / 2, (u[0] + u[1]) / 2];
    m.box([cv, ground(cv, cu) + h / 2, cu], [v[1] - v[0], h, u[1] - u[0]], 0xeeeeea);
  }
  m.done();
}

export function buildStadium(parent) {
  const base = terrainAt(STADIUM[0], STADIUM[1]);
  const m = place(parent, ...STADIUM, base, painting());
  const ground = groundOf(STADIUM, base);
  speedway(m, ground);
  buildStands(m, ground);
  buildClub(m, ground);
  m.done();
  athletics(parent);
}
