// Boty w Escooter Life (Shift + B): 30 kierowców z imionami. Przy pumptracku jeżdżą po nim w kółko, a w mieście prawą stroną ulic.
// Są tylko w pobliżu gracza, jak auta. Same liczby, bez grafiki.
import { carEnds, freeAhead, newCar } from './marokoLife.js';
import { advance, poseAt } from './marokoRoutes.js';
import { restBot } from './knock.js';
import { followHills } from './hillJump.js';
import { PATH, PUMP } from './pumptrack.js';
import { createScooter } from './scooter.js';
import { SCOOTERS } from './scooterTypes.js';
import { PACE, hillPace } from './slopes.js';

export const BOT_NAMES = [
  'Wimek', 'Kuba', 'Ola', 'Bartek', 'Zuzia', 'Olek', 'Maja', 'Franek', 'Hania', 'Szymon',
  'Lena', 'Antek', 'Julka', 'Igor', 'Nikola', 'Tymek', 'Wiktor', 'Pola', 'Kacper', 'Gabrysia',
  'Oskar', 'Amelka', 'Dawid', 'Natalka', 'Marcel', 'Iga', 'Adrian', 'Kinga', 'Leon', 'Milena',
];
export const BOTS = {
  first: [8, 200], // tak daleko od gracza pojawiają się po włączeniu (metry)
  spawn: [115, 215], far: 250, // kto zostanie dalej niż far, pojawia się znowu w odległości spawn (tam ich jeszcze nie widać)
  street: [7, 11], // prędkość na ulicy (m/s), każdy bot ma swoją
  straight: [8, 10.5], bend: 6.5, // prędkość na pumptracku: prosta i zakręt
  accel: 4, brake: 12,
  right: 0.8, // o tyle metrów bliżej krawężnika niż auta
  stop: 3, patience: 3, push: 2.5, // zatrzymuje się tyle metrów przed przeszkodą, a po tylu sekundach czekania ją omija
  pumpNear: 60, pumpFar: 140, // tak blisko pumptracku gracz musi być, żeby boty na nim jeździły, i kiedy z niego znikają
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = ([from, to], k) => from + (to - from) * k;
const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const onPath = (i) => PATH[((Math.floor(i) % PATH.length) + PATH.length) % PATH.length];

// where = 'street', 'pump' albo null (jeszcze nie ma miejsca).
export function createBots(rng = Math.random) {
  const models = Object.keys(SCOOTERS);
  return BOT_NAMES.map((nick, id) => ({
    id, nick, skill: rng(), where: null, side: 0, waited: 0, pushing: 0,
    scooter: createScooter({ model: models[(id * 7) % models.length] }), // każdy na innej
  }));
}

export const nearPump = (player) => PATH.some((p) => distance(p, player) < BOTS.pumpNear);

function settle(bot, where, pose, rest) {
  const { x, z, heading } = pose;
  return { ...bot, where, waited: 0, pushing: 0, ...rest, scooter: { ...createScooter({ x, z, heading, model: bot.scooter.model }), speed: 6, trip: bot.scooter.trip } };
}

// Nowe miejsce dla bota: na pumptracku albo na losowej ulicy. Gdy nie ma miejsca, spróbuje w następnej klatce.
function place(bot, { player, roads, rng }, others, pump) {
  const taken = others.filter((o) => o !== bot && o.where).map((o) => o.scooter);
  if (pump) {
    for (let t = 0; t < 30; t++) {
      const at = Math.floor(rng() * PATH.length);
      const spot = onPath(at);
      if (distance(spot, player) < BOTS.first[0] || taken.some((o) => distance(o, spot) < 5)) continue;
      return settle(bot, 'pump', { ...spot, heading: Math.atan2(-spot.dx, -spot.dz) }, { at, side: between([-1, 1], rng()) });
    }
    return bot;
  }
  const found = newCar(roads, player, bot.where ? BOTS.spawn : BOTS.first, taken, rng);
  return found ? settle(bot, 'street', found, { route: found.route, side: BOTS.right }) : bot;
}

// Przesuwa hulajnogę bota do pose, z pochyleniem w zakręcie i skokami z górek.
function roll(bot, pose, speed, dt) {
  const before = bot.scooter;
  const turn = wrap(pose.heading - before.heading) / Math.max(dt, 0.001);
  const bend = Math.max(-1, Math.min(1, turn / 1.2)); // + = w lewo
  const after = {
    ...before, ...pose, speed, trip: before.trip + speed * dt,
    steer: toward(before.steer, bend, 4 * dt), lean: toward(before.lean, bend * 0.25, 1.2 * dt),
  };
  return followHills(before, after, dt);
}

function stepOnPump(bot, { player, dt }, others) {
  const { scooter } = bot;
  const bend = [0, 6, 12].some((k) => Math.abs(onPath(bot.at + k).bank) > 0.3);
  const front = others.filter((o) => o !== bot && o.where === 'pump').map((o) => ({ gap: (o.at - bot.at + PATH.length) % PATH.length, speed: o.scooter.speed }))
    .filter(({ gap }) => gap > 0 && gap < 8); // ktoś do 4 m przed nami: nie wjeżdżamy w niego
  const wanted = Math.min(bend ? BOTS.bend : between(BOTS.straight, bot.skill), ...front.map((o) => o.speed * 0.9));
  const speed = toward(scooter.speed, wanted, (wanted > scooter.speed ? BOTS.accel : BOTS.brake) * dt);
  const at = (bot.at + (speed * dt) / PUMP.step) % PATH.length;
  // Gracz na drodze: omijamy go tą stroną, na której jest więcej miejsca.
  const here = onPath(at);
  const [px, pz] = [player.x - here.x, player.z - here.z];
  const along = px * here.dx + pz * here.dz;
  const playerSide = pz * here.dx - px * here.dz;
  const dodge = along > -1 && along < 9 && Math.abs(playerSide) < PUMP.half;
  const side = toward(bot.side, dodge ? -Math.sign(playerSide || 1) * 1.7 : Math.sign(bot.side) * Math.min(1, Math.abs(bot.side)), 2.5 * dt);
  const next = onPath(Math.floor(at) + 1);
  const k = at - Math.floor(at);
  const mix = (name) => here[name] + (next[name] - here[name]) * k;
  const [dx, dz] = [mix('dx'), mix('dz')];
  const pose = { x: mix('x') - dz * side, z: mix('z') + dx * side, heading: Math.atan2(-dx, -dz) };
  return { ...bot, at, side, scooter: roll(bot, pose, speed, dt) };
}

function stepOnStreet(bot, { player, cars, roads, dt, rng }, others) {
  const { scooter, route } = bot;
  const things = [player, ...cars.flatMap(carEnds), ...others.filter((o) => o !== bot && o.where === 'street').map((o) => o.scooter)];
  const free = bot.pushing > 0 ? Infinity : freeAhead({ ...scooter, route }, things);
  const sharpest = Math.max(...[3, 7, 12].map((d) => Math.abs(wrap(poseAt(route, route.s + d, 0.5).heading - scooter.heading))));
  const cruise = Math.max(3.5, between(BOTS.street, bot.skill) * hillPace(scooter, PACE.bot) * (1 - Math.min(1, sharpest)));
  const wanted = Math.min(cruise, Math.sqrt(1.4 * BOTS.brake * Math.max(0, free - BOTS.stop)));
  const speed = toward(scooter.speed, wanted, (wanted > scooter.speed ? BOTS.accel : BOTS.brake) * dt);
  let waited = speed < 0.3 ? bot.waited + dt : 0;
  let pushing = Math.max(0, bot.pushing - dt);
  if (waited > BOTS.patience + (bot.id % 5) * 0.5) [waited, pushing] = [0, BOTS.push]; // każdy czeka trochę inaczej
  const next = advance(roads, route, speed * dt, rng);
  const { x, z, heading } = poseAt(next, next.s, 1);
  const pose = { x: x + Math.cos(heading) * bot.side, z: z - Math.sin(heading) * bot.side, heading };
  return { ...bot, route: next, waited, pushing, scooter: roll(bot, pose, speed, dt) };
}

// Jedna klatka. world = { player, cars, roads (carNetwork), dt, rng }.
export function stepBots(bots, world) {
  const pump = nearPump(world.player);
  const next = [...bots];
  bots.forEach((bot, i) => {
    const far = distance(bot.scooter, world.player);
    const lost = !bot.where
      || (bot.where === 'street' ? far > (pump ? BOTS.pumpNear : BOTS.far) : !pump && far > BOTS.pumpFar);
    if (bot.down) next[i] = restBot(bot, world.dt);
    else if (lost) next[i] = place(bot, world, next, pump);
    else next[i] = (bot.where === 'pump' ? stepOnPump : stepOnStreet)(bot, world, next);
  });
  return next;
}
