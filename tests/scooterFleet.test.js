import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closestOnSegment, createWalls, insidePolygon, slide, toPoints } from '../src/marokoMap.js';
import { SCOOTER, createScooter, readout, stepScooter, switchMode } from '../src/scooter.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { DISPLAYS } from '../src/scooterDisplays.js';
import { segmentsOf } from '../src/displayTools.js';
import { createFleet, reachable } from '../src/scooterFleet.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const walls = createWalls(map);
const GAS = { forward: true, back: false, left: false, right: false };
const topSpeed = (scooter) => {
  let s = scooter;
  for (let i = 0; i < 40 * 60; i++) s = stepScooter(s, GAS, 1 / 60, new Map());
  return readout(s).speed;
};

test('są prawdziwe modele: Dualtron Thunder 3, trzy KuKiriny i inne marki', () => {
  const names = Object.values(SCOOTERS).map((s) => s.name);
  for (const name of ['Joyor T10', 'Dualtron Thunder 3', 'KuKirin G2 Max', 'KuKirin G3 Pro', 'KuKirin G4 Max']) assert.ok(names.includes(name));
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.length, 41);
  assert.ok(new Set(Object.values(SCOOTERS).map((s) => s.brand)).size >= 14);
});

test('każda hulajnoga rozpędza się dokładnie do swojej prędkości', () => {
  for (const [model, { top, name }] of Object.entries(SCOOTERS)) assert.equal(topSpeed(createScooter({ model })), top, name);
});

test('dwa silniki: M włącza Single do 50 km/h. Jeden silnik: M nic nie zmienia', () => {
  const thunder = switchMode(createScooter({ model: 'thunder3' }));
  assert.equal(thunder.mode, 'single');
  assert.equal(topSpeed(thunder), 50);
  for (const [model, { top, dual, name }] of Object.entries(SCOOTERS)) {
    if (dual) assert.ok(topSpeed(switchMode(createScooter({ model }))) < top, `${name}: Single ma być wolniejszy`);
  }
  const xiaomi = createScooter({ model: 'xiaomi4pro' });
  assert.equal(xiaomi.mode, 'single');
  assert.equal(switchMode(xiaomi), xiaomi);
});

test('nowe hulajnogi stoją przed Orzepowicką 18: przy bloku, ale nie w ścianie ani na ulicy', () => {
  const block = [[-169.1, -138.2], [-155.3, -135.1], [-168, -78.4], [-181.8, -81.5]];
  const [joyor, ...row] = createFleet();
  assert.equal(joyor.model, 't10');
  assert.equal(row.length, Object.keys(SCOOTERS).length - 1);
  for (const s of row) {
    const toBlock = Math.min(...block.map((a, i) => {
      const c = closestOnSegment(s.x, s.z, ...a, ...block[(i + 1) % 4]);
      return Math.hypot(s.x - c.x, s.z - c.z);
    }));
    assert.ok(row.every((other) => other === s || Math.hypot(s.x - other.x, s.z - other.z) > 2), 'jest miejsce, żeby podejść');
    assert.ok(toBlock > 1 && toBlock < 6, `${s.model}: ${toBlock}`);
    assert.ok(!map.buildings.some((b) => insidePolygon(s.x, s.z, toPoints(b.p))));
    const still = slide(s, 0, 0, walls, SCOOTER.radius);
    assert.ok(Math.hypot(still.x - s.x, still.z - s.z) < 1e-9, 'nic jej nie wypycha');
    for (const r of map.roads.filter((road) => road.t !== 'path')) {
      const p = toPoints(r.p);
      for (let i = 1; i < p.length; i++) {
        const c = closestOnSegment(s.x, s.z, ...p[i - 1], ...p[i]);
        assert.ok(Math.hypot(s.x - c.x, s.z - c.z) > r.w / 2 + 0.6, 'nie stoi na ulicy');
      }
    }
  }
});

test('F wybiera najbliższą hulajnogę, a z daleka żadnej', () => {
  const fleet = createFleet();
  fleet.forEach((s, i) => assert.equal(reachable({ x: s.x + 0.5, z: s.z, onGround: true }, fleet), i));
  assert.equal(reachable({ x: 0, z: 0, onGround: true }, fleet), -1);
});

// Udawane płótno: zapamiętuje napisy i liczy kreski, bo w testach nie ma ekranu.
function paper() {
  const seen = { texts: [], strokes: 0 };
  const ctx = new Proxy(seen, {
    get: (_, name) => {
      if (name === 'fillText') return (text) => seen.texts.push(String(text));
      if (name === 'stroke') return () => { seen.strokes += 1; };
      return () => {};
    },
    set: () => true,
  });
  return { ctx, seen };
}

test('każda marka ma swój licznik, a on pokazuje prędkość i tryb', () => {
  for (const { display, name } of Object.values(SCOOTERS)) {
    const look = (data) => {
      const { ctx, seen } = paper();
      DISPLAYS[display].draw(ctx, { speed: 11, trip: '0.1', dual: true, power: 0.5, ...data });
      return JSON.stringify(seen);
    };
    assert.notEqual(look({}), look({ speed: 88 }), `${name}: prędkość`);
    if (SCOOTERS[Object.keys(SCOOTERS).find((k) => SCOOTERS[k].name === name)].dual) assert.notEqual(look({}), look({ dual: false }), `${name}: tryb`);
  }
  assert.equal(SCOOTERS.thunder3.display, 'ey4');
  assert.equal(new Set(Object.values(SCOOTERS).map((s) => s.display)).size, Object.keys(DISPLAYS).length, 'żaden licznik nie leży nieużywany');
});

test('cyfry z kresek: każda wygląda inaczej', () => {
  const shapes = [...'0123456789'].map((d) => [...segmentsOf(d)].sort().join(''));
  assert.equal(new Set(shapes).size, 10);
  assert.equal(shapes[8], 'abcdefg');
});
