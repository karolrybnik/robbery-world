import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carNetwork, createLife, pushAway, stepLife } from '../src/marokoLife.js';
import { createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { wreck } from '../src/carWreck.js';
import { kill } from '../src/knock.js';
import { YIELD, giveWay, pulled } from '../src/giveWay.js';
import { TRIP, planTrip } from '../src/rescueRoute.js';
import { beside, carried, carryPath, getOut, goBack, goTo, walkOn } from '../src/rescueCrew.js';
import { RESCUE, UNITS, createRescue, listIncidents, stepRescue } from '../src/rescue.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const walls = createWalls(map);
const dice = (seed = 5) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const roads = carNetwork(map);
const houses = map.buildings.map((b) => toPoints(b.p));
const inHouse = ({ x, z }) => houses.some((ring) => insidePolygon(x, z, ring));
const PLAYER = { x: 20, z: -280 };

// Gra bez grafiki: gracz stoi, a my patrzymy, co robią służby. Zwraca przebieg.
function play(life, seconds, { player = PLAYER, ruins = [], each = () => {}, dt = 1 / 30 } = {}) {
  let state = createRescue();
  for (let t = 0; t < seconds; t += dt) {
    const step = stepRescue(state, { life, player, others: [], ruins, walls }, dt);
    state = step.state;
    life = stepLife(step.life, player, dt, [...state.units, ...state.units.flatMap((u) => u.crew)]);
    each(state, life, t);
    if (t > 20 && !state.units.length && !state.calls.size) break;
  }
  return { state, life };
}
const withWreck = (seed) => {
  const life = createLife(map, PLAYER, dice(seed));
  const near = [...life.cars].filter((c) => !c.bus).sort((a, b) => far(a, PLAYER) - far(b, PLAYER))[0];
  return { life: { ...life, cars: life.cars.map((c) => (c === near ? wreck(c, undefined, dice(seed)) : c)) }, id: near.id, spot: near };
};

test('trasa prowadzi po ulicach, zaczyna się daleko od gracza i kończy przed zdarzeniem', () => {
  const spots = roads.edges.filter((e) => Math.hypot(e.from[0] - PLAYER.x, e.from[1] - PLAYER.z) < 150).filter((_, i) => i % 9 === 0);
  let found = 0;
  for (const { from: [x, z] } of spots) {
    const trip = planTrip(roads, [{ x: x + 2, z: z + 2 }], PLAYER, 9, null, dice());
    if (!trip) continue;
    found++;
    const { points } = trip.route;
    assert.ok(Math.hypot(points[0][0] - PLAYER.x, points[0][1] - PLAYER.z) > TRIP.unseen - 5);
    assert.ok(trip.left > TRIP.min - 40 && trip.left < TRIP.max + 10, `droga ${trip.left}`);
    const ids = new Map(roads.edges.map((e) => [e.id, e]));
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [ids.get(points[i - 1][2]), ids.get(points[i][2])];
      assert.ok(a.end === b.start && a.start !== b.end, 'odcinki się łączą i nikt nie zawraca w miejscu');
    }
  }
  assert.ok(found > spots.length * 0.8, `dojazd jest prawie wszędzie (${found} z ${spots.length})`);
});

test('straż przyjeżdża do wraku, gasi go i odjeżdża', () => {
  for (const seed of [3, 11, 29]) {
    const { life, id, spot } = withWreck(seed);
    const seen = new Set();
    let [sprayed, came, close] = [0, 0, Infinity];
    const { state } = play(life, 150, { each: ({ units }, now, t) => {
      for (const u of units) {
        assert.equal(u.type, 'fire');
        assert.equal(u.target.id, id);
        if (!seen.has(u.phase)) came = u.phase === 'walk' ? t : came;
        seen.add(u.phase);
        if (Math.round(t * 30) % 20 === 0) assert.ok(!inHouse(u), 'wóz nie wjeżdża w dom');
        if (u.phase === 'work') {
          sprayed += 1 / 30;
          for (const m of u.crew) close = Math.min(close, far(m, spot));
          assert.ok(far(u.crew[0], u.crew[1]) > 1, 'strażacy nie stoją w sobie');
        }
      }
    } });
    assert.deepEqual([...seen], ['drive', 'walk', 'work', 'back', 'leave'], `ziarno ${seed}`);
    assert.ok(came > RESCUE.call && came < 60, `dojazd po ${came.toFixed(1)} s`);
    assert.ok(Math.abs(sprayed - RESCUE.spray.fire) < 0.2 && close > 1.5, `najbliżej ${close.toFixed(1)} m`);
    assert.equal(state.units.length, 0, 'na końcu nikogo nie ma');
  }
});

