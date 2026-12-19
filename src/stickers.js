// Naklejki na hulajnogi: jeden zestaw, który pasuje na każdy model. Nowa naklejka = nowy wpis w STICKERS.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { STICKERS } from './studio.js';

const SIZE = 128;
const canvases = new Map();
const materials = new Map();

// Obrazek naklejki: znaczek na kolorowym kole z białym brzegiem.
function stickerCanvas(id) {
  if (canvases.has(id)) return canvases.get(id);
  const { icon, back } = STICKERS.find((s) => s.id === id);
  const canvas = makeCanvas(SIZE, SIZE);
  const ctx = canvas.getContext('2d');
  for (const [radius, color] of [[62, '#ffffff'], [55, back]]) {
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.font = `900 ${icon.length > 2 ? 34 : 70}px system-ui, "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(icon, SIZE / 2, SIZE / 2 + 5, 104);
  canvases.set(id, canvas);
  return canvas;
}

export const stickerImage = (id) => stickerCanvas(id).toDataURL();

// Ten sam materiał dla wszystkich hulajnóg.
export function stickerMaterial(id) {
  if (!materials.has(id)) {
    const map = new THREE.CanvasTexture(stickerCanvas(id));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    materials.set(id, new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.5 }));
  }
  return materials.get(id);
}
