// Rowerzyści na ścieżkach: jadą szybciej niż piesi, zwalniają w zakrętach i omijają ludzi. Same liczby, bez grafiki.
// To przechodnie z polem bike: true, więc tak samo działają na nich strzały, wybuchy i zderzenia.
import { PACE, hillPace, pullOf } from './slopes.js';
import { advance, poseAt } from './marokoRoutes.js';

// first = pierwszy numer (przechodnie i czekający mają mniejsze), look = z tylu metrów widzi przeszkodę, room = tyle miejsca zostawia z boku.
export const CYCLISTS = { count: 5, first: 200, near: 20, spawn: [70, 125], far: 145, top: 4.8, look: 9, room: 1.15, accel: 1.2, brake: 4 };
export const isCyclist = (walker) => Boolean(walker.bike);

// Gdzie jest coś względem idącego albo jadącego: ile metrów przed nim i ile w prawo.
export function relative({ x, z, heading }, t) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { along: -(t.x - x) * sin - (t.z - z) * cos, side: (t.x - x) * cos - (t.z - z) * sin };
}

const between = (value, limit) => Math.max(-limit, Math.min(limit, value));
const bend = (rider, meters) => {
  const { heading } = poseAt(rider.route, rider.route.s + meters, 0.5);
  return Math.abs(Math.atan2(Math.sin(heading - rider.heading), Math.cos(heading - rider.heading)));
};

// people = wszyscy, których trzeba ominąć, cars = auta (przed jadącym w poprzek staje).
export function stepCyclist(rider, network, people, cars, dt, rng) {
  let [obstacle, wanted] = [null, 0];
  for (const person of people) {
    if (person === rider || person.id === rider.id && person.bike) continue;
    const { along, side } = relative(rider, person);
    const offset = side + rider.shift; // gdzie stoi, licząc od środka trasy
    if (along < -1 || along > CYCLISTS.look || Math.abs(offset) > CYCLISTS.room || (obstacle && obstacle.along < along)) continue;
    obstacle = { along, side, offset };
  }
  if (obstacle) { // raz wybrana strona się nie zmienia
    const way = Math.abs(rider.shift) > 0.25 ? Math.sign(rider.shift) : obstacle.offset > 0 ? -1 : 1;
    wanted = between(obstacle.offset + way * CYCLISTS.room, 1.7);
  }
  const shift = rider.shift + between(wanted - rider.shift, dt * Math.min(1.6, 0.3 + rider.speed * 0.4));
  const crossing = cars.some((c) => {
    const { along, side } = relative(rider, c);
    return c.speed > 1.5 && along > 0 && along < 7 && Math.abs(side) < 6;
  });
  const tight = obstacle && obstacle.along > 0 && Math.abs(obstacle.side) < 0.75; // jeszcze go nie ominął
  const corner = Math.max(bend(rider, 1.5), bend(rider, 3.5));
  const limit = Math.min(rider.top * hillPace(rider, PACE.bot), 1.5 + rider.top * Math.max(0, 1 - corner * 1.1), tight ? Math.max(0, obstacle.along - 0.9) * 0.9 : Infinity);
  const target = crossing ? 0 : limit;
  const speed = target > rider.speed ? Math.min(target, rider.speed + CYCLISTS.accel * dt) : Math.max(target, rider.speed - CYCLISTS.brake * dt);
  const route = advance(network, rider.route, speed * dt, rng);
  const pose = poseAt(route, route.s, 0.55);
  return {
    ...rider, route, shift, speed, heading: pose.heading, moving: speed > 0.1, step: rider.step + speed * dt,
    pedal: rider.pedal + (pullOf(rider) < -0.45 ? 0 : speed * dt), // z górki nie pedałuje
    x: pose.x + Math.cos(pose.heading) * shift, z: pose.z - Math.sin(pose.heading) * shift,
  };
}
