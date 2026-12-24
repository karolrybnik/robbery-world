// Ruch na kolei: po jednym pociągu na każdej trasie, bez zderzeń, i zamykanie przejazdów. Same liczby, bez grafiki.
import { pathPoint, rails } from './railway.js';
import { TRAIN, clashes, createTrain, dispatch, finished, lengthOf, stepTrain } from './train.js';

const REST = [15, 70]; // tyle sekund po zjechaniu z mapy rusza następny pociąg na tej trasie
const SEEN = 900; // zablokowany pociąg znika tylko dalej niż tyle metrów od gracza
const WARN = 15; // tyle sekund przed pociągiem zamyka się przejazd
export const GATE = { close: 3, stop: 6.5 }; // opuszczanie rogatek w sekundach; metry od środka toru do linii, przed którą staje auto

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createTimetable(rng = Math.random) {
  const { routes, crossings } = rails();
  const pick = ([from, to]) => from + rng() * (to - from);
  let waiting = routes.map((_, route) => ({ route, left: 0, s: null }));
  let trains = [];
  let number = 0;
  // Gdzie na każdej trasie są przejazdy.
  const marks = routes.map((path) => crossings.map((c, i) => {
    const k = path.points.reduce((best, p, j) => (far({ x: p[0], z: p[1] }, c) < far({ x: path.points[best][0], z: path.points[best][1] }, c) ? j : best), 0);
    return far({ x: path.points[k][0], z: path.points[k][1] }, c) < 7 + c.reach ? { i, s: path.s[k] } : null;
  }).filter(Boolean));
  const gates = crossings; // stan rogatek jest w samych przejazdach, stamtąd czyta go rysunek (crossingModel.js)
  for (const gate of gates) Object.assign(gate, { down: 0, closed: false });

  const placeOf = (train) => pathPoint(routes[train.route], train.s - lengthOf(train.kind) / 2);
  // Na początku pociągi są już w różnych miejscach swoich tras.
  for (const one of waiting) one.s = 300 + rng() * (routes[one.route].long - 600);

  return {
    get trains() { return trains; },
    gates,
    step(dt, player) {
      waiting = waiting.filter((one) => {
        one.left -= dt;
        if (one.left > 0) return true;
        const train = createTrain(number, one.route, one.s ?? 0, 14);
        if (clashes(train, trains)) {
          one.left = 5;
          one.s = null;
          return true;
        }
        number++;
        trains.push(train);
        return false;
      });
      const free = dispatch(trains);
      trains = trains.map((train) => stepTrain(train, dt, free.get(train.id))).filter((train) => {
        const gap = far(placeOf(train), player);
        const lost = (train.held > TRAIN.stuck && gap > SEEN) || (train.held > 2 * TRAIN.stuck && gap > SEEN / 2);
        if (!finished(train) && !lost) return true;
        waiting.push({ route: train.route, left: pick(REST), s: null });
        return false;
      });
      for (const gate of gates) gate.closed = false;
      for (const train of trains) for (const { i, s } of marks[train.route]) {
        const ahead = s - train.s;
        if (ahead < Math.max(60, train.speed * WARN) && ahead > -lengthOf(train.kind) - 6 && (train.speed > 0.5 || ahead < 0)) gates[i].closed = true;
      }
      for (const gate of gates) gate.down = Math.max(0, Math.min(1, gate.down + (gate.closed ? dt : -dt) / GATE.close));
    },
    // Najbliższy pociąg pasażerski przyjedzie zaraz na tę stację. Zwraca pociąg albo null.
    call(name) {
      const able = routes.map((path, route) => ({ route, stop: path.stops.find((stop) => stop.name === name) })).filter(({ stop }) => stop);
      const coming = trains.filter((t) => { const stop = routes[t.route].stops[t.next]; return stop?.name === name && stop.s + lengthOf(t.kind) / 2 - t.s < TRAIN.appear * 1.5; });
      if (coming.length) return coming[0];
      for (const { route, stop } of able) {
        const old = trains;
        trains = trains.filter((t) => t.route !== route);
        const train = createTrain(number, route, Math.max(0, stop.s + lengthOf(routes[route].kind) / 2 - TRAIN.appear), 14);
        if (!clashes(train, trains)) {
          number++;
          waiting = waiting.filter((one) => one.route !== route);
          trains = [...trains, train];
          return train;
        }
        trains = old;
      }
      return null;
    },
  };
}

// Ile metrów od środka auta do linii przed zamkniętym przejazdem (Infinity = można jechać).
export function gateAhead(car, gates) {
  const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
  let left = Infinity;
  for (const { x, z, closed, reach } of gates ?? []) {
    if (!closed) continue;
    const [u, v] = [x - car.x, z - car.z];
    const along = u * dx + v * dz - GATE.stop - reach;
    if (along > -1.5 && along < 30 && Math.abs(u * dz - v * dx) < 6) left = Math.min(left, Math.max(0, along));
  }
  return left;
}
