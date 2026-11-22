// Radiowóz: jedzie ulicami do gracza. Gracza na motorze taranuje, przy pieszym
// zatrzymuje się i wypuszcza uzbrojonych policjantów. Bez grafiki, łatwo to testować.
import { hitsAny } from './player.js';
import { nearestRoadPoint, roadRoute } from './roads.js';
import { CITY_HALF } from './layout.js';
import { FORTUNA } from './fortuna.js';

export const POLICE_CAR = {
  maxSpeed: 16, // m/s (ok. 58 km/h): szybciej niż bieg gracza, wolniej niż motor
  minSpeed: 4, // tak wolno jedzie na ostrym zakręcie
  accel: 10,
  brake: 16,
  turnRate: 2.2, // jak szybko skręca
  radius: 1.3, // "grubość" auta; za grube, żeby wjechać w drzwi (2,4 m)
  directDistance: 15, // z bliska jedzie prosto na gracza, a nie ulicami
  waypointReach: 4, // tak blisko punktu trasy = punkt zaliczony
  lookAhead: 6, // w punkt tyle metrów przed sobą (na środku ulicy) celuje kierowca
  ramDistance: 2.4, // z jakiej odległości uderza w gracza
  ramDamage: 20,
  ramCooldown: 1.5, // sekundy między uderzeniami
  stuckTime: 0.8, // po tylu sekundach na ścianie zaczyna cofać
  reverseTime: 1, // jak długo cofa
  deployDistance: 12, // tak blisko pieszego gracza radiowóz staje i policjanci wysiadają
  doorDistance: 1.9, // jak daleko od środka auta stają wysiadający policjanci
};

const FAR = CITY_HALF - 5;
const NEAR = 150; // radiowóz przyjeżdża z miejsca najwyżej tak daleko od gracza (jeśli takie jest)
// Skąd mogą przyjechać radiowozy: spod komisariatu, z końców ulic albo z ulic Fortuny.
export const SPAWNS = [
  { x: 20, z: 0 },
  { x: -FAR, z: 0 },
  { x: FAR, z: 0 },
  { x: 0, z: -FAR },
  { x: 0, z: FAR },
  { x: FORTUNA.x - 60, z: 0 },
  { x: FORTUNA.x + 60, z: 0 },
];

// Wybiera miejsce niezbyt blisko gracza (żeby nie pojawić się na jego oczach) i z dala od innych radiowozów.
// Najpierw pierwsze z listy, które jest niedaleko; gdy takiego nie ma, to najbliższe.
export function pickSpawn(cars, player) {
  const dist = (s) => Math.hypot(s.x - player.x, s.z - player.z);
  const free = SPAWNS.filter((s) => dist(s) > 30 && cars.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 8));
  if (free.length === 0) return SPAWNS[0];
  return free.find((s) => dist(s) < NEAR) ?? free.reduce((a, b) => (dist(b) < dist(a) ? b : a));
}

// deployed = policjanci już wysiedli, auto stoi zaparkowane.
export function createPoliceCar({ x, z }, heading = 0) {
  return { x, z, heading, speed: 0, cooldown: 0, stuck: 0, reverse: 0, deployed: false };
}

// Miejsca, w których stają wysiadający policjanci: przy lewych i prawych drzwiach, potem za autem.
export function deploySpots(car) {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  const d = POLICE_CAR.doorDistance;
  return [
    { x: car.x + cos * d, z: car.z - sin * d }, // prawe drzwi
    { x: car.x - cos * d, z: car.z + sin * d }, // lewe drzwi
    { x: car.x + sin * 3.2, z: car.z + cos * 3.2 }, // za autem
  ];
}

