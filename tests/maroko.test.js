import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SPAWN, toPoints, signedArea, insidePolygon, closestOnSegment, createWalls, stepWalker,
} from '../src/marokoMap.js';
import { createPlayer, SETTINGS } from '../src/player.js';
import { carNetwork } from '../src/marokoLife.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const border = toPoints(map.wall);
const walls = createWalls(map);
const NO_KEYS = { forward: false, back: false, left: false, right: false, jump: false, run: false };
const walk = (yaw, pressed = {}) => ({ keys: { ...NO_KEYS, forward: true, run: true, ...pressed }, yaw });

// Prosty świat do sprawdzania ścian: pusty plac 20 x 20 z obróconym domkiem na środku.
const YARD = { wall: [-10, -10, 10, -10, 10, 10, -10, 10], trees: [], buildings: [{ h: 5, p: [0, -3, 3, 0, 0, 3, -3, 0] }] };

function run(player, input, seconds, where, dt = 1 / 60) {
  let p = player;
  for (let t = 0; t < seconds; t += dt) p = stepWalker(p, input, dt, where);
  return p;
}

test('mapa ma bloki, ulice, drzewa, znane miejsca i podpis OpenStreetMap', () => {
  assert.ok(map.buildings.length > 2000);
  assert.ok(map.roads.length > 500);
  assert.ok(map.trees.length > 100);
  const signs = map.buildings.map((b) => b.sign);
  for (const name of ['KOŚCIÓŁ', 'C.H. WANDA', 'BUSHIDO', 'SZKOŁA 11']) assert.ok(signs.includes(name), `brak ${name}`);
  assert.match(map.source, /OpenStreetMap/);
});

test('budynki, ulice i drzewa są w środku szarego muru', () => {
  for (const b of map.buildings) {
    const ring = toPoints(b.p);
    assert.ok(b.h >= 2, 'budynek ma wysokość');
    assert.ok(signedArea(ring) > 0, 'ściany patrzą na zewnątrz');
    assert.ok(ring.every(([x, z]) => insidePolygon(x, z, border)));
  }
  for (const [x, z] of toPoints(map.trees)) assert.ok(insidePolygon(x, z, border));
  for (const road of map.roads) {
    for (const [x, z] of toPoints(road.p)) {
      const nearWall = border.some(([ax, az], i) => {
        const c = closestOnSegment(x, z, ax, az, ...border[(i + 1) % border.length]);
        return Math.hypot(x - c.x, z - c.z) < 0.2;
      });
      assert.ok(nearWall || insidePolygon(x, z, border));
    }
  }
});

test('start jest w dzielnicy, na wolnym miejscu, i da się z niego wyjść', () => {
  assert.ok(insidePolygon(SPAWN.x, SPAWN.z, border));
  assert.ok(!map.buildings.some((b) => insidePolygon(SPAWN.x, SPAWN.z, toPoints(b.p))));
  const p = run(createPlayer(SPAWN), walk(Math.PI / 2, { run: false }), 2, walls);
  assert.ok(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) > 8);
});

test('gracz nie wchodzi w ścianę, a po skosie się po niej ślizga', () => {
  const yard = createWalls(YARD);
  const p = run(createPlayer({ x: 1, y: 0, z: 8 }), walk(0), 1, yard); // idzie prosto na skośną ścianę
  assert.ok(!insidePolygon(p.x, p.z, toPoints(YARD.buildings[0].p)));
  assert.ok(p.x > 1.5, 'ściana zepchnęła go w bok');
  assert.ok(p.z < 2.5, 'idzie dalej wzdłuż ściany');
});

test('nawet biegnąc i przy przycięciu gry nie da się wyjść za mur', () => {
  const yard = createWalls(YARD);
  for (let k = 0; k < 16; k++) {
    const p = run(createPlayer({ x: 6, y: 0, z: 6 }), walk((k * Math.PI) / 8, { jump: true }), 5, yard, 0.05);
    assert.ok(Math.abs(p.x) <= 10 - SETTINGS.radius + 0.01 && Math.abs(p.z) <= 10 - SETTINGS.radius + 0.01);
    assert.ok(p.y >= 0);
  }
});

test('bieg po prawdziwej mapie we wszystkie strony kończy się w dzielnicy i poza budynkami', () => {
  for (let k = 0; k < 24; k++) {
    const p = run(createPlayer(SPAWN), walk((k * Math.PI) / 12), 120, walls, 0.05);
    assert.ok(insidePolygon(p.x, p.z, border), `kierunek ${k}: poza murem`);
    assert.ok(!map.buildings.some((b) => insidePolygon(p.x, p.z, toPoints(b.p))), `kierunek ${k}: w budynku`);
  }
});

