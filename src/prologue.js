// Intro gry (prolog): napad na kasyno z bratem, ucieczka motorem, wypadek tuż przed miastem i szpital.
// Same liczby, trasy i napisy (bez grafiki), żeby dało się to łatwo testować.
import { CASINO, BORDER_X, FORTUNA } from './fortuna.js';
import { VENT_AT } from './vent.js';
import { BUILDINGS, CAR_SIZE } from './layout.js';
import { rayHitsBox } from './combat.js';
import { insideAt } from './rooms.js';

// Kierunek "heading" (jak yaw gracza), żeby patrzeć z punktu a na punkt b.
export function headingTo(a, b) {
  return Math.atan2(-(b.x - a.x), -(b.z - a.z));
}

// --- za kasynem: gracz, brat i czarny motor ---
const BEHIND = VENT_AT.z - 1; // tuż za tylną ścianą kasyna
export const START = {
  player: { x: VENT_AT.x - 1.2, z: BEHIND - 3.5 },
  brother: { x: VENT_AT.x + 1.3, z: BEHIND - 3 },
  bike: { x: VENT_AT.x - 4.5, z: BEHIND - 4.5, heading: Math.PI / 2 }, // przodem na zachód (do wyjazdu)
};
START.player.yaw = headingTo(START.player, START.brother);
START.brother.heading = headingTo(START.brother, START.player);

// Kto co mówi. time = ile sekund napis jest na ekranie. who: 'brat', 'ty' albo 'tlo' (krzyki z sali).
export const LINES = {
  intro: [
    { who: 'brat', text: 'To tu. Za tą kratką jest skarbiec kasyna.', time: 3.5 },
    { who: 'ty', text: 'Pełno tam ochrony... Na pewno chcesz to zrobić?', time: 3.5 },
    { who: 'brat', text: 'Ochroną zajmę się ja. Ty bierzesz kasę.', time: 3.5 },
    { who: 'ty', text: 'A potem?', time: 2 },
    { who: 'brat', text: 'Potem wskakujemy na motor i znikamy. Ostatni skok, braciszku.', time: 4 },
    { who: 'ty', text: 'Dobra. Robimy to.', time: 2.5 },
  ],
  breakIn: [{ who: 'brat', text: 'WSZYSCY NA ZIEMIĘ! TO JEST NAPAD!!!', time: 3 }],
  screams: [
    { who: 'tlo', text: '(z sali słychać krzyki)', time: 2.5 },
    { who: 'tlo', text: 'AAAAA! RATUNKU!', time: 2.5 },
    { who: 'tlo', text: 'Nie strzelajcie! Błagam!', time: 2.5 },
    { who: 'tlo', text: 'Uciekajcie!!! Oni mają broń!', time: 2.5 },
  ],
  loot: [{ who: 'brat', text: 'Mamy to! Do motoru, szybko!', time: 3 }],
  escape: [
    { who: 'brat', text: 'Trzymaj się! Strzelaj do nich!', time: 3 },
    { who: 'brat', text: 'Jeszcze kawałek! Zaraz będziemy w mieście!', time: 3.5 },
  ],
  crash: [{ who: 'brat', text: 'UWAŻAJ!!!', time: 2 }],
  hospital: [{ who: 'ty', text: 'Ehh...', time: 3.5 }],
};

// Który napis pokazać po t sekundach (albo null, gdy wszystkie już były).
export function lineAt(lines, t) {
  let end = 0;
  for (const line of lines) {
    end += line.time;
    if (t < end) return line;
  }
  return null;
}

export function linesTime(lines) {
  return lines.reduce((sum, line) => sum + line.time, 0);
}