// Kierunek, w którym radiowóz powinien stać na starcie: przodem do pierwszego punktu trasy.
export function startHeading(at, player) {
  const target = chooseTarget({ x: at.x, z: at.z }, player);
  return Math.atan2(-(target.x - at.x), -(target.z - at.z));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Różnica kątów w zakresie od -PI do PI.
function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function approach(value, target, step) {
  return value < target ? Math.min(value + step, target) : Math.max(value - step, target);
}

// Jeśli punkt leży na ulicy, po której jedziemy, celujemy w środek ulicy kawałek przed autem.
// Dzięki temu po zakręcie auto wraca na środek, zamiast jechać krzywo obok zaparkowanych aut.
function aheadOnRoad(road, car, waypoint) {
  const look = POLICE_CAR.lookAhead;
  if (road.axis === 'x') {
    if (Math.abs(waypoint.z - road.at) > 1e-6) return waypoint;
    const dx = waypoint.x - car.x;
    return { x: Math.abs(dx) < look ? waypoint.x : car.x + Math.sign(dx) * look, z: road.at };
  }
  if (Math.abs(waypoint.x - road.at) > 1e-6) return waypoint;
  const dz = waypoint.z - car.z;
  return { x: road.at, z: Math.abs(dz) < look ? waypoint.z : car.z + Math.sign(dz) * look };
}

// Dokąd jechać teraz: z bliska prosto do gracza, z daleka ulicami do następnego punktu trasy.
export function chooseTarget(car, player) {
  const c = POLICE_CAR;
  if (Math.hypot(player.x - car.x, player.z - car.z) < c.directDistance) return { x: player.x, z: player.z };
  const here = nearestRoadPoint(car);
  const route = roadRoute(here, nearestRoadPoint(player));
  const waypoint =
    route.find((p) => Math.hypot(p.x - car.x, p.z - car.z) > c.waypointReach) ?? route[route.length - 1];
  return aheadOnRoad(here.road, car, waypoint);
}

// Jeden krok jazdy. onBike = czy gracz jedzie motorem.
// Zwraca { car, damage: ile zdrowia zabrał graczowi, deploy: czy właśnie wysiadają policjanci }.
export function updatePoliceCar(car, player, dt, solids, onBike = false) {
  const c = POLICE_CAR;
  if (car.deployed) return { car, damage: 0, deploy: false }; // pusty radiowóz stoi

  const next = { ...car, cooldown: Math.max(0, car.cooldown - dt) };
  const target = chooseTarget(next, player);
  const desired = Math.atan2(-(target.x - next.x), -(target.z - next.z));
  const diff = angleDiff(next.heading, desired);
  // Pieszy gracz blisko: hamujemy, żeby policjanci mogli wysiąść.
  const stopping = !onBike && Math.hypot(player.x - next.x, player.z - next.z) < c.deployDistance;

  // Prędkość: na prostej szybko, na zakręcie wolno, przy cofaniu powoli do tyłu.
  let wanted;
  if (stopping) {
    wanted = 0;
  } else if (next.reverse > 0) {
    next.reverse -= dt;
    wanted = -c.minSpeed;
  } else {
    wanted = Math.abs(diff) > Math.PI / 2 ? c.minSpeed : Math.max(c.minSpeed, c.maxSpeed * Math.cos(diff));
  }
  next.speed = approach(next.speed, wanted, (wanted > next.speed ? c.accel : c.brake) * dt);

  // Skręt w stronę celu (stojące auto nie skręca).
  const grip = Math.min(1, Math.abs(next.speed) / 3);
  const maxTurn = c.turnRate * grip * dt;
  next.heading += clamp(diff, -maxTurn, maxTurn);

  // Ruch osobno w X i Z, żeby przy ścianie auto się ześlizgiwało.
  const dx = -Math.sin(next.heading) * next.speed * dt;
  const dz = -Math.cos(next.heading) * next.speed * dt;
  let blocked = false;
  if (hitsAny({ x: next.x + dx, y: 0, z: next.z }, solids, c.radius)) blocked = true;
  else next.x += dx;
  if (hitsAny({ x: next.x, y: 0, z: next.z + dz }, solids, c.radius)) blocked = true;
  else next.z += dz;

  if (blocked) {
    next.speed *= 0.5;
    next.stuck += dt;
  } else {
    next.stuck = 0;
  }
  if (next.stuck > c.stuckTime && next.reverse <= 0) {
    next.reverse = c.reverseTime; // utknął: cofa i próbuje jeszcze raz
    next.stuck = 0;
  }

  // Zatrzymał się przy pieszym graczu: policjanci wysiadają.
  if (stopping && Math.abs(next.speed) < 0.5) {
    next.speed = 0;
    next.deployed = true;
    return { car: next, damage: 0, deploy: true };
  }

  // Taranowanie gracza.
  const dist = Math.hypot(player.x - next.x, player.z - next.z);
  if (dist < c.ramDistance && next.cooldown === 0 && Math.abs(next.speed) > 3) {
    next.cooldown = c.ramCooldown;
    next.speed *= 0.3;
    return { car: next, damage: c.ramDamage, deploy: false };
  }
  return { car: next, damage: 0, deploy: false };
}
