import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { TILE, TEXTURE_NAMES, textureFile, tileRepeat } from '../src/surfaces.js';
import { LOOKS, ALL_LOOKS, lookFor, motionOf, MODEL_HEIGHT, PERSON_HEIGHT } from '../src/characterLooks.js';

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
  assert.equal(motionOf({ ...base, moving: true }, cooldown), 'walk');
  assert.equal(motionOf({ ...base, moving: true, cooldown: 0.9 }, cooldown), 'punch');
  assert.equal(motionOf({ ...base, moving: true, aiming: true }, cooldown), 'shoot');
  assert.equal(motionOf({ ...base, mode: 'down', moving: true }, cooldown), 'idle');
});
