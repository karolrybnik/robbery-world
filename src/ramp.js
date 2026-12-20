// Wielka rampa (Shift + K): zjazd z wieży, wybicie, długi zeskok i z powrotem na górę. Same liczby, bez grafiki.
// Stoi na osobnej łące, daleko od miasta i od toru. s = ile metrów od początku rampy (jedziemy w stronę -z).
import { createWalls } from './marokoMap.js';

export const RAMP = {
  x: -9000, z: 3400, // początek rampy
  half: 8, // pół szerokości między barierami
  tower: 26, edge: 12, // wysokość wieży i płaski kawałek na górze
  down: 82, flat: 102, lip: 134, // gdzie kończy się zjazd, płaskie i wybicie
  kicker: 10, // wysokość wybicia
  knee: 138, land: 7, landed: 320, // zeskok: zaczyna się na wysokości land, kończy w miejscu landed
  again: 400, rest: 80, end: 1300, // za again (i co najmniej rest metrów po lądowaniu) wracamy na górę, w end jest ściana
  speed: 30, // m/s: do tej prędkości rozpędza każdą hulajnogę, a szybsze jadą dalej same, bez limitu
  push: 10, // m/s²: tak mocno rozpędza
  launch: 26, // m/s: najmocniejsze wybicie
};
export const RAMP_START = { x: RAMP.x, z: RAMP.z - 4, heading: 0 };

const smooth = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
export const along = (z) => RAMP.z - z;

export function profile(s) {
  const r = RAMP;
  if (s < r.down) return r.tower * (1 - smooth((s - r.edge) / (r.down - r.edge)));
  if (s < r.flat) return 0;
  if (s < r.lip) return r.kicker * ((s - r.flat) / (r.lip - r.flat)) ** 2; // coraz bardziej stromo
  if (s < r.knee) return r.kicker + ((r.land - r.kicker) * (s - r.lip)) / (r.knee - r.lip);
  return r.land * (1 - smooth((s - r.knee) / (r.landed - r.knee)));
}

export const onRamp = (x, z) => Math.abs(x - RAMP.x) <= RAMP.half + 1 && along(z) > -5 && along(z) < RAMP.end + 5;
export const rampHeight = (x, z) => (onRamp(x, z) ? profile(along(z)) : 0);
export const rollingIn = (x, z) => onRamp(x, z) && along(z) < RAMP.flat; // zjazd z wieży: tu koła trzymają się asfaltu
export const rampDone = ({ x, z, rampLand = 0 }) => onRamp(x, z) && along(z) > Math.max(RAMP.again, rampLand + RAMP.rest);

export function rampWalls() {
  const [left, right, top, bottom] = [RAMP.x - RAMP.half, RAMP.x + RAMP.half, RAMP.z - RAMP.end, RAMP.z + 3];
  return createWalls({ wall: [left, top, right, top, right, bottom, left, bottom], buildings: [], trees: [] });
}

// Rampa rozpędza wolne hulajnogi, żeby też dobrze skoczyły. S hamuje normalnie. rampLand = gdzie ostatnio byliśmy w powietrzu.
export function rampSpeed(scooter, keys, dt) {
  if (!onRamp(scooter.x, scooter.z) || scooter.trick === 'fall') return scooter;
  const top = RAMP.speed / scooter.boost;
  const push = along(scooter.z) < RAMP.lip && scooter.hop === 0 && scooter.speed > 1 && !keys.back && Math.cos(scooter.heading) > 0.7;
  return {
    ...scooter, rampLand: scooter.hop > 0 ? along(scooter.z) : scooter.rampLand,
    speed: push && scooter.speed < top ? Math.min(top, scooter.speed + RAMP.push * dt) : scooter.speed,
  };
}
