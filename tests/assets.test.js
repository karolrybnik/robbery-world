import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { TILE, TEXTURE_NAMES, textureFile, tileRepeat } from '../src/surfaces.js';
import { BUS } from '../src/buses.js';
import { LOOKS, ALL_LOOKS, lookFor, motionOf, MODEL_HEIGHT, PERSON_HEIGHT, RESCUERS, STREET_PEOPLE, streetPace } from '../src/characterLooks.js';
import { UNITS } from '../src/rescue.js';

const file = (path) => new URL(`../${path}`, import.meta.url);

test('każda tekstura ma swój obrazek w assets/textures', () => {
  for (const name of TEXTURE_NAMES) {
    const path = file(`assets/textures/${textureFile(name)}`);
    assert.ok(existsSync(path), `brak ${name}`);
    assert.ok(statSync(path).size > 10_000, `${name} jest podejrzanie mały`);
  }
});

test('tekstura powtarza się co swoją liczbę metrów, ale zawsze co najmniej raz', () => {
  assert.deepEqual(tileRepeat('sidewalk', TILE.sidewalk * 10, TILE.sidewalk * 2), [10, 2]);
  assert.deepEqual(tileRepeat('grass', 0.5, 0.5), [1, 1]);
});

test('każda postać ma swój model 3D ze szkieletem', () => {
  for (const look of ALL_LOOKS) {
    const path = file(`assets/people/${look}.fbx`);
    assert.ok(existsSync(path), `brak postaci ${look}`);
    assert.ok(statSync(path).size > 100_000, `${look}.fbx jest podejrzanie mały`);
  }
});

test('policjant, chuligani, ochroniarze, brat z intro, Lucia, Franklin i zwykli ludzie wyglądają inaczej', () => {
  const kinds = Object.keys(LOOKS);
  assert.deepEqual(kinds.sort(), ['aggressive', 'brother', 'calm', 'franklin', 'guard', 'lucia', 'police']);
  for (const a of kinds) {
    for (const b of kinds) if (a !== b) assert.ok(LOOKS[a].every((look) => !LOOKS[b].includes(look)), `${a} i ${b}`);
  }
  assert.ok(LOOKS.calm.length >= 5, 'przechodnie mają być różni');
});

test('wybór postaci zależy od losowania i zawsze pasuje do rodzaju', () => {
  assert.equal(lookFor('police', () => 0.99), LOOKS.police.at(-1));
  assert.equal(lookFor('calm', () => 0), LOOKS.calm[0]);
  assert.equal(lookFor('calm', () => 0.999), LOOKS.calm.at(-1));
  assert.ok(LOOKS.aggressive.includes(lookFor('aggressive', Math.random)));
  assert.ok(PERSON_HEIGHT / MODEL_HEIGHT < 0.01, 'postacie z paczki są w centymetrach');
});

test('postać pokazuje właściwy ruch: celowanie, cios, chód albo stanie', () => {
  const cooldown = 1;
  const base = { mode: 'walk', moving: false, aiming: false, cooldown: 0 };
  assert.equal(motionOf(base, cooldown), 'idle');
  assert.equal(motionOf({ ...base, pose: 'sit' }, cooldown), 'sit');
  assert.equal(motionOf({ ...base, pose: 'sit', moving: true }, cooldown), 'walk');
  assert.equal(motionOf({ ...base, moving: true }, cooldown), 'walk');
  assert.equal(motionOf({ ...base, moving: true, cooldown: 0.9 }, cooldown), 'punch');
  assert.equal(motionOf({ ...base, moving: true, aiming: true }, cooldown), 'shoot');
  assert.equal(motionOf({ ...base, mode: 'down', moving: true }, cooldown), 'idle');
});

const CLIPS = ['Idle', 'Phone', 'Sit', 'Talk', 'Walk'];
// Opis pliku GLB (sam JSON, bez siatek).
const gltf = (path) => {
  const data = readFileSync(file(path));
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
};

