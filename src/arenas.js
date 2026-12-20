// Osobne miejsca za miastem (Shift + J i Shift + K): napis, start, wygląd i bariery.
import { START, trackWalls } from './track.js';
import { buildTrack } from './trackModel.js';
import { RAMP_START, rampWalls } from './ramp.js';
import { buildRamp } from './rampModel.js';

export const ARENAS = {
  track: { label: '🏁 TOR · Shift + J = wyjście', start: START, build: buildTrack, makeWalls: trackWalls },
  ramp: { label: '🛹 MEGA RAMPA · Shift + K = wyjście', start: RAMP_START, build: buildRamp, makeWalls: rampWalls },
};
