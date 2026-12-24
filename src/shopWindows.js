// Obrazki do witryn: towar na wystawie, regały w głębi sklepu, szyldy i ikony. Wszystko rysuje się raz, przy pierwszym sklepie.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { randomSequence } from './landmark.js';
import { GOODS, SHOPS } from './shopPlan.js';

export const CELL = [512, 256]; // jeden obrazek = 4 × 2 metry
export const GRID = [4, 4];
export const SIGN = { wide: 512, high: 64, icon: 128, size: [1024, 1280] };
const ICONS = { bread: '🥖', flowers: '💐', bottles: '🌿', cafe: '☕', clothes: '👗', books: '📚', shoes: '👞', glasses: '👓', toys: '🧸', cakes: '🍰', fruit: '🍎', jewels: '💍', bikes: '🚲', phones: '📱' };

let c = null; // płótno, po którym teraz rysujemy
let random = null;
const pick = (list) => list[Math.floor(random() * list.length)];
const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const oval = (x, y, rx, ry, color, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); c.fill(); };
// Kula albo bochenek: jaśniejszy z góry po lewej, ciemny u dołu.
function ball(x, y, rx, ry, color, turn = 0) {
  oval(x, y, rx, ry, color, turn);
  const shade = c.createRadialGradient(x - rx * 0.35, y - ry * 0.45, 0, x, y, Math.max(rx, ry) * 1.1);
  shade.addColorStop(0, 'rgba(255,255,255,.5)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.42)');
  oval(x, y, rx, ry, shade, turn);
}
// Prosty przedmiot (pudełko, butelka, postument) oświetlony z lewej.
function block(x, y, w, h, color) {
  rect(x, y, w, h, color);
  const shade = c.createLinearGradient(x, 0, x + w, 0);
  shade.addColorStop(0, 'rgba(255,255,255,.28)');
  shade.addColorStop(0.35, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.34)');
  rect(x, y, w, h, shade);
}
function path(color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach((p, i) => (i === 0 ? c.moveTo(...p) : p.length === 2 ? c.lineTo(...p) : c.quadraticCurveTo(...p)));
  c.closePath();
  c.fill();
}
const shelf = (y, color = '#8a6a48') => { rect(0, y, 512, 5, color); rect(0, y + 5, 512, 4, 'rgba(0,0,0,.35)'); };

