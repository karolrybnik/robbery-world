// Wysokie budynki z windą w świecie 3D: wieżowiec (kantor na 18. piętrze) i hotel w Fortunie
// (apartament na dachu). Jazda windą (F) z licznikiem pięter. Liczby i zasady są w tower.js i hotel.js.
import * as THREE from 'three';
import { addBox, addFlat, addRoom, makeCanvas, makeSignTexture, plainMaterial, windowMaterial } from './builders.js';
import { insideAt, WALL } from './rooms.js';
import { createStoryUi } from './prologueUi.js';
import {
  TOWER, LOBBY_H, KANTOR_Y, KANTOR_H, KANTOR_FLOOR, ELEVATOR, ELEVATOR_STOPS, KANTOR_COUNTER, KANTOR_SAFE,
  towerParts, elevatorStopNear, startElevator, stepElevator,
} from './tower.js';
import { HOTEL, HOTEL_STOPS, ROOF_Y, ROOF_FLOOR, PENTHOUSE, PENTHOUSE_SAFE, hotelParts } from './hotel.js';

const ALL_STOPS = [ELEVATOR_STOPS, HOTEL_STOPS]; // dwie windy: wieżowiec i hotel
const backOf = (b) => -(b.d / 2 - WALL); // tylna ściana od środka (lz)
const turnOf = (b) => (b.facing === 1 ? 0 : Math.PI); // płaskie rzeczy patrzą w stronę przodu budynku

// Płaski obrazek w środku budynku b (szyld, drzwi windy), zwrócony w stronę przodu.
function addPanel(scene, b, lx, lz, y, width, height, material) {
  const p = insideAt(b, lx, lz);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(p.x, y, p.z);
  mesh.rotation.y = turnOf(b);
  scene.add(mesh);
}

// Klocek w środku budynku b (lx, lz od środka, y = wysokość spodu). solids = null: nie blokuje.
function addInside(scene, solids, b, lx, lz, y, size, material) {
  const p = insideAt(b, lx, lz);
  addBox(scene, solids, { x: p.x, y, z: p.z, ...size }, material);
}

// Drzwi windy z przyciskiem i numerem piętra nad nimi. lz = gdzie jest ściana z drzwiami.
function addElevatorDoor(scene, b, y, floor, lz = backOf(b) + 0.02) {
  const metal = plainMaterial(0xb8bec7, { metalness: 0.7, roughness: 0.35 });
  addPanel(scene, b, ELEVATOR.lx - 0.45, lz, y + 1.2, 0.88, 2.4, metal);
  addPanel(scene, b, ELEVATOR.lx + 0.45, lz, y + 1.2, 0.88, 2.4, metal);
  addPanel(scene, b, ELEVATOR.lx + 1.2, lz, y + 1.2, 0.12, 0.2, plainMaterial(0xffd400, { emissive: 0x806a00 }));
  const label = new THREE.MeshBasicMaterial({ map: makeSignTexture(`🛗 ${floor}`, '#111827', '#fbbf24') });
  addPanel(scene, b, ELEVATOR.lx, lz, y + 2.75, 1, 0.3, label);
}

// Tablica z kursami walut nad ladą kantoru.
function ratesMaterial() {
  const canvas = makeCanvas(256, 128);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 256, 128);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#22c55e';
  ['USD  4,02  4,10', 'EUR  4,31  4,40', 'GBP  5,08  5,20', 'CHF  4,55  4,66'].forEach((row, i) => ctx.fillText(row, 18, 30 + i * 28));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture });
}

// Sejf z pieniędzmi na wierzchu (kantor i apartament w hotelu).
function addSafe(scene, solids, b, s, y) {
  addInside(scene, solids, b, s.lx, s.lz, y, { w: s.w, h: s.h, d: s.d }, plainMaterial(0x4b5563));
  addPanel(scene, b, s.lx, s.lz + s.d / 2 + 0.02, y + s.h / 2, s.w - 0.6, s.h - 0.5, plainMaterial(0x374151, { metalness: 0.6 }));
  const money = plainMaterial(0x4ade80);
  for (const lx of [-0.5, 0, 0.5]) addInside(scene, null, b, s.lx + lx, s.lz + 0.3, y + s.h, { w: 0.4, h: 0.15, d: 0.25 }, money);
}

function addLamp(scene, x, y, z) {
  const lamp = new THREE.PointLight(0xfff2d0, 25, 25);
  lamp.position.set(x, y, z);
  scene.add(lamp);
}

