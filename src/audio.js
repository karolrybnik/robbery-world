// Odtwarzanie dźwięków w przeglądarce (Web Audio). Przeglądarka pozwala grać dopiero po kliknięciu,
// więc dźwięk "budzi się" przy pierwszym kliknięciu albo klawiszu. Bez plików gra działa po cichu.
import { SOUND_FILES } from './sounds.js';
import { createScooterVoice } from './scooterVoice.js';

const FADE = 0.3; // sekundy: łagodne ściszanie i podgłaśnianie

export function createAudio(folder = 'assets/sounds') {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const ctx = Context ? new Context() : null;
  const buffers = {};
  if (!ctx) return { load: async () => {}, play() {}, loop: () => ({ setVolume() {}, setRate() {} }), siren: () => ({ setVolume() {} }), scooter: () => ({ set() {} }), setMuted() {} };

  const master = ctx.createGain();
  master.connect(ctx.destination);
  const wake = () => {
    if (ctx.state === 'suspended') ctx.resume();
  };
  document.addEventListener('click', wake);
  document.addEventListener('keydown', wake);

  function source(name, volume, rate, looped) {
    const buffer = buffers[name];
    if (!buffer) return null;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = looped;
    node.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    node.connect(gain).connect(master);
    node.start();
    return { node, gain };
  }

  return {
    // Wczytuje wszystkie pliki (brakujący plik = ten dźwięk po prostu nie gra).
    async load() {
      await Promise.all(Object.entries(SOUND_FILES).map(async ([name, file]) => {
        try {
          const data = await (await fetch(`${folder}/${file}`)).arrayBuffer();
          buffers[name] = await ctx.decodeAudioData(data);
        } catch {
          console.warn(`Brak dźwięku ${file}, gra będzie bez niego.`);
        }
      }));
    },

    // Jednorazowy dźwięk. rate = szybkość (1 = normalnie, więcej = wyżej i krócej).
    play(name, volume = 1, rate = 1) {
      if (ctx.state === 'running') source(name, volume, rate, false);
    },

    // Dźwięk w kółko (np. ptaki). Zwraca { setVolume, setRate }. Zaczyna grać, gdy plik już jest wczytany.
    loop(name) {
      let sound = null;
      return {
        setVolume(volume) {
          sound ??= source(name, 0, 1, true);
          sound?.gain.gain.setTargetAtTime(volume, ctx.currentTime, FADE);
        },
        // Szybkość = wysokość dźwięku (silnik wyżej przy większej prędkości).
        setRate(rate) {
          sound?.node.playbackRate.setTargetAtTime(rate, ctx.currentTime, FADE / 3);
        },
      };
    },

    // Syrena policyjna bez pliku: ton, który w kółko idzie w górę i w dół. Zaczyna cicho.
    siren() {
      const [tone, wave, depth, gain] = [ctx.createOscillator(), ctx.createOscillator(), ctx.createGain(), ctx.createGain()];
      tone.type = 'triangle';
      tone.frequency.value = 850;
      wave.frequency.value = 0.4; // tyle razy na sekundę idzie w górę i w dół
      depth.gain.value = 300;
      gain.gain.value = 0;
      wave.connect(depth).connect(tone.frequency);
      tone.connect(gain).connect(master);
      tone.start();
      wave.start();
      return { setVolume: (volume) => gain.gain.setTargetAtTime(volume, ctx.currentTime, FADE) };
    },

    // Silnik, opony i hamulce hulajnogi. Zwraca { set(dźwięk) }.
    scooter: () => createScooterVoice(ctx, master),

    // Pauza: wszystko cichnie.
    setMuted(muted) {
      master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, FADE / 3);
    },
  };
}
