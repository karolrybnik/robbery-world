// Misja 2 "Napad na kantor": zabieramy Lucię z willi, jedziemy motorem pod wieżowiec, razem wjeżdżamy windą
// na 18. piętro, Lucia pilnuje windy, a my rabujemy sejf. Potem helikoptery, ucieczka windą i motorem do willi.
// Bez Lucii kantoru nie da się obrabować. Same liczby i napisy (bez grafiki).
import { lineAt, linesTime } from './prologue.js';
import { TOWER, KANTOR_Y, ELEVATOR_STOPS } from './tower.js';
import { insideAt } from './rooms.js';
import { dist, headingTo, inGarden, seatSpot, besideBike, canBoard, followStep, rideOrWalk } from './lucia.js';

export const LUCIA_HOME = { x: 16, z: 24 }; // tu, w ogrodzie willi, Lucia czeka na początku misji
export const TOWER_FRONT = { x: TOWER.x, z: TOWER.z + TOWER.facing * (TOWER.d / 2 + 4) }; // chodnik przed drzwiami
export const TOWER_NEAR = 22; // tak blisko wieżowca trzeba zsiąść z motoru
// W kantorze Lucia pilnuje windy: stoi obok jej drzwi.
export const GUARD_SPOT = { ...insideAt(TOWER, ELEVATOR_STOPS.kantor.x - TOWER.x + 1.5, -(TOWER.d / 2) + 2.2), y: KANTOR_Y };
const TOGETHER = 16; // tak blisko nas musi być Lucia, żeby napad się udał (cały kantor)

export const KANTOR_LINES = {
  pickup: [
    { who: 'lucia', text: 'Wieżowiec w centrum? Na górze jest kantor...', time: 3 },
    { who: 'ty', text: '18. piętro. Wjeżdżamy windą, bierzemy kasę i znikamy.', time: 3.5 },
    { who: 'lucia', text: 'Jak za starych czasów. Jedziemy!', time: 2.5 },
  ],
  tower: [{ who: 'lucia', text: 'Idę za tobą. Do windy!', time: 2.5 }],
  kantor: [{ who: 'lucia', text: 'Pilnuję windy. Szybko, do sejfu!', time: 3 }],
  loot: [
    { who: 'lucia', text: 'Słyszysz? Helikoptery! Do windy, szybko!', time: 3 },
    { who: 'ty', text: 'Na dół i na motor!', time: 2 },
  ],
  escape: [{ who: 'lucia', text: 'Gazu! Lecą za nami!', time: 2.5 }],
  home: [
    { who: 'lucia', text: 'Udało się... Ale te helikoptery nie odpuszczą.', time: 3 },
    { who: 'ty', text: 'Schowam łup w piwnicy. Stół z planem zgubi policję.', time: 3.5 },
    { who: 'lucia', text: 'Jesteś szalony. Ale to lubię.', time: 2.5 },
  ],
};

// Etapy: off → pickup (Lucia czeka, zwykle w ogrodzie) → toTower (na motorze) → follow (pieszo, do windy)
// → rob (Lucia pilnuje windy, my rabujemy) → escape (pieszo, do motoru) → escapeRide → home (rozmowa) → done.
// at = gdzie Lucia teraz stoi (domyślnie w ogrodzie willi).
export function createKantorMission(at = LUCIA_HOME) {
  return { stage: 'off', talk: null, t: 0, lucia: { x: at.x, z: at.z, y: at.y ?? 0, heading: 0, onBike: false, moving: false } };
}

export function startKantorMission(at) {
  return { ...createKantorMission(at), stage: 'pickup' };
}

export const kantorPlaying = (m) => m.stage !== 'off' && m.stage !== 'done';

// Napad na kantor tylko razem z Lucią: w czasie misji, gdy Lucia pilnuje windy na tym samym piętrze.
export function luciaHelpsRob(m, player) {
  return m.stage === 'rob' && Math.abs((player.y ?? 0) - m.lucia.y) < 2 && dist(player, m.lucia) <= TOGETHER;
}

