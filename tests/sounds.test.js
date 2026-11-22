import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
import {
  SOUND_FILES, SOUND_NAMES, HEARING, PANIC_TIME, GUNFIRE_SCREAMS, VOICES_GAP, SCREAM_GAP,
  distanceVolume, nextGap, inCasino, inCity, engineSound, ENGINE,
} from '../src/sounds.js';
import { BIKE } from '../src/bike.js';
import { createSounds } from '../src/soundFlow.js';
import { CASINO } from '../src/fortuna.js';

const file = (name) => new URL(`../assets/sounds/${name}`, import.meta.url);

// Udawany odtwarzacz (tylko w testach): zapisuje, co miało zagrać.
function fakeAudio() {
  const played = [];
  const loops = {};
  const rates = {};
  return {
    played,
    loops,
    rates,
    muted: false,
    play(name, volume, rate) { played.push({ name, volume, rate }); },
    loop(name) { return { setVolume: (v) => { loops[name] = v; }, setRate: (r) => { rates[name] = r; } }; },
    setMuted(m) { this.muted = m; },
  };
}
const CITY = { x: 0, z: 0 };
const AT_CASINO = { x: CASINO.x, z: CASINO.z };
const DESERT = { x: 250, z: 0 }; // za granicą, daleko od kasyna
const BEHIND_CASINO = { x: CASINO.x, z: CASINO.z - CASINO.d / 2 - 3 }; // za tylną ścianą (tu stoi motor w intrze)
const screamsOf = (audio) => audio.played.filter((p) => p.name.startsWith('scream')).length;

// --- pliki ---

test('każdy dźwięk ma swój plik w assets/sounds i jest na liście źródeł (CC0)', () => {
  const credits = readFileSync(file('CREDITS.txt'), 'utf8');
  assert.match(credits, /CC0/);
  for (const name of SOUND_NAMES) {
    const f = SOUND_FILES[name];
    assert.ok(existsSync(file(f)), `brak pliku ${f}`);
    assert.ok(statSync(file(f)).size > 10_000, `${f} jest podejrzanie mały`);
    assert.ok(credits.includes(f), `${f} nie ma w CREDITS.txt`);
  }
  assert.ok(Object.values(SOUND_FILES).every((f) => statSync(file(f)).size < 3_000_000), 'pliki nie są za duże');
});

// --- liczby ---

test('im dalej, tym ciszej, a za daleko nie słychać wcale', () => {
  assert.equal(distanceVolume(0), 1);
  assert.ok(distanceVolume(10) > distanceVolume(50));
  assert.equal(distanceVolume(HEARING), 0);
  assert.equal(distanceVolume(HEARING * 2), 0);
});

test('przerwy między dźwiękami są losowe, ale zawsze w swoim zakresie', () => {
  assert.equal(nextGap(VOICES_GAP, () => 0), VOICES_GAP.min);
  assert.equal(nextGap(VOICES_GAP, () => 1), VOICES_GAP.max);
  assert.ok(SCREAM_GAP.max < VOICES_GAP.min, 'w kasynie krzyczą częściej niż słychać głosy na ulicy');
});

test('w środku kasyna to w kasynie, a tuż za jego ścianą już nie', () => {
  assert.ok(inCasino(AT_CASINO));
  assert.ok(!inCasino(BEHIND_CASINO) && !inCasino(CITY));
  assert.ok(inCity(CITY) && !inCity(AT_CASINO) && !inCity(DESERT));
});

// --- w czasie gry ---

test('nasz strzał jest głośny, a z tłumikiem cichy', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.shot();
  sounds.shot(0.25);
  assert.deepEqual(audio.played.map((p) => p.name), ['pistol', 'pistol']);
  assert.ok(audio.played[1].volume < audio.played[0].volume / 2);
});

test('strzał policjanta: blisko głośno, daleko ciszej, bardzo daleko wcale', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.shotAt({ x: 5, z: 0 }, CITY);
  sounds.shotAt({ x: 60, z: 0 }, CITY);
  sounds.shotAt({ x: HEARING + 1, z: 0 }, CITY);
  assert.equal(audio.played.length, 2);
  assert.ok(audio.played[0].volume > audio.played[1].volume);
});

test('w tle cały czas są ptaki i wiatr, a w pauzie wszystko cichnie', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.update(0.1, true, CITY);
  assert.ok(audio.loops.birdsWind > 0);
  assert.equal(audio.muted, false);
  sounds.update(0.1, false, CITY);
  assert.equal(audio.muted, true);
});

test('w mieście co jakiś czas słychać głosy ludzi, na pustkowiu nie', () => {
  const run = (where) => {
    const audio = fakeAudio();
    const sounds = createSounds(audio, () => 0.5);
    for (let t = 0; t < VOICES_GAP.max * 3; t += 0.1) sounds.update(0.1, true, where);
    return audio.played.filter((p) => p.name === 'voices').length;
  };
  assert.ok(run(CITY) >= 2);
  assert.equal(run(DESERT), 0);
});

