// Dźwięki ulicy w Escooter Life: ptaki, szum aut, deszcz i czasem głosy przechodniów. Głośności liczą się z tego, co dzieje się dookoła.
import { VOICES_GAP, distanceVolume, nextGap } from './sounds.js';

const HEAR_CAR = 55; // metry
const HEAR_PEOPLE = 18;
const BIRDS = [0.3, 0.2, 0.05]; // dzień, zachód, noc
const RAIN = [0, 0.32, 0, 0.45]; // według pogody z powers.js: nic, deszcz, śnieg, burza

// state = panel świata (powers.js), life = ruch na ulicy, inside = nie jesteśmy na dworze. Zwraca głośności 0..1.
export function streetVolumes({ sky, weather, freeze }, life, player, inside = false) {
  if (inside) return { birds: 0, rain: 0, traffic: 0 };
  const traffic = life.cars.reduce((sum, car) => sum + distanceVolume(Math.hypot(car.x - player.x, car.z - player.z), HEAR_CAR) * Math.min(1, car.speed / 11), 0);
  return { birds: BIRDS[sky] * (RAIN[weather] ? 0.15 : weather ? 0.5 : 1), rain: RAIN[weather], traffic: freeze ? 0 : Math.min(0.5, traffic * 0.42) };
}

export const someoneNear = (life, player) => life.walkers.some((w) => !w.down && Math.hypot(w.x - player.x, w.z - player.z) < HEAR_PEOPLE);

export function createStreetSounds(audio, rng = Math.random) {
  const birds = audio.loop('birdsWind');
  const rain = audio.noise('highpass', 1700);
  const drops = audio.noise('bandpass', 620); // niższy szum: woda na asfalcie i dachach
  const traffic = audio.noise('lowpass', 480);
  let voicesIn = nextGap(VOICES_GAP, rng);
  return {
    update(state, life, player, dt, inside) {
      const now = streetVolumes(state, life, player, inside);
      birds.setVolume(now.birds);
      rain.setVolume(now.rain * 0.3);
      drops.setVolume(now.rain * 0.5);
      traffic.setVolume(now.traffic);
      voicesIn -= dt;
      if (voicesIn > 0) return;
      if (!inside && someoneNear(life, player)) audio.play('voices', 0.18, 0.9 + rng() * 0.2);
      voicesIn = nextGap(VOICES_GAP, rng);
    },
  };
}
