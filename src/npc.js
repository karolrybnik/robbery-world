// Przechodnie: spokojni chodzą po chodnikach, agresywni oddają (gonią i biją), gdy gracz ich uderzy.
// Bez grafiki, dzięki temu łatwo to testować. rng = funkcja losująca liczbę 0..1.
import { hitsAny } from './player.js';
import { SIDEWALK_LINES, pointOnLine, nearestLine, linesOf } from './sidewalks.js';
import { crossing } from './roads.js'; // działa też dla linii chodników (te same axis i at)
import { tryPoliceShot, SWAT_GUN, POLICE_GUN } from './policeGun.js';
import { hasLineOfSight } from './combat.js';

export const NPC = {
  radius: 0.35,
  walkSpeed: 1.4, // spacer
  chaseSpeed: 4, // gonienie (gracz idzie 5, biegnie 9, więc da się uciec)
  giveUpDistance: 20, // z jakiej odległości przestaje gonić
  reach: 1.2, // z jakiej odległości może uderzyć
  chestHeight: 1.2, // na tej wysokości sprawdzamy, czy pięść nie trafi w ścianę
  reachHeight: 1.5, // gracz wyżej albo niżej niż tyle jest poza zasięgiem pięści
  damage: 10, // ile zdrowia zabiera jeden cios
  attackCooldown: 1, // sekundy między ciosami
  stuckTime: 1.5, // po ilu sekundach zablokowania wybiera nowy cel
  turnChance: 0.4, // szansa, że na końcu trasy skręci w inną ulicę
  maxHealth: 30, // 3 ciosy gracza i nokaut
  knockback: 0.6, // o ile metrów odsuwa go cios
  hurtTime: 0.2, // jak długo miga na czerwono po ciosie
  fleeSpeed: 4.5, // ucieczka spokojnego po ciosie
  fleeTime: 4, // jak długo ucieka
  downTime: 6, // jak długo leży po nokaucie, zanim zniknie
};

// Policjant jest szybszy i silniejszy od zwykłego przechodnia.
export const POLICE = {
  chaseSpeed: 5.5, // szybciej niż gracz idzie (5), wolniej niż biegnie (9)
  damage: 15, // cios pałką
  maxHealth: 50, // 5 ciosów do nokautu
};

// Ochroniarz kasyna: silny jak policjant, ale nie odchodzi daleko od swojego stanowiska.
export const GUARD = {
  range: 35, // goni tylko, gdy gracz jest najwyżej tyle metrów od jego stanowiska
};

export { SIDEWALK_LINES, pointOnLine };

// Antyterrorysta: szybszy i dużo twardszy od policjanta (kamizelka kuloodporna).
export const SWAT = { chaseSpeed: 6, damage: 20, maxHealth: 90 };

// Wartość dla danego rodzaju przechodnia (policjant, ochroniarz i SWAT mają swoje, reszta wspólne).
function stat(kind, key) {
  if (kind === 'swat' && key in SWAT) return SWAT[key];
  return (kind === 'police' || kind === 'guard') && key in POLICE ? POLICE[key] : NPC[key];
}

