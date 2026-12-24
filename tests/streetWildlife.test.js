// Gołębie, liście na wietrze, rowerzyści i pliki zwierząt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PIGEONS, newFlock, pigeonPlaces, stepPigeons } from '../src/pigeons.js';
import { LEAVES, gustAt, leafDone, leafTrees, newLeaf, stepLeaf } from '../src/leaves.js';
import { CYCLISTS, isCyclist, relative } from '../src/cyclists.js';
import { createLife, stepLife } from '../src/marokoLife.js';

const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gltf = (name) => {
  const file = readFileSync(new URL(`../assets/animals/${name}.glb`, import.meta.url));
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
};
const far = { x: 500, z: 500 };
const everywhere = () => true;
const oneCafe = () => pigeonPlaces({ cafe: [[0, 0, 0]], bench: [] }, everywhere);
const flockNear = (rng) => newFlock(oneCafe(), { x: 30, z: 0 }, [10, 60], [], rng);

test('stado siada przy stoliku albo ławce, z dala od gracza i nigdy w ścianie', () => {
  const rng = dice();
  const flock = flockNear(rng);
  assert.ok(flock.birds.length > 3 && flock.birds.length <= PIGEONS.most);
  assert.ok(flock.birds.every((b) => Math.hypot(b.x, b.z) < 7 && b.y === 0 && b.fly === null));
  assert.equal(newFlock(oneCafe(), { x: 2, z: 0 }, [10, 60], [], rng), null, 'nie pojawia się na oczach gracza');
  assert.equal(newFlock(pigeonPlaces({ cafe: [[0, 0, 0]] }, () => false), { x: 30, z: 0 }, [10, 60], [], rng), null, 'wszędzie ściany');
  assert.equal(newFlock(pigeonPlaces(null, everywhere), { x: 0, z: 0 }, [10, 60], [], rng), null, 'bez danych o ulicach');
});

test('spokojne gołębie zostają na ziemi i nie odchodzą od stada', () => {
  const rng = dice(3);
  let flocks = [flockNear(rng)];
  const count = flocks[0].birds.length;
  for (let t = 0; t < 1800; t++) ({ flocks } = stepPigeons(flocks, oneCafe(), { x: 30, z: 0 }, [], 1 / 30, rng));
  assert.equal(flocks[0].birds.length, count);
  assert.ok(flocks[0].birds.every((b) => b.y === 0 && Math.hypot(b.x - flocks[0].x, b.z - flocks[0].z) < PIGEONS.spread + 3));
});

test('kto podjedzie, płoszy całe stado: ptaki lecą w górę, od niego, i znikają', () => {
  const rng = dice(5);
  const places = pigeonPlaces({ cafe: [] }, everywhere);
  let flocks = [flockNear(rng)];
  const threat = { x: flocks[0].x + 4, z: flocks[0].z, reach: 5 };
  const first = stepPigeons(flocks, places, { x: 30, z: 0 }, [threat], 1 / 30, rng);
  assert.equal(first.started, flocks[0].birds.length, 'zrywają się wszystkie');
  ({ flocks } = first);
  for (let t = 0; t < 90; t++) ({ flocks } = stepPigeons(flocks, places, { x: 30, z: 0 }, [threat], 1 / 30, rng));
  assert.ok(flocks[0].birds.every((b) => b.y > 5 && b.x < threat.x - 5), 'po 3 s są wysoko i daleko');
  for (let t = 0; t < 270; t++) ({ flocks } = stepPigeons(flocks, places, { x: 30, z: 0 }, [], 1 / 30, rng));
  assert.equal(flocks.length, 0);
});

test('strzał płoszy wszystkie stada, a za daleko od gracza stado znika', () => {
  const rng = dice(9);
  const flock = flockNear(rng);
  const places = pigeonPlaces({ cafe: [] }, everywhere);
  assert.equal(stepPigeons([flock], places, { x: 40, z: 0 }, [], 1 / 30, rng, true).started, flock.birds.length);
  assert.equal(stepPigeons([flock], places, { x: 40, z: 0 }, [], 1 / 30, rng).started, 0);
  assert.deepEqual(stepPigeons([flock], places, far, [], 1 / 30, rng).flocks, []);
});

