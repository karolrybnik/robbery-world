// Wspólne dla nieba, szyb, ulic i trawnika: która jest pora dnia i czy pada. Ustawia to pogoda (weather.js),
// a shadery dostają te same obiekty jako uniformy, więc zmiana jest od razu widoczna wszędzie.
import * as THREE from 'three';
import { DAYTIMES, soak } from './daytime.js';

export const atmosphere = {
  sunDir: { value: new THREE.Vector3(...DAYTIMES[0].sun).normalize() },
  glow: { value: new THREE.Color(1, 1, 1) },
  dusk: { value: 0 },
  night: { value: 0 },
  lit: { value: 0 }, // jaka część okien świeci
  lamps: { value: 0 }, // latarnie i reflektory aut
  wet: { value: 0 }, // mokre ulice: 0 sucho, 1 kałuże
  raining: { value: 0 }, // właśnie pada (kręgi na kałużach)
  overcast: { value: 0 }, // 1 = całe niebo w chmurach
  time: { value: 0 }, // sekundy, do fal na wodzie
};

// plain = niebo pokolorowane przez kogoś innego (dyskoteka, bóg, błyskawica): wtedy zostaje dzienny rysunek chmur.
export function setDaytime(daytime, plain = false) {
  atmosphere.sunDir.value.set(...daytime.sun).normalize();
  atmosphere.glow.value.setRGB(...daytime.glow).multiplyScalar(1 - 0.3 * atmosphere.overcast.value);
  atmosphere.lit.value = daytime.lit;
  atmosphere.lamps.value = daytime.lamps;
  atmosphere.dusk.value = plain ? 0 : daytime.dusk;
  atmosphere.night.value = plain ? 0 : daytime.night;
}

// weather = pogoda z powers.js. Chmury nadciągają i odchodzą w kilka sekund.
export function setRain(weather, dt) {
  const raining = weather === 1 || weather === 3;
  const { overcast } = atmosphere;
  overcast.value = weather ? Math.min(1, overcast.value + dt / 4) : Math.max(0, overcast.value - dt / 4);
  atmosphere.raining.value = raining ? 1 : 0;
  atmosphere.wet.value = soak(atmosphere.wet.value, raining, dt);
}
