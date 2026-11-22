// Dźwięki gry: jakie pliki, jak głośno i kiedy grać. Same liczby (bez przeglądarki), łatwo to testować.
// Pliki są w assets/sounds (licencja CC0, źródła w assets/sounds/CREDITS.txt).
import { CITY_HALF } from './layout.js';
import { CASINO } from './fortuna.js';
import { BIKE } from './bike.js';

export const SOUND_FILES = {
  pistol: 'pistol.wav', // strzał
  birdsWind: 'birds_wind.ogg', // ptaki i wiatr (gra w kółko)
  voices: 'voices.wav', // głosy ludzi na ulicy (co jakiś czas)
  crowdPanic: 'crowd_panic.ogg', // wrzask tłumu w kasynie (gra w kółko w czasie napadu)
  screams: 'screams.ogg', // krzyki kobiety
  scream: 'scream.ogg', // jeden krzyk
  engine: 'engine.wav', // silnik motoru (gra w kółko, wyżej przy większej prędkości)
};
export const SOUND_NAMES = Object.keys(SOUND_FILES);

export const VOLUME = { shot: 0.7, ambience: 0.35, voices: 0.25, panic: 0.5, scream: 0.55 };
export const HEARING = 120; // strzałów dalej niż tyle metrów już nie słychać
export const PANIC_TIME = 40; // tyle sekund po alarmie w kasynie ludzie krzyczą (słychać tylko w środku)
export const GUNFIRE_SCREAMS = 4; // tyle sekund krzyczą ludzie na ulicy po strzale
export const VOICES_GAP = { min: 12, max: 35 }; // co ile sekund słychać głosy na ulicy
export const SCREAM_GAP = { min: 1.2, max: 3.5 }; // co ile sekund ktoś krzyczy w kasynie

// Głośność dźwięku z odległości distance: 1 tuż obok, 0 od max metrów. Ciszej szybciej niż liniowo.
export function distanceVolume(distance, max = HEARING) {
  const k = Math.max(0, 1 - distance / max);
  return k * k;
}

// Silnik motoru: na wolnych obrotach cicho i nisko, im szybciej, tym głośniej i wyżej.
// speed = prędkość motoru (m/s, do tyłu też), null = nikt nie jedzie. Zwraca { volume, rate }.
export const ENGINE = { idleVolume: 0.15, fullVolume: 0.45, idleRate: 0.7, fullRate: 1.9 };
export function engineSound(speed) {
  if (speed === null || speed === undefined) return { volume: 0, rate: ENGINE.idleRate };
  const k = Math.min(1, Math.abs(speed) / BIKE.maxSpeed);
  const mix = (idle, full) => idle * (1 - k) + full * k; // od wolnych obrotów do pełnego gazu
  return { volume: mix(ENGINE.idleVolume, ENGINE.fullVolume), rate: mix(ENGINE.idleRate, ENGINE.fullRate) };
}

// Losowa przerwa z zakresu { min, max }.
export function nextGap(gap, rng = Math.random) {
  return gap.min + rng() * (gap.max - gap.min);
}

// Czy gracz jest w środku kasyna (tylko tam słychać krzyki z napadu).
export function inCasino(player) {
  return Math.abs(player.x - CASINO.x) < CASINO.w / 2 && Math.abs(player.z - CASINO.z) < CASINO.d / 2;
}

// Głosy ludzi słychać tylko w naszym mieście (za murem jest pustkowie, w Fortunie mało kto chodzi).
export function inCity(player) {
  return Math.abs(player.x) < CITY_HALF && Math.abs(player.z) < CITY_HALF;
}
