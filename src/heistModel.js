// Znaki "$" nad miejscami napadów: zielone, gdy można rabować, znikają, gdy miejsce jest puste.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { HEISTS, waitTime } from './heist.js';

function dollarTexture() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(30, 160, 60, 0.9)';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eaffea';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createHeistMarkers(scene) {
  const material = new THREE.SpriteMaterial({ map: dollarTexture(), depthTest: false });
  return HEISTS.map((heist) => {
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.7, 0.7, 1);
    sprite.position.set(heist.spot.x, (heist.spot.y ?? 0) + 2.2, heist.spot.z);
    scene.add(sprite);
    return { heist, sprite };
  });
}

// Znaki podskakują. Podczas czekania na nowe pieniądze ich nie widać.
export function updateHeistMarkers(markers, state, time) {
  for (const { heist, sprite } of markers) {
    sprite.visible = waitTime(state, heist) === 0 && state.active !== heist.id;
    sprite.position.y = (heist.spot.y ?? 0) + 2.2 + Math.sin(time * 2.5) * 0.12;
  }
}
