// Napady: małe w mieście (kawiarnia, pizzeria, apteka), sklep, jubiler, bank, muzeum, furgonetka, kantor,
// a w Fortunie kasyno, apartament na dachu hotelu i złoty skarbiec. Trzymasz E przy miejscu napadu, pasek się ładuje, włącza się alarm.
// Łup trafia do torby i zamienia się w pieniądze dopiero w tajnej bazie. Bez grafiki.
import { BANK, JEWELER, SHOP, MUSEUM, ARMORED_VAN, BUILDINGS } from './layout.js';
import { insideAt } from './rooms.js';
import { CASINO, GOLD_VAULT } from './fortuna.js';
import { KANTOR_SPOT } from './tower.js';
import { HOTEL_SPOT } from './hotel.js';

// Okienko przed wejściem do zwykłego budynku z szyldem (na chodniku). dx = trochę w bok od drzwi.
const counter = (sign, dx = 0) => {
  const b = BUILDINGS.find((x) => x.sign === sign);
  return { x: b.x + dx, z: b.z + b.facing * (b.d / 2 + 1.2) };
};

export const HEIST = {
  reach: 1.8, // tak blisko miejsca napadu trzeba stać
  cooldown: 120, // sekundy, zanim to samo miejsce znowu ma pieniądze
};

// spot = gdzie stanąć: przy kasie, przed gablotą jubilera, przed sejfem banku, w skarbcu kasyna,
// przed sejfem kantoru (wysoko w wieżowcu, spot.y = wysokość podłogi). helicopters = po alarmie lecą helikoptery,
// needsLucia = da się tylko razem z Lucią (Misja 2).
export const HEISTS = [
  { id: 'cafe', name: 'Kawiarnia', spot: counter('KAWIARNIA', -2), reward: 400, time: 2, stars: 1 },
  { id: 'pizza', name: 'Pizzeria', spot: counter('PIZZA', 2), reward: 600, time: 2.5, stars: 1 },
  { id: 'pharmacy', name: 'Apteka w szpitalu', spot: counter('SZPITAL'), reward: 2500, time: 4, stars: 2 },
  { id: 'shop', name: 'Sklep', spot: insideAt(SHOP, -4, 1.8), reward: 300, time: 3, stars: 1 },
  { id: 'jeweler', name: 'Jubiler', spot: insideAt(JEWELER, 0, -1.9), reward: 1500, time: 5, stars: 2 },
  { id: 'bank', name: 'Bank', spot: insideAt(BANK, 0, -4.4), reward: 5000, time: 8, stars: 3 },
  { id: 'casino', name: 'Kasyno', spot: insideAt(CASINO, 0, -12), reward: 20000, time: 12, stars: 3 },
  { id: 'kantor', name: 'Kantor', spot: KANTOR_SPOT, reward: 8000, time: 8, stars: 3, helicopters: true, needsLucia: true },
  { id: 'van', name: 'Furgonetka z pieniędzmi', spot: { x: ARMORED_VAN.x + 3.5, z: ARMORED_VAN.z }, reward: 10000, time: 6, stars: 3 },
  { id: 'museum', name: 'Muzeum (złota maska)', spot: insideAt(MUSEUM, 0, -(MUSEUM.d / 2) + 3.6), reward: 12000, time: 7, stars: 3 },
  { id: 'hotel', name: 'Apartament w hotelu', spot: HOTEL_SPOT, reward: 35000, time: 10, stars: 4, helicopters: true },
  { id: 'gold', name: 'Złoty skarbiec', spot: insideAt(GOLD_VAULT, 0, -(GOLD_VAULT.d / 2) + 3), reward: 50000, time: 20, stars: 4 },
];

// active = które miejsce właśnie rabujemy, progress = ile sekund już trwa, cooldowns = ile jeszcze czekać.
export function createHeists() {
  return { active: null, progress: 0, cooldowns: {} };
}

// Miejsce napadu, przy którym stoi gracz (albo null).
export function heistNear(player) {
  const sameFloor = (h) => Math.abs((player.y ?? 0) - (h.spot.y ?? 0)) <= 1;
  return HEISTS.find((h) => sameFloor(h) && Math.hypot(player.x - h.spot.x, player.z - h.spot.z) <= HEIST.reach) ?? null;
}

export function waitTime(state, heist) {
  return state.cooldowns[heist.id] ?? 0;
}

// To miejsce od razu znowu ma pieniądze (np. misja zaczyna się od nowa).
export function refill(state, id) {
  const { [id]: _, ...cooldowns } = state.cooldowns;
  return { ...state, cooldowns };
}

// Jedna klatka. holding = czy gracz trzyma E.
// Zwraca { state, started, finished, cancelled } (te trzy to miejsce napadu albo undefined).
export function updateHeists(state, player, holding, dt) {
  const cooldowns = {};
  for (const [id, time] of Object.entries(state.cooldowns)) {
    if (time - dt > 0) cooldowns[id] = time - dt;
  }
  const near = heistNear(player);
  const result = { state: { active: state.active, progress: state.progress, cooldowns } };

  if (state.active) {
    const heist = HEISTS.find((h) => h.id === state.active);
    if (!holding || near !== heist) {
      result.cancelled = heist; // puścił E albo odszedł
      result.state = { active: null, progress: 0, cooldowns };
      return result;
    }
    const progress = state.progress + dt;
    if (progress >= heist.time) {
      result.finished = heist;
      result.state = { active: null, progress: 0, cooldowns: { ...cooldowns, [heist.id]: HEIST.cooldown } };
    } else {
      result.state.progress = progress;
    }
    return result;
  }

  if (holding && near && !cooldowns[near.id]) {
    result.started = near;
    result.state = { active: near.id, progress: 0, cooldowns };
  }
  return result;
}

// Pasek napadu na ekranie: { name, value 0..1 } albo null.
export function heistProgress(state) {
  if (!state.active) return null;
  const heist = HEISTS.find((h) => h.id === state.active);
  return { name: heist.name, value: Math.min(1, state.progress / heist.time) };
}

// Łup w torbie: dochodzi po udanym napadzie.
export function addLoot(inventory, amount) {
  return { ...inventory, loot: (inventory.loot ?? 0) + amount };
}

// Schowanie łupu w bazie: łup zamienia się w pieniądze. Zwraca { inventory, amount }.
export function stashLoot(inventory) {
  const amount = inventory.loot ?? 0;
  return { inventory: { ...inventory, loot: 0, money: inventory.money + amount }, amount };
}
