// Ogródki kawiarniane, słupy ogłoszeniowe i billboardy. Ostatnia cyfra nazwy to odmiana: kolor parasola albo plakat.
// Imprezy i reklamy na plakatach są wymyślone.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { CHAIRS } from './busStops.js';
import { randomSequence } from './landmark.js';
import { glowAtNight } from './nightLights.js';

const CLOTH = [0xefe6d0, 0x8a2430, 0x2f5b45];
const WOOD = 0x8a6440;
const STEEL = 0x2b2f33;

function cafe({ g }, look) {
  g.rod([0, 0.03, 0], [0, 0.07, 0], 0.3, STEEL, 0, 14);
  g.rod([0, 0.03, 0], [0, 2.62, 0], 0.024, 0xc9c2b2);
  g.rod([0, 0.72, 0], [0, 0.75, 0], 0.37, 0xb98d5c, 0, 20);
  for (const [x, z] of CHAIRS) {
    const [ux, uz] = [Math.sign(x), Math.sign(z)];
    g.box([x, 0.44, z], [0.42, 0.035, 0.42], WOOD);
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.rod([x + p * 0.18, 0, z + q * 0.18], [x + p * 0.18, 0.43, z + q * 0.18], 0.013, STEEL, 0, 5);
    for (const y of [0.62, 0.74, 0.86]) g.box([x + ux * 0.2, y, z + uz * 0.2], [ux ? 0.022 : 0.42, 0.07, uz ? 0.022 : 0.42], WOOD);
    for (const s of [-1, 1]) g.rod([x + ux * 0.2 + uz * s * 0.19, 0.43, z + uz * 0.2 + ux * s * 0.19], [x + ux * 0.2 + uz * s * 0.19, 0.91, z + uz * 0.2 + ux * s * 0.19], 0.013, STEEL, 0, 5);
  }
  // Kwadratowy parasol z falbaną.
  const half = 1.3 * Math.SQRT2;
  g.place(new THREE.ConeGeometry(half, 0.48, 4, 1, true).rotateY(Math.PI / 4), [0, 2.4, 0], CLOTH[look]);
  g.place(new THREE.CylinderGeometry(half, half, 0.17, 4, 1, true).rotateY(Math.PI / 4), [0, 2.09, 0], CLOTH[look]);
  // Na stoliku filiżanki i karta.
  for (const [x, z] of [[-0.17, 0.08], [0.15, -0.11]]) {
    g.rod([x, 0.752, z], [x, 0.76, z], 0.07, 0xf3f1ea, 0, 12);
    g.rod([x, 0.76, z], [x, 0.82, z], 0.03, 0xf3f1ea, 0, 10, 0.042);
  }
  g.box([0.12, 0.83, 0.13], [0.11, 0.16, 0.012], 0x2d4a3c, 0, [0.12, 0.7, 0]);
  // Donica z zielenią między stolikami.
  g.box([1.4, 0.23, 0], [0.34, 0.46, 0.9], 0x5a4636);
  const random = randomSequence(77 + look);
  for (let i = 0; i < 15; i++) g.place(new THREE.IcosahedronGeometry(0.12 + random() * 0.06, 0), [1.4 + (random() - 0.5) * 0.24, 0.52 + random() * 0.24, (random() - 0.5) * 0.76], [0x3f6b36, 0x51803f, 0x35592f, 0xc4485a][i % 7 === 3 ? 3 : i % 3]);
}

