// Środek tajnej ciężarówki: na dole panel z ekranami i latający motocykl, na piętrze ściana z bronią, stół z mapą i kanapa.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { addPart, mergeParts } from './scooterParts.js';
import { box, tube } from './scooterFrame.js';
import { ROOM, UPSTAIRS } from './truck.js';
import { glowing } from './truckModel.js';
import { WEAPONS } from './weapons.js';
import { buildWeaponModel } from './weaponModel.js';

const WALL_GUNS = ['minigun', 'goldRifle', 'heavySniper', 'assaultRifle', 'autoShotgun', 'smg', 'lmg', 'goldPistol', 'revolver'];

// Ekran z obrazkiem, który sam świeci.
function screen(parent, [w, h], [x, y, z], turn, paint) {
  const canvas = makeCanvas(Math.round(w * 256), Math.round(h * 256));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#04121f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  paint(ctx, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  parent.add(mesh);
}

const text = (ctx, words, x, y, size, color) => {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(words, x, y);
};
function radar(ctx, w, h) {
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, (h / 9) * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#f87171';
  for (let i = 0; i < 12; i++) ctx.fillRect(w / 2 + Math.cos(i * 2.4) * h * 0.04 * i, h / 2 + Math.sin(i * 2.4) * h * 0.035 * i, 8, 8);
}
function graph(ctx, w, h) {
  for (let row = 0; row < 3; row++) {
    ctx.strokeStyle = ['#22c55e', '#38bdf8', '#facc15'][row];
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * (0.25 + row * 0.25) + Math.sin(x * 0.05 * (row + 1)) * h * 0.08);
    ctx.stroke();
  }
}
function lines(ctx, w, h) {
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 4 ? '#16a34a' : '#f97316';
    ctx.fillRect(w * 0.07, h * (0.08 + i * 0.067), w * (0.3 + ((i * 37) % 50) / 100), h * 0.03);
  }
}

// Wspólna skorupa pokoju: podłoga, ściany z paneli, sufit z lampami.
function shell(scene, looks, middle) {
  const put = (w, h, d, look, x, y, z) => addPart(scene, box(w, h, d), looks[look], x, y, middle + z);
  put(ROOM.x * 2, 0.1, ROOM.z * 2, 'floor', 0, -0.05, 0);
  put(ROOM.x * 2, 0.1, ROOM.z * 2, 'wall', 0, ROOM.height + 0.05, 0);
  for (const side of [-1, 1]) {
    put(0.1, ROOM.height, ROOM.z * 2, 'wall', side * ROOM.x, ROOM.height / 2, 0);
    put(ROOM.x * 2, ROOM.height, 0.1, 'wall', 0, ROOM.height / 2, side * ROOM.z);
    for (let x = -5; x <= 5; x += 2) put(0.12, ROOM.height, 0.06, 'steel', x, ROOM.height / 2, side * (ROOM.z - 0.06));
    put(ROOM.x * 2, 0.04, 0.05, 'blue', 0, 0.08, side * (ROOM.z - 0.1));
    put(ROOM.x * 2, 0.05, 0.06, 'blue', 0, ROOM.height - 0.08, side * (ROOM.z - 0.1));
    for (let x = -4.5; x <= 4.5; x += 3) put(1.6, 0.04, 0.14, 'white', x, ROOM.height - 0.02, side * 0.9);
  }
}

function ladder(scene, looks, z) {
  for (const side of [-1, 1]) addPart(scene, tube(0.035, ROOM.height), looks.steel, 1.9 + side * 0.28, ROOM.height / 2, z);
  for (let y = 0.3; y < ROOM.height; y += 0.3) addPart(scene, tube(0.025, 0.56), looks.steel, 1.9, y, z, 0, 0, Math.PI / 2);
  addPart(scene, box(0.9, 0.06, 0.06), looks.yellow, 1.9, ROOM.height - 0.06, z + 0.05);
}

// Latający motocykl: ostry nos, skrzydła, silniki odrzutowe i rakiety.
function hoverBike(looks) {
  const bike = new THREE.Group(); // przód = +x
  const put = (w, h, d, look, x, y, z, rz = 0, rx = 0) => addPart(bike, box(w, h, d), looks[look], x, y, z, rx, 0, rz);
  put(1.5, 0.3, 0.3, 'paint', 0.1, 0.75, 0, 0.06);
  put(0.8, 0.22, 0.26, 'paint', 0.95, 0.85, 0, -0.35);
  put(0.7, 0.1, 0.28, 'dark', -0.25, 0.97, 0);
  put(0.5, 0.2, 0.24, 'paint', -0.75, 1.02, 0, -0.4);
  put(0.05, 0.05, 0.75, 'dark', 0.62, 1.15, 0);
  put(0.05, 0.28, 0.4, 'glass', 0.85, 1.12, 0, 0.6);
  for (const x of [-0.75, 1]) {
    addPart(bike, new THREE.TorusGeometry(0.33, 0.09, 12, 28), looks.dark, x, 0.42, 0);
    addPart(bike, new THREE.TorusGeometry(0.2, 0.02, 8, 24), looks.blue, x, 0.42, 0.06);
  }
  for (const side of [-1, 1]) {
    put(0.6, 0.04, 0.55, 'paint', -0.45, 0.72, side * 0.42, 0, side * -0.2);
    addPart(bike, new THREE.CylinderGeometry(0.1, 0.14, 0.55, 14), looks.steel, -0.75, 0.72, side * 0.28, 0, 0, Math.PI / 2);
    addPart(bike, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), looks.fire, -1.04, 0.72, side * 0.28, 0, 0, Math.PI / 2);
    for (const up of [0, 0.09]) addPart(bike, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), looks.red, 0.3, 0.6 + up, side * 0.24, 0, 0, Math.PI / 2);
  }
  mergeParts(bike);
  return bike;
}

