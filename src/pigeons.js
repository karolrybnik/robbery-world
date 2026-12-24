// Stada gołębi przy kawiarniach i ławkach: dziobią i drepczą, a gdy coś nadjeżdża, zrywają się i odlatują. Same liczby, bez grafiki.
import { createGrid } from './grid.js';

// Metry i sekundy. spawn = w takiej odległości od gracza siada nowe stado (żeby nikt nie widział, jak się pojawia).
export const PIGEONS = { flocks: 3, most: 12, first: [16, 60], spawn: [48, 110], far: 130, spread: 2.6, gone: 8.5 };
const FROM_BENCH = 3.4; // tak daleko od stolika albo ławki siada stado
const TAU = Math.PI * 2;
const between = (rng, a, b) => a + rng() * (b - a);

// streets = wyposażenie ulic. free(x, z) = czy w tym miejscu nic nie stoi.
export function pigeonPlaces(streets, free) {
  const spots = [...(streets?.cafe ?? []), ...(streets?.bench ?? [])];
  return { free, grid: createGrid(spots, ([x, z]) => ({ minX: x, maxX: x, minZ: z, maxZ: z }), 100) };
}

const restless = (rng) => {
  const mode = rng() < 0.55 ? 'peck' : rng() < 0.7 ? 'walk' : 'look';
  return { mode, left: mode === 'walk' ? between(rng, 0.6, 2) : between(rng, 0.8, 2.6) };
};

export function newFlock(places, center, [from, to], flocks, rng) {
  const close = places.grid.near(center.x, center.z, to).filter(([x, z]) => Math.hypot(x - center.x, z - center.z) > from && flocks.every((f) => Math.hypot(f.x - x, f.z - z) > 25));
  for (let i = 0; i < 12 && close.length; i++) {
    const [bx, bz] = close[Math.floor(rng() * close.length)];
    const a = rng() * TAU;
    const [x, z] = [bx + Math.cos(a) * FROM_BENCH, bz + Math.sin(a) * FROM_BENCH];
    if (!places.free(x, z)) continue;
    const count = Math.round(between(rng, 6, PIGEONS.most));
    const birds = [];
    for (let k = 0; k < count; k++) {
      const [turn, r] = [rng() * TAU, Math.sqrt(rng()) * PIGEONS.spread];
      const bird = { x: x + Math.cos(turn) * r, z: z + Math.sin(turn) * r, y: 0, heading: rng() * TAU, step: 0, pitch: 0, flap: 0, fly: null, tone: rng(), ...restless(rng) };
      if (places.free(bird.x, bird.z)) birds.push(bird);
    }
    if (birds.length > 3) return { x, z, birds };
  }
  return null;
}

// Na ziemi: dziobie, idzie kawałek albo się rozgląda. Kto odszedł za daleko, wraca do stada.
function stepGround(bird, flock, dt, rng) {
  let { mode, left, heading, step, x, z } = bird;
  left -= dt;
  if (left <= 0) {
    ({ mode, left } = restless(rng));
    if (mode === 'walk') {
      const away = Math.hypot(x - flock.x, z - flock.z) > PIGEONS.spread;
      heading = away ? Math.atan2(x - flock.x, z - flock.z) + (rng() - 0.5) : heading + (rng() - 0.5) * 2.4;
    }
  }
  if (mode === 'walk') {
    const pace = 0.38 * dt;
    [x, z, step] = [x - Math.sin(heading) * pace, z - Math.cos(heading) * pace, step + pace];
  }
  const pecks = mode === 'peck' ? 0.35 + 0.35 * Math.sin((left * 1.9) % 1 * TAU) : 0; // 0 = stoi prosto, 0.7 = dziób przy ziemi
  return { ...bird, mode, left, heading, step, x, z, pitch: bird.pitch + (pecks - bird.pitch) * Math.min(1, dt * 16) };
}

// W locie: najpierw stromo w górę z głośnym trzepotem, potem coraz szybciej w dal.
function stepAir(bird, dt) {
  const fly = bird.fly + dt;
  if (fly < 0) return { ...bird, fly }; // jeszcze nie zauważył
  const speed = Math.min(10, 2.5 + fly * 5);
  const climb = fly < 1.7 ? 4.4 : Math.max(0.2, 4.4 - (fly - 1.7) * 1.5);
  const heading = bird.heading + bird.turn * dt;
  return {
    ...bird, fly, heading, y: bird.y + climb * dt, x: bird.x - Math.sin(heading) * speed * dt, z: bird.z - Math.cos(heading) * speed * dt,
    flap: bird.flap + dt * (fly < 2.5 ? 9 : 6.5), pitch: -0.12 * climb / 2,
  };
}

// threats = [{ x, z, reach }]: kto płoszy i z ilu metrów. loud = strzał albo wybuch słychać wszędzie.
export function stepPigeons(flocks, places, player, threats, dt, rng, loud = false) {
  let started = 0; // ile ptaków właśnie się zerwało (dla dźwięku)
  const next = flocks.map((flock) => {
    const threat = threats.find((t) => flock.birds.some((b) => b.fly === null && Math.hypot(b.x - t.x, b.z - t.z) < t.reach)) ?? (loud ? player : null);
    const birds = flock.birds.map((b) => {
      if (b.fly !== null) return stepAir(b, dt);
      if (!threat) return stepGround(b, flock, dt, rng);
      started += 1;
      const near = Math.hypot(b.x - threat.x, b.z - threat.z);
      return { ...b, fly: -Math.min(0.7, near * 0.05) - rng() * 0.18, heading: Math.atan2(threat.x - b.x, threat.z - b.z) + (rng() - 0.5) * 1.1, turn: (rng() - 0.5) * 0.5 };
    }).filter((b) => b.fly === null || b.fly < PIGEONS.gone);
    return { ...flock, birds };
  }).filter((f) => f.birds.length && Math.hypot(f.x - player.x, f.z - player.z) < PIGEONS.far);
  if (next.length < PIGEONS.flocks) {
    const flock = newFlock(places, player, PIGEONS.spawn, next, rng);
    if (flock) next.push(flock);
  }
  return { flocks: next, started };
}
