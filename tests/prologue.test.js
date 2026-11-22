import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  START, LINES, lineAt, linesTime, BROTHER_IN, BROTHER_OUT, VAULT_DOOR, walkPath, headingTo,
  ESCAPE_ROUTE, CRASH, CRASH_S, RIDE, IMPACT, CHASE, pointAt, routeLength, shotHitsCar,
  brotherFlight, playerFall, BODY_CENTER, FLIGHT, crawlStep, CRAWL, HOSPITAL, HOSPITAL_SPOT,
} from '../src/prologue.js';
import { CASINO, VENT, FORTUNA_WEST, FORTUNA_BUILDINGS, GATE_WIDTH, BORDER_X, inFortuna } from '../src/fortuna.js';
import { VENT_AT, createVent, kickVent, repairVent, ventBox } from '../src/vent.js';
import { roomParts, toSolid } from '../src/rooms.js';
import { hitsAny } from '../src/player.js';
import { ROAD_WIDTH } from '../src/layout.js';

const casinoWalls = roomParts(CASINO).map(toSolid);
const buildings = FORTUNA_BUILDINGS.map((b) => toSolid({ ...b, y: 0 }));

// --- początek: za kasynem ---

test('intro zaczyna się za kasynem: gracz, brat i motor stoją na zewnątrz, przy kratce', () => {
  for (const p of [START.player, START.brother, START.bike]) {
    assert.ok(p.z < VENT_AT.z - 1, 'za tylną ścianą');
    assert.ok(Math.hypot(p.x - VENT_AT.x, p.z - VENT_AT.z) < 8, 'blisko kratki');
    assert.equal(hitsAny({ x: p.x, y: 0, z: p.z }, [...casinoWalls, ...buildings], 0.6), false);
  }
  assert.ok(inFortuna(START.player));
});

test('na początku gracz i brat patrzą na siebie', () => {
  assert.equal(START.player.yaw, headingTo(START.player, START.brother));
  assert.equal(START.brother.heading, headingTo(START.brother, START.player));
  // headingTo: patrzenie "na wprost" (-Z) to 0
  assert.equal(Math.abs(headingTo({ x: 0, z: 0 }, { x: 0, z: -5 })), 0);
});

// --- rozmowa i napisy ---

test('rozmowa idzie po kolei, a na końcu nie ma już napisu', () => {
  const lines = LINES.intro;
  assert.equal(lineAt(lines, 0), lines[0]);
  assert.equal(lineAt(lines, lines[0].time + 0.01), lines[1]);
  assert.equal(lineAt(lines, linesTime(lines) - 0.01), lines.at(-1));
  assert.equal(lineAt(lines, linesTime(lines)), null);
  assert.ok(lines.some((l) => l.who === 'brat') && lines.some((l) => l.who === 'ty'));
});

test('są wszystkie sceny z historii: okrzyk brata, krzyki z sali, ucieczka, wypadek, szpital', () => {
  assert.match(LINES.breakIn[0].text, /NA ZIEMIĘ/);
  assert.ok(LINES.screams.length >= 3 && LINES.screams.every((l) => l.who === 'tlo'));
  assert.ok(LINES.escape.length > 0 && LINES.crash.length > 0);
  assert.equal(LINES.hospital[0].text, 'Ehh...');
});

// --- brat ---

test('brat chodzi po ścieżce: dochodzi do końca i patrzy tam, gdzie idzie', () => {
  let w = { x: 0, z: 0, i: 0 };
  const path = [{ x: 0, z: -2 }, { x: 3, z: -2 }];
  w = walkPath(w, path, 1, 1);
  assert.deepEqual([Math.abs(w.x), w.z, w.done], [0, -1, false]);
  assert.equal(Math.abs(w.heading), 0, 'idzie na wprost (-Z)');
  for (let k = 0; k < 10; k++) w = walkPath(w, path, 1, 1);
  assert.deepEqual([w.x, w.z, w.done], [3, -2, true]);
});

