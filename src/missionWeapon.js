// Misja 3 "Daj Lucii broń": zabieramy Lucię motorem do sklepu z bronią, kupujemy broń, dajemy ją Lucii
// (klawisz O przy niej) i razem wracamy do willi. Same liczby i napisy (bez grafiki).
import { lineAt, linesTime } from './prologue.js';
import { GUN_SHOP } from './layout.js';
import { LUCIA_HOME } from './missionKantor.js';
import { dist, headingTo, inGarden, seatSpot, besideBike, canBoard, followStep, rideOrWalk } from './lucia.js';

export const SHOP_FRONT = { x: GUN_SHOP.x, z: GUN_SHOP.z + GUN_SHOP.facing * (GUN_SHOP.d / 2 + 4) }; // chodnik przed sklepem
export const SHOP_NEAR = 18; // tak blisko sklepu trzeba zsiąść z motoru
export const GIVE_DISTANCE = 3; // tak blisko Lucii trzeba stać, żeby dać jej broń

export const WEAPON_LINES = {
  pickup: [
    { who: 'lucia', text: 'Na kantorze strzelali do nas, a ja miałam tylko pięści...', time: 3.5 },
    { who: 'ty', text: 'To jedziemy do sklepu z bronią. Wybierzesz coś dla siebie.', time: 3.5 },
  ],
  shop: [{ who: 'lucia', text: 'Kup coś porządnego i daj mi (O).', time: 3 }],
  gift: [
    { who: 'lucia', text: 'Idealna! Teraz mogę cię osłaniać.', time: 3 },
    { who: 'ty', text: 'Wracamy do willi.', time: 2 },
  ],
  home: [
    { who: 'lucia', text: 'Od teraz zawołaj mnie (O), a pójdę z tobą na każdy napad.', time: 4 },
    { who: 'ty', text: 'Razem zgarniemy więcej kasy.', time: 2.5 },
  ],
};

// Etapy: off → pickup (Lucia czeka) → toShop (na motorze) → shop (pieszo, dajemy broń)
// → back (pieszo, do motoru) ↔ backRide → home (rozmowa w ogrodzie) → done.
// at = gdzie Lucia teraz stoi (domyślnie w ogrodzie willi).
export function createWeaponMission(at = LUCIA_HOME) {
  return { stage: 'off', talk: null, t: 0, weapon: null, lucia: { x: at.x, z: at.z, y: at.y ?? 0, heading: 0, onBike: false, moving: false } };
}

export function startWeaponMission(at) {
  return { ...createWeaponMission(at), stage: 'pickup' };
}

export const weaponPlaying = (m) => m.stage !== 'off' && m.stage !== 'done';

// Czy teraz da się dać Lucii broń: trwa Misja 3, Lucia jeszcze nie ma broni, stoimy pieszo tuż przy niej
// (najlepiej w sklepie, ale działa wszędzie, żeby nie trzeba było trafić w dokładne miejsce).
export function canGiveWeapon(m, player) {
  return weaponPlaying(m) && !m.weapon && !m.lucia.onBike && Math.abs((player.y ?? 0) - (m.lucia.y ?? 0)) < 2
    && dist(player, m.lucia) <= GIVE_DISTANCE;
}

// Daliśmy broń (id z weaponCatalog.js): misja idzie dalej.
export function giveWeapon(m, id) {
  return { ...m, weapon: id };
}

const talk = (m, stage, lines) => ({ ...m, stage, talk: lines, t: 0 });

// Jedna klatka. world = { player, bike, riding, solids }.
export function stepWeaponMission(m, world, dt) {
  if (!weaponPlaying(m)) return { ...m, event: null };
  const { player, bike, riding, solids = [] } = world;
  let next = { ...m, t: m.t + dt, event: null, lucia: { ...m.lucia } };

  if (next.weapon && ['pickup', 'toShop', 'shop'].includes(next.stage)) {
    next = { ...talk(next, 'back', 'gift'), event: 'armed' }; // Lucia ma broń: wracamy do willi
  } else if (next.stage === 'pickup' && canBoard(next.lucia, bike, riding)) {
    next = { ...talk(next, 'toShop', 'pickup'), event: 'boarded' };
    next.lucia.onBike = true;
  } else if (next.stage === 'toShop' && !riding) {
    Object.assign(next.lucia, besideBike(bike), { onBike: false });
    next = dist(bike, SHOP_FRONT) <= SHOP_NEAR
      ? { ...talk(next, 'shop', 'shop'), event: 'atShop' }
      : { ...next, stage: 'pickup', talk: null, event: 'leftBike' };
  } else if (next.stage === 'back' || next.stage === 'backRide') {
    const before = next.stage;
    next = rideOrWalk(next, world, 'back', 'backRide');
    if (before === 'back' && next.lucia.onBike) next = { ...next, stage: 'backRide', event: 'boarded' };
    else if (next.stage === 'backRide' && inGarden(bike)) {
      next = { ...talk(next, 'home', 'home'), event: 'home' };
      Object.assign(next.lucia, besideBike(bike), { onBike: false });
    }
  } else if (next.stage === 'home' && next.t >= linesTime(WEAPON_LINES.home)) {
    next = { ...next, stage: 'done', talk: null, event: 'done' };
  }

  // Gdzie jest Lucia: na motorze, idzie za nami albo czeka i patrzy na nas.
  const lucia = next.lucia;
  if (lucia.onBike) Object.assign(lucia, seatSpot(bike), { moving: false });
  else if (next.stage === 'shop' || next.stage === 'back') next.lucia = followStep(lucia, player, dt, solids);
  else Object.assign(lucia, { heading: headingTo(lucia, player), moving: false });
  return next;
}

export function weaponLine(m) {
  return m.talk ? lineAt(WEAPON_LINES[m.talk], m.t) : null;
}

export function weaponHint(m, { riding }) {
  if (m.stage === 'pickup') return riding ? 'Misja: podjedź motorem do Lucii' : 'Misja: weź motor i podjedź do Lucii';
  if (m.stage === 'toShop') return 'Misja: jedź do sklepu z bronią (BROŃ) i zsiądź przed wejściem';
  if (m.stage === 'shop') return 'Misja: kup broń, weź ją do ręki i daj Lucii (O przy niej)';
  if (m.stage === 'back') return riding ? 'Misja: podjedź do Lucii, żeby wsiadła' : 'Misja: wsiądź z Lucią na motor';
  if (m.stage === 'backRide') return 'Misja: wracaj do willi';
  return '';
}

// Kropka na mapie (albo null).
export function weaponMarker(m) {
  if (m.stage === 'pickup') return { ...m.lucia, name: 'Lucia' };
  if (m.stage === 'toShop' || m.stage === 'shop') return { ...SHOP_FRONT, name: 'Sklep z bronią' };
  if (m.stage === 'backRide') return { ...LUCIA_HOME, name: 'Willa' };
  return null;
}