test('każdy przechodzień z Blendera ma plik z chodem, staniem i prędkością kroku', () => {
  for (const { name, pace } of STREET_PEOPLE) {
    const { animations, nodes, materials } = gltf(`assets/people/rybnik/${name}.glb`);
    const saddle = nodes.some((n) => n.extras?.saddle); // rowerzyści umieją też pedałować
    assert.deepEqual(animations.map((a) => a.name).sort(), (saddle ? [...CLIPS, 'Bike'] : CLIPS).sort(), name);
    const speed = nodes.find((n) => n.extras?.speed)?.extras.speed;
    assert.ok(speed > 0.7 && speed < 1.5, `${name}: ${speed} m/s`);
    // Kroki nie mogą być ani ślamazarne, ani śmiesznie szybkie przy tempie z gry (1,1-1,7 m/s razy pace).
    assert.ok((1.4 * pace) / speed > 0.8 && (1.4 * pace) / speed < 1.25, name);
    assert.equal(nodes.filter((n) => n.skin !== undefined).length, 2, `${name}: wersja bliska i daleka`);
    assert.equal(materials.length, 1, name);
  }
  assert.equal(streetPace(STREET_PEOPLE.length), STREET_PEOPLE[0].pace);
});

test('autobus ma drzwi, koła i prostszą wersję z daleka, a drzwi są tam, gdzie czekają ludzie', () => {
  const { nodes } = gltf('assets/cars/rybnik.glb');
  const named = (name) => nodes.find((n) => n.name === name);
  for (const name of ['bus-far', 'bus-door', 'wheel-bus']) assert.ok(named(name), name);
  const { length, axles, doors, sill } = named('bus').extras;
  assert.equal(length, 2 * BUS.halfLength);
  assert.ok(Math.abs((axles[0] - axles[1]) / 2 - BUS.axle) < 0.01, 'rozstaw osi');
  BUS.doors.forEach((middle, k) => assert.ok(Math.abs((doors[2 * k] + doors[2 * k + 1]) / 2 - middle) < 0.01, `drzwi ${k}`));
  assert.ok(sill > 0.3 && sill < 0.4, 'niska podłoga');
});

test('gracz ma szkielet, twarz i podane miejsce chwytu', () => {
  const { nodes, skins } = gltf('assets/people/rider/rider.glb');
  assert.equal(skins[0].joints.length, 23);
  for (const name of ['face', 'hands', 'grip', 'across']) assert.ok(nodes.some((n) => n.name === name), name);
});

test('straż i karetka: wozy, nosze, hełm i załoga z ruchami do pracy', () => {
  const { nodes } = gltf('assets/cars/rescue.glb');
  const named = (name) => nodes.find((n) => n.name === name);
  for (const [type, { body }] of Object.entries(UNITS)) {
    const { length, axles, wheel, lamps } = named(type).extras;
    assert.ok(Math.abs(length / 2 - body.halfLength) < 0.05, `${type}: długość`);
    assert.ok(Math.abs((axles[0] - axles[1]) / 2 - body.axle) < 0.01, `${type}: rozstaw osi`);
    assert.ok(named(`${type}-far`) && named(wheel), type);
    assert.equal(lamps.length, 12, 'cztery niebieskie światła');
  }
  assert.ok(named('stretcher') && named('helmet'));
  const others = new Set(gltf('assets/cars/rybnik.glb').nodes.map((n) => n.name));
  assert.ok(nodes.every((n) => !others.has(n.name)), 'oba pliki trafiają do jednego zbioru, więc nazwy są różne');
  for (const name of RESCUERS) {
    const clips = gltf(`assets/people/rybnik/${name}.glb`).animations.map((a) => a.name);
    for (const clip of ['Idle', 'Walk', 'Hose', 'Kneel', 'Carry']) assert.ok(clips.includes(clip), `${name}: ${clip}`);
    assert.ok(!STREET_PEOPLE.some((p) => p.name === name), 'załoga nie spaceruje po mieście');
  }
});