function bottle(x, y, h, color) {
  const w = h * (0.3 + random() * 0.18);
  block(x, y - h * 0.78, w, h * 0.78, color);
  block(x + w * 0.32, y - h, w * 0.36, h * 0.24, pick(['#e8e4da', '#2b2b2d', color]));
  rect(x + w * 0.1, y - h * 0.5, w * 0.8, h * 0.26, '#f3efe4');
  return w;
}
function mannequin(x, color, second) {
  const skin = '#d9cfc2';
  ball(x, 30, 10, 14, skin);
  rect(x - 4, 42, 8, 12, skin);
  const dress = random() < 0.5;
  path(color, dress
    ? [[x - 25, 56], [x, 50, x + 25, 56], [x + 17, 112], [x + 24, 150, x + 38, 196], [x, 206, x - 38, 196], [x - 24, 150, x - 17, 112]]
    : [[x - 28, 56], [x, 50, x + 28, 56], [x + 23, 138], [x - 23, 138]]);
  for (const s of [-1, 1]) path(color, [[x + s * 24, 57], [x + s * 36, 70, x + s * 33, 122], [x + s * 25, 122], [x + s * 24, 80]]);
  if (!dress) for (const s of [-1, 1]) block(x + (s < 0 ? -21 : 2), 136, 19, 92, second);
  const legs = dress ? 196 : 228;
  for (const s of [-1, 1]) rect(x + s * 9 - 4, legs, 8, 244 - legs, skin);
  oval(x, 247, 27, 6, '#55524e');
  const fold = c.createLinearGradient(x - 36, 0, x + 36, 0);
  ['rgba(255,255,255,.22)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.34)'].forEach((v, i) => fold.addColorStop(i / 2, v));
  c.globalCompositeOperation = 'source-atop';
  rect(x - 40, 14, 80, 236, fold);
  c.globalCompositeOperation = 'source-over';
}
function shoe(x, y, color, tall) {
  path(color, tall ? [[x, y - 62], [x + 26, y - 62], [x + 27, y - 22], [x + 40, y - 18, x + 58, y - 6], [x + 58, y], [x, y]]
    : [[x, y - 26], [x + 12, y - 16, x + 24, y - 27], [x + 38, y - 14, x + 58, y - 10], [x + 60, y], [x, y]]);
  rect(x - 1, y - 4, 61, 5, '#e9e4da');
  oval(x + 22, y - 14, 16, 3, 'rgba(255,255,255,.25)', 0.25);
}
function bike(x, y, r, color, scooter) {
  c.lineCap = c.lineJoin = 'round';
  const line = (wide, tone, ...points) => { c.strokeStyle = tone; c.lineWidth = wide; c.beginPath(); points.forEach((p) => c.lineTo(...p)); c.stroke(); };
  const wheel = (u, size) => { c.strokeStyle = '#191b1d'; c.lineWidth = size > 20 ? 5 : 8; c.beginPath(); c.arc(u, y - size, size, 0, 7); c.stroke(); oval(u, y - size, 4, 4, '#b9bdc0'); };
  if (scooter) {
    wheel(x, 15); wheel(x + 96, 15);
    line(10, color, [x, y - 20], [x + 82, y - 22]);
    line(7, '#24282c', [x + 92, y - 18], [x + 76, y - 130]);
    line(6, '#24282c', [x + 62, y - 130], [x + 92, y - 130]);
    return;
  }
  const [a, b] = [x + r, x + r * 3.5];
  wheel(a, r); wheel(b, r);
  const [crank, seat, head] = [[x + r * 2.1, y - r * 0.9], [x + r * 1.7, y - r * 2], [x + r * 3.1, y - r * 2]];
  line(5, color, [a, y - r], crank, head, seat, crank);
  line(5, color, [a, y - r], seat);
  line(5, color, [b, y - r], head, [head[0] - 3, head[1] - 12]);
  line(5, '#222', [head[0] - 14, head[1] - 15], [head[0] + 8, head[1] - 16]);
  line(7, '#222', [seat[0] - 10, seat[1] - 7], [seat[0] + 11, seat[1] - 7]);
}

