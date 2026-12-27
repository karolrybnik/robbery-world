// Budynki przy przejeździe między blokami Orzepowicka 20 i 22, na wzór zdjęcia: stacja transformatorowa, stary budynek
// ze stromym dachem i dodatki na blokach (napis, okienka piwnic, rura). Strony, których nie widać na zdjęciu, są gładkie.
import * as THREE from 'three';
import { boxWalls, createBatch, frontPlace, gable } from './placeParts.js';
import { painted } from './landmark.js';
import { bothSidesLit, flatShape } from './batch.js';
import { toPoints } from './marokoMap.js';
import { texturedMaterial } from './textures.js';
import { terrainAt } from './terrain.js';
import { makeSignTexture } from './builders.js';

const BLUE = 0x6d828c; // blacha drzwi stacji
const SOIL = 1; // o tyle metrów ściany wchodzą w ziemię, bo teren nie jest równy
const looks = {};
const once = (name, make) => (looks[name] ??= make());
const plaster = () => once('plaster', () => {
  const material = bothSidesLit(texturedMaterial('plaster', 1, 1, 0xffffff, { roughness: 0.9 }));
  material.color.setScalar(1.65); // zdjęcie tynku jest ciemne
  return material;
});
const papa = () => once('papa', () => bothSidesLit(texturedMaterial('asfalt', 1, 1)));
const redTiles = () => once('tiles', () => bothSidesLit(texturedMaterial('dachowka', 1, 1, 0x97bfff)));

// Obrazek w skali: PX pikseli na metr, 0 = lewy górny róg.
const PX = 180;
const picture = (id, w, h, draw) => painted(id, Math.round(w * PX), Math.round(h * PX), (c, cw, ch, random) => {
  c.scale(PX, PX);
  draw(c, random);
}, { roughness: 0.75 });
const rect = (c, x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
function letters(c, text, x, y, size, color, weight = '') {
  c.fillStyle = color;
  c.font = `${weight} ${size}px Arial`;
  c.textAlign = 'center';
  c.fillText(text, x, y);
}
function warning(c, x, y, size) { // żółta tabliczka z trójkątem i błyskawicą
  rect(c, x - size * 0.62, y - size * 0.6, size * 1.24, size * 1.35, '#e2a31f');
  c.strokeStyle = c.fillStyle = '#1b1a17';
  c.lineWidth = size * 0.07;
  c.beginPath();
  for (const [dx, dy] of [[0, -0.42], [0.42, 0.32], [-0.42, 0.32]]) c.lineTo(x + dx * size, y + dy * size);
  c.closePath();
  c.stroke();
  c.beginPath();
  for (const [dx, dy] of [[0.06, -0.22], [-0.12, 0.08], [0, 0.06], [-0.05, 0.27], [0.13, -0.03], [0.01, 0]]) c.lineTo(x + dx * size, y + dy * size);
  c.fill();
}
function sheet(c, random, w, h) { // malowana blacha: plamy i rysy
  rect(c, 0, 0, w, h, '#6d828c');
  for (let i = 0; i < 60; i++) rect(c, random() * w, random() * h, 0.01 + random() * 0.14, 0.004 + random() * 0.05, random() < 0.5 ? '#ffffff0b' : '#00000010');
  c.strokeStyle = '#39454c';
  c.lineWidth = 0.02;
  c.strokeRect(0.01, 0.01, w - 0.02, h - 0.02);
}
const HINGES = [0.32, 0.55, 0.82];

// Drzwi do transformatora: dwa skrzydła, kratki na dole, tabliczki i bazgroły.
const wideDoor = (w, h) => picture('stacjaTR', w, h, (c, random) => {
  sheet(c, random, w, h);
  rect(c, w / 2 - 0.008, 0, 0.016, h, '#3c484e');
  for (const x of [0.09, w / 2 + 0.07]) {
    rect(c, x, h - 0.78, w / 2 - 0.16, 0.7, '#262b2e');
    for (let y = 0; y < 14; y++) rect(c, x, h - 0.76 + y * 0.05, w / 2 - 0.16, 0.012, '#59666c');
  }
  for (const y of HINGES) for (const x of [0, w - 0.03]) rect(c, x, h * y, 0.03, 0.1, '#23292c');
  letters(c, 'TR', w * 0.27, 0.8, 0.16, '#d9dedd');
  rect(c, w * 0.6, 0.27, 0.29, 0.2, '#eceeea');
  for (let i = 0; i < 4; i++) rect(c, w * 0.6 + 0.09, 0.3 + i * 0.04, 0.17, 0.014, '#54585a');
  rect(c, w * 0.6 + 0.02, 0.31, 0.05, 0.1, '#222');
  rect(c, w * 0.72, 0.51, 0.14, 0.18, '#5a6a72');
  // Czarne bazgroły sprejem.
  c.strokeStyle = '#15171a';
  c.lineCap = 'round';
  const spray = (wide, ...points) => {
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i += 2) c.quadraticCurveTo(...points[i], ...points[i + 1]);
    c.stroke();
  };
  spray(0.05, [0.66, 1.15], [0.72, 0.74], [1.06, 0.72]);
  spray(0.035, [0.86, 0.95], [0.78, 1.45], [0.98, 1.55], [1.2, 1.5], [1.1, 1.05], [1.02, 0.85], [0.94, 1.02]);
  spray(0.045, [1.34, 0.98], [1.6, 1.02], [1.5, 1.26], [1.3, 1.36], [1.26, 1.12], [1.28, 0.98], [1.4, 1]);
  spray(0.04, [1.14, 1.62], [1.36, 1.34], [1.56, 1.5]);
  spray(0.03, [0.8, 1.66], [0.98, 1.74], [0.96, 1.4]);
  spray(0.05, [1.2, 1.72], [1.4, 1.56], [1.58, 1.66]);
  for (const x of [1.36, 1.5]) spray(0.05, [x, 0.8], [x + 0.03, 0.82], [x + 0.01, 0.86]);
  warning(c, w * 0.78, 1.05, 0.2);
});
const smallDoor = (w, h) => picture('stacjaNN', w, h, (c, random) => {
  sheet(c, random, w, h);
  for (const y of HINGES) rect(c, w - 0.03, h * y, 0.03, 0.1, '#23292c');
  rect(c, 0.04, h * 0.5, 0.04, 0.12, '#23292c');
  letters(c, 'nN', w / 2, 0.33, 0.15, '#dfe3e1');
  rect(c, w * 0.28, 0.4, w * 0.46, 0.18, '#e2a31f');
  letters(c, 'R 0247', w * 0.51, 0.54, 0.12, '#1b1a17', 'bold');
  warning(c, w * 0.5, 0.78, 0.17);
});

