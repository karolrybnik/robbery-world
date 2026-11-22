import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  LOADING_SLIDES, SLIDE_TIME, MIN_LOADING_TIME, slideAt, loadingPercent, canStart,
} from '../src/loading.js';

test('każde zdjęcie ekranu wczytywania jest w assets/loading i ma podpis', () => {
  assert.ok(LOADING_SLIDES.length >= 3);
  for (const s of LOADING_SLIDES) {
    const file = `assets/loading/${s.image}.jpg`;
    assert.ok(existsSync(file), `brak ${file}`);
    assert.ok(statSync(file).size > 10_000, `${file} jest podejrzanie mały`);
    assert.ok(s.text.length > 10);
  }
  assert.equal(new Set(LOADING_SLIDES.map((s) => s.image)).size, LOADING_SLIDES.length, 'zdjęcia się nie powtarzają');
});

test('zdjęcia zmieniają się co kilka sekund i wracają do pierwszego', () => {
  assert.equal(slideAt(0, 4), 0);
  assert.equal(slideAt(SLIDE_TIME - 0.01, 4), 0);
  assert.equal(slideAt(SLIDE_TIME, 4), 1);
  assert.equal(slideAt(SLIDE_TIME * 4, 4), 0, 'po ostatnim znowu pierwsze');
  assert.equal(slideAt(-1, 4), 0);
});

test('pasek dochodzi do 100% dopiero, gdy świat jest gotowy', () => {
  assert.equal(loadingPercent(0, 20, false), 0);
  assert.equal(loadingPercent(10, 20, false), 50);
  assert.equal(loadingPercent(20, 20, false), 99, 'pliki są, ale świat jeszcze się buduje');
  assert.equal(loadingPercent(25, 20, false), 99);
  assert.equal(loadingPercent(5, 20, true), 100);
  assert.equal(loadingPercent(0, 0, false), 99);
});

test('zaczynamy dopiero, gdy wszystko gotowe i ekran był widać chwilę', () => {
  assert.equal(canStart(false, 100), false);
  assert.equal(canStart(true, MIN_LOADING_TIME - 0.1), false);
  assert.equal(canStart(true, MIN_LOADING_TIME), true);
});

test('w index.html są wszystkie części ekranu wczytywania', () => {
  const html = readFileSync('index.html', 'utf8');
  for (const part of ['id="loading"', 'loading-image', 'loading-caption', 'loading-bar', 'loading-status']) {
    assert.ok(html.includes(part), `brak ${part}`);
  }
});
