// Wszystko za granicą naszego miasta: przejście graniczne, autostrada przez pustkowie i miasto Fortuna z kasynem.
import * as THREE from 'three';
import { addBox, addFlat, addBuilding, addRoom, plainMaterial, makeSignTexture } from './builders.js';
import { insideAt } from './rooms.js';
import { addRoad } from './city.js';
import { texturedMaterial } from './textures.js';
import { buildCasino } from './casino.js';
import { CITY_HALF } from './layout.js';
import {
  FORTUNA, FORTUNA_WEST, FORTUNA_EAST, FAR_LAND, HIGHWAY, FORTUNA_ROADS, FORTUNA_BUILDINGS, GATE_WIDTH, BORDER_X, GOLD_VAULT,
} from './fortuna.js';

const WALL_COLOR = 0x8d7b68;

// Tablica z napisem nad drogą. facing: 1 = napis widać, jadąc na wschód (patrząc w stronę +X).
function overheadSign(scene, x, text, bg, fg, facing) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: makeSignTexture(text, bg, fg) }));
  mesh.position.set(x - facing * 0.2, 6.2, 0);
  mesh.rotation.y = facing === 1 ? -Math.PI / 2 : Math.PI / 2;
  scene.add(mesh);
}

// Brama: dwa słupy i belka nad drogą, z tablicami po obu stronach.
function gateArch(scene, solids, x, west, east) {
  const post = plainMaterial(0x374151);
  for (const z of [-6.6, 6.6]) addBox(scene, solids, { x, y: 0, z, w: 0.6, h: 7.5, d: 0.6 }, post);
  addBox(scene, null, { x, y: 7.5 - 0.5, z: 0, w: 0.6, h: 0.5, d: 13.8 }, post);
  overheadSign(scene, x, ...west, 1);
  overheadSign(scene, x, ...east, -1);
}

// Przejście graniczne zaraz za murem naszego miasta: budka strażnika i podniesiony szlaban.
function borderCrossing(scene, solids) {
  const x = BORDER_X + 4;
  gateArch(scene, solids, x, ['GRANICA', '#7f1d1d', '#ffffff'], ['MIASTO', '#1d3557', '#ffffff']);
  addBox(scene, solids, { x: x + 3, y: 0, z: -9.5, w: 3, h: 2.8, d: 3 }, plainMaterial(0xe5e7eb)); // budka
  addBox(scene, null, { x: x + 3, y: 2.8, z: -9.5, w: 3.4, h: 0.3, d: 3.4 }, plainMaterial(0x7f1d1d));
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7, 0.2), plainMaterial(0xdc2626));
  boom.position.set(x + 1.5, 3.6, -5.5); // szlaban podniesiony do góry: można przejechać
  scene.add(boom);
}

// Ziemia za granicą (sucha trawa) i mur dookoła, żeby nie wyjść poza świat.
function land(scene, solids) {
  const from = CITY_HALF + 10; // tu kończy się ziemia naszego miasta
  const w = FAR_LAND.maxX - from;
  const d = FAR_LAND.maxZ - FAR_LAND.minZ;
  addBox(scene, solids, { x: from + w / 2, y: -1, z: 0, w, h: 1, d }, texturedMaterial('grass', w, d, 0xe6cf98));
  const wall = plainMaterial(WALL_COLOR);
  const len = FAR_LAND.maxX - FAR_LAND.minX;
  for (const z of [FAR_LAND.minZ, FAR_LAND.maxZ]) {
    addBox(scene, solids, { x: FAR_LAND.minX + len / 2, y: 0, z, w: len, h: 3, d: 1 }, wall);
  }
  addBox(scene, solids, { x: FAR_LAND.maxX, y: 0, z: 0, w: 1, h: 3, d: d }, wall);
}

