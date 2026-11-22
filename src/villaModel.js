// Wygląd willi milionera: białe ściany z wielkimi szybami, złote dodatki, ogród z basenem i palmami,
// meble w środku i tajna baza w piwnicy.
import * as THREE from 'three';
import { addBox, addFlat, plainMaterial, windowMaterial, makeCanvas, makeSignTexture } from './builders.js';
import { ROADS, BANK, JEWELER, CITY_HALF } from './layout.js';
import {
  VILLA, BASEMENT, BOOKCASE, STAIR_HOLE, POOL, GARDEN, PLAN_TABLE, local, partitionParts, basementStairs, basementParts,
  villaShell, cutHole, hedgeParts, poolRim,
} from './villa.js';
import { FURNITURE, BASE_ITEMS } from './villaFurniture.js';

const glass = () => plainMaterial(0x9fd8ff, { transparent: true, opacity: 0.45, metalness: 0.3, roughness: 0.1 });
const gold = () => plainMaterial(0xd4af37, { metalness: 0.8, roughness: 0.3 });

// Paczki banknotów: zielone banknoty w białych opaskach.
function moneyMaterial() {
  const canvas = makeCanvas(64, 64);
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 64; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? '#5cb85c' : '#3e8e41';
    ctx.fillRect(0, y, 64, 8);
  }
  ctx.fillStyle = '#f5f5dc';
  ctx.fillRect(28, 0, 8, 64); // opaska
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return new THREE.MeshStandardMaterial({ map: texture });
}

function materialFor(item) {
  switch (item.look) {
    case 'gold': return plainMaterial(item.color, { metalness: 0.8, roughness: 0.3 });
    case 'glass': return plainMaterial(item.color, { transparent: true, opacity: 0.4, roughness: 0.1 });
    case 'glow': return plainMaterial(item.color, { emissive: item.color, emissiveIntensity: 1.5 });
    case 'screen': return plainMaterial(item.color, { emissive: item.color, emissiveIntensity: 0.8 });
    case 'money': return moneyMaterial();
    default: return plainMaterial(item.color);
  }
}

function addItems(scene, solids, items) {
  for (const item of items) addBox(scene, item.solid ? solids : null, local(item), materialFor(item));
}

// Plan napadu na stole w bazie: ulice miasta i czerwone krzyżyki na banku i jubilerze.
function planMaterial() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const toPx = (v) => ((v + CITY_HALF) / (CITY_HALF * 2)) * size;
  ctx.fillStyle = '#1d3b5c';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#9ecbff';
  ctx.lineWidth = 3;
  for (const road of ROADS) {
    ctx.beginPath();
    if (road.axis === 'x') { ctx.moveTo(0, toPx(road.at)); ctx.lineTo(size, toPx(road.at)); }
    else { ctx.moveTo(toPx(road.at), 0); ctx.lineTo(toPx(road.at), size); }
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff3b3b';
  ctx.lineWidth = 4;
  for (const target of [BANK, JEWELER]) {
    const x = toPx(target.x);
    const y = toPx(target.z);
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8);
    ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture });
}

