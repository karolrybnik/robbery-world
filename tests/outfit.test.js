import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_OUTFIT, ROWS, TEXT_MAX, WARDROBE, bareShins, cleanOutfit, closedHelmet, loadOutfit, randomOutfit, saveOutfit, sleeveOf } from '../src/outfit.js';
import { PATTERNS, patternAt } from '../src/patterns.js';

// Udawany schowek przeglądarki (tylko w teście).
const fakeStorage = () => {
  const data = {};
  return () => ({ getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } });
};
const rowOf = (id) => ROWS.find((row) => row.id === id);

test('każda rzecz w szafie ma swoje miejsce w stroju na start i żadna się nie powtarza', () => {
  assert.deepEqual(ROWS.map(({ id }) => id).sort(), Object.keys(DEFAULT_OUTFIT).sort());
  for (const { id, options } of ROWS) if (options) assert.equal(new Set(options.map((o) => o.id)).size, options.length, id);
  assert.deepEqual(cleanOutfit(DEFAULT_OUTFIT), DEFAULT_OUTFIT);
  for (const { view } of WARDROBE) assert.ok(view.y > 0 && view.far > 1);
});

test('zepsuty albo stary zapis nie psuje postaci', () => {
  const broken = { head: 'garnek', helmet: -5, skin: 'zielony', text: 'x'.repeat(TEXT_MAX + 1), cape: 1.5, top: null, shoe: 0x123456, wings: null };
  assert.deepEqual(cleanOutfit(broken), { ...DEFAULT_OUTFIT, shoe: 0x123456 });
  for (const saved of [null, undefined, 5, 'tekst', []]) assert.deepEqual(cleanOutfit(saved), DEFAULT_OUTFIT);
});

test('strój zapisuje się i wczytuje, a bez schowka gra działa dalej', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadOutfit(storage), DEFAULT_OUTFIT);
  const mine = { ...DEFAULT_OUTFIT, head: 'bare', hair: 'afro', cape: 0xdc2626, text: 'RIDER 🔥' };
  saveOutfit(storage, mine);
  assert.deepEqual(loadOutfit(storage), mine);
  const blocked = () => { throw new Error('zablokowane'); };
  const warn = console.warn;
  console.warn = () => {};
  assert.deepEqual(loadOutfit(blocked), DEFAULT_OUTFIT);
  assert.doesNotThrow(() => saveOutfit(blocked, mine));
  console.warn = warn;
});

test('losowany strój jest zawsze poprawny, prawie zawsze inny i nie zmienia napisów', () => {
  const mine = { ...DEFAULT_OUTFIT, text: 'MOJE' };
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const outfit = randomOutfit(mine);
    assert.deepEqual(cleanOutfit(outfit), outfit);
    assert.equal(outfit.text, 'MOJE');
    seen.add(JSON.stringify(outfit));
  }
  assert.ok(seen.size > 295);
});

test('twarz i włosy wybiera się tylko wtedy, gdy je widać', () => {
  for (const { id } of rowOf('head').options) {
    const outfit = { ...DEFAULT_OUTFIT, head: id };
    for (const row of ['eyes', 'hair', 'mask']) assert.equal(rowOf(row).when(outfit), !closedHelmet(outfit), `${id} ${row}`);
  }
  assert.ok(!rowOf('helmet').when({ ...DEFAULT_OUTFIT, head: 'bare' }));
});

test('rękawy i łydki w widoku z oczu pasują do ubrania', () => {
  assert.equal(sleeveOf({ top: 'hoodie' }), 'long');
  assert.equal(sleeveOf({ top: 'tshirt' }), 'short');
  assert.equal(sleeveOf({ top: 'tank' }), 'none');
  assert.ok(bareShins({ bottom: 'shorts' }) && !bareShins({ bottom: 'cargo' }));
});

test('wzory: wynik od 0 do 1, widać oba kolory i nie ma szwu na plecach', () => {
  for (const { id } of PATTERNS) {
    const values = [];
    for (let u = 0.005; u < 1; u += 0.01) for (let v = 0.005; v < 1; v += 0.01) values.push(patternAt(id, u, v));
    assert.ok(values.every((v) => v >= 0 && v <= 1), id);
    if (id !== 'plain') assert.ok(Math.min(...values) < 0.1 && Math.max(...values) > 0.3, id);
    if (['half', 'check', 'carbon', 'lines', 'plaid', 'dots', 'stars'].includes(id)) continue; // tu kolor i tak zmienia się skokiem
    let jumps = 0;
    for (let v = 0.005; v < 1; v += 0.01) jumps += Math.abs(patternAt(id, 0, v) - patternAt(id, 1 - 1e-9, v)) > 0.3 ? 1 : 0;
    assert.ok(jumps <= 2, `${id}: ${jumps}`);
  }
});
