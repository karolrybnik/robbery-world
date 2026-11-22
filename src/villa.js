// Willa milionera niedaleko startu: salon, sypialnia, ogród z basenem, a za regałem z książkami
// tajne przejście do piwnicy z tajną bazą. Same liczby, bez grafiki, dzięki temu łatwo to testować.
import { roomParts, insideAt, WALL, DOOR } from './rooms.js';

// Drzwi od północy (od strony komisariatu i głównej ulicy).
export const VILLA = { x: 20, z: 42, w: 22, d: 16, h: 4.5, facing: -1, color: 0xf7f5f0, floorColor: 0xefe6d6 };

// Piwnica: podłoga 3,5 m pod ziemią, sufit to spód ziemi (1 m pod trawą).
export const BASEMENT = { floor: -3.5, ceiling: -1 };

const STEP = 0.25; // wysokość i głębokość stopnia do piwnicy
const INNER = VILLA.w / 2 - WALL; // 10,7: odległość od środka do wewnętrznej strony bocznej ściany
const INNER_D = VILLA.d / 2 - WALL; // 7,7

// Klocek w układzie willi: lx w prawo, lz w stronę drzwi (+) albo tylnej ściany (-).
export function local({ lx, lz, y = 0, w, h, d }) {
  const p = insideAt(VILLA, lx, lz);
  return { x: p.x, y, z: p.z, w, h, d };
}

// Ukryty pokój ze schodami w prawym tylnym rogu. Wchodzi się przez otwór w ścianie zasłonięty regałem.
const WALL_LX = 7; // ściana ukrytego pokoju
const FRONT_LZ = -1.5; // przednia ściana ukrytego pokoju
const DOORWAY = { from: -3.5, to: -1.9 }; // otwór w ścianie (lz)

export function partitionParts() {
  const t = WALL;
  const h = VILLA.h;
  return [
    local({ lx: WALL_LX, lz: (-INNER_D + DOORWAY.from) / 2, w: t, h, d: DOORWAY.from + INNER_D }),
    local({ lx: WALL_LX, lz: (DOORWAY.to + FRONT_LZ + t / 2) / 2, w: t, h, d: FRONT_LZ - DOORWAY.to + t / 2 }),
    local({ lx: WALL_LX, lz: -2.7, y: DOOR.height, w: t, h: h - DOOR.height, d: DOORWAY.to - DOORWAY.from }),
    local({ lx: (WALL_LX + INNER) / 2, lz: FRONT_LZ, w: INNER - WALL_LX, h, d: t }),
  ];
}

// Regał z książkami: zasłania otwór, a po otwarciu odjeżdża w głąb salonu, wzdłuż ściany.
export const BOOKCASE = {
  closed: local({ lx: WALL_LX - 0.45, lz: -2.7, w: 0.6, h: 2.5, d: 2 }),
  open: local({ lx: WALL_LX - 0.45, lz: -4.9, w: 0.6, h: 2.5, d: 2 }),
};

// Dziura w ziemi nad schodami do piwnicy (w ukrytym pokoju).
const STAIRS_LX = 9.4;
const STAIRS_WIDTH = 1.6;
const STAIRS_TOP_LZ = -3.6;
const STEPS = Math.round(-BASEMENT.floor / STEP) - 1; // ostatni "stopień" to już podłoga piwnicy
const HOLE_LENGTH = 3.5;

const hole = local({ lx: STAIRS_LX, lz: STAIRS_TOP_LZ - HOLE_LENGTH / 2, w: STAIRS_WIDTH, h: 1, d: HOLE_LENGTH });
export const STAIR_HOLE = {
  minX: hole.x - hole.w / 2, maxX: hole.x + hole.w / 2, minZ: hole.z - hole.d / 2, maxZ: hole.z + hole.d / 2,
};

// Schody w dół: każdy stopień to klocek od podłogi piwnicy do swojej wysokości.
export function basementStairs() {
  const parts = [];
  for (let k = 1; k <= STEPS; k++) {
    const lz = STAIRS_TOP_LZ - (k - 0.5) * STEP;
    parts.push(local({ lx: STAIRS_LX, lz, y: BASEMENT.floor, w: STAIRS_WIDTH, h: -STEP * k - BASEMENT.floor, d: STEP }));
  }
  return parts;
}

// Podłoga i ściany piwnicy (pod całą willą).
export function basementParts() {
  const y = BASEMENT.floor;
  const h = BASEMENT.ceiling - BASEMENT.floor;
  const t = WALL;
  return [
    local({ lx: 0, lz: 0, y: y - 0.5, w: VILLA.w, h: 0.5, d: VILLA.d }),
    local({ lx: -INNER - t / 2, lz: 0, y, w: t, h, d: VILLA.d }),
    local({ lx: INNER + t / 2, lz: 0, y, w: t, h, d: VILLA.d }),
    local({ lx: 0, lz: -INNER_D - t / 2, y, w: VILLA.w, h, d: t }),
    local({ lx: 0, lz: INNER_D + t / 2, y, w: VILLA.w, h, d: t }),
  ];
}