function buildKantor(scene, solids) {
  const parts = towerParts();
  for (const part of parts.kantor) addBox(scene, solids, part, windowMaterial(TOWER.color, part.w, part.h));
  const p = insideAt(TOWER, 0, 0);
  addFlat(scene, { x: p.x, z: p.z, w: TOWER.w - 0.6, d: TOWER.d - 0.6, color: 0x9c8b73, y: KANTOR_Y + 0.03, texture: 'floor' });

  const c = KANTOR_COUNTER;
  addInside(scene, solids, TOWER, c.lx, c.lz, KANTOR_Y, { w: c.w, h: c.h, d: c.d }, plainMaterial(0x6b4423)); // lada
  const glass = plainMaterial(0xaee6ff, { transparent: true, opacity: 0.3 });
  addInside(scene, null, TOWER, c.lx, c.lz, KANTOR_Y + c.h, { w: c.w, h: 1.1, d: 0.06 }, glass); // szyba na ladzie
  addPanel(scene, TOWER, c.lx, c.lz + 0.45, KANTOR_Y + 2.9, 2.6, 0.6, new THREE.MeshBasicMaterial({
    map: makeSignTexture('KANTOR', '#14532d', '#facc15'),
  }));
  addPanel(scene, TOWER, c.lx + 2.8, c.lz + 0.45, KANTOR_Y + 2.85, 1.6, 0.8, ratesMaterial());
  addSafe(scene, solids, TOWER, KANTOR_SAFE, KANTOR_Y);
  addLamp(scene, TOWER.x, KANTOR_Y + KANTOR_H - 0.6, TOWER.z);
}

function buildTower(scene, solids) {
  const parts = towerParts();
  addRoom(scene, solids, { ...TOWER, h: LOBBY_H }); // hol z drzwiami, szyldem i lampą
  addInside(scene, solids, TOWER, 2.5, 1.5, 0, { w: 3, h: 1.1, d: 0.9 }, plainMaterial(0x334155)); // recepcja
  addBox(scene, solids, parts.middle, windowMaterial(TOWER.color, parts.middle.w, parts.middle.h));
  addBox(scene, solids, parts.top, windowMaterial(TOWER.color, parts.top.w, parts.top.h));
  buildKantor(scene, solids);
  addElevatorDoor(scene, TOWER, 0, 0);
  addElevatorDoor(scene, TOWER, KANTOR_Y, KANTOR_FLOOR);
}

// Hotel: hol z recepcją, piętra z oknami, a na dachu murek, budka windy i apartament z sejfem.
function buildHotel(scene, solids) {
  const parts = hotelParts();
  addRoom(scene, solids, { ...HOTEL, h: LOBBY_H });
  addInside(scene, solids, HOTEL, 8, 2, 0, { w: 6, h: 1.1, d: 1 }, plainMaterial(0x7c2d12)); // recepcja
  addBox(scene, solids, parts.middle, windowMaterial(HOTEL.color, parts.middle.w, parts.middle.h));
  addFlat(scene, { x: HOTEL.x, z: HOTEL.z, w: HOTEL.w, d: HOTEL.d, color: 0xb8b2a6, y: ROOF_Y + 0.02, texture: 'concrete' }); // dach
  const stone = plainMaterial(0xd6cbb5);
  for (const part of parts.parapet) addBox(scene, solids, part, stone);
  addBox(scene, solids, parts.shaft, plainMaterial(0x9ca3af));
  addElevatorDoor(scene, HOTEL, 0, 0);
  addElevatorDoor(scene, HOTEL, ROOF_Y, ROOF_FLOOR, backOf(HOTEL) + 0.92); // na przodzie budki windy

  for (const part of parts.penthouse) addBox(scene, solids, part, windowMaterial(0xfff7e6, part.w, part.h));
  addFlat(scene, { x: PENTHOUSE.x, z: PENTHOUSE.z, w: PENTHOUSE.w - 0.6, d: PENTHOUSE.d - 0.6, color: 0xf5e6c8, y: ROOF_Y + 0.03, texture: 'floor' });
  addInside(scene, solids, PENTHOUSE, -4, -1, ROOF_Y, { w: 3, h: 0.8, d: 1.2 }, plainMaterial(0x1f2937)); // kanapa
  addSafe(scene, solids, PENTHOUSE, PENTHOUSE_SAFE, ROOF_Y);
  addLamp(scene, PENTHOUSE.x, ROOF_Y + PENTHOUSE.h - 0.6, PENTHOUSE.z);
}

// place(spot) = postaw gracza w miejscu { x, y, z, yaw }.
export function createTowerFlow(scene, solids, { hud, place }) {
  buildTower(scene, solids);
  buildHotel(scene, solids);

  const ui = createStoryUi();
  let ride = null;

  return {
    get busy() {
      return ride !== null;
    },

    // F przy drzwiach windy: jedziemy na drugi przystanek. Zwraca true, gdy winda ruszyła.
    tryUse(player) {
      if (ride) return true;
      for (const stops of ALL_STOPS) {
        ride = startElevator(player, stops);
        if (ride) return true;
      }
      return false;
    },

    update(dt) {
      if (!ride) return;
      const step = stepElevator(ride, dt);
      ride = step.ride;
      ui.fadeTo(step.dark, 0);
      ui.big(ride ? `🛗 Piętro ${step.floor}` : null);
      if (!step.arrived) return;
      place(step.arrived);
      if (step.arrived.arrive) hud.message(step.arrived.arrive, 2.5);
    },

    hint(player) {
      if (ride) return '';
      for (const stops of ALL_STOPS) {
        const name = elevatorStopNear(player, stops);
        if (name) return stops[name].hint;
      }
      return '';
    },
  };
}
