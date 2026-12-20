// Materiały ridera: tkanina i lakier we wzory (patterns.js), napis na plecach.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { patternAt } from './patterns.js';
import { labelColor, toCss } from './studio.js';

const fields = new Map(); // policzone wzory: przy zmianie koloru nie liczymy ich od nowa
function field(id, w, h) {
  const key = `${id} ${w}`;
  if (!fields.has(key)) fields.set(key, Float32Array.from({ length: w * h }, (_, i) => patternAt(id, ((i % w) + 0.5) / w, 1 - (Math.floor(i / w) + 0.5) / h)));
  return fields.get(key);
}

const split = (c) => [c >> 16, (c >> 8) & 255, c & 255];

// Obrazek we wzór. shift = obrót wzoru dookoła, dark = gdzie ma być czarno (otwór w kasku).
export function patternCanvas(id, color1, color2, w = 256, h = 256, shift = 0, dark = null) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  const mix = field(id, w, h);
  const [a, b] = [split(color1), split(color2)];
  for (let i = 0; i < w * h; i++) {
    const col = i % w;
    const k = mix[i - col + ((col + shift * w) % w)];
    const light = dark && dark[i] > 0.5 ? 0.05 : 1;
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = (a[c] + (b[c] - a[c]) * k) * light;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function canvasMap(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function fabric(id, color1, color2, extra = { roughness: 0.9 }) {
  if (id === 'plain') return plainMaterial(color1, extra);
  return new THREE.MeshStandardMaterial({ map: canvasMap(patternCanvas(id, color1, color2)), ...extra });
}

// Napis na plecach: duży i pod nim mały.
export function printMaterial({ text, textColor, text2, text2Color }) {
  const canvas = makeCanvas(512, 256);
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  for (const [words, color, font, y] of [[text, textColor, 'italic 900 116px', 130], [text2, text2Color, 'bold 50px', 205]]) {
    ctx.fillStyle = toCss(color);
    ctx.font = `${font} system-ui, "Segoe UI Emoji", sans-serif`;
    ctx.strokeStyle = toCss(labelColor(color)); // obwódka: napis widać na każdym wzorze
    ctx.strokeText(words, 256, y, 490);
    ctx.fillText(words, 256, y, 490);
  }
  return new THREE.MeshStandardMaterial({ map: canvasMap(canvas), transparent: true, roughness: 0.9 });
}
