// Narzędzia do budowania świata z prostych klocków: skrzynki, okna, szyldy, budynki.
import * as THREE from 'three';
import { roomParts, toSolid, DOOR } from './rooms.js';
import { blockParts, stairwellOf, stairwellWalls, stairParts } from './stairwell.js';
import { texturedMaterial, textureImage } from './textures.js';

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Jeden kafelek ściany z oknem (3 x 3 m): tynk ze zdjęcia, a na nim okno.
// Kolor budynku nakłada się na jasny tynk, więc pasuje do każdego.
let windowTile = null;
function getWindowTile() {
  if (windowTile) return windowTile;
  windowTile = makeCanvas(256, 256);
  const ctx = windowTile.getContext('2d');
  const plaster = textureImage('plaster');
  if (plaster) {
    ctx.filter = 'brightness(1.25)'; // tynk ma być jasny, żeby kolor budynku był dobrze widać
    ctx.drawImage(plaster, 0, 0, 256, 256);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(48, 40, 160, 176); // rama
  ctx.fillStyle = '#5b7fa3';
  ctx.fillRect(60, 52, 136, 152); // szyba
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(68, 60, 40, 136); // odblask na szybie
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(124, 52, 8, 152); // przedziałka
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(40, 212, 176, 10); // parapet
  return windowTile;
}

// Materiał ściany z oknami, mniej więcej jedno okno na 3 metry.
export function windowMaterial(color, w, h) {
  const texture = new THREE.CanvasTexture(getWindowTile());
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)));
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ color, map: texture });
}

export function plainMaterial(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, ...extra });
}

// Klocek. y = wysokość spodu. Jeśli podamy solids, gracz będzie się o niego obijał.
export function addBox(scene, solids, spec, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), material);
  mesh.position.set(spec.x, spec.y + spec.h / 2, spec.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (solids) solids.push(toSolid(spec));
  return mesh;
}

// Płaski prostokąt na ziemi (ulica, chodnik, podłoga). Nie blokuje gracza.
// texture = nazwa tekstury ze zdjęcia (np. 'asphalt'); wtedy color tylko ją zabarwia.
export function addFlat(scene, { x, z, w, d, color, y = 0.01, texture }) {
  const material = texture ? texturedMaterial(texture, w, d, color) : plainMaterial(color);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function makeSignTexture(text, bg, fg) {
  const canvas = makeCanvas(512, 128);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68, 470); // za długi napis robi się węższy, żeby się zmieścił
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Pionowy prostokąt przyklejony do frontu budynku (szyld, drzwi).
function addFrontPlane(scene, b, { width, height, y, material, offset = 0.05 }) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(b.x, y, b.z + b.facing * (b.d / 2 + offset));
  mesh.rotation.y = b.facing === 1 ? 0 : Math.PI;
  scene.add(mesh);
  return mesh;
}

function addSign(scene, b) {
  if (!b.sign) return;
  const material = new THREE.MeshBasicMaterial({ map: makeSignTexture(b.sign, b.signBg, b.signFg) });
  const { w = 6, h = 1.5 } = b.signSize ?? {}; // signSize: większy szyld (np. kasyno)
  addFrontPlane(scene, b, { width: w, height: h, y: DOOR.height + 0.25 + h / 2, material, offset: 0.1 });
}

// Zwykły budynek: pełny klocek z oknami. Do środka nie da się wejść.
// b = { x, z, w, d, h, color, facing, sign?, signBg?, signFg? }
export function addBuilding(scene, solids, b) {
  addBox(scene, solids, { x: b.x, y: 0, z: b.z, w: b.w, h: b.h, d: b.d }, windowMaterial(b.color, b.w, b.h));
  if (b.sign) {
    const door = plainMaterial(0x4a3323);
    addFrontPlane(scene, b, { width: DOOR.width, height: DOOR.height, y: DOOR.height / 2, material: door });
  }
  addSign(scene, b);
}

// Budynek z drzwiami, do którego da się wejść.
// b = { x, z, w, d, h, color, facing, floorColor, sign?, signBg?, signFg? }
export function addRoom(scene, solids, b) {
  for (const part of roomParts(b)) {
    const isRoof = part.y >= b.h;
    const wall = isRoof ? texturedMaterial('roof', part.w, part.d) : windowMaterial(b.color, part.w, part.h);
    addBox(scene, solids, part, wall);
  }
  addFlat(scene, { x: b.x, z: b.z, w: b.w - 0.6, d: b.d - 0.6, color: b.floorColor, y: 0.03, texture: 'floor' });
  addSign(scene, b);

  const lamp = new THREE.PointLight(0xfff2d0, 25, 25);
  lamp.position.set(b.x, b.h - 0.8, b.z);
  scene.add(lamp);
}

// Blok z klatką schodową: wchodzi się drzwiami od frontu i schodami zygzakiem aż na dach.
// b = { x, z, w, d, h, color, facing }
let concrete = null;
export function addStairBuilding(scene, solids, b) {
  for (const part of [...blockParts(b), ...stairwellWalls(b)]) {
    addBox(scene, solids, part, windowMaterial(b.color, part.w, part.h));
  }
  concrete ??= texturedMaterial('concrete', 1, 1, 0xc8c8c8);
  for (const part of stairParts(b)) addBox(scene, solids, part, concrete);
  const room = stairwellOf(b);
  addFlat(scene, { x: room.x, z: room.z, w: room.w - 0.6, d: room.d - 0.6, color: 0xaaaaaa, y: 0.03, texture: 'concrete' });
}
