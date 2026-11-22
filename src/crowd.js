// Tłum: wszyscy przechodnie i policjanci razem z ich wyglądem w świecie 3D.
import { NPC, createNpc, createPolice, createStanding, updateNpc, hitNpc, scareNpc } from './npc.js';
import { FORTUNA_LINES } from './sidewalks.js';
import { CASINO_GUESTS, CASINO_GUARDS, FORTUNA_WALKERS } from './fortuna.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { findPunchTarget, findShotTarget } from './combat.js';
import { policeCount, swatCount } from './wanted.js';
import { pickSpawn } from './policeCar.js';
import { hitsAny } from './player.js';
import { POLICE_STATION } from './layout.js';

// Chodnik tuż przed drzwiami komisariatu.
const STATION_DOOR = {
  x: POLICE_STATION.x,
  z: POLICE_STATION.z + POLICE_STATION.facing * (POLICE_STATION.d / 2 + 0.6),
};

function add(crowd, state) {
  crowd.people.push({ state, model: createNpcModel(crowd.scene, state.kind, crowd.rng, state.armed) });
}

// avoid = miejsce startu gracza (agresywni nie pojawią się zbyt blisko).
export function createCrowd(scene, { calm, aggressive, avoid }, rng = Math.random) {
  const crowd = { scene, rng, people: [] };
  for (let i = 0; i < aggressive; i++) add(crowd, createNpc('aggressive', rng, avoid));
  for (let i = 0; i < calm; i++) add(crowd, createNpc('calm', rng));
  // Fortuna: przechodnie na jej chodnikach, gracze w kasynie i uzbrojona ochrona.
  for (let i = 0; i < FORTUNA_WALKERS; i++) add(crowd, createNpc('calm', rng, null, FORTUNA_LINES));
  for (const spot of CASINO_GUESTS) add(crowd, createStanding('calm', spot, rng));
  for (const spot of CASINO_GUARDS) add(crowd, createStanding('guard', spot, rng, true));
  return crowd;
}

// Ruch wszystkich. Zwraca { damage: ile zdrowia zabrali graczowi, shots: smugi strzałów policji }.
export function updateCrowd(crowd, player, dt, solids, alert) {
  let damage = 0;
  const shots = [];
  for (const person of crowd.people) {
    const result = updateNpc(person.state, player, dt, solids, crowd.rng, alert);
    person.state = result.npc;
    damage += result.damage;
    if (result.shot) shots.push(result.shot);
  }
  return { damage, shots };
}

export const OFFICERS_PER_CAR = 2;

// Uzbrojeni policjanci wysiadają z radiowozu: stają w pierwszych wolnych miejscach (bez ściany).
// kind = 'police' albo 'swat' (z czarnej furgonetki). Zwraca, ilu wysiadło.
export function addArmedPolice(crowd, spots, solids, kind = 'police') {
  const free = spots
    .filter((s) => !hitsAny({ x: s.x, y: 0, z: s.z }, solids, NPC.radius))
    .slice(0, OFFICERS_PER_CAR);
  for (const spot of free) add(crowd, createPolice(spot, crowd.rng, true, kind));
  return free.length;
}

const DRAW_DISTANCE = 170; // dalej i tak jest mgła: nie rysujemy i nie animujemy

// dt = czas klatki (animacje postaci), viewer = gdzie jest gracz.
export function drawCrowd(crowd, dt = 0, viewer = null) {
  for (const person of crowd.people) {
    const { state, model } = person;
    model.group.visible = !viewer || Math.hypot(state.x - viewer.x, state.z - viewer.z) < DRAW_DISTANCE;
    if (model.group.visible) updateNpcModel(model, state, dt);
  }
}

// Trafienie przechodnia numer i. Zwraca { kind, knockedOut }.
function hitPerson(crowd, i, damage, from, solids) {
  const person = crowd.people[i];
  person.state = hitNpc(person.state, damage, from, solids);
  return { kind: person.state.kind, knockedOut: person.state.mode === 'down' };
}

