import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, GROUPS, SHOP_ITEMS } from '../src/weaponCatalog.js';
import { createInventory, selectSlot, cycleWeapon, ammoOf } from '../src/weapons.js';
import { inShop, offerFor, canAfford, buy } from '../src/shop.js';
import { spreadDirection, aimDirection } from '../src/combat.js';
import { GUN_SHOP } from '../src/layout.js';

const rich = (money = 100000) => ({ ...createInventory(), money });

// --- katalog broni ---

test('w sklepie jest co najmniej 30 broni i każda ma własny model', () => {
  assert.ok(SHOP_ITEMS.length >= 30, `jest tylko ${SHOP_ITEMS.length}`);
  const looks = new Set(SHOP_ITEMS.map((id) => JSON.stringify(WEAPONS[id].model)));
  assert.equal(looks.size, SHOP_ITEMS.length, 'dwie bronie wyglądają tak samo');
});

test('każda broń ma nazwę, cenę, grupę i sensowne statystyki', () => {
  for (const id of SHOP_ITEMS) {
    const w = WEAPONS[id];
    assert.ok(w.name && w.price > 0 && GROUPS.includes(w.group), id);
    assert.ok(w.damage > 0 && w.cooldown > 0, id);
    if (w.kind === 'gun') {
      assert.ok(w.range > 0 && w.ammoPack > 0 && w.ammoPrice > 0, id);
      assert.ok(w.model.body && w.model.barrel > 0, `${id}: model broni palnej`);
    } else {
      assert.ok(w.reach > 0 && w.angle > 0 && w.model.melee, id);
    }
  }
});

test('nazwy broni się nie powtarzają', () => {
  const names = SHOP_ITEMS.map((id) => WEAPONS[id].name);
  assert.equal(new Set(names).size, names.length);
});

test('mocniejsze bronie są droższe: snajperka kosztuje więcej niż pistolet', () => {
  assert.ok(WEAPONS.sniper.price > WEAPONS.pistol.price);
  assert.ok(WEAPONS.minigun.price > WEAPONS.smg.price);
  assert.ok(WEAPONS.sniper.damage > WEAPONS.pistol.damage);
});

test('za 200 $ na start da się coś kupić, ale nie wszystko', () => {
  const inv = createInventory();
  const affordable = SHOP_ITEMS.filter((id) => canAfford(inv, id));
  assert.ok(affordable.length > 0);
  assert.ok(affordable.length < SHOP_ITEMS.length / 2);
});

// --- kupowanie ---

test('kupno broni zabiera pieniądze, dodaje broń z nabojami i daje ją do ręki', () => {
  const { inventory, ok } = buy(rich(5000), 'shotgun');
  assert.equal(ok, true);
  assert.equal(inventory.money, 5000 - WEAPONS.shotgun.price);
  assert.ok(inventory.owned.includes('shotgun'));
  assert.equal(inventory.selected, 'shotgun');
  assert.equal(ammoOf(inventory, 'shotgun'), WEAPONS.shotgun.ammoPack);
});

test('bez pieniędzy nic się nie kupi', () => {
  const inv = createInventory();
  const result = buy(inv, 'minigun');
  assert.equal(result.ok, false);
  assert.equal(result.inventory, inv);
  assert.match(result.message, /Za mało/);
});

test('posiadaną broń palną można doładować nabojami', () => {
  const inv = rich(1000);
  assert.equal(offerFor(inv, 'pistol').action, 'ammo');
  const { inventory } = buy(inv, 'pistol');
  assert.equal(ammoOf(inventory, 'pistol'), 200 + WEAPONS.pistol.ammoPack);
  assert.equal(inventory.money, 1000 - WEAPONS.pistol.ammoPrice);
  assert.equal(inventory.owned.filter((id) => id === 'pistol').length, 1);
});

test('broni białej nie kupuje się drugi raz', () => {
  const inv = rich();
  assert.equal(offerFor(inv, 'knife').action, 'owned');
  assert.equal(canAfford(inv, 'knife'), false);
  assert.equal(buy(inv, 'knife').ok, false);
});

test('kupione bronie dochodzą na kolejne miejsca w ekwipunku', () => {
  let inv = rich();
  inv = buy(inv, 'bat').inventory;
  inv = buy(inv, 'smg').inventory;
  assert.deepEqual(inv.owned, ['fists', 'knife', 'pistol', 'bat', 'smg']);
  assert.equal(selectSlot(inv, 3).selected, 'bat');
  assert.equal(cycleWeapon({ ...inv, selected: 'smg' }, 1).selected, 'fists');
  assert.equal(cycleWeapon({ ...inv, selected: 'fists' }, -1).selected, 'smg');
});

// --- sklep ---

test('menu sklepu działa tylko w środku sklepu z bronią', () => {
  assert.equal(inShop({ x: GUN_SHOP.x, y: 0, z: GUN_SHOP.z }), true);
  assert.equal(inShop({ x: GUN_SHOP.x, y: 0, z: GUN_SHOP.z + 10 }), false);
  assert.equal(inShop({ x: 0, y: 0, z: 20 }), false);
});

// --- śrut ---

test('kulki śrutu lecą trochę obok celu, ale w tę samą stronę', () => {
  const aim = aimDirection(0, 0);
  let seed = 1;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pellets = Array.from({ length: 8 }, () => spreadDirection(aim, WEAPONS.shotgun.spread, rng));
  for (const p of pellets) {
    assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - 1) < 1e-9);
    assert.ok(p.z < -0.95, 'kulka leci do przodu');
  }
  assert.ok(new Set(pellets.map((p) => p.x.toFixed(4))).size > 1, 'kulki nie lecą w jedno miejsce');
  assert.deepEqual(spreadDirection(aim, 0), aim);
});
