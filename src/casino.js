// Ogromne kasyno w Fortunie: złota fasada z neonami, a w środku automaty, ruletki, stoły do kart,
// bar, kasa i skarbiec ze złotem (tam jest napad).
import * as THREE from 'three';
import { addBox, addRoom, plainMaterial, makeSignTexture } from './builders.js';
import { insideAt, DOOR } from './rooms.js';
import { CASINO, VAULT } from './fortuna.js';

const b = CASINO;
const GOLD = plainMaterial(0xe8c04a, { metalness: 0.3, roughness: 0.35, emissive: 0x4a3200 });
const WOOD = plainMaterial(0x5a2e1a);
const FELT = plainMaterial(0x0f6b3a);
const glow = (color, intensity = 1.5) => plainMaterial(color, { emissive: color, emissiveIntensity: intensity });

// Klocek w środku kasyna (lx, lz jak w insideAt). solids = null: nie blokuje gracza.
function inside(scene, solids, lx, lz, y, size, material) {
  const p = insideAt(b, lx, lz);
  return addBox(scene, solids, { x: p.x, y, z: p.z, ...size }, material);
}

function cylinder(scene, lx, lz, y, radius, height, material, segments = 24) {
  const p = insideAt(b, lx, lz);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  mesh.position.set(p.x, y + height / 2, p.z);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

// Napis na tabliczce (np. nad skarbcem). Patrzy w stronę drzwi kasyna.
function label(scene, text, lx, lz, y, w, h, bg = '#5a0f1e', fg = '#ffd700') {
  const p = insideAt(b, lx, lz);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(text, bg, fg) }),
  );
  mesh.position.set(p.x, y, p.z);
  mesh.rotation.y = b.facing === 1 ? 0 : Math.PI;
  scene.add(mesh);
}

// Fasada: złote kolumny, daszek nad wejściem, czerwony dywan i neony.
function facade(scene, solids) {
  const front = b.z + b.facing * (b.d / 2);
  const pillar = DOOR.height + 0.3; // kolumny podtrzymują daszek (nie zasłaniają szyldu)
  for (const dx of [-3.2, 3.2]) addBox(scene, solids, { x: b.x + dx, y: 0, z: front + b.facing * 4, w: 0.7, h: pillar, d: 0.7 }, GOLD);
  addBox(scene, null, { x: b.x, y: DOOR.height + 0.3, z: front + b.facing * 2.2, w: 9, h: 0.35, d: 4.4 }, GOLD); // daszek
  addBox(scene, null, { x: b.x, y: 0.015, z: front + b.facing * 3.5, w: 2.6, h: 0.02, d: 7 }, plainMaterial(0xb3122e)); // dywan
  const pink = glow(0xff3fa4, 2);
  const yellow = glow(0xffd400, 2);
  addBox(scene, null, { x: b.x, y: b.h - 0.6, z: front + b.facing * 0.1, w: b.w, h: 0.3, d: 0.2 }, pink);
  addBox(scene, null, { x: b.x, y: b.h - 1.2, z: front + b.facing * 0.1, w: b.w, h: 0.2, d: 0.2 }, yellow);
  for (const dx of [-b.w / 2, b.w / 2]) {
    addBox(scene, null, { x: b.x + dx, y: 0, z: front + b.facing * 0.1, w: 0.3, h: b.h, d: 0.3 }, pink);
  }
  // Wielki napis na dachu, widać go z daleka.
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 7),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('FORTUNA', '#2a0838', '#ffd700'), side: THREE.DoubleSide }),
  );
  sign.position.set(b.x, b.h + 4, front - b.facing * 3);
  scene.add(sign);
}

// Automaty do gry: rzędy po lewej stronie, ekrany świecą na różne kolory.
function slotMachines(scene, solids) {
  const body = plainMaterial(0x2b2b3a, { metalness: 0.4 });
  const screens = [0xff3b30, 0x34c759, 0x0a84ff, 0xffd60a, 0xbf5af2].map((c) => glow(c, 1.2));
  let k = 0;
  for (const lz of [10, 4, -2]) {
    for (let lx = -25; lx <= -11; lx += 2) {
      inside(scene, solids, lx, lz, 0, { w: 1, h: 1.7, d: 0.8 }, body);
      inside(scene, null, lx, lz + 0.42, 0.9, { w: 0.7, h: 0.55, d: 0.04 }, screens[k++ % screens.length]);
      inside(scene, null, lx, lz, 1.7, { w: 1, h: 0.15, d: 0.8 }, GOLD);
    }
  }
}

// Ruletki na środku sali.
function roulettes(scene, solids) {
  const wheel = plainMaterial(0x7a1010, { metalness: 0.3 });
  for (const lx of [-5, 5]) for (const lz of [6, -1]) {
    inside(scene, solids, lx, lz, 0, { w: 3, h: 0.85, d: 1.8 }, WOOD);
    inside(scene, null, lx, lz, 0.85, { w: 2.8, h: 0.05, d: 1.6 }, FELT);
    cylinder(scene, lx - 0.9, lz, 0.9, 0.55, 0.12, wheel);
    cylinder(scene, lx - 0.9, lz, 1.02, 0.12, 0.12, GOLD, 8);
  }
}

