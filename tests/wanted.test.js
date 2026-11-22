import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WANTED, createWanted, crimeStars, addCrime, updateWanted, policeCount } from '../src/wanted.js';

test('na początku nikt Cię nie szuka', () => {
  assert.equal(createWanted().level, 0);
  assert.equal(policeCount(0), 0);
});

test('uderzenie spokojnego przechodnia daje 1 gwiazdkę, a nokaut kolejną', () => {
  assert.equal(crimeStars(0, 'calm', false), 1);
  assert.equal(crimeStars(1, 'calm', false), 1); // kolejne ciosy nie dodają
  assert.equal(crimeStars(1, 'calm', true), 2);
});

test('uderzenie policjanta daje co najmniej 2 gwiazdki', () => {
  assert.equal(crimeStars(0, 'police', false), 2);
  assert.equal(crimeStars(2, 'police', true), 3);
});

test('bicie agresywnych jest bez kary (samoobrona)', () => {
  assert.equal(crimeStars(0, 'aggressive', false), 0);
  assert.equal(crimeStars(0, 'aggressive', true), 0);
});

test('gwiazdek jest najwyżej 3', () => {
  assert.equal(crimeStars(WANTED.max, 'police', true), WANTED.max);
});

test('więcej gwiazdek to więcej policjantów', () => {
  assert.ok(policeCount(2) > policeCount(1));
  assert.ok(policeCount(3) > policeCount(2));
});

test('nowe przestępstwo resetuje czas ucieczki', () => {
  const almostFree = { level: 1, escapeTimer: 1 };
  assert.equal(addCrime(almostFree, 'calm', true).escapeTimer, WANTED.escapeTime);
});

test('policja blisko: czas ucieczki się nie kończy', () => {
  let w = addCrime(createWanted(), 'calm', false);
  for (let t = 0; t < 30; t += 0.1) w = updateWanted(w, 5, 0.1);
  assert.equal(w.level, 1);
});

test('daleko od policji przez 10 sekund: gwiazdki znikają', () => {
  let w = addCrime(createWanted(), 'police', false);
  for (let t = 0; t < WANTED.escapeTime - 1; t += 0.1) w = updateWanted(w, 100, 0.1);
  assert.equal(w.level, 2, 'jeszcze za wcześnie');
  for (let t = 0; t < 2; t += 0.1) w = updateWanted(w, 100, 0.1);
  assert.equal(w.level, 0);
});

test('powrót w pobliże policji zaczyna odliczanie od nowa', () => {
  let w = addCrime(createWanted(), 'calm', false);
  for (let t = 0; t < 8; t += 0.1) w = updateWanted(w, 100, 0.1);
  w = updateWanted(w, 10, 0.1);
  assert.equal(w.escapeTimer, WANTED.escapeTime);
});