const TAU = Math.PI * 2;
// Plakaty: [napis, dopisek, kolory tła, rysunek]. Rysunek dostaje pole 100 × 100.
const POSTERS = [
  ['KINO LETNIE', 'piątki · 21:00 · wstęp wolny', ['#141a3c', '#5b3a86'], (c) => {
    c.fillStyle = 'rgba(255,240,180,.35)'; c.beginPath(); c.moveTo(18, 78); c.lineTo(96, 20); c.lineTo(96, 66); c.fill();
    c.fillStyle = '#f2e9cf'; c.fillRect(8, 68, 26, 20);
    for (const x of [14, 28]) { c.beginPath(); c.arc(x, 60, 9, 0, TAU); c.fill(); }
    for (let i = 0; i < 20; i++) c.fillRect((i * 37) % 97, (i * 23) % 50, 1.4, 1.4);
  }],
  ['JARMARK', 'na Rynku · miody, sery, ceramika', ['#f3c64e', '#e07a2e'], (c) => {
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#7a4524'; c.fillRect(5 + i * 32, 60, 26, 26);
      for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? '#fff7e2' : '#b52b2b'; c.fillRect(3 + i * 32 + k * 6, 44, 6, 16); }
    }
    for (let i = 0; i < 9; i++) { c.fillStyle = ['#b52b2b', '#2f6b8a', '#fff7e2'][i % 3]; c.beginPath(); c.moveTo(i * 11, 14); c.lineTo(i * 11 + 10, 14); c.lineTo(i * 11 + 5, 26); c.fill(); }
  }],
  ['ESCOOTER CUP', 'skatepark · sobota · 12:00', ['#0f7d78', '#e9d14b'], (c) => {
    c.strokeStyle = '#16191c'; c.lineCap = 'round'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(20, 74); c.lineTo(66, 66); c.lineTo(56, 18); c.moveTo(44, 21); c.lineTo(68, 15); c.stroke();
    for (const [x, y] of [[20, 78], [72, 68]]) { c.beginPath(); c.arc(x, y, 7, 0, TAU); c.stroke(); }
    c.fillStyle = '#16191c55'; c.beginPath(); c.moveTo(0, 100); c.quadraticCurveTo(60, 98, 100, 78); c.lineTo(100, 100); c.fill();
  }],
  ['WIECZÓR JAZZOWY', 'park · niedziela · 18:00', ['#3a1030', '#c4433f'], (c) => {
    c.fillStyle = '#f0c65a';
    c.beginPath(); c.ellipse(38, 70, 17, 13, 0.6, 0, TAU); c.ellipse(52, 56, 11, 9, 0.6, 0, TAU); c.fill();
    c.save(); c.translate(54, 54); c.rotate(-0.75); c.fillRect(0, -2.4, 46, 5); c.restore();
    c.fillStyle = '#3a1030'; c.beginPath(); c.arc(43, 65, 5, 0, TAU); c.fill();
  }],
];
const BILLBOARDS = [
  ['KAWA NA WYNOS', 'dzień zaczyna się w centrum', ['#4a2c1b', '#c78a4a'], (c) => {
    c.fillStyle = '#f7f1e4'; c.beginPath(); c.moveTo(28, 26); c.lineTo(72, 26); c.lineTo(65, 92); c.lineTo(35, 92); c.fill();
    c.fillStyle = '#8a5530'; c.fillRect(30.5, 46, 39, 24); c.fillStyle = '#2b1a10'; c.fillRect(25, 18, 50, 9);
  }],
  ['LODY Z RYNKU', 'jedna gałka to za mało', ['#7fd0dd', '#f7b6c8'], (c) => {
    c.fillStyle = '#d99a4e'; c.beginPath(); c.moveTo(33, 48); c.lineTo(67, 48); c.lineTo(50, 98); c.fill();
    for (const [x, y, tone] of [[39, 40, '#f8efe0'], [61, 40, '#6a3c26'], [50, 24, '#e8607f']]) { c.fillStyle = tone; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fill(); }
  }],
  ['ROWEREM PRZEZ RYBNIK', 'nowe trasy nad zalewem', ['#2f8f5a', '#bfe07a'], (c) => {
    c.strokeStyle = '#10301f'; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round';
    for (const x of [24, 76]) { c.beginPath(); c.arc(x, 68, 17, 0, TAU); c.stroke(); }
    c.beginPath(); c.moveTo(24, 68); c.lineTo(46, 68); c.lineTo(68, 38); c.lineTo(38, 38); c.lineTo(46, 68); c.moveTo(24, 68); c.lineTo(38, 38); c.moveTo(76, 68); c.lineTo(66, 29); c.lineTo(58, 28); c.stroke();
  }],
];

