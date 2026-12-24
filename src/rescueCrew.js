// Załoga straży i karetki: skąd dokąd idą i co robią na miejscu. Same liczby, bez grafiki.
import { gap, pointAt, poseAt } from './marokoRoutes.js';

export const CREW = {
  run: 2.7, carry: 1.25, // metry na sekundę
  door: 0.35, // o tyle od boku auta są drzwi
  hose: 5.2, side: 0.95, // strażacy stoją tyle metrów od ognia i tyle na boki
  kneel: 0.7, // ratownicy klękają tak daleko od rannego
  half: 1.35, // tyle metrów od środka noszy idzie każdy ratownik
};

export const headingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);

// Punkt względem auta: right = w prawo, ahead = do przodu.
export function beside({ x, z, heading }, right, ahead) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: x + cos * right - sin * ahead, z: z - sin * right - cos * ahead };
}

const lengthOf = (points) => points.reduce((sum, p, i) => (i ? sum + gap(points[i - 1], p) : 0), 0);
const along = (...spots) => spots.map(({ x, z }) => [x, z]);

// Ktoś idzie podaną drogą, a na końcu patrzy w stronę face i przybiera postawę pose.
function send(member, spots, face, pose) {
  const points = along(member, ...spots);
  return { ...member, points, s: 0, whole: lengthOf(points), face, pose, moving: true };
}

// Wysiadają z obu stron kabiny.
export function getOut(unit) {
  const { halfWidth, cab } = unit.body;
  return [1, -1].map((side) => {
    const spot = beside(unit, side * (halfWidth + CREW.door), cab);
    return { ...spot, side, heading: unit.heading - side * (Math.PI / 2), step: 0, moving: false, pose: 'idle', points: null };
  });
}

// Gdzie stają przy zdarzeniu. reach = tyle metrów od niego.
export function standAt(unit, spot, reach, wide) {
  const nose = beside(unit, 0, unit.body.halfLength + 0.6);
  const far = Math.hypot(spot.x - nose.x, spot.z - nose.z) || 1;
  const [ux, uz] = [(spot.x - nose.x) / far, (spot.z - nose.z) / far];
  const back = Math.min(reach, Math.max(far, 0.01)); // gdy auto stoi bliżej, zostają przy zderzaku
  // Strona liczona od auta, żeby się nie krzyżowali: prawy idzie na prawo.
  const right = Math.sign(-uz * Math.cos(unit.heading) - ux * Math.sin(unit.heading)) || 1;
  return (side) => ({ x: spot.x - ux * back - uz * side * right * wide, z: spot.z - uz * back + ux * side * right * wide });
}

export function goTo(unit, crew, spot, { reach, wide, pose }) {
  const place = standAt(unit, spot, reach, wide);
  const { halfWidth, halfLength } = unit.body;
  return crew.map((m) => send(m, [beside(unit, m.side * (halfWidth + 0.7), halfLength), place(m.side)], spot, pose));
}

export function goBack(unit, crew) {
  const { halfWidth, halfLength, cab } = unit.body;
  return crew.map((m) => send(m, [beside(unit, m.side * (halfWidth + 0.7), halfLength), beside(unit, m.side * (halfWidth + CREW.door), cab), beside(unit, m.side * 0.4, cab)], null, 'idle'));
}

// Jeden krok marszu. Zwraca też moving = czy jeszcze idzie.
export function walkOn(member, dt) {
  if (!member.points || !member.moving) return member;
  const s = Math.min(member.whole, member.s + CREW.run * dt);
  const [x, z] = pointAt(member, s);
  const moving = s < member.whole;
  const ahead = { x: member.x, z: member.z };
  const heading = !moving && member.face ? headingTo({ x, z }, member.face) : gap([x, z], [ahead.x, ahead.z]) > 1e-4 ? headingTo(ahead, { x, z }) : member.heading;
  return { ...member, x, z, s, moving, heading, step: member.step + CREW.run * dt };
}

// Droga z noszami: od rannego, bokiem karetki, do tylnych drzwi i do środka.
export function carryPath(unit, spot) {
  const { halfWidth, halfLength } = unit.body;
  const wide = halfWidth + 1.1;
  const points = along(spot, beside(unit, wide, halfLength + 1), beside(unit, wide, -halfLength - 1.4), beside(unit, 0, -halfLength - 1.9), beside(unit, 0, halfLength - 1));
  return { points, s: 0, whole: lengthOf(points) - CREW.half };
}

// Nosze ze środkiem w s metrach drogi i dwoje ratowników: pierwszy z przodu, drugi z tyłu.
export function carried(path, crew, dt) {
  const s = Math.min(path.whole, path.s + CREW.carry * dt);
  const place = (member, at) => {
    const pose = poseAt(path, Math.max(0.05, at), 0.35);
    return { ...member, ...pose, moving: true, pose: 'carry', step: member.step + CREW.carry * dt };
  };
  const [front, back] = crew;
  return {
    path: { ...path, s },
    stretcher: poseAt(path, Math.max(CREW.half, s), CREW.half),
    crew: [place(front, s + CREW.half), place(back, s - CREW.half)],
    done: s >= path.whole,
  };
}
