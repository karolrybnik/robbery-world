// Autobusy, przystanki i czekający ludzie na prawdziwej mapie Rybnika.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carNetwork, createLife, pushAway, stepLife } from '../src/marokoLife.js';
import { BUS, doorAt, driveBus } from '../src/buses.js';
import { busNetwork, createPlaces, placeAt } from '../src/busStops.js';
import { startRoute } from '../src/marokoRoutes.js';
import { WAITERS, fillPlaces, stepWaiters } from '../src/waiters.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}.json`, import.meta.url)));
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const streets = read('rybnik-streets').items;

// Prosta ulica na wschód z przystankiem po prawej (południowej) stronie.
const road = { t: 'road', w: 7, p: [0, 0, 100, 0, 200, 0, 300, 0, 300, 200, 0, 200, 0, 0] };
const street = { roads: [road], buildings: [] };
const row = [120, 5.2, 0, 'Rybnik Testowa'];

test('przystanek leży przy swojej ulicy, a miejsca pod wiatą są po stronie chodnika', () => {
  const places = createPlaces({ shelter: [row] });
  const [place] = places.all;
  assert.equal(place.name, 'Testowa');
  assert.deepEqual(placeAt(place, [2, 1]), [122, 6.2]);
  assert.ok(place.spots.every((s) => s.z > 3.7), 'nikt nie stoi na jezdni');
  const net = busNetwork(carNetwork(street), places);
  const [[edge, [stop]]] = [...net.stops];
  assert.deepEqual(net.edges.find((e) => e.id === edge).dir, [1, 0]);
  assert.equal(stop.along, 20);
});

test('autobus zatrzymuje się przy przystanku, otwiera drzwi, ludzie wsiadają i jedzie dalej', () => {
  let life = createLife(street, { x: 120, z: 20 }, dice(), { shelter: [row] }, () => 1);
  const [place] = life.places.all;
  assert.ok(life.walkers.filter((w) => w.place).length >= 2, 'ktoś czeka');
  const route = startRoute(life.busRoads, life.busRoads.edges.find((e) => e.from[0] === 0 && e.dir[0] === 1), life.rng);
  life = { ...life, cars: [{ id: 60, route, x: 5, z: 1.75, heading: -Math.PI / 2, bus: true, speed: 5, waited: 0, pushing: 0, shift: 0, yaw: 0, doors: 0, halt: null, served: null }] };
  const before = life.walkers.filter((w) => w.place).map((w) => w.id);
  let [halted, open, boarded] = [0, false, false];
  for (let t = 0; t < 1200; t++) {
    life = stepLife(life, { x: 120, z: 12 }, 0.05);
    const bus = life.cars.find((c) => c.bus);
    if (!bus) break;
    if (bus.halt?.place === place) {
      halted += 0.05;
      if (bus.doors > 0.9) open = true;
      const [x, z] = doorAt(bus, 0, 0);
      assert.ok(Math.abs(x - 122) < 1.5 && z > 2.7 && z < 3.5, `drzwi przy krawężniku: ${x.toFixed(1)}, ${z.toFixed(2)}`);
    } else if (halted) break;
    if (life.walkers.some((w) => w.boards)) boarded = true;
  }
  assert.ok(halted > 9 && halted < 19, `stał ${halted.toFixed(1)} s`);
  assert.ok(open && boarded);
  const after = life.walkers.filter((w) => w.place);
  assert.ok(after.some((w) => !before.includes(w.id)) || after.length < before.length, 'ktoś wsiadł albo wysiadł');
  assert.ok(after.every((w) => !w.boards || w.plan.length), 'nikt nie utknął w drzwiach');
});

test('kto nie zdążył wsiąść, wraca na swoje miejsce', () => {
  const places = createPlaces({ stopPost: [row] });
  const [place] = places.all;
  const spot = place.spots[0];
  let people = [{ id: WAITERS.first, place, spot: 0, ...spot, x: spot.x + 2, pace: 1.2, step: 0, boards: true, moving: true, plan: [[spot.x + 6, spot.z]] }];
  for (let i = 0; i < 80; i++) people = stepWaiters(people, places, [], { x: 120, z: 10 }, 0.05, dice());
  const [w] = people;
  assert.ok(!w.moving && !w.boards && Math.hypot(w.x - spot.x, w.z - spot.z) < 0.1);
});

test('gracz obok przystanku nie widzi, jak ludzie pojawiają się z niczego', () => {
  const places = createPlaces(streets);
  const at = places.all.find((p) => p.covered);
  const player = { x: at.x + 70, z: at.z };
  const far = fillPlaces([], places, player, WAITERS.spawn);
  assert.ok(far.length > 0 && far.every((w) => Math.hypot(w.place.x - player.x, w.place.z - player.z) >= WAITERS.spawn[0]));
  assert.ok(fillPlaces([], places, at, [0, WAITERS.spawn[1]]).some((w) => w.place === at));
  assert.ok(new Set(far.map((w) => w.id)).size === far.length && far.length <= WAITERS.count);
});

test('autobus jest dłuższy niż auto także przy zderzeniu', () => {
  const bus = { bus: true, x: 0, z: 0, heading: 0 };
  assert.equal(pushAway({ cars: [bus], walkers: [] }, { x: 0, z: -5.5 }, 0.4).car, bus);
  assert.equal(pushAway({ cars: [{ ...bus, bus: false }], walkers: [] }, { x: 0, z: -5.5 }, 0.4).car, null);
});

test('drzwi zamykają się przed odjazdem', () => {
  let bus = { doors: 0, speed: 0, shift: 0, yaw: 0, halt: { place: { id: 3 }, left: 10 } };
  const seen = [];
  while (bus.halt) seen.push((bus = driveBus(bus, new Map(), 0.1, dice())).doors);
  assert.ok(Math.max(...seen) === 1 && seen.at(-1) === 0 && seen.at(-2) < 0.2);
  assert.equal(bus.served, 3);
});

test('większość przystanków w mieście leży przy trasie autobusów i autobusy do nich dojeżdżają', () => {
  const city = read('maroko-nowiny');
  const places = createPlaces(streets);
  const net = busNetwork(carNetwork(city), places);
  const here = [...net.stops.values()].flat().map(({ place }) => place);
  assert.equal(new Set(here).size, here.length, 'przystanek ma jedną ulicę');
  assert.ok(here.length >= 4, `${here.length}`);
  let life = createLife(city, { x: here[0].x, z: here[0].z }, dice(5), streets, () => 1);
  const halts = new Set();
  let stuck = 0;
  for (let t = 0; t < 2400; t++) {
    life = stepLife(life, { x: here[0].x, z: here[0].z }, 0.1);
    const buses = life.cars.filter((c) => c.bus);
    assert.ok(buses.length <= BUS.count);
    for (const b of buses) {
      if (b.halt) halts.add(b.halt.place.id);
      stuck = Math.max(stuck, b.waited);
    }
    assert.ok(life.walkers.filter((w) => w.place).length <= WAITERS.count);
  }
  assert.ok(halts.size >= 1, 'autobusy zatrzymują się w okolicy');
  assert.ok(stuck < 12, `autobus nie utknął: ${stuck.toFixed(1)}`);
});
