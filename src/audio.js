// Odtwarzanie dźwięków w przeglądarce (Web Audio). Przeglądarka pozwala grać dopiero po kliknięciu,
// więc dźwięk "budzi się" przy pierwszym kliknięciu albo klawiszu. Bez plików gra działa po cichu.
import { bell, clack, horn } from './trainSound.js';
import { SOUND_FILES } from './sounds.js';
import { createScooterVoice, hissing, makeLoop } from './scooterVoice.js';
import { booming, crumbling } from './blastSound.js';

const FADE = 0.3; // sekundy: łagodne ściszanie i podgłaśnianie

export function createAudio(folder = 'assets/sounds') {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const ctx = Context ? new Context() : null;
  const buffers = {};
  if (!ctx) return { load: async () => {}, play() {}, loop: () => ({ setVolume() {}, setRate() {} }), siren: () => ({ setVolume() {} }), noise: () => ({ setVolume() {} }), scooter: () => ({ set() {} }), setMuted() {} };

  const master = ctx.createGain();
  master.connect(ctx.destination);
  const wake = () => {
    if (ctx.state === 'suspended') ctx.resume();
  };
  document.addEventListener('click', wake);
  document.addEventListener('keydown', wake);

  // Dźwięki bez plików. Wyliczamy je dopiero przy pierwszym użyciu.
  const made = { boom: [booming, 2.6], crumble: [crumbling, 4.5], horn: [horn, 1.7], clack: [clack, 0.25], bell: [bell, 0.5] };
  function make(name) {
    if (!made[name]) return null;
    const [fill, seconds] = made[name];
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    fill(buffer.getChannelData(0), ctx.sampleRate);
    return buffer;
  }

  function source(name, volume, rate, looped) {
    const buffer = buffers[name] ??= make(name);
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

    // Syrena bez pliku: ton, który w kółko idzie w górę i w dół (square = skacze, jak w straży). Zaczyna cicho.
    siren({ pitch = 850, swing = 300, rate = 0.4, shape = 'sine' } = {}) {
      const [tone, wave, depth, gain] = [ctx.createOscillator(), ctx.createOscillator(), ctx.createGain(), ctx.createGain()];
      tone.type = 'triangle';
      tone.frequency.value = pitch;
      wave.type = shape;
      wave.frequency.value = rate; // tyle razy na sekundę idzie w górę i w dół
      depth.gain.value = swing;
      gain.gain.value = 0;
      wave.connect(depth).connect(tone.frequency);
      tone.connect(gain).connect(master);
      tone.start();
      wave.start();
      return { setVolume: (volume) => gain.gain.setTargetAtTime(volume, ctx.currentTime, FADE) };
    },

    // Szum bez pliku (deszcz, auta w oddali). type i frequency = filtr: co z szumu zostaje. Zaczyna cicho.
    noise(type, frequency) {
      const [filter, gain] = [ctx.createBiquadFilter(), ctx.createGain()];
      filter.type = type;
      filter.frequency.value = frequency;
      gain.gain.value = 0;
      makeLoop(ctx, hissing).connect(filter).connect(gain).connect(master);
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
