// Dźwięki w czasie gry: strzały, ptaki i wiatr w tle, czasem głosy ludzi, krzyki w kasynie przy napadzie.
import {
  VOLUME, PANIC_TIME, GUNFIRE_SCREAMS, VOICES_GAP, SCREAM_GAP, distanceVolume, nextGap, inCasino, inCity, engineSound,
} from './sounds.js';

export function createSounds(audio, rng = Math.random) {
  const ambience = audio.loop('birdsWind');
  const panicLoop = audio.loop('crowdPanic');
  const engine = audio.loop('engine');
  let voicesIn = nextGap(VOICES_GAP, rng);
  let screamIn = 0;
  let panicLeft = 0; // ile sekund jeszcze krzyczą w kasynie
  let gunfireLeft = 0; // ile sekund jeszcze krzyczą ludzie na ulicy po strzale
  const pitch = () => 0.94 + rng() * 0.12; // każdy strzał brzmi trochę inaczej

  return {
    // Nasz strzał. volume < 1 = ciszej (np. tłumik).
    shot(volume = 1) {
      audio.play('pistol', VOLUME.shot * volume, pitch());
    },

    // Strzał kogoś innego w miejscu from: im dalej od nas (listener), tym ciszej.
    shotAt(from, listener) {
      const volume = distanceVolume(Math.hypot(from.x - listener.x, from.z - listener.z));
      if (volume > 0.01) audio.play('pistol', VOLUME.shot * volume, pitch());
    },

    // Alarm w kasynie: przez chwilę ludzie krzyczą i uciekają.
    panic(seconds = PANIC_TIME) {
      panicLeft = Math.max(panicLeft, seconds);
    },

    // Strzał na ulicy przestraszył ludzi: przez chwilę słychać pojedyncze krzyki.
    gunfireScreams() {
      if (gunfireLeft === 0) screamIn = 0.15; // pierwszy krzyk zaraz po strzale
      gunfireLeft = GUNFIRE_SCREAMS;
    },

    // Co klatkę. playing = gramy (nie pauza), player = gdzie jest gracz,
    // bikeSpeed = prędkość motoru, którym jedziemy (null = nie jedziemy).
    update(dt, playing, player, bikeSpeed = null) {
      audio.setMuted(!playing);
      if (!playing) return;
      ambience.setVolume(VOLUME.ambience);
      const motor = engineSound(bikeSpeed);
      engine.setVolume(motor.volume);
      engine.setRate(motor.rate);

      voicesIn -= dt;
      if (voicesIn <= 0) {
        if (inCity(player)) audio.play('voices', VOLUME.voices, 0.9 + rng() * 0.2);
        voicesIn = nextGap(VOICES_GAP, rng);
      }

      // Napad na kasyno: wrzask tłumu i krzyki słychać tylko w środku kasyna (na zewnątrz, w ucieczce, cisza).
      panicLeft = Math.max(0, panicLeft - dt);
      gunfireLeft = Math.max(0, gunfireLeft - dt);
      const panic = panicLeft > 0 && inCasino(player) ? Math.min(1, panicLeft / 5) : 0; // na końcu cichnie
      panicLoop.setVolume(VOLUME.panic * panic);
      const screams = Math.max(panic, gunfireLeft > 0 ? 0.7 : 0);
      screamIn -= dt;
      if (screams > 0 && screamIn <= 0) {
        audio.play(rng() < 0.5 ? 'scream' : 'screams', VOLUME.scream * screams, 0.85 + rng() * 0.3);
        screamIn = nextGap(SCREAM_GAP, rng);
      }
    },
  };
}