export function buildTruckRoom() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070a);
  const looks = {
    floor: plainMaterial(0x4a525f, { roughness: 0.4, metalness: 0.15 }), wall: plainMaterial(0x39424f, { roughness: 0.7 }),
    steel: plainMaterial(0x7c8694, { roughness: 0.35, metalness: 0.5 }), dark: plainMaterial(0x1c2027, { roughness: 0.6 }), paint: plainMaterial(0xdc2626, { roughness: 0.3 }),
    glass: plainMaterial(0x7dd3fc, { transparent: true, opacity: 0.4 }), yellow: plainMaterial(0xfacc15), leather: plainMaterial(0x5b2a1c, { roughness: 0.7 }),
    blue: glowing(0x22b8ff), white: glowing(0xe8f4ff, 1.2), red: glowing(0xff3030, 0.8), fire: glowing(0xff8a20, 1.6),
  };
  const put = (w, h, d, look, x, y, z) => addPart(scene, box(w, h, d), looks[look], x, y, z);
  shell(scene, looks, 0);
  shell(scene, looks, UPSTAIRS);
  ladder(scene, looks, -ROOM.z + 0.2);
  ladder(scene, looks, UPSTAIRS - ROOM.z + 0.2);

  // Parter: biurko z ekranami, fotel, drzwi i platforma z motocyklem.
  put(0.8, 0.08, 4, 'dark', 5.6, 0.9, 0);
  put(0.5, 0.86, 3.8, 'steel', 5.7, 0.43, 0);
  put(0.35, 0.03, 1.1, 'blue', 5.4, 0.95, 0); // klawiatura
  const west = -Math.PI / 2;
  screen(scene, [1.9, 1.1], [5.9, 1.85, 0], west, (ctx, w, h) => {
    radar(ctx, w, h);
    text(ctx, 'PANEL ŚWIATA', w / 2, h * 0.12, 34, '#facc15');
  });
  screen(scene, [1.1, 0.75], [5.9, 1.95, -1.6], west, graph);
  screen(scene, [1.1, 0.75], [5.9, 1.95, 1.6], west, lines);
  for (const [x, paint] of [[3.6, lines], [-1.9, graph]]) screen(scene, [1, 0.65], [x, 1.75, -ROOM.z + 0.12], 0, paint);
  put(1.5, 2.2, 0.06, 'steel', 0, 1.1, ROOM.z - 0.08);
  put(1.6, 0.06, 0.1, 'blue', 0, 2.25, ROOM.z - 0.1);
  addPart(scene, new THREE.CylinderGeometry(1.35, 1.45, 0.12, 32), looks.steel, -4.7, 0.06, 0);
  addPart(scene, new THREE.TorusGeometry(1.36, 0.03, 8, 48), looks.blue, -4.7, 0.13, 0, Math.PI / 2);
  const bike = hoverBike(looks);
  bike.position.set(-4.7, 0.12, 0);
  bike.rotation.y = -0.45;
  bike.scale.setScalar(0.95);
  for (let i = 0; i < 4; i++) put(0.5, 0.5, 0.5, i % 2 ? 'dark' : 'yellow', -2.4 + (i % 2) * 0.56, 0.25 + Math.floor(i / 2) * 0.51, ROOM.z - 0.4); // skrzynie

  // Piętro: ściana z bronią, stół z mapą, kanapa i ekran.
  const up = UPSTAIRS;
  put(4.6, 1.9, 0.05, 'dark', -3.2, 1.5, up - ROOM.z + 0.1);
  WALL_GUNS.forEach((id, i) => {
    const gun = buildWeaponModel(WEAPONS[id].model);
    gun.position.set(-4.4 + (i % 3) * 1.45, 2.1 - Math.floor(i / 3) * 0.6, up - ROOM.z + 0.24);
    gun.rotation.y = Math.PI / 2; // lufa w bok
    scene.add(gun);
  });
  put(4.6, 0.05, 0.06, 'fire', -3.2, 2.5, up - ROOM.z + 0.16);
  put(2, 0.85, 0.8, 'steel', 0.1, 0.42, up + 1.95);
  screen(scene, [1.6, 0.8], [0.1, 1.6, up + ROOM.z - 0.12], Math.PI, radar);
  put(1.8, 0.04, 0.7, 'blue', 0.1, 0.87, up + 1.95);
  put(2.3, 0.45, 0.95, 'leather', 4.8, 0.23, up + 1.85);
  put(2.3, 0.6, 0.22, 'leather', 4.8, 0.7, up + 2.25);
  screen(scene, [2, 1.15], [5.9, 1.7, up], west, (ctx, w, h) => text(ctx, 'ESCOOTER LIFE', w / 2, h / 2, 48, '#22d3ee'));
  put(1.5, 1, 0.6, 'dark', -5, 0.5, up + 2); // lodówka z napojami i blat
  put(1.5, 0.05, 0.65, 'steel', -5, 1.02, up + 2);
  mergeParts(scene);
  scene.add(bike);

  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x6b7686, 4.2));
  for (const [x, z, color] of [[3.8, 0, 0x7fd4ff], [-4, 0, 0xffffff], [-3, up, 0xffc890], [3, up, 0x7fd4ff]]) {
    const lamp = new THREE.PointLight(color, 15, 14);
    lamp.position.set(x, 2.3, z);
    scene.add(lamp);
  }
  return { scene, spin: (dt) => { bike.rotation.y += dt * 0.3; } }; // platforma powoli się kręci
}
