import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POLICE, addPatrols, canSee, createPolice, isChasing, notices, offenceOf, policeText, stepPolice } from '../src/marokoPolice.js';
import { CARS, createLife, stepLife } from '../src/marokoLife.js';
import { SPAWN, createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { createScooter } from '../src/scooter.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const walls = createWalls(map);
const dice = (seed = 5) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const OPEN = new Map(); // pusty plac
const DT = 1 / 30;
// Dom między x = -5 i 5, z = -20 i -15.
const HOUSE = createWalls({ wall: [-500, -500, 500, -500, 500, 500, -500, 500], trees: [], buildings: [{ p: [-5, -20, 5, -20, 5, -15, -5, -15] }] });

function world(seed = 3) {
  const life = addPatrols(createLife(map, SPAWN, dice(seed)), SPAWN);
  return { ...life, cars: life.cars.filter((c) => c.police), walkers: [] };
}
// Pierwszy radiowóz stoi w (0, 0) przodem na północ (-z), reszta jest daleko.
function patrolAt(life) {
  return { ...life, cars: life.cars.map((c, i) => (i === 0 ? { ...c, x: 0, z: 0, heading: 0 } : { ...c, x: 5000, z: 5000 + i * 50 })) };
}
// move(t) = gdzie jest gracz i jak szybko jedzie.
function run(police, life, move, seconds, where = OPEN, offence = 'test') {
  const events = [];
  for (let t = 0; t < seconds; t += DT) {
    const step = stepPolice(police, life, { offence, ...move(t) }, DT, where);
    ({ police, life } = step);
    if (step.event) events.push(step.event);
  }
  return { police, life, events };
}
const standing = (x, z, speed = 0) => () => ({ player: { x, z }, speed });

test('wykroczenie: jedno koło albo ponad 25 km/h na liczniku', () => {
  const at = (kmh) => ({ ...createScooter(), speed: kmh / 3.6 });
  assert.equal(offenceOf(at(25)), '');
  assert.match(offenceOf(at(26)), /26 km\/h/);
  assert.match(offenceOf({ ...at(10), trick: 'wheelie' }), /jednym kole/);
});

test('patrol widzi przed sobą, ale nie przez budynki i nie daleko za plecami', () => {
  const car = { x: 0, z: 0, heading: 0 };
  assert.ok(notices(car, { x: 0, z: -40 }, OPEN));
  assert.ok(!notices(car, { x: 0, z: -40 }, HOUSE), 'dom zasłania');
  assert.ok(!notices(car, { x: 0, z: 40 }, OPEN), 'za plecami');
  assert.ok(notices(car, { x: 0, z: 8 }, OPEN), 'tuż za autem');
  assert.ok(!notices(car, { x: 0, z: -POLICE.noticeDistance - 1 }, OPEN), 'za daleko');
  assert.ok(canSee({ x: 20, z: 0 }, { x: 20, z: -40 }, HOUSE));
});

test('za wolną jazdę nie gonią, za wykroczenie tak', () => {
  const life = patrolAt(world());
  const calm = run(createPolice(), life, standing(0, -30, 5), 1, OPEN, '');
  assert.ok(!isChasing(calm.police));
  const hunt = run(createPolice(), life, standing(0, -40, 9), 0.6);
  assert.deepEqual(hunt.events, ['start']);
  assert.ok(isChasing(hunt.police));
  assert.equal(hunt.life.cars.length, POLICE.count - 1, 'radiowóz wyjechał z ruchu');
  assert.match(policeText(hunt.police), /GONI/);
});

test('kto stoi, dostaje mandat, a potem radiowóz wraca na patrol i chwilę daje spokój', () => {
  const life = patrolAt(world());
  const { police, events } = run(createPolice(), life, standing(0, -40), 9);
  assert.deepEqual(events, ['start', 'caught']);
  assert.equal(police.tickets, 1);
  const rest = run(police, life, standing(0, -40), 4);
  assert.deepEqual(rest.events, []);
  assert.ok(!isChasing(rest.police));
});

test('Dual ucieka radiowozowi na prostej, a po zniknięciu z oczu pościg się kończy', () => {
  const { events, police } = run(createPolice(), patrolAt(world()), (t) => ({ player: { x: 0, z: -20 - t * 35 }, speed: 35 }), 14);
  assert.deepEqual(events, ['start', 'lost']);
  assert.equal(police.tickets, 0);
});

test('na mapie pościg nie wjeżdża w budynki, a radiowozy wracają do ruchu', () => {
  let life = world(9);
  let police = createPolice();
  const car = life.cars[0];
  const player = { x: car.x - Math.sin(car.heading) * 20, z: car.z - Math.cos(car.heading) * 20 };
  let chased = false;
  for (let t = 0; t < 60; t += DT) {
    const step = stepPolice(police, life, { player, speed: 8, offence: t < 5 ? 'test' : '' }, DT, walls);
    police = step.police;
    life = stepLife(step.life, player, DT, police.units);
    chased ||= isChasing(police);
    if (t > 5 && isChasing(police)) player.x = 900; // gracz znika, muszą go zgubić
    for (const u of police.units) assert.ok(!map.buildings.some((b) => insidePolygon(u.x, u.z, toPoints(b.p))), 'radiowóz w budynku');
  }
  assert.ok(chased);
  assert.ok(!isChasing(police));
  const ids = [...life.cars.filter((c) => c.police), ...police.units].map((c) => c.id).sort();
  assert.deepEqual(ids, [...Array(POLICE.count).keys()].map((i) => CARS.count + i), 'żaden radiowóz nie zginął');
});