// --- brat w kasynie ---
const inCasino = (lx, lz) => insideAt(CASINO, lx, lz);
const ventOut = { x: VENT_AT.x, z: VENT_AT.z - 1.2 };
const ventIn = { x: VENT_AT.x, z: VENT_AT.z + 1.2 };
export const VAULT_DOOR = inCasino(0, -7.6); // tuż za drzwiami skarbca, w sali kasyna
export const BROTHER_IN = [ventOut, ventIn, inCasino(0, -10.5), VAULT_DOOR];
export const BROTHER_OUT = [inCasino(0, -10.5), ventIn, ventOut, { x: START.bike.x, z: START.bike.z }];
export const BROTHER_SPEED = 3.2; // m/s (biegnie)

// Krok po ścieżce. walker = { x, z, i: do którego punktu idzie }. Zwraca nowy stan z heading i done.
export function walkPath(walker, path, speed, dt) {
  let { x, z, i } = walker;
  let left = speed * dt;
  let heading = walker.heading ?? 0;
  while (i < path.length && left > 0) {
    const target = path[i];
    const dist = Math.hypot(target.x - x, target.z - z);
    if (dist > 1e-6) heading = headingTo({ x, z }, target);
    if (dist <= left) {
      x = target.x;
      z = target.z;
      left -= dist;
      i++;
    } else {
      x += ((target.x - x) / dist) * left;
      z += ((target.z - z) / dist) * left;
      left = 0;
    }
  }
  return { x, z, i, heading, done: i >= path.length };
}

// --- ucieczka motorem ---
// Za kasynem na zachód, ulicą przy kasynie do autostrady, a autostradą do naszego miasta.
const SIDE_STREET = FORTUNA.x - 35;
export const CRASH = { x: BORDER_X + 24, z: 0 }; // tu wjeżdża w nas radiowóz (tuż przed miastem)
export const ESCAPE_ROUTE = [
  { x: START.bike.x, z: START.bike.z },
  { x: SIDE_STREET, z: START.bike.z },
  { x: SIDE_STREET, z: -3 },
  { x: SIDE_STREET - 4, z: 0 },
  { x: CRASH.x - 40, z: 0 },
];
export const RIDE = { speed: 20, accel: 7 }; // m/s (ok. 70 km/h) i przyspieszanie

export function routeLength(route) {
  let sum = 0;
  for (let k = 1; k < route.length; k++) sum += Math.hypot(route[k].x - route[k - 1].x, route[k].z - route[k - 1].z);
  return sum;
}

// Punkt na trasie po przejechaniu s metrów: { x, z, heading }. Za końcem trasy jedziemy dalej prosto.
export function pointAt(route, s) {
  let left = Math.max(0, s);
  for (let k = 1; k < route.length; k++) {
    const a = route[k - 1];
    const b = route[k];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const last = k === route.length - 1;
    if (left <= len || last) {
      const f = left / len;
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, heading: headingTo(a, b) };
    }
    left -= len;
  }
  return { ...route[0], heading: 0 };
}

// Po tylu metrach jazdy jesteśmy w miejscu wypadku (trasa ciągnie się jeszcze 40 m dalej).
export const CRASH_S = routeLength(ESCAPE_ROUTE) - (CRASH.x - ESCAPE_ROUTE.at(-1).x);

// --- pościg ---
export const CHASE = {
  startAt: 40, // radiowozy ruszają za nami, gdy przejedziemy tyle metrów
  gaps: [16, 24, 32], // tak daleko za nami jadą (metry)
  hits: 4, // tyle trafień i radiowóz wypada z drogi
  respawn: 2.5, // po tylu sekundach z tyłu dojeżdża nowy
  maxCars: 3,
};

// Pudełko radiowozu (do trafień). car = { x, z, heading }.
export function carBox(car) {
  const alongX = Math.abs(Math.sin(car.heading)) > 0.7; // jedzie wzdłuż osi X
  const half = CAR_SIZE.length / 2;
  const side = CAR_SIZE.width / 2;
  const [hx, hz] = alongX ? [half, side] : [side, half];
  return { minX: car.x - hx, maxX: car.x + hx, minY: 0, maxY: 1.6, minZ: car.z - hz, maxZ: car.z + hz };
}

