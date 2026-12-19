import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCOOTERS } from '../src/scooterTypes.js';
import { BRAKES, CRACKLE, SCOOTER_SOUNDS, scooterSound } from '../src/scooterSounds.js';

const models = Object.keys(SCOOTERS);

test('każda hulajnoga ma swój dźwięk, znany sterownik i hamulec', () => {
  assert.deepEqual(Object.keys(SCOOTER_SOUNDS).sort(), [...models].sort());
  for (const s of Object.values(SCOOTER_SOUNDS)) {
    assert.ok(['square', 'sine'].includes(s.controller) && s.kw > 0 && BRAKES[s.brake]);
  }
});

test('żadne dwie hulajnogi nie brzmią tak samo: ani na gazie, ani przy hamowaniu', () => {
  for (const keys of [{ gas: true }, { brake: true }]) {
    const all = models.map((m) => {
      const { square, hum, whine } = scooterSound(m, { speed: 6, ...keys });
      return `${square}|${hum.freq.toFixed(0)}|${whine.volume.toFixed(3)}`;
    });
    assert.equal(new Set(all).size, models.length);
  }
});

test('im szybciej, tym wyżej wyje, a na postoju cisza', () => {
  for (const m of models) {
    const [slow, fast] = [3, 6].map((speed) => scooterSound(m, { speed, gas: true }));
    assert.ok(fast.hum.freq > slow.hum.freq && fast.whine.freq > slow.whine.freq && fast.roll.volume > slow.roll.volume, m);
    const still = scooterSound(m, { speed: 0, gas: true, brake: true });
    assert.ok(['hum', 'whine', 'roll', 'rub', 'squeal'].every((p) => still[p].volume === 0), `${m}: na postoju cisza`);
  }
});

test('hamulce słychać tylko przy hamowaniu, a nie przy gazie ani cofaniu', () => {
  assert.equal(scooterSound('thunder3', { speed: 10, gas: true }).rub.volume, 0);
  assert.equal(scooterSound('thunder3', { speed: -1, brake: true }).rub.volume, 0);
  assert.ok(scooterSound('thunder3', { speed: 10, brake: true }).rub.volume > 0);
});

test('każdy rodzaj hamulca brzmi inaczej', () => {
  const at = (model, speed) => scooterSound(model, { speed, brake: true });
  assert.ok(at('vsett8', 8).rub.freq < at('t10', 8).rub.freq / 3, 'bęben jest niski i głuchy');
  assert.ok(at('g4', 1.5).squeal.volume > at('t10', 1.5).squeal.volume, 'tarcza na linkę piszczy mocniej');
  assert.equal(at('g4', 10).squeal.volume, 0, 'pisk dopiero przy zatrzymywaniu');
  assert.equal(at('unagi', 8).rub.volume, 0, 'hamulec elektryczny nie trze');
  assert.ok(at('unagi', 8).whine.volume > scooterSound('unagi', { speed: 8, gas: true }).whine.volume, 'za to silnik wyje');
});

test('cichy sterownik wyje ciszej niż głośny, a głośności są bezpieczne dla uszu', () => {
  assert.ok(scooterSound('wolfgtr', { speed: 15, gas: true }).whine.volume < scooterSound('xlimited', { speed: 15, gas: true }).whine.volume / 2);
  for (const m of models) {
    for (const speed of [1, 5, 20, SCOOTERS[m].top / 3.6]) {
      for (const keys of [{ gas: true }, { brake: true }]) {
        const s = scooterSound(m, { speed, ...keys });
        assert.ok(['hum', 'whine', 'roll', 'rub', 'squeal'].reduce((sum, p) => sum + s[p].volume, 0) < 0.8, m);
        assert.ok(s.whine.freq <= 5200);
      }
    }
  }
});

test('po puszczeniu gazu strzelają wszystkie Dualtrony i tylko one', () => {
  for (const m of models) {
    const shots = scooterSound(m, { speed: 5, offTime: 0.1 }).crackle.volume;
    assert.equal(shots > 0, SCOOTERS[m].brand === 'DUALTRON', m);
  }
  assert.ok(CRACKLE.thunder3 > CRACKLE.togo, 'duży strzela głośniej niż mały');
});

test('strzały są najgłośniejsze zaraz po puszczeniu gazu, a z gazem ich nie ma', () => {
  const shots = (state) => scooterSound('thunder3', { speed: 10, ...state }).crackle.volume;
  assert.ok(shots({ offTime: 0.1 }) > shots({ offTime: 1.5 }) * 2);
  assert.equal(shots({ gas: true, offTime: 0 }), 0);
  assert.equal(shots({}), 0, 'bez wcześniejszego gazu cisza');
  assert.equal(shots({ speed: 0, offTime: 0.1 }), 0, 'na postoju cisza');
  assert.ok(shots({ speed: 2, offTime: 0.1 }) < shots({ offTime: 0.1 }), 'przy małej prędkości słabiej');
  assert.ok(shots({ brake: true, offTime: 0.1 }) > 0, 'strzela też, gdy od razu hamujemy');
});
