// Jak stoi, siedzi i chodzi nasz rider (widok z trzeciej osoby). Same liczby, bez grafiki.
// Punkty to [x, y, z] w metrach: x = w prawo, y = w górę, z = do tyłu. Rysuje to riderModel.js.
import { seatGap } from './ecrossTricks.js';

// Wymiary ciała (wzrost ok. 1,8 m).
export const BODY = {
  thigh: 0.43, shin: 0.43, upperArm: 0.29, forearm: 0.27, palm: 0.08,
  hip: 0.095, shoulder: 0.2, // jak daleko od środka
  spine: 0.47, neck: 0.55, // od bioder do barków i do szyi
  ankle: 0.09, // kostka nad podeszwą
};

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const SIDES = [-1, 1]; // lewa, prawa

// Poza w czasie jazdy. hips = biodra, lean = pochylenie tułowia, feet = kostki [lewa, prawa], hands = gripy względem kierownicy,
// raise = jak bardzo dłonie są w górze (0 = na kierownicy, 1 = nad głową), head = podniesienie głowy.
export function ridePose({ ecross, look }, s) {
  const common = {
    hands: SIDES.map((side) => [side * 0.255, 0.02, 0.02]),
    raise: [Math.max(s.hand, s.noHands), s.noHands],
    head: -s.tilt * 0.6, // na jednym kole dalej patrzy przed siebie
  };
  if (!ecross) {
    const deck = 0.238 + BODY.ankle;
    const rise = (p) => [p[0], p[1] + 0.5 * s.stand, p[2]]; // stanie w powietrzu: odrywamy się od podestu
    return {
      ...common,
      hips: rise(mix([0, 1.06, 0.12], [0, 1.1, 0], s.leg)),
      lean: 0.14 * (1 - s.stand),
      feet: [[-0.07, deck, -0.1], mix([0.07, deck, 0.2], [-0.22, 0.74, -0.64], s.leg)].map(rise), // noga za ramę
    };
  }
  const peg = look.rear + 0.05 + BODY.ankle;
  const up = s.stand * s.noHands; // bez rąk staje prosto, bo nie musi sięgać do kierownicy
  return {
    ...common,
    hips: mix([0, look.seatY + 0.1 + seatGap(s), 0.18], [0, look.seatY + 0.5 + 0.3 * up, 0.3 - 0.1 * up], s.stand),
    lean: 0.3 + (0.7 - 0.85 * up) * s.stand,
    feet: SIDES.map((side) => mix([side * 0.19, peg, 0.13], [side * 0.08, look.seatY + 0.01 + BODY.ankle, 0.18], s.stand)),
  };
}

export const STRIDE = { walk: 1.5, run: 2.4 }; // metry na dwa kroki

// Chód, bieg, stanie i skok. phase = kawałek cyklu (1 = dwa kroki), go = 0 stoi, 1 idzie, run = 0..1 biegnie, air = 0..1 w powietrzu.
export function walkPose({ phase = 0, go = 0, run = 0, air = 0, time = 0 }) {
  const reach = (STRIDE.walk + (STRIDE.run - STRIDE.walk) * run) * 0.19 * go;
  const step = SIDES.map((side) => phase * Math.PI * 2 + (side > 0 ? Math.PI : 0));
  const breath = Math.sin(time * 1.8) * 0.004;
  return {
    hips: [0, 0.94 + breath - go * (0.03 + 0.07 * run) + Math.abs(Math.sin(phase * Math.PI * 2)) * 0.03 * go, 0],
    lean: 0.03 + go * (0.05 + 0.17 * run),
    feet: step.map((a, i) => [
      SIDES[i] * 0.1,
      BODY.ankle + Math.max(0, Math.cos(a)) * (0.09 + 0.2 * run) * go + air * (i ? 0.28 : 0.16),
      -Math.sin(a) * reach + air * (i ? -0.1 : 0.12),
    ]),
    // Ręce machają odwrotnie niż nogi, a w biegu są zgięte.
    hands: step.map((a, i) => [
      SIDES[i] * (0.25 - 0.03 * run + 0.12 * air),
      0.79 + 0.31 * run + 0.2 * air,
      Math.sin(a) * (0.2 + 0.1 * run) * go - 0.05 - 0.16 * run,
    ]),
    raise: [0, 0],
    elbow: [0.25, -0.2, 1], // łokcie do tyłu
    head: 0,
  };
}

// Łokieć albo kolano: from = bark/biodro, to = dłoń/stopa, a i b = długości kości, pole = w którą stronę zgina się staw.
// Gdy cel jest za daleko, ręka albo noga jest prosta (end = dokąd naprawdę sięga).
export function bendJoint(from, to, a, b, pole) {
  const way = to.map((v, i) => v - from[i]);
  const far = Math.hypot(...way) || 1e-6;
  const dir = way.map((v) => v / far);
  const reach = Math.max(Math.abs(a - b) + 1e-4, Math.min(a + b - 1e-4, far));
  const along = (a * a - b * b + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const dot = pole.reduce((sum, v, i) => sum + v * dir[i], 0);
  const side = pole.map((v, i) => v - dot * dir[i]);
  const size = Math.hypot(...side) || 1;
  return {
    joint: from.map((v, i) => v + dir[i] * along + (side[i] / size) * out),
    end: from.map((v, i) => v + dir[i] * reach),
  };
}

// Z pozy robi wszystkie stawy. hands muszą już być w tym samym układzie co biodra.
export function bodyPoints({ hips, lean, feet, hands, raise, elbow = [0.7, -0.6, 0.45] }) {
  const onSpine = (length, x = 0) => [hips[0] + x, hips[1] + Math.cos(lean) * length, hips[2] - Math.sin(lean) * length];
  return {
    hips, lean, neck: onSpine(BODY.neck),
    arms: SIDES.map((side, i) => {
      const from = onSpine(BODY.spine, side * BODY.shoulder);
      const high = [from[0] + side * 0.26, from[1] + 0.42, from[2] - 0.08];
      return { from, ...bendJoint(from, mix(hands[i], high, raise[i]), BODY.upperArm, BODY.forearm + BODY.palm, [side * elbow[0], elbow[1], elbow[2]]) };
    }),
    legs: SIDES.map((side, i) => {
      const from = [hips[0] + side * BODY.hip, hips[1] - 0.02, hips[2]];
      return { from, ...bendJoint(from, feet[i], BODY.thigh, BODY.shin, [side * 0.3, 0.1, -1]) };
    }),
  };
}
