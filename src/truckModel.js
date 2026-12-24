// Wygląd tajnej ciężarówki z zewnątrz: czarna, opancerzona, z niebieskimi światłami, anteną i klawiaturą na kod przy drzwiach.
import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { addPart, mergeParts } from './scooterParts.js';
import { box } from './scooterFrame.js';
import { TRUCK, TRUCK_DOOR } from './truck.js';

const SIDE = TRUCK.width / 2;
const SLIDE = 1.5; // o tyle metrów odsuwają się drzwi

export const glowing = (color, power = 1.4) => plainMaterial(0x111111, { emissive: color, emissiveIntensity: power });

// Klawiatura z ekranikiem. Na ekranie są tylko gwiazdki.
function keypadMaterial() {
  const canvas = makeCanvas(96, 144);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 96, 144);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(10, 10, 76, 28);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('* * * *', 48, 35);
  ctx.fillStyle = '#e5e7eb';
  for (let i = 0; i < 12; i++) ctx.fillRect(12 + (i % 3) * 26, 48 + Math.floor(i / 3) * 23, 20, 17);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

// Koło z felgą, oś w poprzek ciężarówki.
function addWheel(truck, u, side, looks) {
  const v = side * (SIDE - 0.2);
  addPart(truck, new THREE.CylinderGeometry(0.55, 0.55, 0.42, 20), looks.rubber, u, 0.55, v, Math.PI / 2);
  addPart(truck, new THREE.CylinderGeometry(0.28, 0.28, 0.46, 10), looks.steel, u, 0.55, v, Math.PI / 2);
}

let door = null; // ruchome drzwi (jest tylko jedna ciężarówka)
// open = 0 (zamknięte) .. 1 (otwarte)
export const openTruckDoor = (open) => door?.position.setX(open * SLIDE);

export function buildTruck(scene) {
  const truck = new THREE.Group();
  truck.userData.strong = true; // pancerna: wytrzymuje każdą bombę (cityShader.js)
  // x = w stronę kabiny, z = w stronę drzwi
  truck.position.set(TRUCK.x, terrainAt(TRUCK.x, TRUCK.z), TRUCK.z);
  truck.rotation.y = Math.atan2(-TRUCK.along[1], TRUCK.along[0]);
  const looks = {
    body: plainMaterial(0x272d37, { roughness: 0.45, metalness: 0.25 }), plate: plainMaterial(0x47505f, { roughness: 0.5, metalness: 0.25 }),
    rubber: plainMaterial(0x0c0c0d, { roughness: 0.95 }), steel: plainMaterial(0xa3acb8, { roughness: 0.35, metalness: 0.4 }),
    glass: plainMaterial(0x0b1a26, { roughness: 0.1, metalness: 0.6 }), blue: glowing(0x22b8ff), red: glowing(0xff2020), white: glowing(0xfff4d6),
    inside: plainMaterial(0x05070a),
  };
  const put = (w, h, d, look, x, y, z, rx = 0, ry = 0, rz = 0) => addPart(truck, box(w, h, d), looks[look], x, y, z, rx, ry, rz);

  // Naczepa z pancernymi płytami.
  put(7.2, 2.9, TRUCK.width, 'body', -1.35, 2.25, 0);
  put(7.4, 0.25, TRUCK.width + 0.1, 'plate', -1.35, 0.85, 0);
  put(7.4, 0.14, TRUCK.width + 0.1, 'plate', -1.35, 3.72, 0);
  for (const side of [-1, 1]) {
    const out = side * (SIDE + 0.04);
    for (const x of [-4.2, -2.6, 1.55]) put(1.2, 2.1, 0.08, 'plate', x, 2.3, out);
    if (side < 0) put(1.6, 2.1, 0.08, 'plate', 0, 2.3, out);
    put(7.1, 0.06, 0.06, 'blue', -1.35, 1.06, out + side * 0.03); // neon
    put(7.1, 0.06, 0.06, 'blue', -1.35, 3.6, out + side * 0.03);
    for (const x of [-4, -2.8, 3.6]) addWheel(truck, x, side, looks);
    put(1.2, 0.9, 0.06, 'glass', 3.6, 2.45, side * (SIDE - 0.02)); // szyba w drzwiach kabiny
    put(0.12, 0.5, 0.3, 'body', 4.5, 2.5, side * (SIDE + 0.25)); // lusterko
    put(0.1, 0.22, 0.45, 'white', 5.01, 1.25, side * 1); // reflektor
    put(0.06, 0.3, 0.35, 'red', -4.98, 1.2, side * 1.15);
  }
  // Kabina z pochyłą szybą i zderzakiem.
  put(2.4, 1.5, TRUCK.width - 0.1, 'body', 3.75, 1.5, 0);
  put(1.9, 1.05, TRUCK.width - 0.1, 'body', 3.4, 2.7, 0);
  put(0.08, 1.15, TRUCK.width - 0.4, 'glass', 4.55, 2.6, 0, 0, 0, 0.35);
  put(0.35, 0.5, TRUCK.width + 0.1, 'plate', 5, 0.7, 0);
  for (let i = 0; i < 5; i++) put(0.06, 0.07, 1.4, 'steel', 4.98, 1.35 + i * 0.14, 0);
  put(1.4, 0.35, 1.8, 'plate', 3.2, 3.35, 0); // osłona na dachu
  put(0.2, 0.1, 1.5, 'white', 3.95, 3.4, 0);
  // Dach: antena satelitarna, wieżyczka z radarem i maszty.
  addPart(truck, new THREE.SphereGeometry(0.75, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), looks.steel, -3.4, 4.2, 0.2, Math.PI - 0.6);
  addPart(truck, new THREE.CylinderGeometry(0.06, 0.06, 0.6), looks.steel, -3.4, 4, 0);
  addPart(truck, new THREE.CylinderGeometry(0.5, 0.6, 0.35, 16), looks.plate, -0.6, 3.95, 0);
  put(1.1, 0.16, 0.16, 'blue', -0.6, 4.2, 0);
  for (const [x, z] of [[-4.6, -1], [1.6, 1]]) addPart(truck, new THREE.CylinderGeometry(0.015, 0.03, 2), looks.rubber, x, 4.7, z);
  // Wejście: ciemny otwór, schodek, rama i klawiatura.
  put(TRUCK_DOOR.width - 0.3, TRUCK_DOOR.height, 0.04, 'inside', 0, 2.15, SIDE + 0.01);
  put(TRUCK_DOOR.width, 0.1, 0.5, 'steel', 0, 0.5, SIDE + 0.25);
  put(TRUCK_DOOR.width, 0.06, 0.1, 'blue', 0, 3.3, SIDE + 0.06);
  mergeParts(truck);
  const pad = addPart(truck, box(0.3, 0.45, 0.08), [looks.steel, looks.steel, looks.steel, looks.steel, keypadMaterial(), looks.steel], 1.02, 1.65, SIDE + 0.14);
  pad.castShadow = false;
  door = addPart(truck, box(TRUCK_DOOR.width - 0.3, TRUCK_DOOR.height, 0.07), looks.steel, 0, 2.15, SIDE + 0.06);
  scene.add(truck);
}
