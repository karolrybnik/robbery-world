import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_FRONT, WEAPON_LINES, createWeaponMission, startWeaponMission, stepWeaponMission, weaponPlaying,
  canGiveWeapon, giveWeapon, weaponHint, weaponMarker, weaponLine,
} from '../src/missionWeapon.js';
import { LUCIA_HOME } from '../src/missionKantor.js';
import { GUN_SHOP } from '../src/layout.js';
import { inGarden } from '../src/lucia.js';
import { linesTime } from '../src/prologue.js';
import { createInventory, giveAway } from '../src/weapons.js';

const at = (x, z, y = 0) => ({ x, y, z });
const bikeAt = (x, z, heading = 0) => ({ x, z, heading, speed: 0 });
const HOME = bikeAt(LUCIA_HOME.x + 1, LUCIA_HOME.z);
const FRONT = bikeAt(SHOP_FRONT.x, SHOP_FRONT.z - 2);
const IN_SHOP = at(GUN_SHOP.x, GUN_SHOP.z);
const step = (m, world, dt = 0.1) => stepWeaponMission(m, { solids: [], ...world }, dt);

// Lucia wsiada w ogrodzie, jedziemy pod sklep z bronią i zsiadamy.
function untilShop() {
  let m = step(startWeaponMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  m = step(m, { player: at(FRONT.x, FRONT.z), bike: FRONT, riding: true });
  return step(m, { player: at(FRONT.x + 1.3, FRONT.z), bike: FRONT, riding: false });
}

test('Misja 3 zaczyna się tam, gdzie Lucia stoi (domyślnie w ogrodzie willi)', () => {
  assert.equal(weaponPlaying(createWeaponMission()), false);
  const m = startWeaponMission();
  assert.equal(m.stage, 'pickup');
  assert.ok(inGarden(m.lucia));
  assert.deepEqual([startWeaponMission({ x: 5, z: 6 }).lucia.x, startWeaponMission({ x: 5, z: 6 }).lucia.z], [5, 6]);
  assert.equal(weaponMarker(m).name, 'Lucia');
});

test('Lucia jedzie z nami do sklepu z bronią i wchodzi za nami do środka', () => {
  let m = step(startWeaponMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  assert.equal(m.stage, 'toShop');
  assert.equal(m.lucia.onBike, true);
  assert.equal(weaponLine(m).who, 'lucia');
  assert.match(weaponHint(m, { riding: true }), /sklep/);
  m = untilShop();
  assert.equal(m.stage, 'shop');
  assert.equal(m.lucia.onBike, false);
  for (let i = 0; i < 60; i++) m = step(m, { player: IN_SHOP, bike: FRONT, riding: false });
  assert.ok(Math.hypot(m.lucia.x - IN_SHOP.x, m.lucia.z - IN_SHOP.z) < 2, 'Lucia przyszła do nas');
});

test('zsiadanie daleko od sklepu: Lucia schodzi i czeka, aż znowu wsiądziemy', () => {
  let m = step(startWeaponMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  m = step(m, { player: at(HOME.x + 1.3, HOME.z), bike: HOME, riding: false });
  assert.equal(m.stage, 'pickup');
  assert.equal(m.event, 'leftBike');
});

test('broń da się dać, stojąc tuż przy Lucii; po oddaniu nie ma jej w naszym ekwipunku', () => {
  let m = untilShop();
  assert.equal(canGiveWeapon(m, at(m.lucia.x + 1, m.lucia.z)), true, 'też przed sklepem, nie trzeba trafić w dokładne miejsce');
  assert.equal(canGiveWeapon(m, at(m.lucia.x + 8, m.lucia.z)), false, 'za daleko od Lucii');
  m = { ...m, lucia: { ...m.lucia, x: IN_SHOP.x + 1, z: IN_SHOP.z } };
  assert.equal(canGiveWeapon(m, IN_SHOP), true);
  assert.equal(canGiveWeapon(createWeaponMission(), IN_SHOP), false, 'bez misji nie');
  const inventory = giveAway({ ...createInventory(), selected: 'pistol' }, 'pistol');
  assert.equal(inventory.owned.includes('pistol'), false);
  assert.equal(inventory.selected, 'fists');
  assert.equal(inventory.ammo.pistol, undefined);
  m = step(giveWeapon(m, 'pistol'), { player: IN_SHOP, bike: FRONT, riding: false });
  assert.equal(m.stage, 'back');
  assert.equal(m.event, 'armed');
  assert.equal(m.weapon, 'pistol');
});

test('broń można dać od razu na początku misji: wtedy od razu wracamy do willi', () => {
  let m = startWeaponMission();
  assert.equal(canGiveWeapon(m, at(m.lucia.x + 1, m.lucia.z)), true);
  m = step(giveWeapon(m, 'pistol'), { player: at(m.lucia.x + 1, m.lucia.z), bike: HOME, riding: false });
  assert.equal(m.stage, 'back');
  assert.equal(canGiveWeapon(m, at(m.lucia.x + 1, m.lucia.z)), false, 'drugi raz już nie');
});

test('po broni wracamy z Lucią na motorze do willi i misja się kończy', () => {
  let m = step(giveWeapon(untilShop(), 'pistol'), { player: IN_SHOP, bike: FRONT, riding: false });
  m = { ...m, lucia: { ...m.lucia, x: FRONT.x + 1, z: FRONT.z } };
  m = step(m, { player: at(FRONT.x, FRONT.z), bike: FRONT, riding: true });
  assert.equal(m.stage, 'backRide');
  assert.equal(weaponMarker(m).name, 'Willa');
  m = step(m, { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  assert.equal(m.stage, 'home');
  assert.equal(m.lucia.onBike, false);
  for (let t = 0; t <= linesTime(WEAPON_LINES.home) + 0.2; t += 0.1) m = step(m, { player: at(HOME.x, HOME.z), bike: HOME, riding: false });
  assert.equal(m.stage, 'done');
  assert.equal(weaponPlaying(m), false);
});