// Towar na wystawie: y = 250 to blat podestu. Tło zostaje przezroczyste.
const FRONT = {
  bread() {
    for (const y of [140, 246]) {
      shelf(y);
      for (let x = 8; x < 480; x += 74) {
        block(x, y - 24, 66, 24, '#a67a46');
        for (let i = 0; i < 5; i++) ball(x + 10 + i * 12, y - 30 - random() * 7, 17, 11, pick(['#b9752f', '#c98a3f', '#8f5524', '#d79c52']), random() - 0.5);
      }
    }
  },
  flowers() {
    for (let x = 28; x < 500; x += 50) {
      const color = pick(['#d8344f', '#f0b429', '#e98ac0', '#f4f1ea', '#8a4fc0', '#e2622b']);
      const top = 105 + random() * 50;
      for (let i = 0; i < 46; i++) oval(x + (random() - 0.5) * 58, top + random() * 74, 7, 4, pick(['#2f6a35', '#3f8143', '#245229']), random() * 3);
      for (let i = 0; i < 24; i++) ball(x + (random() - 0.5) * 56, top - 6 + random() * 48, 7, 6, color);
      block(x - 19, 200, 38, 50, pick(['#5a6a70', '#3d4a4f', '#8b8f8c']));
    }
  },
  bottles() {
    for (const y of [92, 170, 248]) {
      shelf(y, '#c8d2d3');
      for (let x = 6; x < 490;) x += bottle(x, y, 34 + random() * 28, pick(['#2f7d5b', '#d98324', '#3a6ea5', '#c94f7c', '#eee9dc', '#6b4c9a', '#7a2e2e'])) + 5 + random() * 10;
    }
  },
  cafe() {
    for (const x of [90, 256, 422]) {
      rect(x - 1, 0, 2, 40, '#222');
      path('#23282b', [[x - 24, 62], [x - 8, 38], [x + 8, 38], [x + 24, 62]]);
      oval(x, 63, 22, 5, '#ffe6ac');
    }
    for (const x of [60, 250, 440]) {
      block(x - 32, 186, 64, 7, '#6e4a2c'); rect(x - 3, 193, 6, 57, '#26282a');
      ball(x - 12, 180, 7, 6, '#f1ede2'); ball(x + 12, 180, 7, 6, '#f1ede2');
      for (const s of [-1, 1]) { block(x + s * 54 - 16, 204, 32, 7, '#8a5a34'); block(x + s * 68 - 3, 150, 7, 100, '#8a5a34'); rect(x + s * 42 - 2, 210, 5, 40, '#5f3d22'); }
    }
    for (const x of [155, 345]) { block(x - 14, 222, 28, 28, '#b4623a'); for (let i = 0; i < 26; i++) oval(x + (random() - 0.5) * 44, 200 + (random() - 0.7) * 44, 11, 5, pick(['#2f6a35', '#4c8a4a']), random() * 3); }
  },
  clothes() {
    for (let x = 62; x < 500; x += 97) mannequin(x, pick(['#7d1f2f', '#1f3c5c', '#d8c7a8', '#2e5947', '#c98a96', '#30323a', '#c2622d']), pick(['#26303e', '#6d6048', '#1d1e22']));
  },
  books() {
    for (const y of [130, 248]) {
      shelf(y);
      for (let x = 6; x < 490;) {
        if (random() < 0.4) { const h = 60 + random() * 24; block(x, y - h, h * 0.7, h, pick(['#a8322c', '#24476b', '#d9a441', '#2f6b4f', '#e8e2d2'])); rect(x + 8, y - h + 14, h * 0.7 - 16, 5, '#f6f1e2'); rect(x + 12, y - h + 25, h * 0.7 - 24, 3, '#f6f1e2'); x += h * 0.7 + 9; } else { for (let i = 0; i < 7; i++) block(x, y - 9 * (i + 1), 50 + random() * 10, 8, pick(['#8f3b32', '#2c5577', '#c79a45', '#476a4f', '#ded6c2', '#54406a'])); x += 70; }
      }
    }
  },
  shoes() {
    for (let i = 0; i < 6; i++) {
      const y = [250, 196, 142][i % 3];
      block(i * 85 + 6, y, 78, 252 - y, '#efece5');
      shoe(i * 85 + 14, y, pick(['#6b3f24', '#1f1f22', '#a8763f', '#7b1f2b', '#3d4d63']), random() < 0.45);
      if (y < 200) { rect(i * 85 + 6, y + 48, 78, 3, '#bbb6ab'); }
    }
  },
  glasses() {
    for (let i = 0; i < 5; i++) block(i * 104 + 12, 60, 78, 192, '#f0f1ef');
    for (let y = 84; y < 250; y += 32) {
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = pick(['#1d1d1f', '#7a4a24', '#8a1f35', '#b58c3a', '#24476b']);
        c.lineWidth = 3.4;
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(i * 104 + 51 + s * 15, y, 12, 8, 0, 0, 7); c.stroke(); }
      }
    }
  },
  toys() {
    for (const x of [70, 300]) {
      ball(x, 205, 35, 42, '#9a6636'); ball(x, 145, 28, 26, '#a8733f');
      for (const s of [-1, 1]) { ball(x + s * 23, 124, 10, 10, '#a8733f'); ball(x + s * 34, 195, 12, 22, '#8d5c30'); ball(x + s * 24, 240, 17, 13, '#8d5c30'); oval(x + s * 9, 142, 3, 3, '#1a1614'); }
      ball(x, 153, 10, 8, '#d9b78a');
    }
    for (let i = 0; i < 13; i++) block(135 + (i % 5) * 25 + (i > 9 ? 25 : 0), 226 - Math.floor(i / 5) * 25, 24, 24, pick(['#d23b2e', '#2f7fc1', '#f0b429', '#3a9a55']));
    ball(395, 216, 33, 33, '#d23b2e'); oval(395, 216, 33, 8, '#f4efdf', 0.4);
    for (let i = 0; i < 3; i++) { block(440 + i * 24, 218, 21, 20, ['#2f7fc1', '#f0b429', '#3a9a55'][i]); oval(446 + i * 24, 243, 6, 6, '#222'); oval(457 + i * 24, 243, 6, 6, '#222'); }
  },
  cakes() {
    for (let i = 0; i < 6; i++) {
      const x = 46 + i * 85;
      const tiers = 1 + Math.floor(random() * 3);
      const tone = pick(['#f3e6d3', '#5a3524', '#e9a6b8', '#fbf6ec', '#d99a4e']);
      rect(x - 4, 214, 8, 32, '#cfd3d4'); oval(x, 248, 22, 4, '#cfd3d4'); oval(x, 214, 38, 6, '#eef0f0');
      for (let k = 0; k < tiers; k++) { const w = 34 - k * 8; block(x - w, 186 - k * 27, w * 2, 26, tone); for (let q = -w + 4; q < w; q += 8) ball(x + q, 187 - k * 27, 4.5, 4.5, k % 2 ? '#c93a4e' : '#fffaf2'); }
      ball(x, 180 - (tiers - 1) * 27, 6, 6, '#c02c3c');
    }
  },
  fruit() {
    for (let row = 0; row < 3; row++) {
      const y = 120 + row * 62;
      for (let i = 0; i < 6; i++) {
        const color = pick(['#c5302c', '#e58a1f', '#6fa03a', '#e8c22e', '#7a3a6a', '#d9582b', '#3f7d35']);
        for (let k = 0; k < 24; k++) ball(i * 86 + 12 + (k % 8) * 9.5, y - Math.floor(k / 8) * 8 + random() * 3, 7.5, 7.5, color);
        block(i * 86 + 3, y + 4, 80, 32, '#a9804e'); rect(i * 86 + 3, y + 19, 80, 2, 'rgba(0,0,0,.4)'); rect(i * 86 + 30, y + 9, 26, 19, '#fbf7ea');
      }
    }
  },
  jewels() {
    for (let i = 0; i < 6; i++) {
      const x = 44 + i * 86;
      block(x - 34, 205, 68, 47, '#1f1c22');
      if (i % 2) { path('#2c2733', [[x - 27, 205], [x - 22, 165, x - 8, 142], [x + 8, 142], [x + 22, 165, x + 27, 205]]); c.strokeStyle = '#e8c15a'; c.lineWidth = 3; c.beginPath(); c.arc(x, 150, 24, 0.5, 2.64); c.stroke(); ball(x, 177, 5, 6, '#bfe6f2'); } else { ball(x, 168, 31, 31, '#c79a45'); oval(x, 168, 25, 25, '#fbf8ee'); rect(x - 1.5, 148, 3, 21, '#222'); rect(x, 166.5, 15, 3, '#222'); }
      for (let k = 0; k < 5; k++) ball(x - 24 + k * 12, 214, 3.4, 3.4, pick(['#e8c15a', '#dfe5e8', '#e8c15a']));
    }
  },
  bikes() {
    bike(8, 248, 34, '#c8322b', false); bike(170, 248, 0, '#2f8f3a', true); bike(290, 248, 34, '#1f5f9a', false); bike(444, 248, 0, '#e08a1e', true);
  },
  phones() {
    for (let i = 0; i < 3; i++) {
      const x = i * 170 + 8;
      block(x, 190, 154, 8, '#e9e7e1'); rect(x + 8, 198, 138, 52, '#b8b6b0');
      for (let k = 0; k < 5; k++) { block(x + 9 + k * 29, 146, 21, 42, '#15171a'); rect(x + 11 + k * 29, 149, 17, 36, pick(['#4aa3e0', '#e77fb0', '#8bd17c', '#f0c04a', '#9a86e8'])); }
      block(x + 24, 40, 106, 70, '#15171a'); rect(x + 28, 44, 98, 62, pick(['#2c6fb0', '#a83a6a', '#2c8a6a'])); oval(x + 77, 75, 22, 22, 'rgba(255,255,255,.4)');
    }
  },
};