function pick(list, rng) {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

// avoid = miejsce, przy którym przechodzień nie może się pojawić (np. gracz).
// lines = po których chodnikach chodzi (domyślnie w naszym mieście).
export function createNpc(kind, rng, avoid = null, lines = SIDEWALK_LINES) {
  let line;
  let p;
  for (let tries = 0; tries < 20; tries++) {
    line = pick(lines, rng);
    p = pointOnLine(line, rng);
    const tooClose = avoid && Math.hypot(p.x - avoid.x, p.z - avoid.z) < 25;
    if (!tooClose) break;
  }
  return {
    kind, // 'calm', 'aggressive', 'police', 'guard' (ochroniarz) albo 'swat' (antyterrorysta)
    x: p.x,
    z: p.z,
    heading: 0,
    line,
    target: pointOnLine(line, rng),
    mode: 'walk', // 'walk' (spacer), 'stand' (stoi na swoim miejscu), 'chase' (goni), 'flee' (ucieka), 'down' (leży)
    health: stat(kind, 'maxHealth'),
    timer: 0, // ile jeszcze ucieka albo leży
    hurt: 0, // ile jeszcze miga na czerwono
    stuck: 0,
    cooldown: 0,
    step: 0, // ile przeszedł (do machania nogami)
    moving: false,
    armed: false, // policjant z pistoletem (wysiada z radiowozu)
    aiming: false, // właśnie celuje do gracza
  };
}

// Policjant pojawia się w podanym miejscu (np. przed komisariatem albo przy radiowozie).
// armed = z pistoletem.
// kind = 'police' albo 'swat' (antyterrorysta).
export function createPolice(at, rng, armed = false, kind = 'police') {
  return { ...createNpc(kind, rng), x: at.x, z: at.z, mode: 'chase', armed };
}

// Ktoś, kto stoi w jednym miejscu (gracz w kasynie, ochroniarz). spot = { x, z, heading }.
// Gdy go spłoszyć, ucieka, a potem wraca na swoje miejsce.
export function createStanding(kind, spot, rng, armed = false) {
  return { ...createNpc(kind, rng), x: spot.x, z: spot.z, heading: spot.heading, spot, line: null, target: null, mode: 'stand', armed };
}

// Idzie w stronę punktu. Ściany blokują tak samo jak gracza.
function moveToward(n, tx, tz, speed, dt, solids) {
  const dx = tx - n.x;
  const dz = tz - n.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return 0;
  n.heading = Math.atan2(-dx, -dz);
  const stepLength = Math.min(speed * dt, dist);
  const mx = (dx / dist) * stepLength;
  const mz = (dz / dist) * stepLength;
  const startX = n.x;
  const startZ = n.z;
  if (!hitsAny({ x: n.x + mx, y: 0, z: n.z }, solids, NPC.radius)) n.x += mx;
  if (!hitsAny({ x: n.x, y: 0, z: n.z + mz }, solids, NPC.radius)) n.z += mz;
  const moved = Math.hypot(n.x - startX, n.z - startZ);
  n.step += moved;
  return moved;
}

function nextTarget(n, rng) {
  if (rng() < NPC.turnChance) {
    // skręt: idzie do skrzyżowania z prostopadłym chodnikiem i dalej już nim
    const others = linesOf(n.line).filter((l) => l.axis !== n.line.axis);
    const next = pick(others, rng);
    n.target = crossing(n.line, next);
    n.line = next;
  } else {
    n.target = pointOnLine(n.line, rng);
  }
}

function walk(n, dt, solids, rng) {
  const moved = moveToward(n, n.target.x, n.target.z, NPC.walkSpeed, dt, solids);
  n.moving = moved > 0;
  if (Math.hypot(n.target.x - n.x, n.target.z - n.z) < 0.3) {
    nextTarget(n, rng);
    n.stuck = 0;
    return;
  }
  n.stuck = moved < NPC.walkSpeed * dt * 0.3 ? n.stuck + dt : 0;
  if (n.stuck > NPC.stuckTime) {
    n.line = nearestLine(n.x, n.z);
    n.target = pointOnLine(n.line, rng);
    n.stuck = 0;
  }
}

// Cios od gracza. from = gdzie stoi gracz.
export function hitNpc(npc, damage, from, solids) {
  const n = { ...npc, health: npc.health - damage, hurt: NPC.hurtTime };

  // Odrzut: przechodzień odsuwa się od gracza (o ile nie ma tam ściany).
  const dx = n.x - from.x;
  const dz = n.z - from.z;
  const dist = Math.hypot(dx, dz) || 1;
  const pushed = { x: n.x + (dx / dist) * NPC.knockback, y: 0, z: n.z + (dz / dist) * NPC.knockback };
  if (!hitsAny(pushed, solids, NPC.radius)) {
    n.x = pushed.x;
    n.z = pushed.z;
  }

  if (n.health <= 0) {
    n.mode = 'down';
    n.timer = NPC.downTime;
    n.moving = false;
  } else if (n.kind !== 'calm') {
    n.mode = 'chase'; // agresywny i policjant oddają
  } else {
    n.mode = 'flee';
    n.timer = NPC.fleeTime;
  }
  return n;
}

// Huk (np. strzał): spacerujący spokojny przechodzień zaczyna uciekać.
export function scareNpc(npc) {
  if (npc.kind !== 'calm' || (npc.mode !== 'walk' && npc.mode !== 'stand')) return npc;
  return { ...npc, mode: 'flee', timer: NPC.fleeTime };
}

function backToWalk(n, rng) {
  if (n.spot) {
    n.mode = 'stand'; // wraca na swoje miejsce
    return;
  }
  n.mode = 'walk';
  n.line = nearestLine(n.x, n.z);
  n.target = pointOnLine(n.line, rng);
}

// Leży po nokaucie. Po chwili znika i pojawia się gdzie indziej, z dala od gracza.
// Pokonany ochroniarz kasyna już nie wraca: zostaje na ziemi do końca gry.
function lieDown(n, player, dt, rng) {
  if (n.kind === 'guard') return n;
  n.timer -= dt;
  if (n.timer > 0) return n;
  if (n.spot) return createStanding(n.kind, n.spot, rng, n.armed);
  return { ...createNpc(n.kind, rng, player, linesOf(n.line)), armed: n.armed };
}

// Stoi na swoim miejscu, a jeśli go tam nie ma (np. uciekał), to tam wraca.
function stand(n, dt, solids) {
  const away = Math.hypot(n.spot.x - n.x, n.spot.z - n.z);
  n.moving = away > 0.3 && moveToward(n, n.spot.x, n.spot.z, NPC.walkSpeed, dt, solids) > 0;
  if (!n.moving) n.heading = n.spot.heading;
}

// Ucieka od gracza.
function flee(n, player, dt, solids, rng) {
  n.timer -= dt;
  if (n.timer <= 0) {
    backToWalk(n, rng);
    return;
  }
  const dx = n.x - player.x;
  const dz = n.z - player.z;
  const dist = Math.hypot(dx, dz) || 1;
  const away = { x: n.x + (dx / dist) * 10, z: n.z + (dz / dist) * 10 };
  n.moving = moveToward(n, away.x, away.z, NPC.fleeSpeed, dt, solids) > 0;
}

// Czy pięść dosięgnie gracza: między nimi nie może być ściany (na wysokości klatki piersiowej).
function canReach(n, player, solids) {
  const y = (player.y ?? 0) + NPC.chestHeight;
  return hasLineOfSight({ x: n.x, y: NPC.chestHeight, z: n.z }, { x: player.x, y, z: player.z }, solids);
}

// Jeden krok przechodnia. Zwraca nowy stan i ile zdrowia zabrał graczowi.
// alert = gracz jest poszukiwany (policja go goni, niezależnie od odległości).
export function updateNpc(npc, player, dt, solids, rng, alert = false) {
  const n = { ...npc, cooldown: Math.max(0, npc.cooldown - dt), hurt: Math.max(0, npc.hurt - dt) };

  if (n.mode === 'down') return { npc: lieDown(n, player, dt, rng), damage: 0 };
  if (n.mode === 'flee') {
    flee(n, player, dt, solids, rng);
    return { npc: n, damage: 0 };
  }

  const dist = Math.hypot(player.x - n.x, player.z - n.z);

  if (n.kind === 'aggressive') {
    // Sam nie zaczyna: goni dopiero, gdy go uderzymy (hitNpc), i odpuszcza, gdy uciekniemy.
    if (n.mode === 'chase' && dist > NPC.giveUpDistance) backToWalk(n, rng);
  } else if (n.kind === 'police' || n.kind === 'swat') {
    if (alert) n.mode = 'chase';
    else if (n.mode === 'chase') backToWalk(n, rng);
  } else if (n.kind === 'guard') {
    const near = Math.hypot(player.x - n.spot.x, player.z - n.spot.z) < GUARD.range;
    n.mode = alert && near ? 'chase' : 'stand';
  }

  n.aiming = false;
  if (n.mode === 'stand') {
    stand(n, dt, solids);
    return { npc: n, damage: 0 };
  }
  if (n.mode !== 'chase') {
    walk(n, dt, solids, rng);
    return { npc: n, damage: 0 };
  }

  // Uzbrojony policjant strzela, jeśli widzi gracza (zwraca też smugę pocisku: shot).
  if (n.armed) {
    const fire = tryPoliceShot(n, player, dist, solids, rng, n.kind === 'swat' ? SWAT_GUN : POLICE_GUN);
    if (fire) return { npc: n, damage: fire.damage, shot: fire.shot };
  }

  // Gracz piętro wyżej albo niżej (na dachu, w piwnicy): pięścią go nie dosięgnie.
  if (dist > NPC.reach || Math.abs(player.y ?? 0) > NPC.reachHeight || !canReach(n, player, solids)) {
    n.moving = moveToward(n, player.x, player.z, stat(n.kind, 'chaseSpeed'), dt, solids) > 0;
    return { npc: n, damage: 0 };
  }

  // Blisko gracza: odwraca się do niego i uderza, jeśli może.
  n.moving = false;
  n.heading = Math.atan2(-(player.x - n.x), -(player.z - n.z));
  if (n.cooldown > 0) return { npc: n, damage: 0 };
  n.cooldown = NPC.attackCooldown;
  return { npc: n, damage: stat(n.kind, 'damage') };
}
