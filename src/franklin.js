// Franklin: kolega na napady. Dzwonimy do niego (telefon → Kontakty), a on przyjeżdża swoim autem,
// wysiada obok nas i od razu idzie z nami na napad (strzela do policji, łup jest większy).
// Potem rozmawiamy z nim klawiszem O, tak jak z Lucią (luciaCompanion.js). Same liczby, bez grafiki.
import { hitsAny } from './player.js';
import { hasLineOfSight } from './combat.js';
import { dist, headingTo } from './lucia.js';
import { createCompanion, stepCompanion } from './luciaCompanion.js';

export const FRANKLIN = {
  distances: [40, 28, 16], // skąd może przyjechać (najpierw z daleka, a jak tam ściany, to bliżej)
  carSpeed: 14, // m/s
  carRadius: 1.3,
  stopDistance: 6, // tak blisko nas parkuje
  maxDrive: 8, // najdłużej tyle sekund jedzie (potem wysiada, gdziekolwiek jest)
  aside: 2.2, // wysiada tyle metrów obok auta
};

export const FRANKLIN_TALK = {
  follow: { text: 'Chodź za mną', reply: 'Spoko, idę za tobą.' },
  heist: { text: 'Chodź zrobić napad', reply: 'Wchodzę w to! Ty bierzesz kasę, ja pilnuję policji.' },
  stay: { text: 'Zostań tutaj', reply: 'Dobra, stoję tutaj. Dzwoń, jakby co.' },
  close: { text: 'Nic, na razie', reply: 'Luz.' },
};

// stage: 'home' (w domu), 'driving' (jedzie do nas), 'here' (jest z nami). car = jego auto, buddy = on sam.
export function createFranklin() {
  return { stage: 'home', car: null, buddy: null, t: 0, event: null };
}

// Skąd przyjedzie: miejsce bez ścian, z którego widać gracza (jedzie prosto do nas).
function arrivalSpot(player, solids) {
  const eye = (p) => ({ x: p.x, y: 1, z: p.z });
  for (const d of FRANKLIN.distances) {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const spot = { x: player.x + Math.sin(angle) * d, y: 0, z: player.z + Math.cos(angle) * d };
      if (!hitsAny(spot, solids, FRANKLIN.carRadius) && hasLineOfSight(eye(spot), eye(player), solids)) return spot;
    }
  }
  return null;
}

// Telefon do Franklina. Zwraca { franklin, reply }.
export function callFranklin(f, player, solids) {
  if (f.stage === 'driving') return { franklin: f, reply: 'Franklin: Już jadę, zaraz będę!' };
  if (f.stage === 'here' && dist(f.buddy, player) < 30) return { franklin: f, reply: 'Franklin: Przecież stoję obok ciebie!' };
  if (Math.abs(player.y ?? 0) > 1) return { franklin: f, reply: 'Franklin: Zejdź na dół, na ulicę, to po ciebie podjadę.' };
  const spot = arrivalSpot(player, solids);
  if (!spot) return { franklin: f, reply: 'Franklin: Tam nie dojadę. Wyjdź na ulicę!' };
  const car = { x: spot.x, z: spot.z, heading: headingTo(spot, player), speed: FRANKLIN.carSpeed };
  return { franklin: { stage: 'driving', car, buddy: null, t: 0, event: null }, reply: 'Franklin: Siema! Wsiadam w auto i jadę do ciebie.' };
}

// Franklin wysiada z auta po lewej stronie i od razu jest gotowy na napad.
function getOut(car) {
  const at = { x: car.x - Math.cos(car.heading) * FRANKLIN.aside, z: car.z + Math.sin(car.heading) * FRANKLIN.aside, heading: car.heading };
  return { ...createCompanion(at, true), mode: 'heist' };
}

// Jedna klatka. world = { player, bike, riding, solids }.
export function stepFranklin(f, world, dt) {
  if (f.stage === 'home') return f.event ? { ...f, event: null } : f;
  if (f.stage === 'here') return { ...f, event: null, buddy: stepCompanion(f.buddy, world, dt) };

  // Jedzie do nas prosto, aż będzie blisko, trafi na ścianę albo minie dużo czasu.
  const { player, solids = [] } = world;
  const t = f.t + dt;
  const heading = headingTo(f.car, player);
  const step = FRANKLIN.carSpeed * dt;
  const next = { ...f.car, heading, x: f.car.x - Math.sin(heading) * step, z: f.car.z - Math.cos(heading) * step };
  const blocked = hitsAny({ x: next.x, y: 0, z: next.z }, solids, FRANKLIN.carRadius);
  const car = blocked ? f.car : next;
  if (blocked || dist(car, player) <= FRANKLIN.stopDistance || t >= FRANKLIN.maxDrive) {
    return { stage: 'here', car: { ...car, speed: 0 }, buddy: getOut(car), t, event: 'arrived' };
  }
  return { ...f, car, t, event: null };
}

// Jest obok nas (do rozmowy, strzelania i pomocy w napadzie).
export const franklinHere = (f) => (f.stage === 'here' ? f.buddy : null);
