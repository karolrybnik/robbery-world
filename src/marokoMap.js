// Mapa Escooter Life (Maroko-Nowiny, Smolna i centrum Rybnika): chodzenie i odbijanie się od ścian.
// Same liczby, bez grafiki. Budynki stoją pod różnymi kątami, więc sprawdzamy ich prawdziwe krawędzie, a nie skrzynki.
import { SETTINGS, createPlayer, stepPlayer } from './player.js';

export const WALL_HEIGHT = 6; // szary mur dookoła dzielnicy
export const SPAWN = { x: -185.2, y: 0, z: -98, yaw: -1.79 }; // chodnik przed wejściem Orzepowicka 18A, twarzą do bloku
const CELL = 10; // świat podzielony na kwadraty 10 x 10 m: sprawdzamy tylko ściany w pobliżu
const MAX_MOVE = 0.2; // dłuższy krok dzielimy na kawałki, żeby nie przeskoczyć przez ścianę
const TRUNK = 0.25; // pół grubości pnia

// [x1, z1, x2, z2, ...] → [[x1, z1], [x2, z2], ...]
export function toPoints(flat) {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
  return points;
}

export function signedArea(ring) {
  return ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    return sum + (x * nz - nx * z) / 2;
  }, 0);
}

export function insidePolygon(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

// Punkt na odcinku a-b, który jest najbliżej (x, z).
export function closestOnSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const length2 = dx * dx + dz * dz;
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length2));
  return { x: ax + dx * t, z: az + dz * t };
}

// Wszystkie ściany (budynki, mur, pnie drzew) poukładane w kwadraty.
export function createWalls(map) {
  const cells = new Map();
  const addRing = (ring, top) => ring.forEach(([ax, az], i) => { // top = wysokość gruzu po zburzonym domu (gunTargets.js)
    const [bx, bz] = ring[(i + 1) % ring.length];
    const edge = top ? [ax, az, bx, bz, top] : [ax, az, bx, bz];
    for (let cx = Math.floor((Math.min(ax, bx) - 1) / CELL); cx <= Math.floor((Math.max(ax, bx) + 1) / CELL); cx++) {
      for (let cz = Math.floor((Math.min(az, bz) - 1) / CELL); cz <= Math.floor((Math.max(az, bz) + 1) / CELL); cz++) {
        const key = `${cx},${cz}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(edge);
      }
    }
  });
  addRing(toPoints(map.wall));
  for (const b of map.buildings) addRing(toPoints(b.p), b.felled && b.h);
  for (const [x, z] of toPoints(map.trees)) {
    addRing([[x - TRUNK, z - TRUNK], [x + TRUNK, z - TRUNK], [x + TRUNK, z + TRUNK], [x - TRUNK, z + TRUNK]]);
  }
  return cells;
}

// Czy jakaś ściana jest bliżej niż radius (najwyżej 1 m, bo tyle zapasu mają kwadraty).
export function closeTo(x, z, walls, radius) {
  const edges = walls.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
  return edges.some((edge) => {
    const c = closestOnSegment(x, z, ...edge);
    return Math.hypot(x - c.x, z - c.z) < radius;
  });
}

// Odsuwa gracza od ścian, do których podszedł za blisko. null = nie ma tu miejsca (np. ciasny kąt).
function pushOut(x, z, walls, radius) {
  const edges = walls.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
  for (let round = 0; round < 4; round++) {
    let pushed = false;
    for (const [ax, az, bx, bz] of edges) {
      const c = closestOnSegment(x, z, ax, az, bx, bz);
      const distance = Math.hypot(x - c.x, z - c.z);
      if (distance >= radius - 1e-6 || distance === 0) continue;
      x = c.x + ((x - c.x) / distance) * radius;
      z = c.z + ((z - c.z) / distance) * radius;
      pushed = true;
    }
    if (!pushed) return { x, z };
  }
  return null;
}

// Przesuwa coś o (dx, dz), ślizgając się po ścianach. radius = "grubość" (gracz albo hulajnoga). Zwraca nowe miejsce.
export function slide(from, dx, dz, walls, radius = SETTINGS.radius) {
  const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_MOVE));
  let spot = { x: from.x, z: from.z };
  for (let i = 0; i < parts; i++) {
    spot = pushOut(spot.x + dx / parts, spot.z + dz / parts, walls, radius) ?? spot;
  }
  return spot;
}

const GROUND = [{ minX: -20000, maxX: 20000, minY: -1, maxY: 0, minZ: -20000, maxZ: 20000 }];

// Jeden krok gry: ruch jak w zwykłej grze (stepPlayer), a potem ściany dzielnicy.
// pace = ile razy szybciej albo wolniej niż po płaskim.
export function stepWalker(player, input, dt, walls, pace = 1) {
  const next = stepPlayer(player, input, dt, GROUND, createPlayer(SPAWN));
  return { ...next, ...slide(player, (next.x - player.x) * pace, (next.z - player.z) * pace, walls) };
}
