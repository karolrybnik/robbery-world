// Mapa miasta: ziemia, ulice, ważne budynki z wnętrzami i bloki.
import * as THREE from 'three';
import { createCarGroup } from './carModel.js';
import { addBox, addFlat, addBuilding, addRoom, addStairBuilding, plainMaterial } from './builders.js';
import { insideAt, toSolid } from './rooms.js';
import { texturedMaterial } from './textures.js';
import { STAIR_HOLE, cutHole } from './villa.js';
import {
  CITY_HALF, ROAD_WIDTH, SIDEWALK_WIDTH, ROADS,
  BANK, JEWELER, SHOP, GUN_SHOP, MUSEUM, ARMORED_VAN, ROOMS, BUILDINGS, carParts,
} from './layout.js';

// Ulica z asfaltem, przerywanymi pasami i (jeśli sidewalk) chodnikami.
// from/to = gdzie się zaczyna i kończy (domyślnie przez całe miasto).
export function addRoad(scene, road, sidewalk = true) {
  const { from = -CITY_HALF, to = CITY_HALF } = road;
  const alongX = road.axis === 'x';
  const middle = (from + to) / 2;
  const length = to - from;
  const strip = (width, texture, y) =>
    addFlat(scene, {
      x: alongX ? middle : road.at,
      z: alongX ? road.at : middle,
      w: alongX ? length : width,
      d: alongX ? width : length,
      color: 0xffffff,
      texture,
      y,
    });
  if (sidewalk) strip(SIDEWALK_WIDTH, 'sidewalk', 0.01); // chodnik
  strip(ROAD_WIDTH, 'asphalt', 0.02); // asfalt

  // białe przerywane pasy na środku
  for (let s = from + 2; s < to; s += 6) {
    addFlat(scene, {
      x: alongX ? s : road.at,
      z: alongX ? road.at : s,
      w: alongX ? 3 : 0.25,
      d: alongX ? 0.25 : 3,
      color: 0xffffff,
      y: 0.03,
    });
  }
}

// Mały klocek-ozdoba w środku budynku (sztabka, towar). Nie blokuje gracza.
function addTrinket(scene, b, lx, lz, y, size, color, extra) {
  const p = insideAt(b, lx, lz);
  addBox(scene, null, { x: p.x, y, z: p.z, ...size }, plainMaterial(color, extra));
}

// Mebel w środku budynku, o który gracz się obija.
function addFurniture(scene, solids, b, lx, lz, size, color, y = 0) {
  const p = insideAt(b, lx, lz);
  addBox(scene, solids, { x: p.x, y, z: p.z, ...size }, plainMaterial(color));
}

function bankInterior(scene, solids) {
  const b = BANK;
  addFurniture(scene, solids, b, 0, 0, { w: 10, h: 1.1, d: 0.8 }, 0x8b5a2b); // lada
  addFurniture(scene, solids, b, 0, -5.8, { w: 3, h: 2.5, d: 1.2 }, 0x5c636e); // sejf
  addTrinket(scene, b, 0, -5.15, 0.3, { w: 2.2, h: 1.9, d: 0.1 }, 0x3e434b); // drzwi sejfu
  addFurniture(scene, solids, b, 5, -5.5, { w: 2.2, h: 0.9, d: 1 }, 0x6b4423); // stół
  const gold = { metalness: 0.8, roughness: 0.3 };
  for (const lx of [4.4, 5, 5.6]) {
    addTrinket(scene, b, lx, -5.5, 0.9, { w: 0.45, h: 0.18, d: 0.25 }, 0xffc400, gold); // sztabki
  }
}

function jewelerInterior(scene, solids) {
  const b = JEWELER;
  const glass = plainMaterial(0xaee6ff, { transparent: true, opacity: 0.3 });
  const gemColors = [0xff2d55, 0x34c759, 0x0a84ff, 0xffffff, 0xbf5af2];
  const cases = [
    { lx: -3.5, lz: 0, w: 2.5 },
    { lx: 3.5, lz: 0, w: 2.5 },
    { lx: 0, lz: -3, w: 4 },
  ];
  cases.forEach((c, i) => {
    addFurniture(scene, solids, b, c.lx, c.lz, { w: c.w, h: 1, d: 0.9 }, 0x2b1b3d); // gablota
    const p = insideAt(b, c.lx, c.lz);
    addBox(scene, null, { x: p.x, y: 1, z: p.z, w: c.w, h: 0.5, d: 0.9 }, glass); // szyba
    for (let g = 0; g < 3; g++) {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12),
        plainMaterial(gemColors[(i + g) % gemColors.length], { metalness: 0.3, roughness: 0.1 }),
      );
      gem.position.set(p.x + (g - 1) * (c.w / 3), 1.15, p.z);
      scene.add(gem);
    }
  });
}

function shopInterior(scene, solids) {
  const b = SHOP;
  const productColors = [0xe63946, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x457b9d];
  for (const lx of [-2.5, 2.5]) {
    addFurniture(scene, solids, b, lx, -0.5, { w: 0.8, h: 1.8, d: 5 }, 0xb0b0b0); // regał
    for (let k = 0; k < 4; k++) {
      const size = { w: 0.5, h: 0.4, d: 0.5 };
      addTrinket(scene, b, lx, -2.3 + k * 1.2, 1.8, size, productColors[(k + (lx > 0 ? 2 : 0)) % 5]);
    }
  }
  addFurniture(scene, solids, b, -4, 3, { w: 2.5, h: 1, d: 1 }, 0x8b5a2b); // kasa
}

