// Ludzie, którzy nigdzie nie idą: czekają na przystankach, siedzą na ławkach i w kawiarniach, rozmawiają i patrzą w telefon.
// Gdy autobus otworzy drzwi, część wsiada, a kilka osób wysiada. Same liczby, bez grafiki.
import { BUS, doorAt, doorsOpen } from './buses.js';
import { placeAt } from './busStops.js';

export const WAITERS = { count: 24, first: 100, near: 8, spawn: [50, 105], far: 125 }; // first = pierwszy numer (przechodnie mają mniejsze)
const FLOOR = 0.36; // wysokość podłogi autobusu
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const settle = (id, place, k, rest = {}) => ({
  id, place, spot: k, pace: 1.25, step: 0, plan: [], ...place.spots[k], moving: false, ...rest,
});

// Wolne miejsca przy przystanku, najpierw te, które zajmowane są zwykle.
const freeSpots = (place, people) => place.order.filter((k) => !people.some((w) => w.place === place && w.spot === k));

// Dokłada ludzi na przystanki i ławki w odległości [od, do] od gracza.
export function fillPlaces(people, places, center, [from, to]) {
  const now = [...people];
  const ids = Array.from({ length: WAITERS.count }, (_, i) => WAITERS.first + i).filter((id) => !now.some((w) => w.id === id));
  const close = places.near(center, to).filter((p) => distance(p, center) >= from).sort((a, b) => b.bus - a.bus || distance(a, center) - distance(b, center));
  for (const place of close) {
    let here = now.filter((w) => w.place === place).length;
    for (const k of freeSpots(place, now)) {
      if (here >= place.crowd || !ids.length) break;
      now.push(settle(ids.shift(), place, k));
      here += 1;
    }
  }
  return now;
}

// Idzie prosto do celu. Zwraca osobę po ruchu i czy już doszła.
function walkTo(person, [x, z], lift, dt) {
  const [dx, dz] = [x - person.x, z - person.z];
  const left = Math.hypot(dx, dz);
  const step = Math.min(left, person.pace * dt);
  if (left < 0.05) return [person, true];
  const way = Math.atan2(-dx, -dz);
  const turn = Math.atan2(Math.sin(way - person.heading), Math.cos(way - person.heading));
  return [{
    ...person, x: person.x + (dx / left) * step, z: person.z + (dz / left) * step, step: person.step + step, moving: true,
    heading: person.heading + turn * Math.min(1, dt * 8), lift: person.lift + (lift - person.lift) * Math.min(1, dt * 7),
  }, false];
}

const nearestDoor = (bus, { x, z }) => BUS.doors.map((_, k) => k).sort((p, q) => Math.hypot(doorAt(bus, p, 0)[0] - x, doorAt(bus, p, 0)[1] - z) - Math.hypot(doorAt(bus, q, 0)[0] - x, doorAt(bus, q, 0)[1] - z))[0];

// Droga spod wiaty: najpierw przed nią, żeby nie przechodzić przez szybę.
function wayOut(person) {
  const { place } = person;
  const along = (person.x - place.x) * Math.cos(place.a) + (person.z - place.z) * Math.sin(place.a);
  const away = -(person.x - place.x) * Math.sin(place.a) + (person.z - place.z) * Math.cos(place.a);
  return place.covered && away > -1 && Math.abs(along) < 2.4 ? [placeAt(place, [along, -1.15])] : [];
}

function stepOne(person, bus, dt) {
  const home = person.place.spots[person.spot];
  if (!person.plan.length) { // stoi albo siedzi i powoli obraca się tam, gdzie zawsze patrzy
    const turn = Math.atan2(Math.sin(home.heading - person.heading), Math.cos(home.heading - person.heading));
    return { ...person, heading: person.heading + turn * Math.min(1, dt * 6) };
  }
  if (person.boards && !(bus && doorsOpen(bus))) { // nie zdążył: wraca na swoje miejsce
    return { ...person, boards: false, plan: [[home.x, home.z]] };
  }
  const last = person.plan.length === 1;
  const lift = person.boards && last ? FLOOR : home.lift;
  const [moved, there] = walkTo(person, person.plan[0], lift, dt);
  if (!there) return moved;
  if (!last) return { ...moved, plan: person.plan.slice(1) };
  return person.boards ? null : { ...moved, lift: home.lift, plan: [], moving: false };
}

// Dwa miejsca do rozmowy są zawsze obok siebie na liście.
const partner = (w, o) => o.place === w.place && Math.abs(o.spot - w.spot) === 1 && !o.moving && w.place.spots[o.spot].pose === 'talk';

// Jedna klatka. people = tylko czekający, buses = autobusy w ruchu.
export function stepWaiters(people, places, buses, player, dt, rng) {
  let now = [];
  for (const person of people) {
    if (distance(person, player) > WAITERS.far) continue;
    const bus = buses.find((b) => b.halt?.place === person.place);
    const next = stepOne(person, bus, dt);
    if (next) now.push(next);
  }
  for (const bus of buses) {
    if (!bus.halt?.opened) continue;
    const { place } = bus.halt;
    now = now.map((w) => {
      if (w.place !== place || w.down || rng() < 0.3) return w;
      const k = nearestDoor(bus, w);
      return { ...w, boards: true, plan: [...wayOut(w), doorAt(bus, k, 0.5), doorAt(bus, k, -0.75)] };
    });
    if (distance(place, player) < WAITERS.far - 10) {
      const ids = Array.from({ length: WAITERS.count }, (_, i) => WAITERS.first + i).filter((id) => !now.some((w) => w.id === id));
      const off = Math.min(ids.length, 1 + Math.floor(rng() * 3));
      freeSpots(place, now).slice(0, off).forEach((k, i) => {
        const door = (i + 1) % BUS.doors.length;
        const [x, z] = doorAt(bus, door, -0.5 - i * 0.12);
        const spot = place.spots[k];
        const front = place.covered ? wayOut({ ...spot, place }) : [];
        now.push(settle(ids[i], place, k, { x, z, lift: FLOOR, heading: bus.heading - Math.PI / 2, moving: true, plan: [doorAt(bus, door, 0.7), ...front, [spot.x, spot.z]] }));
      });
    }
  }
  return fillPlaces(now, places, player, WAITERS.spawn).map((w) => {
    const pose = w.place.spots[w.spot].pose;
    return pose === 'talk' ? { ...w, pose: now.some((o) => partner(w, o)) ? 'talk' : 'idle' } : w; // sam do siebie nikt nie mówi
  });
}