test('Smolna: znane miejsca są na mapie, a wieżowce mają prawdziwe kolory i 11 pięter', () => {
  const signs = map.buildings.filter((b) => b.p[1] > 400).map((b) => b.sign);
  for (const name of ['KAUFLAND', 'SZKOŁA 34', 'FRANCISZKANIE', 'LIDL', 'BIEDRONKA']) assert.ok(signs.includes(name), `brak ${name}`);
  for (const street of ['Wodzisławska', 'Jana Kilińskiego', 'Smolna']) assert.ok(map.roads.some((r) => r.n === street), `brak ulicy ${street}`);
  const green = map.buildings.filter((b) => b.a === '#8dbb55'); // Reymonta 63: szare z zielonym
  assert.equal(green.length, 4);
  assert.ok(green.every((b) => b.h > 30));
});

test('ze startu da się dojechać ulicami na Smolną i do centrum: po drodze nie ma muru ani budynku', () => {
  const { edges } = carNetwork(map);
  const closest = (x, z) => edges.reduce((a, b) => (Math.hypot(b.from[0] - x, b.from[1] - z) < Math.hypot(a.from[0] - x, a.from[1] - z) ? b : a));
  const rings = map.buildings.map((b) => toPoints(b.p));
  const blocked = ([x, z]) => !insidePolygon(x, z, border) || rings.some((ring) => insidePolygon(x, z, ring));
  const exits = new Map(); // ulice wychodzące z każdego skrzyżowania
  for (const e of edges) exits.set(e.start, [...(exits.get(e.start) ?? []), e]);
  const seen = new Set([closest(SPAWN.x, SPAWN.z).start]);
  for (const here of seen) { // zbiór rośnie w trakcie: odwiedzamy też dopiero co dodane miejsca
    for (const e of exits.get(here) ?? []) if (!seen.has(e.end) && !blocked(e.to)) seen.add(e.end);
  }
  for (const [place, x, z] of [['Kilińskiego', 450, 1250], ['Chrobrego', 1545, 620], ['dworzec', 1800, 1160]]) {
    assert.ok(seen.has(closest(x, z).start), place);
  }
});

test('Centrum: znane miejsca, Rynek z kostki i wieże bazyliki są na mapie', () => {
  const signs = map.buildings.map((b) => b.sign);
  for (const name of ['RATUSZ', 'BAZYLIKA', 'FOCUS PARK', 'RYBNIK PLAZA', 'TEATR', 'DWORZEC PKP', 'ZAMEK']) assert.ok(signs.includes(name), `brak ${name}`);
  assert.ok(map.roads.some((r) => r.n === 'Bolesława Chrobrego'));
  const onSquare = (x, z) => map.squares.some((ring) => insidePolygon(x, z, toPoints(ring)));
  assert.ok(onSquare(1467, 441), 'na Rynku leży kostka');
  assert.ok(!map.buildings.some((b) => insidePolygon(1467, 441, toPoints(b.p))), 'na Rynku nic nie stoi');
  assert.equal(map.buildings.find((b) => b.sign === 'BAZYLIKA').t.length, 2);
});

test('wieże stoją w swoim budynku, więc nie da się przez nie przejść', () => {
  for (const b of map.buildings.filter((building) => building.t)) {
    for (const { at: [x, z], h } of b.t) {
      assert.ok(insidePolygon(x, z, toPoints(b.p)), b.sign);
      assert.ok(h > b.h, 'wieża wystaje ponad dach');
    }
  }
});

test('Osiedle Dworek: 9 wieżowców z tabliczkami, po 11 pięter, a między nimi drzewa', () => {
  const blocks = map.buildings.filter((b) => b.k === 'highrise');
  assert.equal(blocks.length, 9);
  assert.equal(new Set(blocks.map((b) => b.sign)).size, 9, 'każdy ma swój numer');
  assert.ok(blocks.every((b) => b.h === 33.5 && b.c && b.a && b.t.length === 1));
  assert.ok(toPoints(map.trees).filter(([x, z]) => Math.hypot(x - 960, z - 200) < 150).length > 30);
});

test('Kampus: uczelnie z szyldami, ceglany uniwersytet, a na pumptracku nic nie stoi', () => {
  const near = map.buildings.filter((b) => Math.hypot(b.p[0] - 1235, b.p[1] - 80) < 150);
  assert.equal(near.filter((b) => b.sign === 'POLITECHNIKA').length, 2);
  assert.equal(near.find((b) => b.sign === 'UNIWERSYTET').c, '#a5523f');
  assert.ok(map.tracks.length > 0);
  const obstacles = map.buildings.map((b) => toPoints(b.p));
  for (const [x, z] of map.tracks.flatMap(toPoints)) {
    assert.ok(!obstacles.some((ring) => insidePolygon(x, z, ring)));
    assert.ok(toPoints(map.trees).every(([tx, tz]) => Math.hypot(tx - x, tz - z) > 1.5), 'drzewo na torze');
  }
});