test('brat wchodzi do kasyna przez otwór po kratce, a potem wraca do motoru', () => {
  const [out, inside] = BROTHER_IN;
  assert.equal(out.x, VENT_AT.x);
  assert.equal(inside.x, VENT_AT.x);
  assert.ok(Math.abs(out.x - VENT_AT.x) < VENT.w / 2 && out.z < VENT_AT.z && inside.z > VENT_AT.z);
  assert.ok(Math.abs(VAULT_DOOR.x - CASINO.x) < 1, 'stoi w drzwiach skarbca');
  assert.deepEqual(BROTHER_OUT.at(-1), { x: START.bike.x, z: START.bike.z });
});

// --- ucieczka ---

test('trasa ucieczki zaczyna się przy motorze i nie wjeżdża w kasyno ani w budynki Fortuny', () => {
  assert.deepEqual({ x: ESCAPE_ROUTE[0].x, z: ESCAPE_ROUTE[0].z }, { x: START.bike.x, z: START.bike.z });
  for (let s = 0; s < CRASH_S; s += 1) {
    const p = pointAt(ESCAPE_ROUTE, s);
    assert.equal(hitsAny({ x: p.x, y: 0, z: p.z }, [...casinoWalls, ...buildings], 0.6), false, `uderza w coś na ${s} m`);
  }
});

test('motor wyjeżdża przez bramę Fortuny i jedzie środkiem autostrady', () => {
  const total = routeLength(ESCAPE_ROUTE);
  let gate = null;
  for (let s = 0; s < total; s += 0.5) {
    const p = pointAt(ESCAPE_ROUTE, s);
    if (!gate && p.x < FORTUNA_WEST) gate = p;
  }
  assert.ok(gate && Math.abs(gate.z) < GATE_WIDTH / 2 - 1, 'przejeżdża przez bramę');
  assert.equal(pointAt(ESCAPE_ROUTE, CRASH_S - 50).z, 0, 'po autostradzie');
});

test('wypadek jest tuż przed naszym miastem, na autostradzie', () => {
  const at = pointAt(ESCAPE_ROUTE, CRASH_S);
  assert.ok(Math.abs(at.x - CRASH.x) < 1e-9 && Math.abs(at.z - CRASH.z) < 1e-9);
  assert.ok(CRASH.x > BORDER_X + 10 && CRASH.x < BORDER_X + 40);
  assert.ok(Math.abs(at.heading - Math.PI / 2) < 1e-9, 'jedziemy na zachód, do miasta');
  assert.ok(CRASH_S - RIDE.speed * IMPACT > CHASE.startAt + 100, 'najpierw jest długi pościg');
});

test('za końcem trasy punkt jedzie dalej prosto, a przed początkiem stoi na starcie', () => {
  const end = ESCAPE_ROUTE.at(-1);
  const total = routeLength(ESCAPE_ROUTE);
  assert.ok(pointAt(ESCAPE_ROUTE, total + 10).x < end.x);
  assert.deepEqual([pointAt(ESCAPE_ROUTE, -5).x, pointAt(ESCAPE_ROUTE, -5).z], [START.bike.x, START.bike.z]);
});

// --- strzelanie do radiowozów ---

test('strzał trafia w najbliższy radiowóz, a rozbitych już nie liczy', () => {
  const eye = { x: 0, y: 1.2, z: 0 };
  const back = { x: 1, y: 0, z: 0 }; // patrzymy na wschód, tam jadą radiowozy
  const cars = [{ x: 30, z: 0, heading: Math.PI / 2 }, { x: 15, z: 0.5, heading: Math.PI / 2 }];
  assert.equal(shotHitsCar(cars, eye, back, 120).index, 1);
  assert.ok(Math.abs(shotHitsCar(cars, eye, back, 120).distance - (15 - 2.1)) < 1e-9);
  cars[1].wrecked = true;
  assert.equal(shotHitsCar(cars, eye, back, 120).index, 0);
  assert.equal(shotHitsCar(cars, eye, { x: 0, y: 0, z: 1 }, 120).index, -1, 'obok');
  assert.equal(shotHitsCar(cars, eye, back, 20).index, -1, 'za daleko');
});