const talk = (m, stage, lines) => ({ ...m, stage, talk: lines, t: 0 });

// Jedna klatka. world = { player, bike, riding, solids, robbed (właśnie skończyliśmy napad na kantor) }.
export function stepKantorMission(m, world, dt) {
  if (!kantorPlaying(m)) return { ...m, event: null };
  const { player, bike, riding, solids = [] } = world;
  let next = { ...m, t: m.t + dt, event: null, lucia: { ...m.lucia } };

  if (next.stage === 'pickup' && canBoard(next.lucia, bike, riding)) {
    next = { ...talk(next, 'toTower', 'pickup'), event: 'boarded' };
    next.lucia.onBike = true;
  } else if (next.stage === 'toTower' && !riding) {
    const atTower = dist(bike, TOWER_FRONT) <= TOWER_NEAR;
    Object.assign(next.lucia, besideBike(bike), { onBike: false });
    next = atTower ? { ...talk(next, 'follow', 'tower'), event: 'atTower' } : { ...next, stage: 'pickup', talk: null, event: 'leftBike' };
  } else if (next.stage === 'follow' && Math.abs((player.y ?? 0) - KANTOR_Y) < 1) {
    next = { ...talk(next, 'rob', 'kantor'), event: 'inKantor' };
    Object.assign(next.lucia, GUARD_SPOT);
  } else if (next.stage === 'rob' && world.robbed) {
    next = { ...talk(next, 'escape', 'loot'), event: 'robbed' };
  } else if (next.stage === 'escape' || next.stage === 'escapeRide') {
    const before = next.stage;
    next = rideOrWalk(next, world, 'escape', 'escapeRide');
    if (before === 'escape' && next.lucia.onBike) next = { ...talk(next, 'escapeRide', 'escape'), event: 'boarded' };
    else if (next.stage === 'escapeRide' && inGarden(bike)) {
      next = { ...talk(next, 'home', 'home'), event: 'home' };
      Object.assign(next.lucia, besideBike(bike), { onBike: false });
    }
  } else if (next.stage === 'home' && next.t >= linesTime(KANTOR_LINES.home)) {
    next = { ...next, stage: 'done', talk: null, event: 'done' };
  }

  // Gdzie jest Lucia: na motorze, przy windzie w kantorze albo idzie za nami.
  const lucia = next.lucia;
  if (lucia.onBike) Object.assign(lucia, seatSpot(bike), { moving: false });
  else if (next.stage === 'follow' || next.stage === 'escape') next.lucia = followStep(lucia, player, dt, solids);
  else Object.assign(lucia, { heading: headingTo(lucia, player), moving: false });
  return next;
}

export function kantorLine(m) {
  if (!m.talk) return null;
  return lineAt(KANTOR_LINES[m.talk], m.t);
}

export function kantorHint(m, { riding }) {
  if (m.stage === 'pickup') return riding ? 'Misja: podjedź motorem do Lucii (ogród willi)' : 'Misja: weź motor i jedź po Lucię do ogrodu willi';
  if (m.stage === 'toTower') return 'Misja: jedź pod wieżowiec i zsiądź przed wejściem';
  if (m.stage === 'follow') return 'Misja: wejdź z Lucią do windy i wjedź na 18. piętro';
  if (m.stage === 'rob') return 'Misja: Lucia pilnuje windy. Obrabuj sejf (trzymaj E)';
  if (m.stage === 'escape') return riding ? 'Misja: podjedź do Lucii, żeby wsiadła' : 'Misja: zjedź windą na dół i wsiądź z Lucią na motor';
  if (m.stage === 'escapeRide') return 'Misja: uciekaj do willi!';
  return '';
}

// Kropka na mapie (albo null).
export function kantorMarker(m) {
  if (m.stage === 'pickup') return { ...m.lucia, name: 'Lucia' };
  if (m.stage === 'toTower' || m.stage === 'follow') return { ...TOWER_FRONT, name: 'Kantor' };
  if (m.stage === 'escapeRide') return { ...LUCIA_HOME, name: 'Willa' };
  return null;
}
