// Wrak auta: podskakuje po wybuchu, przewraca się pod własnym ciężarem, płonie i zostaje na ulicy. Do tego odłamki. Same liczby, bez grafiki.
export const WRECK = {
  stay: 95, // tyle sekund leży wrak, a potem znika, gdy gracz jest daleko (gone w knock.js)
  burn: 30, // tyle sekund płonie
  smoke: 0.35, flames: 0.75, // od takiej części obrażeń auto dymi, a od takiej staje i się pali
  fuse: 5, // tyle sekund pali się, zanim samo wybuchnie
  up: 4.4, spin: 1.7,
};
const GRAVITY = 9.8;
const [WIDE, TALL, LONG] = [0.86, 1.42, 2.05]; // połowa szerokości, wysokość dachu i połowa długości

// up = jak mocno wyrzuciło auto (bez tego: zwykły wybuch baku).
export const wreck = (car, up = undefined, rng = Math.random) => ({
  ...car, down: WRECK.stay, whole: WRECK.stay, up: 0, speed: 0, moving: false, hurt: 1,
  wreck: { up: (up ?? (car.bus ? 1.6 : WRECK.up)) * (0.8 + rng() * 0.4), side: rng() < 0.5 ? -1 : 1, spin: rng() }, // autobus jest za ciężki, żeby podskoczyć
});

// O ile trzeba podnieść auto przechylone o roll i pitch, żeby nie wbijało się w ziemię.
export function liftOf(roll, pitch) {
  let low = Infinity;
  for (const x of [-WIDE, WIDE]) for (const y of [0, TALL]) for (const z of [-LONG, LONG]) {
    low = Math.min(low, (x * Math.sin(roll) + y * Math.cos(roll)) * Math.cos(pitch) - z * Math.sin(pitch));
  }
  return -low;
}

export const createTumble = ({ up, side, spin }) => ({ y: 0, vy: up, roll: 0, rollV: side * (0.35 + spin) * WRECK.spin * Math.max(1, up / 9), pitch: 0, pitchV: (spin - 0.5) * Math.min(1.1, up / 4), still: false });

export function stepTumble(body, time) {
  const e = 0.02;
  for (let left = Math.min(time, 0.1); left > 1e-6 && !body.still; left -= 1 / 120) {
    const dt = Math.min(left, 1 / 120);
    body.vy -= GRAVITY * dt;
    body.y += body.vy * dt;
    body.roll += body.rollV * dt;
    body.pitch += body.pitchV * dt;
    const floor = liftOf(body.roll, body.pitch);
    if (body.y > floor) continue;
    body.y = floor;
    body.vy = body.vy < -1 ? -body.vy * 0.2 : 0;
    // Na ziemi ciężar przewraca je na najbliższy bok, dach albo koła.
    const damp = Math.exp(-3.2 * dt);
    body.rollV = (body.rollV - ((liftOf(body.roll + e, body.pitch) - liftOf(body.roll - e, body.pitch)) / (2 * e)) * 15 * dt) * damp;
    body.pitchV = (body.pitchV - ((liftOf(body.roll, body.pitch + e) - liftOf(body.roll, body.pitch - e)) / (2 * e)) * 9 * dt) * damp;
    if (Math.abs(body.rollV) + Math.abs(body.pitchV) < 0.06 && !body.vy && Math.abs(Math.sin(body.roll * 2)) < 0.05) body.still = true;
  }
  return body;
}

// Odłamek albo kawałek gruzu: leci, odbija się, toczy i zostaje. thick = połowa najmniejszego boku.
export function stepPiece(piece, dt, groundAt) {
  if (piece.still) return piece;
  piece.vy -= GRAVITY * dt;
  piece.x += piece.vx * dt; piece.y += piece.vy * dt; piece.z += piece.vz * dt;
  piece.rx += piece.wx * dt; piece.rz += piece.wz * dt;
  const floor = groundAt(piece.x, piece.z) + piece.thick;
  if (piece.y > floor) return piece;
  piece.y = floor;
  const hard = Math.abs(piece.vy);
  piece.vy = hard > 0.9 ? hard * piece.bounce : 0;
  const slow = hard > 0.9 ? 0.62 : Math.exp(-6 * dt);
  piece.vx *= slow; piece.vz *= slow; piece.wx *= slow; piece.wz *= slow;
  if (hard < 0.9) { // układa się na płask
    const flat = (a) => Math.round(a / Math.PI) * Math.PI;
    const k = Math.min(1, dt * 9);
    piece.rx += (flat(piece.rx) - piece.rx) * k;
    piece.rz += (flat(piece.rz) - piece.rz) * k;
    piece.still = Math.hypot(piece.vx, piece.vz) < 0.08 && Math.abs(piece.rx - flat(piece.rx)) < 0.02 && Math.abs(piece.rz - flat(piece.rz)) < 0.02;
  }
  return piece;
}
