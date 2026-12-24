import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runCommand } from '../src/commands.js';
import { insidePolygon, toPoints } from '../src/marokoMap.js';
import { RAIL, nearestStation, pathPoint, railHeight, railNear, rails, setRails, tunnelMouths, withRailway } from '../src/railway.js';
import { joinCity } from '../src/rybnikCity.js';
import { decodeTerrain, setTerrain, terrainAt } from '../src/terrain.js';
import { GATE, createTimetable, gateAhead } from '../src/timetable.js';
import { KINDS, besideTrain, carPoses, climbDown, climbOn, createTrain, dispatch, finished, fromCar, lengthOf, stepOnTrain, stepTrain, toCar, trainBodies } from '../src/train.js';

const DT = 1 / 20;
const file = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}.json`, import.meta.url), 'utf8'));
const land = new Blob([readFileSync(new URL('../assets/maps/rybnik-terrain.bin', import.meta.url))]);
setTerrain(await decodeTerrain(land.stream().pipeThrough(new DecompressionStream('gzip'))));
const data = file('rybnik-rails');
const plain = joinCity(file('maroko-nowiny'), file('rybnik'));
const map = withRailway(plain, data);
const { routes, tracks } = rails();
const passenger = routes.findIndex((r) => r.kind === 'pasażerski');
const ground = (x, z) => terrainAt(x, z) + railHeight(x, z);
const still = { keys: {}, yaw: 0 };
const press = (name, yaw) => ({ keys: { [name]: true }, yaw });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('sieć ma prawdziwe stacje Rybnika na swoich miejscach i setki kilometrów torów', () => {
  const names = rails().stations.map((s) => s.name);
  for (const name of ['Rybnik', 'Rybnik Paruszowiec', 'Rybnik Piaski', 'Rybnik Niedobczyce', 'Rybnik Niewiadom', 'Rybnik Rymer']) assert.ok(names.includes(name), name);
  const main = rails().stations.find((s) => s.name === 'Rybnik');
  assert.ok(Math.hypot(main.x - 1890, main.z - 1156) < 5);
  const long = tracks.reduce((sum, { points: p }) => sum + p.reduce((way, q, i) => way + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), 0);
  assert.ok(long > 200e3, `${long}`);
});

test('trasy są ciągłe, łagodne i nie zawracają na rozjazdach', () => {
  assert.equal(routes.length, 10);
  for (const { name, points, s } of routes) {
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
      const [u, v] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]];
      const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
      assert.ok(Math.hypot(...u) < 22 && turn < 0.5, `${name}: skok albo ostry zakręt przy ${b}`);
    }
    for (let k = 40; k < s.at(-1); k += 40) assert.ok(Math.abs(pathPoint({ points, s, long: s.at(-1) }, k).y - pathPoint({ points, s, long: s.at(-1) }, k - 40).y) < 1.6, `${name}: za stromo przy ${k}`);
  }
});

test('pociągi pasażerskie zatrzymują się na głównej stacji, a towarowe przejeżdżają', () => {
  for (const { kind, stops, long } of routes) {
    if (kind === 'towarowy') { assert.equal(stops.length, 0); continue; }
    assert.ok(stops.some((s) => s.name === 'Rybnik') && stops.length >= 2);
    stops.forEach((s, i) => assert.ok(s.s > 0 && s.s < long && (!i || s.s > stops[i - 1].s + 500)));
  }
});

test('szyny leżą nad ziemią, na przejazdach równo z ulicą, a z podsypki robi się łagodny nasyp', () => {
  let [low, all] = [0, 0];
  for (const { points, bridge, tunnel, main } of tracks) if (main && !bridge && !tunnel) for (const [x, z, y] of points) { all++; if (y < terrainAt(x, z) - 0.1) low++; }
  assert.ok(low / all < 0.02, `${low} z ${all} punktów pod ziemią`);
  for (const { x, z, reach } of rails().crossings) if (reach < 3) assert.ok(railHeight(x, z) < 0.35, `${x} ${z}`);
  const [x, z] = tracks.find((t) => t.main && t.points.length > 30 && !t.bridge).points[15];
  const near = railNear(x, z);
  assert.ok(near.distance < 0.01 && Math.abs(ground(x, z) - Math.max(terrainAt(x, z), near.y - RAIL.bed)) < 0.01);
  assert.equal(railHeight(x + 300, z + 4000), 0);
});

test('wjazd do tunelu stoi tam, gdzie tory wychodzą spod ziemi, a beton chowa się w zboczu', () => {
  const tunnels = tracks.filter((t) => t.tunnel);
  assert.ok(tunnels.length >= 2);
  for (const track of tunnels) {
    const mouths = tunnelMouths(track);
    assert.equal(mouths.length, 2);
    for (const { x, y, z, out, deep } of mouths) {
      assert.ok(terrainAt(x, z) <= y + 0.05, 'przed wjazdem szyny są nad trawą');
      assert.ok(railNear(x, z, 3)?.distance < 0.6, 'wjazd jest na torze');
      assert.ok(deep > 8 && deep < 40);
      assert.ok(terrainAt(x - out[0] * deep, z - out[1] * deep) > y + 3.5, 'na końcu betonu jest już wysokie zbocze');
    }
  }
});

test('peron jest wyżej niż tor i nie wystaje na niego', () => {
  assert.ok(rails().platforms.length >= 14);
  for (const { ring, name } of rails().platforms) {
    for (const [x, z] of ring) assert.ok((railNear(x, z)?.distance ?? 9) > RAIL.beside - 0.35, name);
  }
  const deck = rails().platforms.find((p) => p.name === 'Rybnik' && insidePolygon(p.x, p.z, p.ring));
  assert.ok(railHeight(deck.x, deck.z) > 0.5);
});

test('na torach nie rosną drzewa i nie stoją budynki, a reszta miasta zostaje', () => {
  const trees = toPoints(map.trees);
  assert.ok(trees.every(([x, z]) => (railNear(x, z)?.distance ?? 9) > RAIL.clear));
  assert.ok(trees.length > toPoints(plain.trees).length * 0.97);
  assert.ok(map.buildings.length > plain.buildings.length - 40 && map.buildings.length < plain.buildings.length);
  const [x, z] = tracks[0].points[0];
  assert.ok(map.find.rails.inBox({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1 }).length);
  setRails(null);
  assert.equal(withRailway(plain, null), plain, 'bez pliku miasto jest bez zmian');
  setRails(data);
});

test('pociąg zatrzymuje się środkiem przy peronie, nie szarpie i zjeżdża z mapy', () => {
  let train = createTrain(0, passenger, 0);
  const path = rails().routes[passenger];
  const visited = [];
  let time = 0;
  for (; !finished(train) && time < 1500; time += DT) {
    const before = train;
    train = stepTrain(train, DT);
    assert.ok(train.speed <= KINDS[train.kind].maxSpeed + 1e-9 && train.speed - before.speed > -0.5, `szarpnął w ${train.s}`);
    if (train.wait && !before.wait) visited.push([path.stops[train.next].name, train.s - lengthOf(train.kind) / 2 - path.stops[train.next].s]);
  }
  assert.ok(finished(train), `${time} s`);
  assert.deepEqual(visited.map((v) => v[0]), path.stops.map((s) => s.name));
  assert.ok(visited.every((v) => Math.abs(v[1]) < 1));
});

test('wagony trzymają się razem i nie nachodzą na siebie', () => {
  for (const [route, { kind, long }] of routes.entries()) for (let s = 400; s < long; s += 370) {
    const cars = carPoses(createTrain(0, route, s));
    cars.slice(1).forEach((car, i) => {
      const want = (car.length + cars[i].length) / 2 + 0.6;
      assert.ok(Math.abs(gap(car, cars[i]) - want) < 0.6, `${kind} ${s}: ${gap(car, cars[i])} zamiast ${want}`);
    });
  }
  assert.ok(trainBodies(createTrain(0, passenger, 900)).length > 10);
});

test('pociąg staje przed zajętym torem i rusza, gdy się zwolni', () => {
  const first = { ...createTrain(1, passenger, 3000), speed: 0, wait: 1e9 };
  let second = createTrain(2, passenger, 1500);
  for (let t = 0; t < 400; t += DT) second = stepTrain(second, DT, dispatch([first, second]).get(2));
  assert.ok(second.speed === 0 && second.s < 3000 - lengthOf('pasażerski') && second.held > 20, `${second.s}`);
  assert.equal(dispatch([second]).get(2), Infinity);
});

test('przez pół godziny ruchu nic się nie zderza, a na głównej stacji ciągle coś staje', () => {
  let seed = 11;
  const table = createTimetable(() => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  const player = { x: 1890, z: 1156 };
  let [stops, shut, clock] = [0, 0, 0];
  let before = new Map();
  for (let time = 0; time < 1800; time += 0.1) {
    table.step(0.1, player);
    for (const t of table.trains) if (t.wait && !before.get(t.id)?.wait && rails().routes[t.route].stops[t.next].name === 'Rybnik') stops++;
    before = new Map(table.trains.map((t) => [t.id, t]));
    if (table.gates.some((g) => g.closed)) shut++;
    if (++clock % 20) continue;
    const all = table.trains.map((t) => carPoses(t).filter((c) => !c.hidden));
    all.forEach((a, i) => all.slice(0, i).forEach((b) => a.forEach((p) => b.forEach((q) => assert.ok(gap(p, q) > 3 || Math.abs(p.y - q.y) > 3, `zderzenie w ${Math.round(p.x)}, ${Math.round(p.z)}`)))));
  }
  assert.ok(stops > 6, `${stops} postojów`);
  assert.ok(shut > 1000, 'rogatki się zamykają');
});

test('wezwany pociąg przyjeżdża na najbliższą stację', () => {
  const table = createTimetable(() => 0.5);
  const spot = { x: 3150, z: -300 };
  const { name } = nearestStation(spot);
  assert.equal(name, 'Rybnik Paruszowiec');
  const { id } = table.call(name);
  let time = 0;
  const mine = () => table.trains.find((t) => t.id === id);
  for (; !mine().wait && time < 150; time += 0.1) table.step(0.1, spot);
  assert.ok(time < 150, 'nie przyjechał');
});

test('auto staje przed zamkniętym przejazdem, ale nie przed otwartym ani za nim', () => {
  const gate = { x: 0, z: 0, reach: 2, closed: true };
  const car = { x: 0, z: 20, heading: 0 }; // jedzie na północ, przejazd ma przed sobą
  assert.equal(gateAhead(car, [gate]), 20 - GATE.stop - 2);
  assert.equal(gateAhead(car, [{ ...gate, closed: false }]), Infinity);
  assert.equal(gateAhead({ ...car, heading: Math.PI }, [gate]), Infinity);
  assert.equal(gateAhead({ ...car, x: 12 }, [gate]), Infinity, 'inna ulica');
  assert.equal(gateAhead(car, undefined), Infinity);
});

test('F wchodzi na dach, pociąg wiezie gracza przez zakręty, a drugie F stawia go na ziemi obok', () => {
  let train = createTrain(0, passenger, 1200);
  let cars = carPoses(train);
  const { roof, width } = cars[1];
  const beside = fromCar(cars[1], { side: 3, back: 2 });
  assert.ok(besideTrain(cars, beside) && !besideTrain(cars, fromCar(cars[1], { side: 8, back: 0 })) && !besideTrain([], beside));
  const height = (p) => p.y + ground(p.x, p.z) - cars[p.train.index].y; // nad szyną
  let player = climbOn({ ...beside, y: 0 }, cars, ground);
  assert.ok(Math.abs(height(player) - roof) < 1e-9);
  const place = player.train;
  for (let t = 0; t < 200; t += DT) {
    train = stepTrain(train, DT);
    cars = carPoses(train);
    player = stepOnTrain(player, still, DT, cars, ground).player;
    assert.ok(player.train && Math.abs(height(player) - roof) < 1e-9, `spadł po ${t} s`);
  }
  assert.ok(Math.abs(player.train.side - place.side) < 1e-6 && Math.abs(player.train.back - place.back) < 1e-6, 'sam się nie przesuwa');
  const down = climbDown(player, cars);
  assert.ok(!down.train && down.y === 0 && Math.abs(toCar(cars[1], down).side) > width / 2 + 0.5);
});

test('po dachu można przejść na następny wagon, podskoczyć i spaść z boku', () => {
  const cars = carPoses(createTrain(0, passenger, 3000));
  const { heading, roof } = cars[1];
  let player = climbOn(cars[1], cars, ground);
  const go = (input, seconds) => { for (let t = 0; t < seconds && player.train; t += DT) ({ player } = stepOnTrain(player, input, DT, cars, ground)); };
  go(press('forward', heading), 4);
  assert.ok(player.train.index === 0 && Math.abs(player.lift - roof) < 1e-9, `wagon ${player.train.index}`);
  go(press('jump', heading), 0.1);
  assert.ok(player.lift > roof && player.train);
  go(still, 1.5);
  assert.ok(Math.abs(player.lift - roof) < 1e-9);
  go(press('right', heading), 3);
  assert.ok(!player.train && player.y === 0, 'na ziemi pociąg już go nie wiezie');
});

test('Escooter Life ma swoją listę komend', () => {
  const list = [{ name: 'spawntrain', run: (game) => ({ ok: true, text: game.word }) }];
  assert.deepEqual(runCommand({ word: 'jedzie' }, 'SpawnTrain', list), { ok: true, text: 'jedzie' });
  assert.equal(runCommand({}, 'kasa 5', list).ok, false);
});