test('karetka zabiera rannego: znika z ulicy, a w jego miejsce ktoś pojawia się dalej', () => {
  const life = createLife(map, PLAYER, dice(8));
  const victim = [...life.walkers].sort((a, b) => far(a, PLAYER) - far(b, PLAYER))[0];
  const start = { ...life, walkers: life.walkers.map((w) => (w === victim ? kill(w, { x: 1, y: 0, z: 0 }) : w)) };
  let [carriedFor, patient] = [0, false];
  const { life: after } = play(start, 170, { each: ({ units }) => {
    for (const u of units) {
      if (u.stretcher) carriedFor += 1 / 30;
      patient ||= Boolean(u.patient && u.siren);
    }
  } });
  assert.ok(carriedFor > 4 && patient, `nieśli ${carriedFor.toFixed(1)} s i odjechali na sygnale`);
  assert.equal(after.walkers.length, start.walkers.length);
  const again = after.walkers.find((w) => w.id === victim.id);
  assert.ok(!again.down && !again.fall && far(again, PLAYER) < 200);
});

test('gdy nie ma już kogo ratować, wóz po prostu odjeżdża', () => {
  const { life } = withWreck(3);
  let state = createRescue();
  for (let t = 0; t < 8; t += 1 / 30) state = stepRescue(state, { life, player: PLAYER, others: [], walls }, 1 / 30).state;
  assert.equal(state.units[0].phase, 'drive');
  const empty = { ...life, cars: [] };
  state = stepRescue(state, { life: empty, player: PLAYER, others: [], walls }, 1 / 30).state;
  assert.equal(state.units[0].phase, 'leave');
  assert.ok(!state.units[0].siren);
});

test('jest najwyżej kilka wozów naraz, a po bombie nikt nie przyjeżdża', () => {
  const life = createLife(map, PLAYER, dice(4));
  const all = { ...life, cars: life.cars.map((c) => wreck(c)), walkers: life.walkers.map((w) => kill(w, { x: 1, y: 0, z: 0 })) };
  let most = 0;
  play(all, 40, { each: ({ units }) => { for (const type of Object.keys(UNITS)) most = Math.max(most, units.filter((u) => u.type === type).length - UNITS[type].max); } });
  assert.ok(most <= 0);
  let state = createRescue();
  for (let t = 0; t < 10; t += 0.1) state = stepRescue(state, { life: all, player: PLAYER, others: [], walls, skip: () => true }, 0.1).state;
  assert.equal(state.units.length, 0);
});

test('zawalony dom: straż staje dalej od gruzu', () => {
  const life = { ...createLife(map, PLAYER, dice(6)), cars: [], walkers: [] };
  const b = map.buildings.filter((h) => h.h > 8).sort((p, q) => Math.hypot(p.p[0] - PLAYER.x, p.p[1] - PLAYER.z) - Math.hypot(q.p[0] - PLAYER.x, q.p[1] - PLAYER.z))[0];
  const ruins = [{ key: b, ring: toPoints(b.p), reach: 5 }];
  assert.equal(listIncidents(life, ruins)[0].kind, 'ruin');
  let worked = 0;
  play(life, 120, { ruins, each: ({ units }) => { for (const u of units) if (u.phase === 'work') worked += 1 / 30; } });
  assert.ok(Math.abs(worked - RESCUE.spray.ruin) < 0.2, `gasili ${worked.toFixed(1)} s`);
});

