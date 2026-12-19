// Tricki na hulajnodze: wheelie (tylne koło), stoppie (przednie koło), upadek i wobbling (drgająca kierownica).
// Same liczby, bez grafiki. tilt = przechylenie w radianach: + przód w górze, - tył w górze.

export const WHEEL_Z = 0.52; // koła od środka hulajnogi (metry)
export const WHEEL_RADIUS = 0.13;

export const WHEELIE = {
  minSpeed: 3, // m/s: wolniej nie da się poderwać koła
  dropSpeed: 1.5, // wolniej koło samo opada
  kick: 1.25, // z taką siłą Ctrl podrywa koło
  balance: 0.55, // idealna równowaga: wyżej przewraca do tyłu, niżej koło opada
  low: 0.28, // niżej = za nisko, może zacząć się wobbling
  high: 0.78, // wyżej = za wysoko, ostrzeżenie
  fall: 1.1, // wyżej = upadek
  pull: 2.2, // jak mocno hulajnoga ucieka od równowagi
  damping: 1.6,
  maxTurn: 1.3, // najszybsze przechylanie, żeby dało się zdążyć z kliknięciem
  push: 3.5, // siła LPM (w dół) i PPM (w górę)
};
export const STOPPIE = { minSpeed: 4, endSpeed: 0.6, tilt: -0.55 };
export const WOBBLE = {
  start: 0.35, // tak mocno drga na początku (1 = upadek)
  grow: 0.22, // z gazem drga coraz mocniej
  calm: 0.4, // bez gazu uspokaja się
  lowChance: 0.35, // szansa na sekundę, gdy koło jest za nisko
  landChance: 0.35, // szansa przy opadnięciu koła
  minSpeed: 5, // wolniej się nie zaczyna
};
export const FALL_TIME = 2.2; // tyle sekund leżymy, potem sami wstajemy

export function noTrick() {
  return { trick: 'none', tilt: 0, tiltSpeed: 0, wobble: 0, fall: 0, time: 0, best: 0, hand: 0, leg: 0, stoppieReady: true };
}

const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
// Wywrotka: koniec tricku, leżymy FALL_TIME sekund.
export const fallDown = (s) => ({ ...s, ...noTrick(), best: s.best, trick: 'fall', fall: FALL_TIME, tilt: s.tilt });

function stepWheelie(s, controls, dt, rng) {
  const w = WHEELIE;
  let force = w.pull * (s.tilt - w.balance) - w.damping * s.tiltSpeed;
  if (controls.raise) force += w.push;
  if (controls.lower) force -= w.push;
  if (s.speed < w.dropSpeed) force -= 4;
  const tiltSpeed = Math.max(-w.maxTurn, Math.min(w.maxTurn, s.tiltSpeed + force * dt));
  const tilt = s.tilt + tiltSpeed * dt;
  if (tilt > w.fall) return fallDown(s);
  const time = s.time + dt;
  const next = { ...s, tilt, tiltSpeed, time, best: Math.max(s.best, time) };
  const landed = tilt <= 0;
  const risky = landed ? rng() < WOBBLE.landChance : time > 0.8 && tilt < w.low && rng() < WOBBLE.lowChance * dt;
  if (risky && s.speed > WOBBLE.minSpeed && s.wobble === 0) next.wobble = WOBBLE.start;
  return landed ? { ...next, trick: 'none', tilt: 0, tiltSpeed: 0, time: 0 } : next;
}

