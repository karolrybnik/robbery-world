// Lucia po misjach. Klawiszem O przy niej wybieramy, co ma robić:
// "Chodź za mną" (idzie za nami i wsiada na motor), "Chodź zrobić napad" (to samo, ale strzela do policji
// i ochrony, a napad z nią daje więcej kasy) albo "Zostań tutaj". Same liczby, bez grafiki.
import { dist, headingTo, seatSpot, besideBike, canBoard, followStep } from './lucia.js';
import { hasLineOfSight } from './combat.js';

export const TALK_DISTANCE = 3; // tak blisko Lucii działa klawisz O
export const HEIST_BONUS = 1.5; // napad razem z Lucią daje o połowę więcej łupu
export const HELP_DISTANCE = 16; // tak blisko nas musi być Lucia, żeby pomagać w napadzie
export const LUCIA_GUN = { range: 25, gap: 0.7, eye: 1.4, chest: 1.2 }; // zasięg i co ile sekund strzela
const TARGETS = ['police', 'swat', 'guard']; // do kogo Lucia strzela (tylko gdy jest alarm)
const SAME_FLOOR = 2;

export const LUCIA_TALK = {
  follow: { text: 'Chodź za mną', reply: 'Jasne, idę za tobą.' },
  heist: { text: 'Chodź zrobić napad', reply: 'Wreszcie! Osłaniam cię, a łup dzielimy na dwoje... no, prawie.' },
  stay: { text: 'Zostań tutaj', reply: 'Dobra, poczekam tutaj.' },
  close: { text: 'Nic, na razie', reply: 'Jakby co, jestem tu.' },
};
const NO_GUN = 'Bez broni? Najpierw daj mi coś do strzelania (Misja 3).';

// at = gdzie stoi Lucia, armed = czy ma broń (po Misji 3).
export function createCompanion(at, armed = false) {
  return { x: at.x, z: at.z, y: at.y ?? 0, heading: at.heading ?? 0, onBike: false, moving: false, mode: 'stay', armed, reload: 0 };
}

const sameFloor = (a, b) => Math.abs((a.y ?? 0) - (b.y ?? 0)) < SAME_FLOOR;

// Czy możemy pogadać z Lucią (O): stoimy blisko niej, pieszo.
export function canTalk(c, player, riding) {
  return Boolean(c) && !riding && !c.onBike && sameFloor(c, player) && dist(c, player) <= TALK_DISTANCE;
}

// Przyciski w rozmowie z Lucią. locked = napis, czemu jeszcze nie można (albo nic).
// lines = napisy i odpowiedzi (Franklin ma swoje, franklin.js).
export function talkOptions(c, lines = LUCIA_TALK) {
  return Object.entries(lines).map(([id, o]) => ({ id, text: o.text, locked: id === 'heist' && !c.armed ? NO_GUN : null }));
}

// Wybraliśmy przycisk id. Zwraca { companion, reply } (reply = co Lucia odpowiada).
export function chooseTalk(c, id, lines = LUCIA_TALK) {
  if (id === 'heist' && !c.armed) return { companion: c, reply: NO_GUN };
  const companion = id === 'close' ? c : { ...c, mode: id };
  return { companion, reply: lines[id].reply };
}

// Jedna klatka. world = { player, bike, riding, solids }.
export function stepCompanion(c, { player, bike, riding, solids = [] }, dt) {
  let n = { ...c, reload: Math.max(0, c.reload - dt) };
  if (n.onBike && (n.mode === 'stay' || !riding)) n = { ...n, ...besideBike(bike), onBike: false }; // schodzi z motoru
  if (n.mode === 'stay') return { ...n, heading: headingTo(n, player), moving: false };
  if (riding) {
    if (!n.onBike && canBoard(n, bike, riding)) n.onBike = true; // podjechaliśmy: wsiada
    return n.onBike ? { ...n, ...seatSpot(bike), moving: false } : { ...n, moving: false }; // inaczej czeka
  }
  return followStep(n, player, dt, solids);
}

// Czy Lucia pomaga w napadzie: wzięliśmy ją na napad, ma broń i jest blisko nas.
export function luciaHelps(c, player) {
  return Boolean(c) && c.mode === 'heist' && c.armed && !c.onBike && sameFloor(c, player) && dist(c, player) <= HELP_DISTANCE;
}

export const heistBonus = (c, player) => (luciaHelps(c, player) ? HEIST_BONUS : 1);

// Do kogo Lucia teraz strzela (najbliższy policjant, antyterrorysta albo ochroniarz, którego widzi), albo null.
// people = ludzie z crowd.js, wantedLevel = gwiazdki (bez alarmu nie strzela).
export function pickTarget(c, people, wantedLevel, solids) {
  if (!c || c.mode !== 'heist' || !c.armed || c.onBike || wantedLevel === 0 || c.reload > 0) return null;
  const eye = { x: c.x, y: (c.y ?? 0) + LUCIA_GUN.eye, z: c.z };
  const targets = people.filter((p) => {
    const s = p.state;
    if (!TARGETS.includes(s.kind) || s.mode === 'down' || !sameFloor(c, s) || dist(c, s) > LUCIA_GUN.range) return false;
    return hasLineOfSight(eye, { x: s.x, y: (s.y ?? 0) + LUCIA_GUN.chest, z: s.z }, solids);
  });
  targets.sort((a, b) => dist(c, a.state) - dist(c, b.state));
  return targets[0] ?? null;
}

// Lucia właśnie strzeliła do target: odwraca się do niego i ładuje następny strzał.
export function luciaShot(c, target) {
  return { ...c, heading: headingTo(c, target.state), reload: LUCIA_GUN.gap };
}