test('załoga wysiada z obu stron, staje twarzą do zdarzenia i wraca do kabiny', () => {
  const unit = { x: 0, z: 0, heading: 0, body: UNITS.fire.body };
  let crew = getOut(unit);
  assert.ok(crew[0].x > 1.2 && crew[1].x < -1.2 && crew[0].z < 0, 'drzwi z przodu po bokach');
  crew = goTo(unit, crew, { x: 0.5, z: -13 }, { reach: 5, wide: 1, pose: 'hose' });
  for (let i = 0; i < 300; i++) crew = crew.map((m) => walkOn(m, 1 / 30));
  for (const m of crew) {
    assert.ok(!m.moving && m.pose === 'hose');
    assert.ok(Math.abs(far(m, { x: 0.5, z: -13 }) - Math.hypot(5, 1)) < 0.05);
    assert.ok(Math.abs(m.heading) < 0.3, 'patrzą w ogień');
  }
  assert.ok(crew[0].x > crew[1].x, 'nie krzyżują się');
  crew = goBack(unit, crew);
  for (let i = 0; i < 300; i++) crew = crew.map((m) => walkOn(m, 1 / 30));
  assert.ok(crew.every((m) => Math.abs(m.x) < 0.5 && !m.moving));
});

test('nosze jadą między ratownikami i kończą w karetce', () => {
  const unit = { x: 5, z: 5, heading: 1, body: UNITS.ambulance.body };
  let path = carryPath(unit, beside(unit, 0.5, 9));
  let crew = getOut(unit);
  for (let i = 0; i < 1000; i++) {
    const now = carried(path, crew, 1 / 30);
    [path, crew] = [now.path, now.crew];
    assert.ok(far(crew[0], crew[1]) < 2.9);
    if (path.s > 3) assert.ok(far(now.stretcher, crew[0]) > 0.7);
    if (now.done) return assert.ok(far(crew[1], unit) < 3.2, `ostatni wszedł do środka (${far(crew[1], unit).toFixed(2)})`);
  }
  assert.fail('nie doszli');
});

test('korytarz życia: auta przed sygnałem zjeżdżają w prawo i stają, a potem wracają na pas', () => {
  const siren = { x: 0, z: 0, heading: 0, siren: true };
  let car = { x: 1.5, z: -30, heading: 0, speed: 8, route: { edge: { side: 1.5 } } };
  for (let i = 0; i < 90; i++) {
    const way = giveWay(car, [siren], 1 / 30);
    car = { ...pulled({ ...car, x: 1.5, heading: 0 }, way), speed: Math.min(car.speed, Math.max(way.limit, car.speed - 0.3)) };
  }
  assert.ok(Math.abs(car.x - 1.5 - YIELD.pull) < 0.2 && car.speed < 0.5, `stoi w ${car.x.toFixed(2)}`);
  assert.equal(giveWay({ ...car, z: 30 }, [siren], 1 / 30).limit, Infinity, 'kto został z tyłu, jedzie dalej');
  assert.equal(giveWay({ x: 6, z: -20, heading: Math.PI / 2, speed: 5, route: { edge: { side: 1.5 } } }, [siren], 1 / 30).limit, 0, 'na skrzyżowaniu czeka');
  const same = { x: 1, z: 2, heading: 0 };
  assert.equal(pulled(same, { pull: 0, yaw: 0 }), same);
});

test('auto omija wrak lewą stroną, ale tylko gdy z naprzeciwka nic nie jedzie', () => {
  const car = { id: 1, x: 1.5, z: 0, heading: 0, speed: 5, route: { edge: { side: 1.5 } } };
  const block = { id: 2, x: 1.5, z: -9, heading: 0, down: 90 };
  const free = giveWay(car, [], 1 / 30, [car, block]);
  assert.ok(free.passing && free.pull < 0 && free.limit > 1);
  const oncoming = { id: 3, x: -1.5, z: -20, heading: Math.PI, speed: 8 };
  assert.equal(giveWay(car, [], 1 / 30, [car, block, oncoming]).passing, false);
  assert.ok(giveWay({ ...car, pull: -1.5, x: 0 }, [], 1 / 30, [car, block, oncoming]).passing, 'kto już omija, ten kończy');
  assert.equal(giveWay({ ...car, z: -30 }, [], 1 / 30, [car, block]).passing, false, 'za wrakiem wraca na pas');
});

test('gracz odbija się od całego wozu strażackiego', () => {
  const unit = { x: 0, z: 0, heading: 0, body: UNITS.fire.body };
  assert.ok(pushAway({ cars: [unit], walkers: [] }, { x: 0.2, z: -3.7 }, 0.3).dz < -0.3);
  assert.equal(pushAway({ cars: [unit], walkers: [] }, { x: 0, z: -4.3 }, 0.3).car, null);
});
