// Przewracanie botów, przechodniów i aut (broń i wybuchy z tajnej ciężarówki). Każdy po chwili wstaje. Same liczby, bez grafiki.
import { FALL_TIME, fallDown, noTrick } from './scooterTricks.js';

export const KNOCK = { walker: 7, car: 6, bot: 5 }; // tyle sekund leżą albo stoją
const UP = 9; // z taką prędkością auto wylatuje w górę (m/s)
const GRAVITY = 9.8;

// up = z jaką prędkością wylatuje w górę. Najwyżej 28, żeby zdążył spaść, zanim wstanie.
export const knock = (thing, kind, up = kind === 'car' ? UP : 0) => ({ ...thing, down: KNOCK[kind], whole: KNOCK[kind], up, speed: 0, moving: false });

// Ktoś leży: nie rusza się, tylko mija czas.
export const rest = (thing, dt) => ({ ...thing, down: Math.max(0, thing.down - dt) });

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
