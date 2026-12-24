// Winda w bloku: wzywanie, drzwi, jazda i guziki. Same liczby, bez grafiki.
export const LIFT = { speed: 3.4, force: 1.7, doors: 0.8, stay: 5, near: 6 }; // m/s, m/s², sekundy ruchu drzwi, sekundy do zamknięcia, pusta kabina czeka najwyżej tyle metrów dalej

// y = na jakiej wysokości jest kabina (metry od parteru), open = jak bardzo są otwarte drzwi (0-1), goal = poziom, na który jedzie, albo null.
export const createLift = (level, rise) => ({ level, y: level * rise, v: 0, open: 0, goal: null, idle: 0, rise });

// inside = ktoś jest w kabinie (wtedy nie skracamy drogi).
export function sendLift(lift, goal, inside) {
  if (goal === lift.level && lift.goal === null) return { ...lift, idle: 0, opening: true };
  const next = { ...lift, goal, opening: false };
  const far = goal * lift.rise - lift.y;
  if (!inside && lift.open === 0 && Math.abs(far) > LIFT.near) next.y = goal * lift.rise - Math.sign(far) * LIFT.near; // pusta kabina: nie każemy długo czekać
  return next;
}

// doorway = ktoś stoi w drzwiach, więc się nie zamkną. Zwraca windę i to, co się stało: 'start', 'ding' albo null.
export function stepLift(lift, dt, doorway = false) {
  const next = { ...lift };
  if (next.goal !== null) {
    if (next.open > 0) {
      if (!doorway) next.open = Math.max(0, next.open - dt / LIFT.doors);
      return { lift: next, event: null };
    }
    const end = next.goal * next.rise;
    const left = Math.abs(end - next.y);
    const top = Math.min(LIFT.speed, Math.sqrt(2 * LIFT.force * left) + 0.05); // zdąży wyhamować
    next.v = Math.min(top, next.v + LIFT.force * dt);
    next.y += Math.sign(end - next.y) * Math.min(left, next.v * dt);
    next.level = Math.round(next.y / next.rise);
    if (Math.abs(end - next.y) > 0.002) return { lift: next, event: lift.v === 0 ? 'start' : null };
    return { lift: { ...next, y: end, v: 0, level: next.goal, goal: null, opening: true, idle: 0 }, event: 'ding' };
  }
  if (next.opening) {
    next.open = Math.min(1, next.open + dt / LIFT.doors);
    if (next.open === 1) next.opening = false;
    return { lift: next, event: null };
  }
  next.idle = doorway ? 0 : next.idle + dt;
  if (next.open > 0 && next.idle > LIFT.stay) next.open = Math.max(0, next.open - dt / LIFT.doors);
  return { lift: next, event: null };
}

// Tablica z guzikami na tylnej ścianie kabiny: dwie albo trzy kolumny, parter na dole. Miejsca w metrach od lewego dolnego rogu.
export const BOARD = { x: 0.37, y: 0.98, w: 0.62, h: 1, top: 0.17 };
export function buttons(last) {
  const columns = last > 11 ? 3 : last > 5 ? 2 : 1;
  const rows = Math.ceil((last + 1) / columns);
  const [w, h] = [BOARD.w / columns, (BOARD.h - BOARD.top) / rows];
  const size = Math.min(w, h) * 0.86;
  return Array.from({ length: last + 1 }, (_, level) => {
    const [column, row] = [level % columns, Math.floor(level / columns)];
    return { level, x: (column + 0.5) * w, y: (row + 0.5) * h, size };
  });
}

// Na który guzik patrzymy. eye = oko i yaw, pitch w układzie klatki (x, y od podłogi kabiny, z), back = z ściany z tablicą, middle = x środka tablicy.
export function aimedButton(eye, { yaw, pitch }, back, middle, last) {
  const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
  if (dir.z > -0.1) return null;
  const t = (back - eye.z) / dir.z;
  if (t < 0 || t > 2.5) return null;
  const [x, y] = [eye.x + dir.x * t - middle + BOARD.w / 2, eye.y + dir.y * t - BOARD.y];
  return buttons(last).find((b) => Math.abs(b.x - x) < b.size / 2 && Math.abs(b.y - y) < b.size / 2)?.level ?? null;
}
