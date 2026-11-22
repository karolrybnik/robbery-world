import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isUnlocked, missionStatus, MISSION_IDS as IDS } from '../src/missionOrder.js';

test('na początku otwarta jest tylko Misja 1', () => {
  const none = new Set();
  assert.equal(isUnlocked(IDS, none, 'lucia'), true);
  assert.equal(isUnlocked(IDS, none, 'kantor'), false);
  assert.equal(missionStatus(IDS, none, 'kantor', false), 'locked');
  assert.equal(missionStatus(IDS, none, 'lucia', false), 'off');
});

test('po ukończeniu Misji 1 otwiera się Misja 2', () => {
  const done = new Set(['lucia']);
  assert.equal(missionStatus(IDS, done, 'lucia', false), 'done');
  assert.equal(missionStatus(IDS, done, 'kantor', false), 'off');
});

test('powtarzanie Misji 1 nie zamyka z powrotem Misji 2', () => {
  const done = new Set(['lucia']);
  assert.equal(missionStatus(IDS, done, 'lucia', true), 'playing');
  assert.equal(isUnlocked(IDS, done, 'kantor'), true);
});

test('misje idą w kolejności: Lucia, kantor, broń dla Lucii (tak samo na kartach w oknie mapy)', () => {
  assert.deepEqual(IDS, ['lucia', 'kantor', 'weapon']);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.deepEqual([...html.matchAll(/data-mission="([^"]+)"/g)].map((m) => m[1]), IDS);
});
