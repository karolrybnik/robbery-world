import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, SALON, CAR_MODELS, ownedVehicles, buyVehicle, isCar, kmh } from '../src/garage.js';
import { BIKE, createBike, specOf, stepBike, riderEye, canMount } from '../src/bike.js';
import { CAR } from '../src/traffic.js';
import { createInventory } from '../src/weapons.js';
import { existsSync } from 'node:fs';

const FLOOR = { minX: -500, maxX: 500, minY: -1, maxY: 0, minZ: -500, maxZ: 500 };
const rich = (money) => ({ ...createInventory(), money });

test('w salonie są drogie auta i motory, a każdy jest szybszy od naszego motoru i od kradzionego auta', () => {
  assert.ok(SALON.length >= 6);
  assert.ok(SALON.some((id) => VEHICLES[id].kind === 'car') && SALON.some((id) => VEHICLES[id].kind === 'bike'));
  for (const id of SALON) {
    assert.ok(VEHICLES[id].price >= 30000, `${id} jest za tani`);
    const speed = specOf({ model: id }).maxSpeed;
    assert.ok(speed > BIKE.maxSpeed && speed > CAR.maxSpeed, `${id} jest za wolny`);
  }
  const prices = SALON.map((id) => VEHICLES[id].price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b), 'od najtańszego do najdroższego');
});

test('każde auto z salonu i auto Franklina ma plik 3D w assets/cars', () => {
  for (const id of CAR_MODELS) assert.ok(existsSync(new URL(`../assets/cars/${id}.glb`, import.meta.url)), id);
  assert.ok(existsSync(new URL('../assets/cars/License.txt', import.meta.url)));
});

test('kupno: kasa znika, pojazd trafia do garażu; za mało kasy albo drugi raz się nie da', () => {
  assert.deepEqual(ownedVehicles(createInventory()), ['motor'], 'na start tylko motor');
  const poor = buyVehicle(rich(1000), 'race');
  assert.equal(poor.ok, false);
  assert.match(poor.message, /brakuje/);
  const bought = buyVehicle(rich(300000), 'race');
  assert.equal(bought.ok, true);
  assert.equal(bought.inventory.money, 300000 - VEHICLES.race.price);
  assert.deepEqual(ownedVehicles(bought.inventory), ['motor', 'race']);
  assert.equal(buyVehicle(bought.inventory, 'race').ok, false, 'drugi raz nie');
  assert.equal(buyVehicle(rich(1e9), 'motor').ok, false, 'motoru salon nie sprzedaje');
});

test('auto z salonu jedzie szybciej niż motor, a kamera jest za autem i nad nim', () => {
  const drive = (model) => {
    let b = createBike({ x: 0, z: 0, model });
    for (let t = 0; t < 6; t += 1 / 60) b = stepBike(b, { forward: true }, 1 / 60, [FLOOR]);
    return -b.z;
  };
  assert.ok(drive('race-future') > drive('motor') * 1.5);
  assert.equal(isCar(createBike({ x: 0, z: 0, model: 'race' })), true);
  assert.equal(isCar(createBike({ x: 0, z: 0 })), false, 'zwykły motor');
  const eye = riderEye({ x: 0, z: 0, heading: 0, model: 'race' });
  assert.ok(eye.z > 4 && eye.y > 2, 'za autem (przód jest w stronę -Z) i wyżej');
  assert.equal(canMount({ x: 3, z: 0 }, { x: 0, z: 0, model: 'suv-luxury' }), true, 'do auta wsiada się z dalej');
  assert.equal(kmh(10), 36);
});

test('auta na ulicach, radiowóz i furgonetka SWAT mają modele 3D z paczki', async () => {
  const { CAR_TYPES } = await import('../src/traffic.js');
  const source = (await import('node:fs')).readFileSync(new URL('../src/vehicleModel.js', import.meta.url), 'utf8');
  const looks = JSON.parse(`{${/TRAFFIC_LOOKS = \{(.*)\};/.exec(source)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"')}}`);
  for (const type of CAR_TYPES) {
    assert.ok(looks[type]?.length > 0, `brak modelu dla: ${type}`);
    for (const id of looks[type]) assert.ok(CAR_MODELS.includes(id), `${id} nie jest wczytywany`);
  }
  for (const id of ['police', 'van']) assert.ok(CAR_MODELS.includes(id));
  for (const id of CAR_MODELS) assert.ok(existsSync(new URL(`../assets/cars/${id}.glb`, import.meta.url)), id);
});
