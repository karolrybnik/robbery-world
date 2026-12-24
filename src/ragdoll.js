// Bezwładne ciało trafionego człowieka: stawy połączone kośćmi, ciężar, ziemia i popchnięcie od strzału albo wybuchu. Same liczby, bez grafiki.
// Punkty mają stałe nazwy, a ragdollModel.js przekłada je na szkielet postaci.

export const LINKS = [ // [staw, staw, sztywność]: kości i to, co trzyma tułów w całości
  ['pelvis', 'chest', 1], ['chest', 'neck', 1], ['neck', 'head', 1],
  ['pelvis', 'hipL', 1], ['pelvis', 'hipR', 1], ['hipL', 'hipR', 1], ['chest', 'hipL', 0.9], ['chest', 'hipR', 0.9],
  ['chest', 'armL', 1], ['chest', 'armR', 1], ['armL', 'armR', 1], ['neck', 'armL', 1], ['neck', 'armR', 1],
  ['armL', 'hipL', 0.5], ['armR', 'hipR', 0.5], ['armL', 'hipR', 0.5], ['armR', 'hipL', 0.5], ['head', 'chest', 0.35],
  ['armL', 'elbowL', 1], ['elbowL', 'handL', 1], ['armR', 'elbowR', 1], ['elbowR', 'handR', 1],
  ['hipL', 'kneeL', 1], ['kneeL', 'footL', 1], ['hipR', 'kneeR', 1], ['kneeR', 'footR', 1],
  ['footL', 'toeL', 1], ['footR', 'toeR', 1], ['kneeL', 'toeL', 0.4], ['kneeR', 'toeR', 0.4],
];
// Bliżej niż taka część wyprostowanej kończyny stawy się nie złożą: kolano i łokieć mają swoją granicę.
const LIMITS = [
  ['hipL', 'footL', 'kneeL', 0.42], ['hipR', 'footR', 'kneeR', 0.42], ['armL', 'handL', 'elbowL', 0.35], ['armR', 'handR', 'elbowR', 0.35],
  ['kneeL', 'chest', 'hipL', 0.5], ['kneeR', 'chest', 'hipR', 0.5],
];
const THICK = { pelvis: 0.12, chest: 0.13, neck: 0.09, head: 0.1, hipL: 0.1, hipR: 0.1, armL: 0.1, armR: 0.1, kneeL: 0.07, kneeR: 0.07 }; // tyle nad ziemią leży staw
const THIN = 0.045;
export const BODY = { gravity: 9.8, step: 1 / 90, tries: 7, air: 0.12, grip: 9, calm: 0.09, calmTime: 0.5, longest: 7 };

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Gdzie trafia pocisk na danej wysokości ciała (0 = stopy, 1 = czubek głowy) i co popycha.
export function hitJoints(height) {
  if (height > 0.86) return { head: 1, neck: 0.8, chest: 0.35 };
  if (height > 0.55) return { chest: 1, neck: 0.8, armL: 0.8, armR: 0.8, pelvis: 0.45, head: 0.6 };
  if (height > 0.42) return { pelvis: 1, hipL: 1, hipR: 1, chest: 0.5 };
  return { kneeL: 1.5, kneeR: 1.1, footL: 1.5, footR: 1, pelvis: 0.15 };
}

// joints = { nazwa: { x, y, z } } w chwili trafienia. push = { x, y, z, height } prędkość od trafienia, walk = prędkość marszu { x, z }.
export function createRagdoll(joints, push, walk = { x: 0, z: 0 }, rng = Math.random) {
  const names = Object.keys(joints);
  const shares = push.height === undefined ? null : hitJoints(push.height); // wybuch pcha całe ciało
  const twist = (rng() - 0.5) * 1.4; // nikt nie pada idealnie prosto
  const points = Object.fromEntries(names.map((name) => {
    const share = shares ? shares[name] ?? 0.12 : 0.8 + rng() * 0.4;
    const side = name.endsWith('L') ? twist : name.endsWith('R') ? -twist : 0;
    const v = {
      x: walk.x + push.x * share + side * push.z * 0.25,
      y: push.y * share,
      z: walk.z + push.z * share - side * push.x * 0.25,
    };
    return [name, { ...joints[name], v, thick: THICK[name] ?? THIN }];
  }));
  const links = LINKS.filter(([a, b]) => points[a] && points[b]).map(([a, b, k]) => ({ a: points[a], b: points[b], k, long: far(points[a], points[b]) }));
  const limits = LIMITS.filter(([a, b, c]) => points[a] && points[b] && points[c])
    .map(([a, b, c, k]) => ({ a: points[a], b: points[b], least: k * (far(points[a], points[c]) + far(points[c], points[b])) }));
  return { points, links, limits, time: 0, left: 0, still: 0, asleep: false };
}

