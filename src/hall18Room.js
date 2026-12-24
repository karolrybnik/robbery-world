// Wygląd klatki 18A: szyld nad drzwiami bloku i środek (winda, schody, skrzynki na listy).
import * as THREE from 'three';
import { makeCanvas, makeSignTexture, plainMaterial } from './builders.js';
import { districtProfile, hasDetailedBlock } from './districtGraphics.js';
import { addPart } from './scooterParts.js';
import { box } from './scooterFrame.js';
import { HALL_DOOR } from './hall18.js';
import { facingDoor } from './studio.js';

const sign = (text, width) => new THREE.Mesh(
  new THREE.PlaneGeometry(width, width / 4),
  new THREE.MeshBasicMaterial({ map: makeSignTexture(text, '#0f172a', '#facc15') }),
);

function addressPlate() {
  const canvas = makeCanvas(1024, 224);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#173456';
  ctx.fillRect(0,0,1024,224);
  ctx.strokeStyle = ctx.fillStyle = '#f4f3e7';
  ctx.lineWidth = 5;
  ctx.strokeRect(10,10,1004,204);
  ctx.font = 'bold 168px Arial';
  ctx.fillText('18A',36,171);
  ctx.fillRect(404,32,4,160);
  ctx.font = 'bold 75px Arial';
  ctx.fillText('Orzepowicka',446,103);
  ctx.fillStyle = '#fbd279';
  ctx.font = 'bold 52px Arial';
  ctx.fillText('MAPA  •  WEJŚCIE',448,176);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(2.06, .45), new THREE.MeshStandardMaterial({ map }));
}

export function buildHallSign(scene) {
  const { x, z, out, height } = HALL_DOOR;
  const board = districtProfile() ? addressPlate() : sign('18A · MAPA', 2.6);
  const offset = hasDetailedBlock() ? 1.59 : .12;
  board.position.set(x + out[0] * offset, hasDetailedBlock() ? 3.08 : height + .95, z + out[1] * offset);
  board.rotation.y = facingDoor; // obie pary drzwi są na tej samej ścianie
  scene.add(board);
}

export function buildHallRoom() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3b3f3a);
  const cream = plainMaterial(0xe9e3cf, { roughness: 0.9 });
  const green = plainMaterial(0x7d9a78, { roughness: 0.6 });
  const metal = plainMaterial(0x9aa1a8, { roughness: 0.35, metalness: 0.6 });
  const stone = plainMaterial(0x8d8a82, { roughness: 0.8 });
  const dark = plainMaterial(0x2b2f36);
  addPart(scene, box(9, 0.1, 8), stone, 0, -0.05, 0);
  addPart(scene, box(9, 0.1, 8), cream, 0, 3.25, 0);
  // Ściany: na dole zielona farba, wyżej kremowa.
  for (const [w, d, x, z] of [[9, 0.1, 0, -3], [0.1, 8, -3.6, 0], [0.1, 8, 3.6, 0]]) {
    addPart(scene, box(w, 1.5, d), green, x, 0.75, z);
    addPart(scene, box(w, 1.7, d), cream, x, 2.35, z);
  }
  addPart(scene, box(1.5, 2.3, 0.08), dark, -1.9, 1.15, -2.92); // winda
  for (const side of [-1, 1]) addPart(scene, box(0.68, 2.15, 0.06), metal, -1.9 + side * 0.35, 1.08, -2.86);
  for (let i = 0; i < 9; i++) addPart(scene, box(1.8, 0.17 * (i + 1), 0.3), stone, 2.4, 0.085 * (i + 1), -0.4 - i * 0.28); // schody
  addPart(scene, box(0.06, 0.06, 3), metal, 1.45, 1.7, -1.6, 0.54); // poręcz
  for (let i = 0; i < 12; i++) addPart(scene, box(0.05, 0.22, 0.4), metal, -3.5, 1.2 + Math.floor(i / 4) * 0.26, -2 + (i % 4) * 0.45); // skrzynki na listy
  const name = sign('ORZEPOWICKA 18A', 2.2);
  name.position.set(0.1, 2.6, -2.9);
  scene.add(name);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9484, 2));
  const lamp = new THREE.PointLight(0xfff1cf, 4);
  lamp.position.set(0, 2.2, 0.8);
  scene.add(lamp);
  return scene;
}
