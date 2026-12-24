// Modele rzeczy przy jezdni (roadside.js). Istnieją tylko w pobliżu gracza, bo z daleka i tak ich nie widać.
import * as THREE from 'three';
import { createBatch } from './batch.js';
import { makeCanvas } from './builders.js';
import { surface } from './districtGraphics.js';
import { weeds } from './grassModel.js';
import { roadside } from './roadside.js';
import { drape } from './terrainModel.js';

const STONE = [0xaba9a4, 0xb7b5b2, 0xa6a6a4, 0xb2afaa];
const HIGH = 0.12;
const LOW = 0.025; // obniżony przy podjeździe
const WIDE = 0.15;

let looks = null;
function materials() {
  if (looks) return looks;
  const flat = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
  const iron = new THREE.CanvasTexture(ironPicture());
  iron.colorSpace = THREE.SRGBColorSpace;
  iron.anisotropy = 8;
  looks = {
    kerb: surface('concrete', 0xffffff, 0.5),
    iron: new THREE.MeshStandardMaterial({ map: iron, alphaTest: 0.4, roughness: 0.62, metalness: 0.25, ...flat }),
    patch: surface('asphalt', 0xffffff, 0.6, flat),
  };
  return looks;
}

// Lewa połowa: okrągła studzienka. Prawa: kratka ściekowa.
function ironPicture() {
  const canvas = makeCanvas(512, 256);
  const c = canvas.getContext('2d');
  const disc = (r, color) => { c.fillStyle = color; c.beginPath(); c.arc(128, 128, r, 0, Math.PI * 2); c.fill(); };
  disc(126, '#77746d');
  disc(108, '#26251f');
  disc(103, '#5d5a53');
  c.save();
  c.clip();
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    c.fillStyle = (i + j) % 2 ? '#48463f' : '#6d6a61';
    c.fillRect(24 + i * 13, 24 + j * 13, 9, 9);
  }
  c.restore();
  disc(26, '#5a574f');
  for (const x of [56, 188]) { c.fillStyle = '#16150f'; c.fillRect(x, 121, 14, 14); }
  c.fillStyle = '#69665f';
  c.fillRect(262, 24, 244, 208);
  c.fillStyle = '#0c0c0a';
  for (let i = 0; i < 9; i++) for (const y of [40, 134]) c.fillRect(276 + i * 25, y, 13, 82);
  return canvas;
}

// Prostokąt leżący na jezdni. u = [od, do] na obrazku.
function lay(batch, { x, z, angle }, length, width, y, u, color, tile = 0) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const corner = (i, j) => {
    const [px, pz] = [x + (c * i * length - s * j * width) / 2, z + (s * i * length + c * j * width) / 2];
    batch.point(px, y, pz, [0, 1, 0], tile ? px / tile : u[i > 0 ? 1 : 0], tile ? pz / tile : j > 0 ? 1 : 0, color);
  };
  for (const [i, j] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) corner(i, j);
}

function addKerb(batch, { a, b, side, low, tone }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [c, s] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const height = low ? LOW : HIGH;
  const color = STONE[tone];
  const near = -side * WIDE / 2; // krawędź od strony jezdni
  const gap = 0.006; // ciemna szpara między kamieniami
  const p = (end, across, y, normal, u, v, tint = color) => {
    const [ox, oz] = end ? [b[0] - c * gap, b[1] - s * gap] : [a[0] + c * gap, a[1] + s * gap];
    batch.point(ox - s * across, y, oz + c * across, normal, u, v, tint);
  };
  const quad = (list) => { for (const k of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) p(...list[k]); };
  const [up, face, back] = [[0, 1, 0], [s * side, 0, -c * side], [-s * side, 0, c * side]];
  quad([[0, near, height, up, 0, 0], [0, -near, height, up, 0, 0.1], [1, -near, height, up, length / 2, 0.1], [1, near, height, up, length / 2, 0]]);
  quad([[0, near, -0.03, face, 0, 0, 0x85837d], [0, near, height, face, 0, 0.1], [1, near, height, face, length / 2, 0.1], [1, near, -0.03, face, length / 2, 0, 0x85837d]]);
  quad([[0, -near, height, back, 0, 0.1], [0, -near, -0.03, back, 0, 0], [1, -near, -0.03, back, length / 2, 0], [1, -near, height, back, length / 2, 0.1]]);
}

// roads = drogi z okolicy, holes i drives jak w roadside.js.
export function buildRoadside(roads, tile, options) {
  const group = new THREE.Group();
  const { kerbs, drains, covers, patches, weeds: plants } = roadside(roads, tile, options);
  const look = materials();
  const [stone, iron, tar] = [drape(createBatch()), drape(createBatch()), drape(createBatch())];
  for (const kerb of kerbs) addKerb(stone, kerb);
  for (const cover of covers) lay(iron, cover, 0.72, 0.72, 0.027, [0, 0.5], 0xffffff);
  for (const drain of drains) lay(iron, drain, 0.56, 0.42, 0.027, [0.5, 1], 0xffffff);
  for (const patch of patches) {
    const shade = Math.round(92 + patch.tone * 70);
    lay(tar, patch, patch.length + 0.11, patch.width + 0.11, 0.023, null, 0x26272a, 2.3); // zalana smołą krawędź
    lay(tar, patch, patch.length, patch.width, 0.024, null, (shade << 16) | (shade << 8) | (shade + 5), 2.3);
  }
  stone.addTo(group, look.kerb);
  tar.addTo(group, look.patch, { order: -1.6 });
  iron.addTo(group, look.iron, { order: -1.5 });
  weeds(group, plants);
  return group;
}