function draw(c, [title, note, colors, picture], [x, y, w, h]) {
  c.save();
  c.translate(x, y);
  const sky = c.createLinearGradient(0, 0, 0, h);
  colors.forEach((tone, i) => sky.addColorStop(i, tone));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const wide = w > h;
  const size = Math.min(wide ? w * 0.42 : w * 0.86, h * 0.8);
  c.save();
  c.translate(wide ? w * 0.03 : (w - size) / 2, wide ? (h - size) / 2 : h * 0.3);
  c.scale(size / 100, size / 100);
  picture(c);
  c.restore();
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.shadowColor = 'rgba(0,0,0,.45)';
  c.shadowBlur = 5;
  const [middle, room] = wide ? [w * 0.72, w * 0.5] : [w / 2, w * 0.88];
  c.font = `bold ${Math.round(wide ? h * 0.19 : w * 0.19)}px "Trebuchet MS", Arial`;
  c.fillText(title, middle, wide ? h * 0.5 : h * 0.2, room);
  c.font = `${Math.round(wide ? h * 0.085 : w * 0.075)}px "Trebuchet MS", Arial`;
  c.fillText(note, middle, wide ? h * 0.66 : h * 0.94, room);
  c.restore();
}

// list = plakaty obok siebie na jednym obrazku.
const papers = new Map();
function paper(key, list, w, h) {
  if (papers.has(key)) return papers.get(key);
  const canvas = makeCanvas(w * list.length, h);
  const c = canvas.getContext('2d');
  list.forEach((poster, i) => draw(c, poster, [i * w, 0, w, h]));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;
  const material = glowAtNight(new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), 'diffuseColor.rgb*.55');
  papers.set(key, material);
  return material;
}

function pillar({ g, layers }, look) {
  g.rod([0, 0, 0], [0, 0.34, 0], 0.7, 0x6f6a61, 0, 24);
  g.rod([0, 0.3, 0], [0, 2.72, 0], 0.62, 0x8c867a, 0, 24);
  g.rod([0, 2.72, 0], [0, 2.86, 0], 0.76, 0x2f4a3e, 0, 24);
  g.place(new THREE.ConeGeometry(0.72, 0.52, 24), [0, 3.12, 0], 0x35564a);
  g.place(new THREE.SphereGeometry(0.07, 10, 8), [0, 3.41, 0], 0xc7a24a);
  const geo = new THREE.CylinderGeometry(0.632, 0.632, 2.12, 24, 1, true).rotateY(look).translate(0, 1.54, 0);
  layers.push({ geo, mat: paper('słup', POSTERS, 256, 540) });
}

function billboard({ g, layers }, look) {
  for (const z of [-1.7, 1.7]) g.rod([0, 0, z], [0, 4.7, z], 0.085, 0x7d8488, 0, 10);
  g.box([0, 3.45, 0], [0.13, 2.62, 5.24], 0x3c4246);
  for (const s of [-1, 1]) {
    g.box([s * 0.4, 4.9, 0], [0.09, 0.07, 3.6], 0x3c4246);
    for (const z of [-1.5, 1.5]) g.rod([0, 4.74, z], [s * 0.4, 4.9, z], 0.02, 0x3c4246, 0, 5);
    layers.push({ geo: new THREE.PlaneGeometry(5.04, 2.42).rotateY((s * Math.PI) / 2).translate(s * 0.07, 3.45, 0), mat: paper(`billboard${(look + (s > 0 ? 1 : 0)) % 3}`, [BILLBOARDS[(look + (s > 0 ? 1 : 0)) % 3]], 1024, 492) });
  }
}

const GARDEN = { cafe, pillar, billboard };
export const isGarden = (kind) => kind in GARDEN;
// tools = { g: parts(), layers } ze streetFurniture.js. Zwraca false, gdy to nie jest rzecz z tego pliku.
export function gardenModel(kind, tools) {
  const build = GARDEN[kind.slice(0, -1)];
  build?.(tools, Number(kind.at(-1)));
  return Boolean(build);
}
// Podświetlony plakat w bocznej szybie wiaty przystankowej.
export const shelterPoster = (n) => paper(`wiata${n}`, [POSTERS[n]], 512, 768);