test('przy napadzie na kasyno w tle krzyczą ludzie, a po chwili cichną', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.update(0.1, true, AT_CASINO);
  assert.equal(audio.loops.crowdPanic, 0, 'bez napadu cisza');
  sounds.panic();
  for (let t = 0; t < 10; t += 0.1) sounds.update(0.1, true, AT_CASINO);
  assert.ok(audio.loops.crowdPanic > 0, 'wrzask tłumu');
  assert.ok(screamsOf(audio) >= 3, `pojedyncze krzyki (${screamsOf(audio)})`);
  for (let t = 0; t < PANIC_TIME; t += 0.1) sounds.update(0.1, true, AT_CASINO);
  assert.equal(audio.loops.crowdPanic, 0, 'po alarmie cichnie');
});

test('krzyki z napadu słychać tylko w kasynie: w ucieczce za kasynem i w mieście jest cisza', () => {
  for (const where of [BEHIND_CASINO, DESERT, CITY]) {
    const audio = fakeAudio();
    const sounds = createSounds(audio, () => 0.5);
    sounds.panic();
    for (let t = 0; t < 10; t += 0.1) sounds.update(0.1, true, where);
    assert.equal(audio.loops.crowdPanic, 0);
    assert.equal(screamsOf(audio), 0);
  }
});

test('wybiegamy z kasyna w czasie napadu: krzyki od razu cichną', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.panic();
  for (let t = 0; t < 5; t += 0.1) sounds.update(0.1, true, AT_CASINO);
  assert.ok(audio.loops.crowdPanic > 0);
  const before = screamsOf(audio);
  for (let t = 0; t < 10; t += 0.1) sounds.update(0.1, true, BEHIND_CASINO);
  assert.equal(audio.loops.crowdPanic, 0);
  assert.equal(screamsOf(audio), before, 'na zewnątrz już nikt nie krzyczy');
});

test('strzał na ulicy, który przestraszył ludzi: przez chwilę krzyczą, potem cisza', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.gunfireScreams();
  sounds.update(0.2, true, CITY);
  assert.equal(screamsOf(audio), 1, 'pierwszy krzyk zaraz po strzale');
  for (let t = 0; t < GUNFIRE_SCREAMS; t += 0.1) sounds.update(0.1, true, CITY);
  const after = screamsOf(audio);
  assert.ok(after >= 2);
  for (let t = 0; t < 10; t += 0.1) sounds.update(0.1, true, CITY);
  assert.equal(screamsOf(audio), after, 'po chwili cisza');
  assert.equal(audio.loops.crowdPanic, 0, 'na ulicy bez wrzasku tłumu z kasyna');
});

test('bez strzałów i bez napadu nikt nie krzyczy', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  for (let t = 0; t < 30; t += 0.1) sounds.update(0.1, true, CITY);
  assert.equal(screamsOf(audio), 0);
});

// --- motor ---

test('silnik: na postoju cicho i nisko, przy pełnej prędkości głośno i wysoko', () => {
  const idle = engineSound(0);
  const full = engineSound(BIKE.maxSpeed);
  assert.deepEqual(idle, { volume: ENGINE.idleVolume, rate: ENGINE.idleRate });
  assert.deepEqual(full, { volume: ENGINE.fullVolume, rate: ENGINE.fullRate });
  const half = engineSound(BIKE.maxSpeed / 2);
  assert.ok(half.volume > idle.volume && half.volume < full.volume && half.rate > idle.rate && half.rate < full.rate);
  assert.deepEqual(engineSound(-3), engineSound(3), 'do tyłu tak samo jak do przodu');
  assert.deepEqual(engineSound(BIKE.maxSpeed * 3), full, 'nie wyżej niż na pełnym gazie');
  assert.equal(engineSound(null).volume, 0, 'bez motoru cisza');
});

test('silnik słychać tylko, kiedy jedziemy motorem', () => {
  const audio = fakeAudio();
  const sounds = createSounds(audio, () => 0.5);
  sounds.update(0.1, true, CITY, null);
  assert.equal(audio.loops.engine, 0);
  sounds.update(0.1, true, CITY, 0);
  assert.equal(audio.loops.engine, ENGINE.idleVolume, 'wsiedliśmy: silnik pracuje na wolnych obrotach');
  sounds.update(0.1, true, CITY, BIKE.maxSpeed);
  assert.equal(audio.rates.engine, ENGINE.fullRate);
  sounds.update(0.1, true, CITY);
  assert.equal(audio.loops.engine, 0, 'zsiedliśmy: cisza');
});