// Prosta broń z klocków: lufa, kolba i rękojeść. Wisi na ścianie.
function addGunModel(scene, b, lx, lz, y, long) {
  const metal = 0x2f2f2f;
  const length = long ? 1.1 : 0.5;
  addTrinket(scene, b, lx, lz, y, { w: length, h: 0.12, d: 0.08 }, metal); // lufa
  addTrinket(scene, b, lx - length / 2 + 0.1, lz, y - 0.25, { w: 0.1, h: 0.25, d: 0.08 }, metal); // rękojeść
  if (long) addTrinket(scene, b, lx - length / 2 - 0.15, lz, y - 0.08, { w: 0.35, h: 0.2, d: 0.08 }, 0x6b4423); // kolba
}

function gunShopInterior(scene, solids) {
  const b = GUN_SHOP;
  const wallLz = -(b.d / 2 - 0.4); // tuż przy tylnej ścianie
  addTrinket(scene, b, 0, wallLz, 0.6, { w: 8, h: 2.4, d: 0.1 }, 0x8b5a2b); // tablica na broń
  // dwa górne rzędy: długa broń, dolny rząd: pistolety
  for (const [y, long] of [[2.5, true], [1.8, true], [1.1, false]]) {
    for (const lx of [-2.6, 0, 2.6]) addGunModel(scene, b, lx, wallLz + 0.1, y, long);
  }

  addFurniture(scene, solids, b, 0, 0.5, { w: 7, h: 1.1, d: 0.9 }, 0x5a3e2b); // lada
  addGunModel(scene, b, -1.5, 0.5, 1.35, false); // pistolety na ladzie
  addGunModel(scene, b, 1.5, 0.5, 1.35, false);

  const crate = 0x556b2f; // skrzynki z amunicją
  addFurniture(scene, solids, b, -4.8, -3, { w: 1, h: 0.6, d: 0.8 }, crate);
  addFurniture(scene, solids, b, -4.8, -3, { w: 0.9, h: 0.5, d: 0.7 }, crate, 0.6);
  addFurniture(scene, solids, b, 4.8, -2, { w: 1, h: 0.6, d: 0.8 }, crate);
}

// Muzeum: posągi i obrazy, a przy tylnej ścianie gablota ze złotą maską.
function museumInterior(scene, solids) {
  const b = MUSEUM;
  const back = -(b.d / 2 - 0.3);
  addFurniture(scene, solids, b, 0, back + 1.7, { w: 1.4, h: 1.1, d: 1.4 }, 0x1f2937); // postument
  addTrinket(scene, b, 0, back + 1.7, 1.1, { w: 1.3, h: 0.9, d: 1.3 }, 0xbfe9ff, { transparent: true, opacity: 0.35 }); // szyba
  addTrinket(scene, b, 0, back + 1.7, 1.3, { w: 0.45, h: 0.55, d: 0.15 }, 0xfacc15, { metalness: 0.9, roughness: 0.2, emissive: 0x4a3a00 });
  for (const lx of [-5.5, 5.5]) {
    addFurniture(scene, solids, b, lx, -1, { w: 1.2, h: 0.8, d: 1.2 }, 0x9ca3af); // cokół
    addFurniture(scene, solids, b, lx, -1, { w: 0.6, h: 1.8, d: 0.6 }, 0xe5e7eb, 0.8); // posąg
  }
  const colors = [0x1d4ed8, 0xb91c1c, 0x15803d, 0xa16207];
  for (const [i, lz] of [-3, 2].entries()) for (const side of [-1, 1]) {
    addTrinket(scene, b, side * (b.w / 2 - 0.35), lz, 2.2, { w: 0.06, h: 1.6, d: 2.4 }, colors[i * 2 + (side > 0 ? 1 : 0)]); // obraz
  }
}

// Furgonetka z pieniędzmi na parkingu (asfaltowy plac, auto blokuje gracza).
function armoredVan(scene, solids) {
  const v = ARMORED_VAN;
  addFlat(scene, { x: v.x, z: v.z, w: 16, d: 10, color: 0x9ca3af, texture: 'asphalt', y: 0.015 });
  const { group } = createCarGroup({ color: v.color, type: 'van' });
  group.position.set(v.x, 0, v.z);
  group.rotation.y = v.alongX ? Math.PI / 2 : 0; // przód auta w stronę -X
  scene.add(group);
  for (const part of carParts(v)) solids.push(toSolid(part));
}

export function buildCity(scene, solids) {
  // Ziemia (trawa). Jej wierzch jest na wysokości 0.
  const size = CITY_HALF * 2 + 20;
  // Pod willą jest dziura na schody do tajnej piwnicy.
  for (const part of cutHole({ x: 0, y: -1, z: 0, w: size, h: 1, d: size }, STAIR_HOLE)) {
    addBox(scene, solids, part, texturedMaterial('grass', part.w, part.d, 0xd8ecc8));
  }

  for (const road of ROADS) addRoad(scene, road);

  for (const room of ROOMS) addRoom(scene, solids, room);
  bankInterior(scene, solids);
  jewelerInterior(scene, solids);
  shopInterior(scene, solids);
  gunShopInterior(scene, solids);
  museumInterior(scene, solids);
  armoredVan(scene, solids);

  for (const b of BUILDINGS) {
    if (!b.tower) (b.stairs ? addStairBuilding : addBuilding)(scene, solids, b); // wieżowiec buduje towerFlow.js
  }
}