// --- wypadek ---

const head = (f) => f.y + BODY_CENTER * Math.cos(f.tilt); // wysokość głowy brata

test('brat leci przez kierownicę, uderza głową w ziemię i leży twarzą w dół', () => {
  const start = brotherFlight(0);
  assert.equal(start.ahead, 0);
  assert.ok(start.tilt === 0 && start.y > 1, 'siedzi na motorze');
  const top = brotherFlight(FLIGHT.brotherTime / 2);
  assert.ok(top.y > start.y, 'leci w górę');
  const hit = brotherFlight(FLIGHT.brotherTime);
  assert.ok(head(hit) < 0.15, 'uderza głową');
  assert.ok(hit.tilt < -Math.PI / 2, 'głowa niżej niż nogi');
  const end = brotherFlight(5);
  assert.ok(Math.abs(end.tilt + Math.PI / 2) < 1e-9 && Math.abs(end.ahead - FLIGHT.brother) < 1e-9);
  for (let t = 0; t < 2; t += 0.02) assert.ok(head(brotherFlight(t)) > -0.05, `głowa pod ziemią po ${t} s`);
});

test('gracz spada obok brata, ale bliżej motoru, i leży z oczami nad ziemią', () => {
  const end = playerFall(5);
  assert.ok(end.ahead < FLIGHT.brother - 2 && end.side > 0);
  assert.ok(Math.abs(end.eye - 0.35) < 1e-9);
  for (let t = 0; t < 2; t += 0.02) assert.ok(playerFall(t).eye >= 0.3);
});

test('czołganie: powoli do brata i zatrzymuje się tuż przy nim', () => {
  const brother = { x: 0, z: -3 };
  let p = { x: 0, z: 0 };
  p = crawlStep(p, brother, 1);
  assert.ok(Math.abs(p.z + CRAWL.speed) < 1e-9 && !p.arrived);
  for (let k = 0; k < 20; k++) p = crawlStep(p, brother, 1);
  assert.ok(p.arrived);
  assert.ok(Math.abs(Math.hypot(p.x - brother.x, p.z - brother.z) - CRAWL.stop) < 1e-9);
});

// --- koniec intra ---

test('intro kończy się przed szpitalem: stoimy na chodniku i patrzymy na szpital', () => {
  assert.equal(HOSPITAL.sign, 'SZPITAL');
  const spot = { x: HOSPITAL_SPOT.x, y: 0, z: HOSPITAL_SPOT.z };
  assert.equal(hitsAny(spot, [toSolid({ ...HOSPITAL, y: 0 })], 0.3), false, 'nie w środku budynku');
  const front = HOSPITAL.z + HOSPITAL.facing * HOSPITAL.d / 2;
  assert.ok(Math.abs(spot.z - front) < ROAD_WIDTH + 4, 'niedaleko drzwi');
  const lookAt = headingTo(spot, HOSPITAL);
  assert.ok(Math.abs(Math.sin(HOSPITAL_SPOT.yaw - lookAt)) < 1e-9 && Math.cos(HOSPITAL_SPOT.yaw - lookAt) > 0);
});

test('po intrze kratka w kasynie jest znowu cała (do zwykłego napadu)', () => {
  const vent = createVent();
  for (let k = 0; k < VENT.kicks; k++) kickVent(vent);
  const solid = vent.solid;
  repairVent(vent);
  assert.equal(vent.broken, false);
  assert.equal(vent.kicks, 0);
  assert.equal(vent.solid, solid, 'ten sam klocek na liście przeszkód');
  assert.deepEqual(vent.solid, toSolid(ventBox()));
});