// Głąb sklepu: ściana z regałami w kolorach towaru i lada.
const PALETTE = {
  bread: ['#b9752f', '#d79c52', '#8f5524'], flowers: ['#3f8143', '#d8344f', '#f0b429', '#e98ac0'], bottles: ['#eee9dc', '#3a6ea5', '#2f7d5b', '#c94f7c', '#d98324'],
  cafe: ['#6b2f1c', '#2f5a3a', '#c79a45', '#e8e0cf'], clothes: ['#7d1f2f', '#1f3c5c', '#d8c7a8', '#2e5947', '#30323a'], books: ['#8f3b32', '#2c5577', '#c79a45', '#476a4f', '#ded6c2'],
  shoes: ['#efece5', '#6b3f24', '#1f1f22', '#a8763f'], glasses: ['#f0f1ef', '#24476b', '#1d1d1f'], toys: ['#d23b2e', '#2f7fc1', '#f0b429', '#3a9a55'], cakes: ['#f3e6d3', '#e9a6b8', '#5a3524'],
  fruit: ['#c5302c', '#e58a1f', '#6fa03a', '#e8c22e'], jewels: ['#1f1c22', '#c79a45', '#dfe5e8'], bikes: ['#1b1d1f', '#c8322b', '#1f5f9a', '#b9bdc0'], phones: ['#15171a', '#4aa3e0', '#e9e7e1'],
};
function back(goods) {
  rect(0, 0, 512, 256, { cafe: '#6a5443', jewels: '#463d3c', bikes: '#8b8f90' }[goods] ?? '#cbbfa9');
  for (let y = 62; y < 215; y += 38) {
    for (let x = 8; x < 500;) {
      const [w, h] = goods === 'clothes' ? [7 + random() * 6, 30] : [8 + random() * 20, 13 + random() * 18];
      if (random() < 0.9) block(x, y - h, w, h, pick(PALETTE[goods]));
      x += w + 1 + random() * 4;
    }
    rect(0, y, 512, 4, '#5d4a37');
    rect(0, y + 4, 512, 6, 'rgba(0,0,0,.3)');
  }
  for (let x = 0; x < 512; x += 128) rect(x, 26, 5, 192, '#5d4a37');
  block(250, 166, 210, 84, '#7b5a3c'); rect(244, 160, 222, 8, '#e2d9c6'); block(400, 138, 34, 22, '#2a2d30'); // lada z kasą
}