// Ściany, dach, szyby, kolumny, piętro na dachu i złote wykończenia.
function addShell(scene, solids) {
  const wall = plainMaterial(VILLA.color);
  const roof = plainMaterial(0xdedad2);
  for (const part of villaShell()) addBox(scene, solids, part, part.y >= VILLA.h ? roof : wall);
  for (const part of partitionParts()) addBox(scene, solids, part, wall);

  const g = glass();
  for (const lx of [-6.2, 6.2]) addBox(scene, null, local({ lx, lz: 8.03, y: 0.5, w: 6.5, h: 2.8, d: 0.05 }), g);
  for (const lx of [-11.03, 11.03]) addBox(scene, null, local({ lx, lz: 0, y: 0.5, w: 0.05, h: 2.8, d: 11 }), g);
  addBox(scene, null, local({ lx: 0, lz: -8.03, y: 0.5, w: 16, h: 2.8, d: 0.05 }), g);

  const trim = gold();
  addBox(scene, null, local({ lx: 0, lz: 8.06, y: 4.2, w: 22.2, h: 0.18, d: 0.1 }), trim);
  addBox(scene, null, local({ lx: 0, lz: -8.06, y: 4.2, w: 22.2, h: 0.18, d: 0.1 }), trim);
  for (const lx of [-2.1, 2.1]) addBox(scene, solids, local({ lx, lz: 8.5, w: 0.5, h: 3.4, d: 0.5 }), wall); // kolumny
  addBox(scene, null, local({ lx: 0, lz: 9, y: 3.4, w: 5.4, h: 0.25, d: 2.2 }), wall); // daszek nad wejściem
  addBox(scene, null, local({ lx: 0, lz: 8.04, y: 2.65, w: 2.6, h: 0.15, d: 0.06 }), trim); // złoto nad drzwiami

  // piętro na dachu z oknami i szklana barierka dookoła tarasu
  const upper = { lx: -2, lz: -1, y: VILLA.h + 0.3, w: 13, h: 3.2, d: 10 };
  addBox(scene, null, local(upper), windowMaterial(0xffffff, upper.w, upper.h));
  addBox(scene, null, local({ ...upper, y: upper.y + upper.h, h: 0.25, w: 13.6, d: 10.6 }), roof);
  const top = VILLA.h + 0.3;
  addBox(scene, null, local({ lx: 0, lz: 7.9, y: top, w: 22, h: 1, d: 0.06 }), g);
  addBox(scene, null, local({ lx: 0, lz: -7.9, y: top, w: 22, h: 1, d: 0.06 }), g);
  addBox(scene, null, local({ lx: -10.9, lz: 0, y: top, w: 0.06, h: 1, d: 16 }), g);
  addBox(scene, null, local({ lx: 10.9, lz: 0, y: top, w: 0.06, h: 1, d: 16 }), g);
}

// Podłoga z marmuru (z dziurą na schody w ukrytym pokoju), żyrandol i światło.
function addInterior(scene, solids) {
  const floor = local({ lx: 0, lz: 0, y: 0.03, w: VILLA.w - 0.6, h: 0, d: VILLA.d - 0.6 });
  for (const part of cutHole(floor, STAIR_HOLE)) addFlat(scene, { ...part, color: 0xffffff, y: 0.03, texture: 'villa_floor' });
  addItems(scene, solids, FURNITURE);

  const chandelier = local({ lx: 0, lz: 0, y: 3.3, w: 1.6, h: 0.12, d: 1.6 });
  addBox(scene, null, chandelier, gold());
  addBox(scene, null, { ...chandelier, y: 3.42, w: 0.06, h: 1.1, d: 0.06 }, gold());
  const bulb = plainMaterial(0xfff6d5, { emissive: 0xffe9a8, emissiveIntensity: 2 });
  for (const [dx, dz] of [[-0.7, 0], [0.7, 0], [0, -0.7], [0, 0.7]]) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bulb);
    light.position.set(chandelier.x + dx, 3.2, chandelier.z + dz);
    scene.add(light);
  }
  const lamp = new THREE.PointLight(0xfff2d0, 30, 26);
  lamp.position.set(VILLA.x, VILLA.h - 1, VILLA.z);
  scene.add(lamp);
}

// Regał z kolorowymi książkami. Zwraca grupę, którą przesuwa tajne przejście.
function addBookcase(scene) {
  const c = BOOKCASE.closed;
  const group = new THREE.Group();
  group.position.set(c.x, 0, c.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), plainMaterial(0x5a3a22));
  body.position.y = c.h / 2;
  body.castShadow = true;
  group.add(body);
  const colors = [0xb71c1c, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0xeeeeee];
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let k = 0; k < 7; k++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.38, 0.24),
        plainMaterial(colors[(shelf * 3 + k) % colors.length]),
      );
      // książki stoją po stronie salonu (od strony -X świata, bo regał stoi przy ścianie ukrytego pokoju)
      book.position.set(-c.w / 2 - 0.01, 0.35 + shelf * 0.55, (k - 3) * 0.26);
      book.rotation.y = Math.PI / 2;
      group.add(book);
    }
  }
  scene.add(group);
  return group;
}