// Strzał z punktu origin w kierunku dir. Zwraca { index: trafiony radiowóz albo -1, distance }.
export function shotHitsCar(cars, origin, dir, range) {
  let index = -1;
  let distance = range;
  cars.forEach((car, i) => {
    if (car.wrecked) return;
    const t = rayHitsBox(origin, dir, carBox(car));
    if (t !== null && t < distance) {
      index = i;
      distance = t;
    }
  });
  return { index, distance };
}

// --- wypadek (w zwolnionym tempie) ---
export const SLOW = 0.3; // czas płynie 3 razy wolniej
export const IMPACT = 0.7; // tyle sekund (czasu z filmu) od początku sceny do uderzenia
export const RAM_SPEED = 24; // tak szybko jedzie radiowóz, który w nas wjeżdża
export const FLIGHT = { brother: 7.5, brotherTime: 1, player: 3.5, playerTime: 0.9, side: 0.9 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// Płynne przejście 0..1 (powoli na początku i na końcu). Liczby spoza 0..1 są przycinane.
export const smooth = (v) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

// Brat leci przez kierownicę głową do przodu. t = sekundy po uderzeniu.
// Zwraca { ahead: ile metrów przed motorem, y: wysokość środka ciała, tilt: przechylenie do przodu }.
// Na końcu uderza głową w ziemię i leży twarzą w dół (tilt = -90°).
export const BODY_CENTER = 0.9; // środek ciała jest tyle nad stopami
export function brotherFlight(t) {
  const k = clamp01(t / FLIGHT.brotherTime);
  const landed = smooth(clamp01((t - FLIGHT.brotherTime) / 0.25));
  const tilt = -2.2 * smooth(k) + (2.2 - Math.PI / 2) * landed;
  const y = 1.2 - 0.6 * k + 1.6 * Math.sin(Math.PI * k) - 0.4 * landed;
  return { ahead: FLIGHT.brother * (1 - (1 - k) * (1 - k)), y, tilt };
}

// Gracz spada z motoru obok brata. Zwraca { ahead, side, eye: wysokość oczu, roll: przechylenie głowy }.
export function playerFall(t) {
  const k = clamp01(t / FLIGHT.playerTime);
  return {
    ahead: FLIGHT.player * smooth(k),
    side: FLIGHT.side * smooth(k),
    eye: 1.55 - 1.2 * smooth(k) + 0.6 * Math.sin(Math.PI * k),
    roll: Math.sin(Math.PI * k) * 1.4 + 0.25 * k,
  };
}

// Czołganie do brata: krok o speed * dt, ale nie bliżej niż stop metrów.
export const CRAWL = { speed: 0.7, stop: 1.2 };
export function crawlStep(at, target, dt) {
  const dist = Math.hypot(target.x - at.x, target.z - at.z);
  const step = Math.min(CRAWL.speed * dt, Math.max(0, dist - CRAWL.stop));
  if (step <= 0) return { ...at, arrived: true };
  const x = at.x + ((target.x - at.x) / dist) * step;
  const z = at.z + ((target.z - at.z) / dist) * step;
  return { x, z, arrived: Math.hypot(target.x - x, target.z - z) <= CRAWL.stop + 1e-6 };
}

// --- szpital: tu kończy się intro ---
export const HOSPITAL = BUILDINGS.find((b) => b.sign === 'SZPITAL');
export const HOSPITAL_SPOT = {
  x: HOSPITAL.x,
  z: HOSPITAL.z + HOSPITAL.facing * (HOSPITAL.d / 2 + 9), // po drugiej stronie ulicy: widać cały budynek
  yaw: HOSPITAL.facing === 1 ? 0 : Math.PI, // patrzymy na szpital
  pitch: 0.12, // trochę w górę
};
