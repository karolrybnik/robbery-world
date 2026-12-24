// Przewracanie botów, przechodniów i aut (broń i wybuchy z tajnej ciężarówki). Każdy po chwili wstaje. Same liczby, bez grafiki.
import { FALL_TIME, fallDown, noTrick } from './scooterTricks.js';

export const KNOCK = { walker: 7, car: 6, bot: 5 }; // tyle sekund leżą albo stoją
export const KILLED = { stay: 75, leave: 50 }; // zabity leży tyle sekund, a znika dopiero, gdy gracz odejdzie na tyle metrów
const LEFT = 0.01; // zabici i wraki sami nie wstają: licznik zostaje na tyle
const UP = 9; // z taką prędkością auto wylatuje w górę (m/s)
const GRAVITY = 9.8;

// up = z jaką prędkością wylatuje w górę. Najwyżej 28, żeby zdążył spaść, zanim wstanie.
export const knock = (thing, kind, up = kind === 'car' ? UP : 0) => ({ ...thing, down: KNOCK[kind], whole: KNOCK[kind], up, speed: 0, moving: false });

// Zabity. fall = popchnięcie { x, y, z, height }: od niego ciało pada tak, jak je trafiono (ragdoll.js). height = 0 stopy, 1 głowa, brak = wybuch.
export const kill = (walker, fall) => ({ ...walker, down: KILLED.stay, whole: KILLED.stay, up: 0, speed: 0, moving: false, fall });

// Popchnięcie od wybuchu w spot: im bliżej, tym mocniej. up = z jaką prędkością wyrzuca w górę.
export function blastPush(walker, spot, radius, up = 5) {
  const [dx, dz] = [walker.x - spot.x, walker.z - spot.z];
  const far = Math.hypot(dx, dz) || 1;
  const force = 0.45 + 0.55 * Math.max(0, 1 - far / radius);
  return { x: (dx / far) * 7 * force, y: up * force, z: (dz / far) * 7 * force };
}

// Ktoś leży: nie rusza się, tylko mija czas.
export const rest = (thing, dt) => ({ ...thing, down: Math.max(thing.wreck || thing.fall ? LEFT : 0, thing.down - dt) });

// Czy zabity albo wrak może już zniknąć: leży dość długo i gracza nie ma blisko. away = metry od gracza.
export const gone = (thing, away) => Boolean(thing.wreck || thing.fall) && thing.down <= LEFT && away > (thing.wreck ? 70 : KILLED.leave);

// Wszyscy znowu cali (naprawa świata).
export const whole = (thing) => ({ ...thing, down: 0, hurt: 0, wreck: null, fall: null, fear: 0 });

// Jak wysoko jest wyrzucone auto albo człowiek i jak się przekręca.
export function toss({ down = 0, whole, up }) {
  const t = whole - down;
  const flight = (2 * up) / GRAVITY; // tyle sekund leci
  if (!down || !(t < flight)) return { y: 0, roll: 0 };
  return { y: up * t - (GRAVITY * t * t) / 2, roll: (t / flight) * Math.PI * 2 * Math.ceil(up / UP) };
}

export const knockBot = (bot) => ({ ...bot, down: KNOCK.bot, scooter: { ...fallDown(bot.scooter), speed: 0 } });

export function restBot(bot, dt) {
  const next = rest(bot, dt);
  const since = KNOCK.bot - next.down;
  const fall = since < 0.4 ? FALL_TIME - since : Math.min(1.2, next.down); // przewraca się, leży i wstaje
  return { ...next, scooter: { ...next.scooter, ...(next.down ? { fall } : noTrick()) } };
}