// Cios wręcz (pięść albo nóż). Zwraca, kogo trafił ({ kind, knockedOut }) albo null.
export function punchCrowd(crowd, player, yaw, weapon, solids) {
  const states = crowd.people.map((p) => p.state);
  const i = findPunchTarget(states, player, yaw, weapon);
  return i === -1 ? null : hitPerson(crowd, i, weapon.damage, player, solids);
}

// Strzał z oczu (origin) w kierunku dir.
// Zwraca { point: gdzie pocisk się zatrzymał, hit: { kind, knockedOut } albo null }.
export function shootCrowd(crowd, origin, dir, weapon, solids) {
  const states = crowd.people.map((p) => p.state);
  const { index, distance } = findShotTarget(states, origin, dir, weapon.range, solids);
  const point = { x: origin.x + dir.x * distance, y: origin.y + dir.y * distance, z: origin.z + dir.z * distance };
  const hit = index === -1 ? null : hitPerson(crowd, index, weapon.damage, origin, solids);
  return { point, hit };
}

// Ochroniarze kasyna, którzy jeszcze stoją.
export function standingGuards(crowd) {
  return crowd.people.filter((p) => p.state.kind === 'guard' && p.state.mode !== 'down');
}

// Ktoś inny (np. brat w intro) strzela do człowieka: ten od razu leży. from = skąd strzał.
export function knockDown(person, from, solids) {
  person.state = hitNpc(person.state, 999, from, solids);
}

// Ochrona wraca na stanowiska (po intro przychodzi nowa zmiana).
export function resetGuards(crowd) {
  const guards = crowd.people.filter((p) => p.state.kind === 'guard');
  guards.forEach((p, i) => { p.state = createStanding('guard', CASINO_GUARDS[i], crowd.rng, true); });
}

// Huk w miejscu at: spokojni przechodnie w promieniu radius uciekają.
// Zwraca, ilu zwykłych ludzi (nie policji ani ochrony) się przestraszyło.
export function scareCrowd(crowd, at, radius) {
  let scared = 0;
  for (const person of crowd.people) {
    if (Math.hypot(person.state.x - at.x, person.state.z - at.z) > radius) continue;
    person.state = scareNpc(person.state);
    if (person.state.kind === 'calm' && person.state.mode === 'flee') scared++;
  }
  return scared;
}

function police(crowd, kinds = ['police']) {
  return crowd.people.filter((p) => kinds.includes(p.state.kind));
}
const LAW = ['police', 'swat']; // policja razem z antyterrorystami

// Odległość do najbliższego policjanta albo antyterrorysty (Infinity, gdy żadnego nie ma).
export function nearestPolice(crowd, player) {
  return police(crowd, LAW).reduce(
    (best, p) => Math.min(best, Math.hypot(p.state.x - player.x, p.state.z - player.z)),
    Infinity,
  );
}

// Dopasowuje liczbę policjantów do gwiazdek. Bez gwiazdek policja znika.
export function syncPolice(crowd, wantedLevel, player) {
  const want = policeCount(wantedLevel);
  if (want === 0) {
    for (const p of police(crowd, LAW)) crowd.scene.remove(p.model.group);
    crowd.people = crowd.people.filter((p) => !LAW.includes(p.state.kind));
    return;
  }

  // 4 gwiazdki: oddział SWAT przybiega z najbliższej ulicy (niezbyt blisko, żeby nie pojawić się na oczach gracza).
  const squad = pickSpawn([], player);
  for (let have = police(crowd, ['swat']).length; have < swatCount(wantedLevel); have++) {
    add(crowd, createPolice({ x: squad.x + (have % 2) * 1.2, z: squad.z + Math.floor(have / 2) * 1.2 }, crowd.rng, true, 'swat'));
  }

  const nearStation = Math.hypot(player.x - STATION_DOOR.x, player.z - STATION_DOOR.z) < 15;
  for (let have = police(crowd).length; have < want; have++) {
    if (nearStation) {
      // gracz stoi przy komisariacie: posiłki przybiegają z daleka
      add(crowd, { ...createNpc('police', crowd.rng, player), mode: 'chase' });
    } else {
      const spread = ((have % 4) - 1.5) * 1.2; // żeby nie stali jeden w drugim
      add(crowd, createPolice({ x: STATION_DOOR.x + spread, z: STATION_DOOR.z }, crowd.rng));
    }
  }
}