// Autostrada przez pustkowie z latarniami, a po bokach kaktusy.
function highway(scene, solids) {
  addRoad(scene, { ...HIGHWAY, to: FORTUNA_WEST }, false);
  const pole = plainMaterial(0x333333);
  const bulb = plainMaterial(0xfff2c0, { emissive: 0xffe08a, emissiveIntensity: 1 });
  const cactus = plainMaterial(0x3f7d3a);
  for (let x = HIGHWAY.from + 20; x < FORTUNA_WEST; x += 30) {
    for (const z of [-5.5, 5.5]) {
      addBox(scene, solids, { x, y: 0, z, w: 0.25, h: 4.5, d: 0.25 }, pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), bulb);
      head.position.set(x, 4.7, z);
      scene.add(head);
    }
    // kaktusy w różnych miejscach (zawsze tych samych)
    for (const side of [-1, 1]) {
      const z = side * (14 + ((x * 7) % 40));
      addBox(scene, solids, { x: x + 9, y: 0, z, w: 0.6, h: 2.6, d: 0.6 }, cactus);
      addBox(scene, null, { x: x + 9.5, y: 1.2, z, w: 0.9, h: 0.4, d: 0.4 }, cactus);
      addBox(scene, null, { x: x + 9.8, y: 1.2, z, w: 0.35, h: 1, d: 0.35 }, cactus);
    }
  }
}

// Złoty skarbiec: w środku palety ze sztabkami złota (najwięcej przy tylnej ścianie, tam jest napad).
function goldVault(scene, solids) {
  const b = GOLD_VAULT;
  addRoom(scene, solids, b);
  const gold = plainMaterial(0xfacc15, { metalness: 0.8, roughness: 0.3, emissive: 0x4a3a00 });
  const pallet = plainMaterial(0x78716c);
  const stack = (lx, lz, rows) => {
    const p = insideAt(b, lx, lz);
    addBox(scene, solids, { x: p.x, y: 0, z: p.z, w: 2, h: 0.2, d: 1.2 }, pallet);
    for (let row = 0; row < rows; row++) addBox(scene, solids, { x: p.x, y: 0.2 + row * 0.25, z: p.z, w: 1.8 - row * 0.2, h: 0.25, d: 1 - row * 0.1 }, gold);
  };
  for (const lx of [-6, -3, 3, 6]) stack(lx, -b.d / 2 + 1.2, 4);
  stack(0, -b.d / 2 + 1.2, 6); // największa sterta: tu jest napad
  for (const lx of [-6, 6]) {
    const lamp = new THREE.PointLight(0xffe7a0, 30, 18); // złote światło nad sztabkami
    lamp.position.set(b.x + lx, b.h - 1, b.z);
    scene.add(lamp);
  }
  for (const lx of [-8, 8]) for (const lz of [-1.5, 1.5]) stack(lx, lz, 3);
}

// Fortuna: plac z betonu, ulice, mur z bramą od zachodu, bloki, hotel i kasyno.
function fortuna(scene, solids) {
  const size = FORTUNA.half * 2;
  addFlat(scene, { x: FORTUNA.x, z: FORTUNA.z, w: size, d: size, color: 0xd8d0c0, texture: 'concrete', y: 0.005 });
  for (const road of FORTUNA_ROADS) addRoad(scene, road);

  const wall = plainMaterial(WALL_COLOR);
  for (const z of [-FORTUNA.half, FORTUNA.half]) {
    addBox(scene, solids, { x: FORTUNA.x, y: 0, z, w: size + 1, h: 4, d: 1 }, wall);
  }
  addBox(scene, solids, { x: FORTUNA_EAST, y: 0, z: 0, w: 1, h: 4, d: size }, wall);
  const part = (size - GATE_WIDTH) / 2;
  for (const side of [-1, 1]) {
    addBox(scene, solids, { x: FORTUNA_WEST, y: 0, z: side * (GATE_WIDTH + part) / 2, w: 1, h: 4, d: part }, wall);
  }
  gateArch(scene, solids, FORTUNA_WEST - 1.5, ['FORTUNA', '#2a0838', '#ffd700'], ['WYJAZD', '#1d3557', '#ffffff']);

  for (const b of FORTUNA_BUILDINGS) if (!b.hotel && !b.vault) addBuilding(scene, solids, b); // hotel buduje towerFlow.js
  goldVault(scene, solids);
  buildCasino(scene, solids);
}

export function buildFarLand(scene, solids) {
  land(scene, solids);
  borderCrossing(scene, solids);
  highway(scene, solids);
  fortuna(scene, solids);
}
