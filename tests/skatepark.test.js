import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PATH, REACH, gripAt, groundAt, withPumptrack } from '../src/pumptrack.js';
import { PARK, RAMPS, arcLength, fromPark, onSkatepark, parkHeight, parkSpot, toPark, withSkatepark } from '../src/skatepark.js';
import { MAX_LAUNCH, followHills } from '../src/hillJump.js';
import { closeTo, createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { walkNetwork } from '../src/marokoLife.js';
import { rails, setRails } from '../src/railway.js';
import { createScooter, stepScooter } from '../src/scooter.js';
import { stepTricks } from '../src/scooterTricks.js';

const before = withPumptrack(JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8')));
const map = withSkatepark(before);
const walls = createWalls(map);
const DT = 1 / 60;

// Wszystkie miejsca parku co step metrów.
function* spots(step) {
  for (let u = -PARK.halfU; u <= PARK.halfU; u += step) for (let v = -PARK.halfV; v <= PARK.halfV; v += step) yield { u, v, ...fromPark(u, v) };
}

// Jazda prosto wzdłuż parku, od miejsca u, ze stałym gazem do prędkości speed (m/s).
function ride(u, v, speed, seconds, way = 1) {
  const at = fromPark(u, v);
  const ahead = fromPark(u + way, v);
  let s = { ...createScooter({ x: at.x, z: at.z, heading: Math.atan2(at.x - ahead.x, at.z - ahead.z) }), mode: 'dual', boost: 1, speed };
  const seen = { hop: 0, launch: 0, jumps: 0, end: null };
  for (let t = 0; t < seconds; t += DT) {
    const rolling = stepTricks(s, {}, DT, () => 0.999);
    const next = followHills(rolling, stepScooter(rolling, { forward: s.speed < speed }, DT, walls, gripAt(s)), DT);
    if (s.hop > 0 && next.hop === 0) seen.jumps++;
    s = next;
    seen.hop = Math.max(seen.hop, s.hop);
    seen.launch = Math.max(seen.launch, s.hopSpeed);
  }
  return { ...seen, end: toPark(s.x, s.z), s };
}

test('przeliczanie miejsc w parku działa w obie strony', () => {
  const at = fromPark(12, -7);
  const back = toPark(at.x, at.z);
  assert.ok(Math.abs(back.u - 12) < 1e-9 && Math.abs(back.v + 7) < 1e-9);
  assert.ok(onSkatepark(at.x, at.z) && !onSkatepark(...Object.values(fromPark(60, 0))));
});

test('skatepark jest na wschód od kampusu, poza boiskiem, rzeką i zabudową', () => {
  const buildings = map.buildings.map((b) => toPoints(b.p));
  const wall = toPoints(map.wall);
  let gap = Infinity;
  for (const { x, z } of spots(1)) {
    assert.ok(insidePolygon(x, z, wall) && !buildings.some((b) => insidePolygon(x, z, b)) && !closeTo(x, z, walls, 1), `${x}, ${z}`);
    assert.ok(!map.parkings.some((p) => insidePolygon(x, z, toPoints(p))));
    for (let i = 0; i < PATH.length; i += 4) gap = Math.min(gap, Math.hypot(PATH[i].x - x, PATH[i].z - z));
  }
  assert.ok(gap > REACH && gap < 350, `do pumptracka ${gap} m`);
  assert.ok(!onSkatepark(1105,-96) && !onSkatepark(1132,-47));
  const water=JSON.parse(readFileSync('assets/maps/rybnik.json','utf8')).water
    .filter(p=>p.some((x,i)=>i%2===0 && Math.abs(x-PARK.x)<100)).map(toPoints);
  for(const {x,z} of spots(2)) assert.ok(water.every(ring=>!insidePolygon(x,z,ring)));
  setRails(JSON.parse(readFileSync('assets/maps/rybnik-rails.json','utf8')));
  assert.ok(rails().tracks.every(({ points }) => points.every(([x, z]) => !onSkatepark(x, z))));
  for (const r of map.roads) {
    const p = toPoints(r.p);
    for (let i = 1; i < p.length; i++) {
      for (let k = 0; k <= 1; k += 0.05) {
        const [x, z] = [0, 1].map((n) => p[i - 1][n] + (p[i][n] - p[i - 1][n]) * k);
        assert.ok(!onSkatepark(x, z), `${r.t} przechodzi przez park: ${x}, ${z}`);
      }
    }
  }
});

test('ulice i dalekie chodniki zostają bez zmian, a piesi dalej mają którędy chodzić', () => {
  assert.deepEqual(map.roads.filter((r) => r.t !== 'path'), before.roads.filter((r) => r.t !== 'path'));
  const same = new Set(map.roads);
  const changed = before.roads.filter((r) => !same.has(r));
  assert.ok(changed.length > 0 && changed.length < 30, `zmienione: ${changed.length}`);
  for (const r of map.roads) assert.ok(r.p.length >= 4 && r.p.every(Number.isFinite));
  const stuck = (which) => { // odcinki, z których nie ma dokąd iść
    const paths = walkNetwork(which);
    return paths.edges.filter((e) => paths.next(e).length === 0).length;
  };
  assert.equal(stuck(map), stuck(before));
});

test('są małe, średnie i duże rampy, każda mieści się w parku i nie wchodzi na inną', () => {
  const heights = RAMPS.map((r) => r.height);
  assert.ok(RAMPS.length >= 12 && Math.min(...heights) < 0.5 && Math.max(...heights) > 4);
  for (const kind of ['quarter', 'table', 'spine', 'rollers', 'pyramid', 'bowl']) assert.ok(RAMPS.some((r) => r.type === kind), kind);
  const tops = new Map();
  for (const { u, v } of spots(0.25)) {
    const { height, ramp } = parkSpot(u, v);
    if (Math.abs(u) === PARK.halfU || Math.abs(v) === PARK.halfV) assert.equal(height, 0, 'brzeg parku jest płaski');
    if (ramp) tops.set(ramp, Math.max(tops.get(ramp) ?? 0, height));
  }
  for (const r of RAMPS) assert.ok(tops.get(r) > r.height - 0.05, `${r.type} na ${r.foot}: ${tops.get(r)} zamiast ${r.height}`);
});

test('ziemia nigdzie nie ma uskoku', () => {
  for (const { u, v, x, z } of spots(0.5)) {
    assert.equal(groundAt(x, z), parkHeight(x, z));
    for (const [du, dv] of [[0.1, 0], [0, 0.1]]) {
      const next = fromPark(u + du, v + dv);
      assert.ok(Math.abs(parkHeight(next.x, next.z) - parkHeight(x, z)) < 0.2, `uskok przy ${u}, ${v}`);
    }
  }
});

test('z wieży przez wielką skocznię leci się wysoko, ale wybicie ma granicę', () => {
  const big = ride(-40, -12.5, 12, 7);
  assert.ok(big.jumps >= 1 && big.hop > 1, `skok ${big.hop}`);
  assert.ok(big.end.u > 20, `dojechał do ${big.end.u}`);
  const fast = ride(-40, -12.5, 22, 8);
  assert.ok(fast.launch > MAX_LAUNCH && fast.launch <= PARK.launch, `${fast.launch}`);
  assert.deepEqual([fast.s.hop, fast.s.trick], [0, 'none']);
});

test('małe rampy robią małe skoki, a przez średnie da się przejechać', () => {
  const small = ride(-42, 13.5, 7, 4.2);
  const medium = ride(-38, 1, 9, 5);
  assert.ok(small.hop > 0.1 && small.hop < 1.8, `mały ${small.hop}`);
  assert.ok(medium.hop > small.hop, `średni ${medium.hop}`);
  assert.ok(medium.end.u > 2);
});

test('miska jest pusta w środku, a na jej brzegu da się stać', () => {
  const bowl = RAMPS.find((r) => r.type === 'bowl');
  assert.equal(parkSpot(bowl.foot, bowl.v).height, 0);
  assert.equal(parkSpot(bowl.foot + bowl.half - bowl.height - 0.5, bowl.v).height, bowl.height);
  assert.ok(arcLength(bowl.height) < bowl.half);
});