test('liście spadają z drzew na ziemię i nigdy pod nią, a bez drzew leży tylko kilka przywianych', () => {
  const rng = dice(11);
  const [bare, start] = [leafTrees([]), { x: 0, z: 0 }];
  assert.equal(newLeaf(bare, start, 0, rng).y, 0);
  assert.equal(newLeaf(bare, start, LEAVES.stray, rng), null);
  const trees = leafTrees([[5, 5]]);
  assert.equal(newLeaf(trees, start, LEAVES.count, rng), null);
  let leaf = newLeaf(trees, start, LEAVES.stray, rng);
  while (!leaf.y) leaf = newLeaf(trees, start, LEAVES.stray, rng); // taki, który właśnie spada
  assert.ok(leaf.y > 2 && Math.hypot(leaf.x - 5, leaf.z - 5) < 3);
  let landed = false;
  for (let t = 0; t < 600; t++) {
    leaf = stepLeaf(leaf, [], t / 30, 1 / 30, rng, 0);
    assert.ok(leaf.y >= 0);
    landed ||= leaf.y === 0;
  }
  assert.ok(landed, 'bez wiatru leży');
  assert.ok(leafDone({ ...leaf, life: 0 }, leaf) && leafDone(leaf, { x: leaf.x + LEAVES.far + 1, z: leaf.z }) && !leafDone({ ...leaf, life: 5 }, leaf));
});

test('przejeżdżająca hulajnoga porywa liść za sobą, a powolna go nie rusza', () => {
  const lying = { x: 0, z: 0, y: 0, vx: 0, vy: 0, vz: 0, turn: 0, roll: 0, spin: 1, life: 20, size: 1, tone: 0.5 };
  const pass = (speed) => stepLeaf(lying, [{ x: 0.5, z: 0, speed, heading: 0 }], 0, 1 / 30, dice(13), 0);
  assert.ok(pass(12).vz < -2 && pass(12).y > 0, 'leci w stronę jazdy (-Z)');
  assert.equal(pass(1).y, 0);
});

test('podmuchy wiatru są od zera w górę, a deszcz je tłumi', () => {
  const gusts = Array.from({ length: 400 }, (_, i) => gustAt(i * 3, i * 7, i * 0.5));
  assert.ok(Math.min(...gusts) === 0 && Math.max(...gusts) > 0.7 && Math.max(...gusts) <= 1);
  assert.equal(gustAt(10, 5, 2, 0.35), gustAt(10, 5, 2) * 0.35);
});

test('rowerzyści jeżdżą po ścieżkach, mijają pieszych i nie stoją w miejscu', () => {
  const line = (k, across) => ({ t: 'path', w: 3, p: Array.from({ length: 7 }, (_, i) => (across ? [i * 40, k * 40] : [k * 40, i * 40])).flat() });
  const roads = [0, 1, 2, 3, 4, 5, 6].flatMap((k) => [line(k, true), line(k, false)]); // siatka ścieżek 240 x 240 m
  const me = { x: 110, z: 130 };
  let life = createLife({ roads, buildings: [] }, me, dice(17), {}, () => 1);
  const riders = () => life.walkers.filter(isCyclist);
  assert.equal(riders().length, CYCLISTS.count);
  assert.equal(new Set(life.walkers.map((w) => w.id)).size, life.walkers.length, 'każdy ma swój numer');
  const start = new Map(riders().map((r) => [r.id, r.step]));
  let clash = 0;
  for (let t = 0; t < 900; t++) {
    life = stepLife(life, me, 1 / 30);
    for (const r of riders()) clash += life.walkers.filter((w) => !w.bike && !w.place && Math.hypot(w.x - r.x, w.z - r.z) < 0.35).length;
  }
  assert.ok(riders().every((r) => Number.isFinite(r.x) && r.speed <= CYCLISTS.top * 1.5));
  assert.ok(riders().filter((r) => r.step - (start.get(r.id) ?? 0) > 20).length >= 3, 'większość przejechała kawałek');
  assert.ok(clash < 60, `rowerzysta wjechał w pieszego przez ${clash} klatek`);
});

test('relative: przód to -Z, a prawa strona to +X', () => {
  const { along, side } = relative({ x: 0, z: 0, heading: 0 }, { x: 2, z: -5 });
  assert.ok(Math.abs(along - 5) < 1e-9 && Math.abs(side - 2) < 1e-9);
});

test('pliki psów mają szkielet, chód, stanie i długość kroku, a gołąb osobne skrzydła', () => {
  for (const name of ['labrador', 'owczarek', 'terier']) {
    const { nodes, animations, skins, meshes } = gltf(name);
    assert.deepEqual(animations.map((a) => a.name).sort(), ['Idle', 'Walk'], name);
    assert.equal(skins.length, 1);
    assert.ok(nodes.some((n) => n.extras?.speed > 0.2 && n.extras.speed < 1.2), `${name}: długość kroku`);
    assert.ok(nodes.some((n) => n.name === 'neck') && meshes[0].primitives[0].attributes.COLOR_0 !== undefined);
  }
  assert.deepEqual(gltf('golab').nodes.map((n) => n.name).sort(), ['body', 'folded', 'tail', 'wing_l', 'wing_r']);
});