// Jedna klatka tricków. controls: wheelie (Ctrl, raz), lower (LPM), raise (PPM), stoppie (Shift + W),
// gas (W), brake (S), oneHand (F1), leg (F2). rng = losowa liczba 0..1.
export function stepTricks(scooter, controls, dt, rng = Math.random) {
  let s = scooter;
  if (s.trick === 'fall') {
    const fall = s.fall - dt;
    if (fall <= 0) return { ...s, ...noTrick(), best: s.best, speed: 0 };
    return { ...s, fall, speed: toward(s.speed, 0, 12 * dt), tilt: toward(s.tilt, 0, 4 * dt) };
  }

  if (s.wobble > 0) {
    const change = controls.gas && s.speed > WOBBLE.minSpeed ? WOBBLE.grow : -WOBBLE.calm * (controls.brake ? 2 : 1);
    const wobble = Math.max(0, s.wobble + change * dt);
    if (wobble >= 1) return fallDown(s);
    s = { ...s, wobble };
  }

  if (!controls.stoppie) s = { ...s, stoppieReady: true };
  if (s.trick === 'none') {
    if (controls.wheelie && s.speed > WHEELIE.minSpeed) s = { ...s, trick: 'wheelie', tiltSpeed: WHEELIE.kick, time: 0 };
    else if (controls.stoppie && s.stoppieReady && s.speed > STOPPIE.minSpeed) s = { ...s, trick: 'stoppie', time: 0, stoppieReady: false };
  }

  if (s.trick === 'wheelie') s = { ...s, ...stepWheelie(s, controls, dt, rng) };
  else if (s.trick === 'stoppie') {
    const holding = controls.stoppie && s.speed > STOPPIE.endSpeed;
    const tilt = toward(s.tilt, holding ? STOPPIE.tilt : 0, (holding ? 1.6 : 2.4) * dt);
    s = { ...s, tilt, time: s.time + dt };
    if (!holding && tilt === 0) s = { ...s, trick: 'none', time: 0 };
  }
  const free = s.trick === 'wheelie'; // ręka i noga tylko w czasie wheelie
  return {
    ...s,
    hand: toward(s.hand, free && controls.oneHand ? 1 : 0, 4 * dt),
    leg: toward(s.leg, free && controls.leg ? 1 : 0, 4 * dt),
  };
}

// Klawisze jazdy w czasie tricku: w stoppie W nie dodaje gazu, tylko hamuje przednie koło, a leżąc nie sterujemy.
export function rideKeys(scooter, keys) {
  if (scooter.trick === 'fall') return { forward: false, back: false, left: false, right: false };
  if (scooter.trick === 'stoppie') return { ...keys, forward: false, back: scooter.speed > STOPPIE.endSpeed };
  return keys;
}

// Punkt hulajnogi (y = wysokość, z = do tyłu) po przechyleniu. Kręcimy się wokół koła, które zostaje na ziemi.
export function tiltPoint(y, z, tilt) {
  const axle = tilt > 0 ? WHEEL_Z : -WHEEL_Z;
  const [up, back] = [y - WHEEL_RADIUS, z - axle];
  return {
    y: WHEEL_RADIUS + up * Math.cos(tilt) - back * Math.sin(tilt),
    z: axle + up * Math.sin(tilt) + back * Math.cos(tilt),
  };
}

// Jak bardzo leżymy: 0 = stoimy, 1 = na ziemi.
export function lying(scooter) {
  return scooter.trick === 'fall' ? Math.min(1, (FALL_TIME - scooter.fall) / 0.35, scooter.fall / 0.5) : 0;
}

// Wychylenie drgającej kierownicy (radiany).
export function wobbleAngle(scooter, time) {
  return Math.sin(time * 42) * scooter.wobble * 0.35;
}

// Co pokazać na ekranie: { title, warning } albo null.
export function trickText(s) {
  if (s.trick === 'fall') return { title: '💥 UPADEK!', warning: 'Zaraz wstaniesz' };
  let title = '';
  if (s.trick === 'wheelie') {
    title = `WHEELIE ${s.time.toFixed(1)} s${s.hand > 0.5 ? ' + ONE HAND' : ''}${s.leg > 0.5 ? ' + NOGA ZA RAMĘ' : ''}`;
  }
  if (s.trick === 'stoppie') title = 'STOPPIE';
  if (s.wobble > 0) return { title: title || 'WOBBLING!', warning: 'WOBBLING! Puść gaz (W)' };
  if (s.trick === 'wheelie' && s.tilt > WHEELIE.high) return { title, warning: 'ZA WYSOKO! Lewy klik' };
  if (s.trick === 'wheelie' && s.time > 0.8 && s.tilt < WHEELIE.low) return { title, warning: 'ZA NISKO! Prawy klik' };
  return title ? { title, warning: '' } : null;
}