// Schody do piwnicy i sama piwnica z tajną bazą.
function addBasement(scene, solids) {
  const concrete = plainMaterial(0x8a8a8a);
  for (const part of basementStairs()) addBox(scene, solids, part, concrete);
  // betonowe brzegi dziury nad schodami (żeby nie było widać boku trawy)
  const h = STAIR_HOLE;
  const t = 0.02;
  const sides = [
    { x: h.minX + t / 2, z: (h.minZ + h.maxZ) / 2, w: t, d: h.maxZ - h.minZ },
    { x: h.maxX - t / 2, z: (h.minZ + h.maxZ) / 2, w: t, d: h.maxZ - h.minZ },
    { x: (h.minX + h.maxX) / 2, z: h.minZ + t / 2, w: h.maxX - h.minX, d: t },
    { x: (h.minX + h.maxX) / 2, z: h.maxZ - t / 2, w: h.maxX - h.minX, d: t },
  ];
  for (const side of sides) addBox(scene, null, { ...side, y: BASEMENT.ceiling, h: -BASEMENT.ceiling }, concrete);
  const dark = plainMaterial(0x3a3f44);
  for (const part of basementParts()) addBox(scene, solids, part, dark);
  // ciemny sufit pod trawą (z dziurą nad schodami)
  const ceiling = local({ lx: 0, lz: 0, y: BASEMENT.ceiling - 0.04, w: VILLA.w - 0.6, h: 0.04, d: VILLA.d - 0.6 });
  for (const part of cutHole(ceiling, STAIR_HOLE)) addBox(scene, null, part, plainMaterial(0x2a2d31));
  addItems(scene, solids, BASE_ITEMS);

  const table = local({ ...PLAN_TABLE, y: BASEMENT.floor + PLAN_TABLE.h + 0.01, w: PLAN_TABLE.w - 0.2, d: PLAN_TABLE.d - 0.2 });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(table.w, table.d), planMaterial());
  plan.rotation.x = -Math.PI / 2;
  plan.position.set(table.x, table.y, table.z);
  scene.add(plan);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 1),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('TAJNA BAZA', '#111111', '#ff1744') }),
  );
  const at = local({ lx: 3, lz: -7.68, y: -2.2, w: 0, h: 0, d: 0 });
  sign.position.set(at.x, at.y, at.z);
  sign.rotation.y = VILLA.facing === 1 ? 0 : Math.PI;
  scene.add(sign);

  const light = new THREE.PointLight(0xffd9b0, 25, 16);
  const center = local({ lx: 0, lz: 0, y: BASEMENT.ceiling - 0.6, w: 0, h: 0, d: 0 });
  light.position.set(center.x, center.y, center.z);
  scene.add(light);
}

function addPalm(scene, solids, x, z) {
  addBox(scene, solids, { x, y: 0, z, w: 0.35, h: 4, d: 0.35 }, plainMaterial(0x8d6e4a));
  const leaf = plainMaterial(0x2f9e44, { flatShading: true });
  for (const angle of [0, 1, 2, 3, 4].map((k) => (k * Math.PI * 2) / 5)) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), leaf);
    mesh.position.set(x + Math.cos(angle) * 0.9, 3.9, z + Math.sin(angle) * 0.9);
    mesh.rotation.set(0, -angle, -0.35);
    mesh.castShadow = true;
    scene.add(mesh);
  }
}

// Ogród: żywopłot, ścieżka od furtki, basen z leżakami i palmy.
function addGarden(scene, solids) {
  const hedge = plainMaterial(0x2d6a2d);
  for (const part of hedgeParts()) addBox(scene, solids, part, hedge);
  const stone = 0xd9d2c3;
  addFlat(scene, { x: (GARDEN.minX + 21) / 2, z: 26, w: 21 - GARDEN.minX, d: 2.4, color: stone, y: 0.02, texture: 'sidewalk' });
  addFlat(scene, { x: 20, z: 30.2, w: 2.4, d: 6, color: stone, y: 0.02, texture: 'sidewalk' });

  const white = plainMaterial(0xffffff);
  for (const part of poolRim()) addBox(scene, solids, part, white);
  addFlat(scene, {
    x: (POOL.minX + POOL.maxX) / 2, z: (POOL.minZ + POOL.maxZ) / 2,
    w: POOL.maxX - POOL.minX - 0.8, d: POOL.maxZ - POOL.minZ - 0.8, color: 0x29b6f6, y: 0.35,
  });
  for (const x of [25, 28.5]) addBox(scene, null, { x, y: 0, z: 30.5, w: 0.8, h: 0.35, d: 2 }, white); // leżaki

  for (const [x, z] of [[11.5, 21.5], [17, 21.2], [11, 32.5], [29.5, 32]]) addPalm(scene, solids, x, z);
}

// Buduje całą willę. Zwraca regał tajnego przejścia (jego grupę 3D przesuwa gra).
export function buildVilla(scene, solids) {
  addShell(scene, solids);
  addInterior(scene, solids);
  addBasement(scene, solids);
  addGarden(scene, solids);
  return { bookcase: addBookcase(scene) };
}