function sheet(draw) {
  const canvas = makeCanvas(CELL[0] * GRID[0], CELL[1] * GRID[1]);
  c = canvas.getContext('2d');
  random = randomSequence(8123);
  GOODS.forEach((goods, i) => {
    c.save();
    c.translate((i % GRID[0]) * CELL[0], Math.floor(i / GRID[0]) * CELL[1]);
    c.beginPath();
    c.rect(0, 0, ...CELL);
    c.clip();
    draw(goods);
    c.restore();
  });
  return finished(canvas);
}
function finished(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export const goodsMap = () => sheet((goods) => FRONT[goods]());
export const backMap = () => sheet(back);

// Szyldy (dwie kolumny) i okrągłe ikony na wysięgnikach pod nimi.
const FONTS = ['bold 43px Georgia', 'bold 42px "Trebuchet MS"', 'italic bold 44px Georgia', 'bold 40px Arial', 'bold 44px "Times New Roman"'];
export function signMap() {
  const canvas = makeCanvas(...SIGN.size);
  c = canvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  SHOPS.forEach(({ name, color, ink }, i) => {
    const [x, y] = [(i % 2) * SIGN.wide, Math.floor(i / 2) * SIGN.high];
    rect(x, y, SIGN.wide, SIGN.high, `#${color.toString(16).padStart(6, '0')}`);
    c.fillStyle = ink;
    c.font = FONTS[i % FONTS.length];
    c.fillText(name.split('').join('\u200a'), x + SIGN.wide / 2, y + SIGN.high / 2 + 2, SIGN.wide - 40);
  });
  GOODS.forEach((goods, i) => {
    const [x, y] = [(i % 8) * SIGN.icon, 960 + Math.floor(i / 8) * SIGN.icon];
    rect(x, y, SIGN.icon, SIGN.icon, '#f4efe1');
    c.fillStyle = '#222';
    c.font = '84px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    c.fillText(ICONS[goods], x + SIGN.icon / 2, y + SIGN.icon / 2 + 6);
  });
  return finished(canvas);
}