// Ściany i dach willi (z drzwiami od frontu).
export function villaShell() {
  return roomParts(VILLA);
}

// Klocek z wyciętą prostokątną dziurą: zwraca do 4 klocków dookoła dziury.
export function cutHole(box, hole) {
  const minX = box.x - box.w / 2;
  const maxX = box.x + box.w / 2;
  const minZ = box.z - box.d / 2;
  const maxZ = box.z + box.d / 2;
  const part = (x0, x1, z0, z1) => ({ x: (x0 + x1) / 2, y: box.y, z: (z0 + z1) / 2, w: x1 - x0, h: box.h, d: z1 - z0 });
  return [
    part(minX, hole.minX, minZ, maxZ),
    part(hole.maxX, maxX, minZ, maxZ),
    part(hole.minX, hole.maxX, minZ, hole.minZ),
    part(hole.minX, hole.maxX, hole.maxZ, maxZ),
  ].filter((p) => p.w > 0 && p.d > 0);
}

// Ogród: żywopłot dookoła (z furtką od strony alei) i basen. Wszystko w układzie świata.
export const GARDEN = { minX: 8.5, maxX: 31.5, minZ: 19.3, maxZ: 51, gate: { from: 24, to: 28 } };
export const POOL = { minX: 23.5, maxX: 30.5, minZ: 22, maxZ: 28, rim: 0.4, rimHeight: 0.5 };

export function hedgeParts() {
  const g = GARDEN;
  const h = 1.3;
  const t = 0.6;
  const alongX = (z, x0, x1) => ({ x: (x0 + x1) / 2, y: 0, z, w: x1 - x0, h, d: t });
  const alongZ = (x, z0, z1) => ({ x, y: 0, z: (z0 + z1) / 2, w: t, h, d: z1 - z0 });
  return [
    alongZ(g.minX, g.minZ, g.gate.from),
    alongZ(g.minX, g.gate.to, g.maxZ),
    alongZ(g.maxX, g.minZ, g.maxZ),
    alongX(g.maxZ, g.minX, g.maxX),
    alongX(g.minZ, g.minX, 13), // od północy granicą jest tylna ściana komisariatu
    alongX(g.minZ, 27, g.maxX),
  ];
}

export function poolRim() {
  const p = POOL;
  const { rim, rimHeight: h } = p;
  const cx = (p.minX + p.maxX) / 2;
  const cz = (p.minZ + p.maxZ) / 2;
  return [
    { x: cx, y: 0, z: p.minZ + rim / 2, w: p.maxX - p.minX, h, d: rim },
    { x: cx, y: 0, z: p.maxZ - rim / 2, w: p.maxX - p.minX, h, d: rim },
    { x: p.minX + rim / 2, y: 0, z: cz, w: rim, h, d: p.maxZ - p.minZ },
    { x: p.maxX - rim / 2, y: 0, z: cz, w: rim, h, d: p.maxZ - p.minZ },
  ];
}

// Łóżko w sypialni: tu budzimy się na start gry (i po złapaniu).
export const BED = { lx: -7, lz: -5.8, w: 3.2, h: 0.45, d: 3.6 };

export function bedSpawn() {
  const p = insideAt(VILLA, BED.lx, BED.lz);
  return { x: p.x, y: BED.h, z: p.z };
}

// Stół z planem napadu w tajnej bazie (układ willi). Kliknięcie przy nim gubi policję.
export const PLAN_TABLE = { lx: 0, lz: 0, w: 3.6, h: 0.9, d: 2.2 };
const TABLE_REACH = 1.2; // tak blisko krawędzi stołu trzeba stać

export function nearPlanTable(player) {
  if (player.y > BASEMENT.ceiling) return false; // stół jest w piwnicy
  const t = local(PLAN_TABLE);
  const dx = Math.max(0, Math.abs(player.x - t.x) - t.w / 2);
  const dz = Math.max(0, Math.abs(player.z - t.z) - t.d / 2);
  return Math.hypot(dx, dz) <= TABLE_REACH;
}

// Droga od furtki do tajnej bazy (do testów): drzwi willi, regał, ukryty pokój, schody, piwnica.
export function routeToBase() {
  return [
    { x: 6, z: 26 },
    { x: 14, z: 27 },
    insideAt(VILLA, 0, INNER_D + 2),
    insideAt(VILLA, 0, 6),
    insideAt(VILLA, 5.6, -2.7),
    insideAt(VILLA, 7.8, -2.7),
    insideAt(VILLA, STAIRS_LX, -3),
    insideAt(VILLA, STAIRS_LX, -7.3),
    insideAt(VILLA, 4, -7),
  ];
}