// Stacja transformatorowa. Wysokości podajemy od poziomu morza gry (jak na zdjęciu), stąd up().
export function substation(scene, b, ring, base) {
  const west = frontPlace(scene, [ring[3], ring[0]], base); // x od południowego rogu, wejścia są od strony ujemnych z
  const { box, panel, root, length } = west;
  const deep = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]);
  const up = (y) => y - base;
  const at = (s) => length - s; // na zdjęciu mierzyliśmy od północnego rogu
  const ground = up(terrainAt((ring[3][0] + ring[0][0]) / 2, (ring[3][1] + ring[0][1]) / 2));
  const walls = createBatch();
  const top = createBatch();
  boxWalls(walls, [0, length], [0, deep], [-SOIL, b.h], 0xf0f3ee, [3, 3]);
  flatShape(top, [[0, 0], [length, 0], [length, deep], [0, deep]], b.h + 0.045, 5, 0x9a9a98);
  walls.addTo(root, plaster(), { shadow: true });
  top.addTo(root, papa());
  for (const [x, z, w, d] of [[length / 2, 0, length + 0.16, 0.1], [length / 2, deep, length + 0.16, 0.1], [0, deep / 2, 0.1, deep], [length, deep / 2, 0.1, deep]]) box([x, b.h, z], [w, 0.12, d], 0x3a3836);
  box([at(0.21), (b.h + ground) / 2, -0.03], [0.42, b.h - ground, 0.08], 0x2b3037); // ciemny pas przy bloku
  const small = up(0.82) - ground;
  box([at(1.53), ground + small / 2, -0.02], [1.12, small + 0.06, 0.05], 0x4c5a61);
  panel([at(1.53), ground + small / 2, -0.055], 1.06, small, smallDoor(1.06, small));
  const wide = up(1.05) - ground;
  box([at(4.02), ground + wide / 2, -0.02], [1.7, wide + 0.04, 0.05], 0x4c5a61);
  panel([at(4.02), ground + wide / 2, -0.055], 1.64, wide, wideDoor(1.64, wide));
  box([at(4.04), up(1.5), -0.07], [2.6, 0.9, 0.12], BLUE); // blaszana osłona nad drzwiami
  box([at(1.59), up(1.6), -0.02], [0.18, 0.18, 0.05], 0x24282b);
  for (let i = 0; i < 4; i++) box([at(1.59), up(1.54) + i * 0.04, -0.05], [0.15, 0.012, 0.02], 0x747b7e);
  for (const x of [length * 0.3, length * 0.7]) box([x, b.h - 0.7, deep + 0.02], [0.6, 0.3, 0.06], 0x2f3438); // kratki od podwórka
  west.done();
}

