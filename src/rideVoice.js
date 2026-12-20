// Dźwięk hulajnogi, na której jedziemy: silnik, opony i hamulce. Liczby: scooterSounds.js.
import { scraping } from './ecrossTricks.js';
import { scooterSound } from './scooterSounds.js';
import { rideKeys } from './scooterTricks.js';

export function createRideVoice(audio) {
  const voice = audio.scooter();
  let offTime = Infinity; // ile sekund temu puściliśmy gaz (Dualtron wtedy strzela)
  return {
    update(scooter, riding, keys, dt) {
      const pressed = rideKeys(scooter, keys);
      if (!riding) offTime = Infinity;
      else offTime = pressed.forward ? 0 : offTime + dt;
      const gas = pressed.forward || (pressed.back && scooter.vesc && scooter.speed < 0); // VESC jedzie też tyłem
      voice.set(riding ? scooterSound(scooter.model, { speed: scooter.speed, gas, brake: pressed.back, offTime, scrape: scraping(scooter) }) : null);
    },
  };
}
