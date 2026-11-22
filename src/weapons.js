// Ekwipunek gracza: jakie ma bronie, ile naboi do każdej i ile pieniędzy. Bez grafiki.
import { WEAPONS } from './weaponCatalog.js';

export { WEAPONS };

export const START_AMMO = 200; // naboje do pistoletu na start
export const START_MONEY = 200; // dolary na start
export const QUICK_SLOTS = 9; // klawisze 1-9 wybierają pierwsze 9 broni

// owned = bronie w kolejności miejsc w ekwipunku, ammo = naboje dla każdej broni palnej,
// loot = łup z napadów w torbie (staje się pieniędzmi dopiero w tajnej bazie).
export function createInventory() {
  return { selected: 'fists', owned: ['fists', 'knife', 'pistol'], ammo: { pistol: START_AMMO }, money: START_MONEY, loot: 0 };
}

// Wybór broni po numerze miejsca (0 = pierwsza). Zły numer niczego nie zmienia.
export function selectSlot(inventory, index) {
  const id = index < QUICK_SLOTS ? inventory.owned[index] : undefined;
  return id ? { ...inventory, selected: id } : inventory;
}

// Kółko myszy: step = 1 (następna broń) albo -1 (poprzednia), w kółko.
export function cycleWeapon(inventory, step) {
  const { owned } = inventory;
  const i = owned.indexOf(inventory.selected);
  const next = (((i + step) % owned.length) + owned.length) % owned.length;
  return { ...inventory, selected: owned[next] };
}

export function currentWeapon(inventory) {
  return WEAPONS[inventory.selected];
}

export function ammoOf(inventory, id) {
  return inventory.ammo[id] ?? 0;
}

export function hasAmmo(inventory) {
  return ammoOf(inventory, inventory.selected) > 0;
}

// Oddajemy broń (Lucii w Misji 3): znika z ekwipunku razem z nabojami, w ręce zostają pięści.
export function giveAway(inventory, id) {
  const ammo = { ...inventory.ammo };
  delete ammo[id];
  return { ...inventory, owned: inventory.owned.filter((w) => w !== id), ammo, selected: 'fists' };
}

// Strzał zużywa 1 nabój broni, którą trzymamy.
export function useAmmo(inventory) {
  const id = inventory.selected;
  return { ...inventory, ammo: { ...inventory.ammo, [id]: Math.max(0, ammoOf(inventory, id) - 1) } };
}