// Tynk starego budynku: dół pomalowany na jasnoszaro, góra surowa, we wnęce wysokie ciemne drzwi.
const oldPlaster = (w, h, line, niche) => picture('staryTynk', w, h, (c, random) => {
  rect(c, 0, 0, w, h, '#8f8b83');
  for (let i = 0; i < 5200; i++) rect(c, random() * w, random() * line * 1.05, 0.015 + random() * 0.05, 0.01 + random() * 0.05, ['#ffffff16', '#00000018', '#5a554c22', '#c9c4b81c'][i % 4]);
  for (let i = 0; i < 90; i++) rect(c, random() * w, 0, 0.02 + random() * 0.2, line * (0.15 + random() * 0.7), '#2b272212'); // zacieki spod rynny
  c.fillStyle = '#a6adb1';
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w + 0.2; x += 0.2) c.lineTo(x, line + (random() - 0.5) * 0.05);
  c.lineTo(w, h);
  c.fill();
  for (let i = 0; i < 260; i++) rect(c, random() * w, line + random() * (h - line), 0.05 + random() * 0.4, 0.01 + random() * 0.09, i % 2 ? '#ffffff0a' : '#0000000a');
  for (let i = 0; i < 160; i++) rect(c, random() * w, h - 1.1 - random() * 0.35, 0.03 + random() * 0.2, 0.5, '#4b483f18'); // brud przy ziemi
  rect(c, niche.x, niche.y, niche.w, h, '#5d666d');
  rect(c, niche.x, niche.y, 0.1, h, '#3c4247');
  rect(c, niche.x, niche.y, niche.w, 0.09, '#30353a');
});

// Stary budynek ze stromym dachem. Układ: x od rogu przy bloku 20 na wschód, z w głąb (na południe).
export function cottage(scene, b, ring, base) {
  const m = frontPlace(scene, [ring[0], ring[1]], base);
  const { box, beam, panel, root, length } = m;
  const deep = 12.02;
  const rise = 5.8;
  const eaves = 0.35;
  const walls = createBatch();
  const tiles = createBatch();
  const top = createBatch();
  boxWalls(walls, [0, length], [0, deep], [-SOIL, b.h], 0xffffff, [3, 3]);
  gable(tiles, walls, [0, length], [0, deep], b.h, rise, false, eaves);
  boxWalls(walls, [0, 8.4], [deep, 14.07], [-SOIL, 3], 0xffffff, [3, 3]); // niska przybudówka z tyłu
  flatShape(top, [[-0.1, deep], [8.5, deep], [8.5, 14.2], [-0.1, 14.2]], 3.02, 5, 0x9a9a98);
  walls.addTo(root, plaster(), { shadow: true });
  tiles.addTo(root, redTiles(), { shadow: true });
  top.addTo(root, papa(), { shadow: true });

  const up = (y) => y - base;
  const high = b.h + SOIL;
  const far = (s) => length - s; // na zdjęciu mierzyliśmy od wschodniego rogu
  panel([length / 2, b.h - high / 2, -0.015], length, high, oldPlaster(length, high, b.h - up(1.85), { x: 9.5, y: b.h - up(1.54), w: 0.84 }));
  // Okap: ciemna deska, rynna i pomarańczowe gąsiory na kalenicy i przy bloku.
  const drop = (rise * eaves) / (deep / 2);
  for (const z of [-eaves, deep + eaves]) {
    box([length / 2, b.h - drop - 0.12, z + (z < 0 ? 0.14 : -0.14)], [length + 0.5, 0.26, 0.26], 0x2a2624);
    beam([-0.1, b.h - drop - 0.02, z], [length + eaves, b.h - drop - 0.02, z], 0.075, 0x2f2c2b);
  }
  beam([-0.1, b.h + rise + 0.02, deep / 2], [length + eaves, b.h + rise + 0.02, deep / 2], 0.13, 0x8a4a3c);
  const slope = Math.atan2(rise, deep / 2);
  const onRoof = (x, z, lift) => [x, b.h + (rise * z) / (deep / 2) + lift * Math.cos(slope), z - lift * Math.sin(slope)]; // punkt na północnej połaci
  for (const x of [0.02, length + eaves]) beam(onRoof(x, -eaves, 0.03), onRoof(x, deep / 2, 0.03), 0.09, x < 1 ? 0xb5492c : 0x8a4a3c);
  for (const s of [9.2, 10.6, 12]) { // okna w dachu
    box(onRoof(far(s), 2.3, 0.05), [0.86, 0.12, 1.3], 0x3b3f42, [-slope, 0, 0]);
    box(onRoof(far(s), 2.3, 0.115), [0.68, 0.02, 1.1], 0x9fb4c0, [-slope, 0, 0]);
  }
  // Skrzynki na ścianie: żółta gazowa, szare liczniki i biała tabliczka.
  box([far(8.4), up(-0.72), -0.09], [0.34, 0.56, 0.16], 0xd8a63c);
  box([far(8.4), up(-0.62), -0.18], [0.1, 0.12, 0.02], 0x2c2a26);
  beam([far(8.4), up(-1.0), -0.09], [far(8.4), up(-1.7), -0.09], 0.025, 0xb9a05a);
  for (const [s, y, w, h] of [[11.05, -0.62, 0.62, 0.78], [12.1, -0.28, 0.42, 0.72]]) {
    box([far(s), up(y), -0.03], [w, h, 0.05], 0xaab2b5);
    box([far(s), up(y), -0.058], [w - 0.06, h - 0.06, 0.012], 0x9ba4a8);
  }
  box([far(12.1), up(0.02), -0.07], [0.2, 0.1, 0.01], 0xd9c23c);
  box([far(12.45), up(1.72), -0.02], [0.32, 0.26, 0.04], 0x7d8488);
  // Od podwórka: drzwi, okno i szyld sklepu z mapy. Tej strony nie ma na zdjęciu.
  const yard = (z) => up(terrainAt(ring[1][0] + (ring[2][0] - ring[1][0]) * (z / deep), ring[1][1] + (ring[2][1] - ring[1][1]) * (z / deep)));
  const door = yard(4);
  box([length + 0.02, door + 1.08, 4], [0.06, 2.16, 1.1], 0x4a4f53);
  box([length + 0.04, door + 1.3, 4], [0.05, 1.5, 0.85], 0x8fa3ad);
  box([length + 0.02, door + 1.55, 7.6], [0.06, 1.5, 2.6], 0xe9e9e4);
  box([length + 0.04, door + 1.55, 7.6], [0.05, 1.34, 2.44], 0x6f838d);
  if (b.sign) {
    const board = once('board', () => new THREE.MeshStandardMaterial({ map: makeSignTexture(b.sign, '#1d3557', '#ffffff'), roughness: 0.6 }));
    panel([length + 0.06, door + 3, 5.8], 4, 1, board, 0xffffff, Math.PI / 2);
  }
  m.done();
}

