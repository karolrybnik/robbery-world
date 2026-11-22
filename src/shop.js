// Sklep z bronią: kupowanie broni i naboi. Bez grafiki, dzięki temu łatwo to testować.
import { WEAPONS } from './weaponCatalog.js';
import { GUN_SHOP } from './layout.js';
import { WALL } from './rooms.js';

// Czy gracz stoi w środku sklepu z bronią.
export function inShop(player) {
  const b = GUN_SHOP;
  const inside = (value, center, size) => Math.abs(value - center) < size / 2 - WALL;
  return inside(player.x, b.x, b.w) && inside(player.z, b.z, b.d) && Math.abs(player.y ?? 0) < 1;
}

// Co pokazać na przycisku przy broni: 'buy' (kup), 'ammo' (dokup naboje), 'owned' (masz, bez naboi).
export function offerFor(inventory, id) {
  const w = WEAPONS[id];
  if (!inventory.owned.includes(id)) return { action: 'buy', price: w.price };
  if (w.kind === 'gun') return { action: 'ammo', price: w.ammoPrice, amount: w.ammoPack };
  return { action: 'owned', price: 0 };
}

export function canAfford(inventory, id) {
  const offer = offerFor(inventory, id);
  return offer.action !== 'owned' && inventory.money >= offer.price;
}

// Kupuje broń albo paczkę naboi do niej. Zwraca { inventory, ok, message }.
// Kupiona broń od razu trafia do ręki (i ma paczkę naboi).
export function buy(inventory, id) {
  const w = WEAPONS[id];
  const offer = offerFor(inventory, id);
  if (offer.action === 'owned') return { inventory, ok: false, message: `Masz już: ${w.name}` };
  if (inventory.money < offer.price) return { inventory, ok: false, message: 'Za mało pieniędzy!' };

  const money = inventory.money - offer.price;
  if (offer.action === 'ammo') {
    const ammo = { ...inventory.ammo, [id]: (inventory.ammo[id] ?? 0) + w.ammoPack };
    return { inventory: { ...inventory, money, ammo }, ok: true, message: `+${w.ammoPack} naboi: ${w.name}` };
  }
  const ammo = w.kind === 'gun' ? { ...inventory.ammo, [id]: (inventory.ammo[id] ?? 0) + w.ammoPack } : inventory.ammo;
  const owned = [...inventory.owned, id];
  return { inventory: { ...inventory, money, ammo, owned, selected: id }, ok: true, message: `Kupiono: ${w.name}` };
}