function pull(a, b, wanted, k) {
  const now = far(a, b);
  if (now < 1e-6) return;
  const part = ((now - wanted) / now) * 0.5 * k;
  const [dx, dy, dz] = [(b.x - a.x) * part, (b.y - a.y) * part, (b.z - a.z) * part];
  a.x += dx; a.y += dy; a.z += dz;
  b.x -= dx; b.y -= dy; b.z -= dz;
}

// Kolano zgina się tylko do przodu: gdy ucieka za linię biodro–stopa, wraca na nią.
function bendKnees({ hipL, hipR, chest, pelvis, kneeL, kneeR, footL, footR }) {
  if (!hipL || !chest || !footL) return;
  const [rx, ry, rz] = [hipR.x - hipL.x, hipR.y - hipL.y, hipR.z - hipL.z];
  const [ux, uy, uz] = [chest.x - pelvis.x, chest.y - pelvis.y, chest.z - pelvis.z];
  const f = { x: uy * rz - uz * ry, y: uz * rx - ux * rz, z: ux * ry - uy * rx };
  const long = Math.hypot(f.x, f.y, f.z) || 1;
  for (const [hip, knee, foot] of [[hipL, kneeL, footL], [hipR, kneeR, footR]]) {
    const behind = ((knee.x - (hip.x + foot.x) / 2) * f.x + (knee.y - (hip.y + foot.y) / 2) * f.y + (knee.z - (hip.z + foot.z) / 2) * f.z) / long;
    if (behind >= 0) continue;
    const back = (-behind * 0.5) / long;
    knee.x += f.x * back; knee.y += f.y * back; knee.z += f.z * back;
  }
}

function small(body, dt, groundAt, blocked) {
  const all = Object.values(body.points);
  const air = Math.exp(-BODY.air * dt);
  for (const p of all) {
    p.v.y -= BODY.gravity * dt;
    [p.ox, p.oy, p.oz] = [p.x, p.y, p.z];
    p.x += p.v.x * air * dt; p.y += p.v.y * air * dt; p.z += p.v.z * air * dt;
  }
  for (let i = 0; i < BODY.tries; i++) {
    for (const { a, b, long, k } of body.links) pull(a, b, long, k);
    for (const { a, b, least } of body.limits) if (far(a, b) < least) pull(a, b, least, 0.7);
    bendKnees(body.points);
    for (const p of all) {
      const floor = groundAt(p.x, p.z) + p.thick;
      if (p.y < floor) [p.y, p.low] = [floor, true];
    }
  }
  let fastest = 0;
  const grip = Math.exp(-BODY.grip * dt);
  for (const p of all) {
    if (blocked?.(p.ox, p.oz, p.x, p.z)) [p.x, p.z] = [p.ox, p.oz]; // ściana zatrzymuje ciało
    p.v.x = (p.x - p.ox) / dt; p.v.y = (p.y - p.oy) / dt; p.v.z = (p.z - p.oz) / dt;
    if (p.low) [p.v.x, p.v.z, p.v.y, p.low] = [p.v.x * grip, p.v.z * grip, Math.min(p.v.y, 0.4), false];
    fastest = Math.max(fastest, Math.hypot(p.v.x, p.v.y, p.v.z));
  }
  return fastest;
}

// Jeden krok gry. groundAt(x, z) = wysokość ziemi, blocked(x1, z1, x2, z2) = czy po drodze jest ściana. Leżące spokojnie ciało zasypia i nic nie kosztuje.
export function stepRagdoll(body, dt, groundAt, blocked = null) {
  if (body.asleep || dt <= 0) return body;
  body.time += dt;
  body.left = Math.min(body.left + dt, 0.1);
  while (body.left >= BODY.step) {
    body.left -= BODY.step;
    const fastest = small(body, BODY.step, groundAt, blocked);
    body.still = fastest < BODY.calm + body.time * 0.05 ? body.still + BODY.step : 0;
  }
  if (body.still > BODY.calmTime || body.time > BODY.longest) body.asleep = true;
  return body;
}