// Okrągłe stoły do kart z krzesłami (po prawej stronie).
function cardTables(scene, solids) {
  const chair = plainMaterial(0x8a1c2b);
  for (const lx of [14, 21]) for (const lz of [8, 1]) {
    cylinder(scene, lx, lz, 0, 1.35, 0.8, WOOD);
    cylinder(scene, lx, lz, 0.8, 1.25, 0.05, FELT);
    const p = insideAt(b, lx, lz);
    solids.push({ minX: p.x - 1.2, maxX: p.x + 1.2, minY: 0, maxY: 0.85, minZ: p.z - 1.2, maxZ: p.z + 1.2 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      inside(scene, null, lx + Math.cos(a) * 1.9, lz + Math.sin(a) * 1.9, 0, { w: 0.6, h: 0.9, d: 0.6 }, chair);
    }
  }
}

// Bar z butelkami (lewy tył) i kasa za kratami (prawy tył).
function barAndCashier(scene, solids) {
  inside(scene, solids, -18, -11, 0, { w: 12, h: 1.1, d: 1 }, WOOD);
  inside(scene, null, -18, -15.4, 0.8, { w: 12, h: 2.6, d: 0.4 }, WOOD);
  const bottles = [0x2ecc71, 0xe67e22, 0x9b59b6, 0xf1c40f, 0x3498db].map((c) => glow(c, 0.6));
  for (let i = 0; i < 20; i++) {
    inside(scene, null, -23.5 + i * 0.58, -15.1, 1.2 + (i % 2) * 1.1, { w: 0.15, h: 0.45, d: 0.15 }, bottles[i % 5]);
  }
  label(scene, 'BAR', -18, -15.15, 3.6, 4, 1);

  inside(scene, solids, 18, -11, 0, { w: 12, h: 1.1, d: 1 }, WOOD);
  for (let lx = 12.25; lx <= 23.75; lx += 0.5) inside(scene, null, lx, -11, 1.1, { w: 0.05, h: 1.6, d: 0.05 }, GOLD); // kraty
  inside(scene, null, 18, -11, 2.7, { w: 12, h: 0.1, d: 1 }, GOLD);
  label(scene, 'KASA', 18, -10.4, 3.3, 4, 1);
  for (const lx of [15, 18, 21]) inside(scene, null, lx, -13.5, 0.8, { w: 0.8, h: 0.4, d: 0.5 }, plainMaterial(0x2e7d32)); // pieniądze
}

// Skarbiec: stalowy pokój przy tylnej ścianie, w środku sztabki złota i okrągłe drzwi sejfu.
function vault(scene, solids) {
  const steel = plainMaterial(0x6b7280, { metalness: 0.7, roughness: 0.4 });
  const back = -(b.d / 2 - 0.15);
  const front = back + VAULT.depth;
  const half = VAULT.w / 2;
  const h = 4;
  const side = (VAULT.w - DOOR.width) / 2;
  const wall = (lx, lz, size) => inside(scene, solids, lx, lz, 0, { ...size, h }, steel);
  wall(-half, (back + front) / 2, { w: 0.4, d: VAULT.depth });
  wall(half, (back + front) / 2, { w: 0.4, d: VAULT.depth });
  wall(-half + side / 2, front, { w: side, d: 0.4 });
  wall(half - side / 2, front, { w: side, d: 0.4 });
  inside(scene, solids, 0, front, DOOR.height, { w: DOOR.width, h: h - DOOR.height, d: 0.4 }, steel);
  inside(scene, solids, 0, (back + front) / 2, h, { w: VAULT.w, h: 0.3, d: VAULT.depth }, steel); // sufit
  label(scene, 'SKARBIEC', 0, front + 0.21, 3.3, 3.6, 0.9, '#111827', '#ffd700');

  // Okrągłe drzwi sejfu na tylnej ścianie.
  const p = insideAt(b, 0, back + 0.3);
  const door = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 32), steel);
  door.rotation.x = Math.PI / 2;
  door.position.set(p.x, 1.8, p.z);
  scene.add(door);
  const lamp = new THREE.PointLight(0xffe7a0, 25, 12); // złoto ma błyszczeć
  const l = insideAt(b, 0, (back + front) / 2);
  lamp.position.set(l.x, h - 0.5, l.z);
  scene.add(lamp);
  // Sztabki złota ułożone w stosy i palety z pieniędzmi.
  for (const lx of [-4, 4]) {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
      inside(scene, null, lx - 0.5 + i * 0.5 + row * 0.25, back + 1.6, 0.9 + row * 0.18, { w: 0.45, h: 0.18, d: 0.25 }, GOLD);
    }
    inside(scene, solids, lx, back + 1.6, 0, { w: 1.6, h: 0.9, d: 1 }, steel);
    inside(scene, solids, lx, front - 1.6, 0, { w: 1.2, h: 1, d: 1 }, plainMaterial(0x2e7d32));
  }
}

// Żyrandole, dodatkowe światło (sala jest ogromna) i złote kolumny.
function lights(scene, solids) {
  const crystal = glow(0xfff4c2, 2);
  for (const lx of [-13, 13]) for (const lz of [-4, 8]) {
    const p = insideAt(b, lx, lz);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), crystal);
    ball.position.set(p.x, b.h - 2, p.z);
    scene.add(ball);
  }
  for (const lx of [-14, 14]) {
    const p = insideAt(b, lx, 2);
    const lamp = new THREE.PointLight(0xffe0b0, 60, 35);
    lamp.position.set(p.x, b.h - 3, p.z);
    scene.add(lamp);
  }
  for (const lx of [-9, 9]) for (const lz of [-6, 12]) inside(scene, solids, lx, lz, 0, { w: 0.8, h: b.h, d: 0.8 }, GOLD);
}

export function buildCasino(scene, solids) {
  addRoom(scene, solids, b);
  facade(scene, solids);
  slotMachines(scene, solids);
  roulettes(scene, solids);
  cardTables(scene, solids);
  barAndCashier(scene, solids);
  vault(scene, solids);
  lights(scene, solids);
}