// Małe okienko piwnicy na ścianie z układu frontPlace. z = gdzie jest ściana.
function cellarWindow({ box }, x, y, z = 0) {
  box([x, y, z - 0.02], [0.78, 0.5, 0.06], 0xe4e4e0);
  box([x, y, z - 0.045], [0.6, 0.34, 0.04], 0x20262b);
}

const lettering = () => painted('orzepowicka22', 1024, 128, (c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#4d5052';
  c.font = 'bold 112px Arial';
  c.textAlign = 'center';
  c.fillText('ORZEPOWICKA 22', w / 2, 104, w - 12);
}, { transparent: true, depthWrite: false });

const DRESS = {
  // Blok 22: napis na ścianie szczytowej, zielony łuk przy jej drugim końcu i okienka piwnic pod balkonami.
  block22(scene, b, ring, base) {
    const side = frontPlace(scene, [ring[3], ring[0]], base);
    const y = terrainAt(...ring[3]) - base + 0.75;
    for (let s = 2.1; s < side.length - 1; s += 3) if ((s % 28.1) < 11.6 || (s % 28.1) > 16.5) cellarWindow(side, s, y, 1.15);
    side.done();
    const end = frontPlace(scene, [ring[2], ring[3]], base);
    end.panel([end.length - 3.5, 4.75 - base, -0.02], 5.6, 0.7, lettering());
    end.box([1.5, b.h / 2 + 3, -0.02], [2.2, b.h - 7, 0.04], b.a);
    end.done();
  },
  // Blok 20: okienka piwnic w podmurówce i gruba srebrna rura przy zielonym pasie.
  block20(scene, b, ring, base) {
    const front = frontPlace(scene, [ring[0], ring[1]], base);
    const { length, beam } = front;
    for (let s = 1.6; s < length; s += 3.08) cellarWindow(front, length - s, -0.75);
    beam([length - 6.36, -1.6, -0.16], [length - 6.36, b.h, -0.16], 0.1, 0xb9bcbf);
    front.done();
  },
};
export const dressBlock = (scene, b, base) => DRESS[b.dress](scene, b, toPoints(b.p), base);
