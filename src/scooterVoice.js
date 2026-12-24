// Gra dźwięk hulajnogi bez plików (Web Audio): dwa tony silnika, szum opon, tarcie i pisk hamulców, strzelanie Dualtrona.
// Liczby (wysokość i głośność) są w scooterSounds.js.
const SMOOTH = 0.04; // sekundy: dźwięk zmienia się płynnie, bez trzasków
const LOUDNESS = 1.5; // głośność całej hulajnogi

const SHOTS = 10; // tyle strzałów na sekundę

export const hissing = (data) => {
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
};

// Seria krótkich strzałów w nierównych odstępach: trzask i niskie "puk".
const shooting = (data, rate) => {
  const gap = rate / SHOTS;
  for (let start = 0; start < data.length - gap; start += gap * (0.6 + Math.random() * 0.8)) {
    const power = 0.5 + Math.random() * 0.5;
    for (let i = 0; i < rate * 0.03; i++) {
      const at = Math.floor(start) + i;
      if (at >= data.length) break;
      const t = i / rate;
      data[at] += power * ((Math.random() * 2 - 1) * 0.6 * Math.exp(-t / 0.003) + Math.sin(2 * Math.PI * 170 * t) * 0.4 * Math.exp(-t / 0.009));
    }
  }
};

// Dwie sekundy dźwięku w kółko. fill(dane, próbki na sekundę) rysuje jego kształt.
export function makeLoop(ctx, fill) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  fill(buffer.getChannelData(0), ctx.sampleRate);
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.start();
  return node;
}

export function createScooterVoice(ctx, out) {
  const glide = (param, value) => param.setTargetAtTime(value, ctx.currentTime, SMOOTH);
  const mix = ctx.createGain();
  mix.gain.value = LOUDNESS;
  mix.connect(out);
  const volumeOf = (node) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(mix);
    return gain.gain;
  };
  const tone = (type) => {
    const node = ctx.createOscillator();
    node.type = type;
    node.frequency.value = 0;
    node.start();
    return { node, freq: node.frequency, volume: volumeOf(node) };
  };
  const noise = makeLoop(ctx, hissing);
  const shots = makeLoop(ctx, shooting);
  const hiss = (type) => {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    noise.connect(filter);
    return { freq: filter.frequency, q: filter.Q, volume: volumeOf(filter) };
  };
  const parts = { hum: tone('triangle'), whine: tone('sine'), roll: hiss('lowpass'), rub: hiss('bandpass'), squeal: tone('triangle'), crackle: { freq: shots.playbackRate, volume: volumeOf(shots) } };

  return {
    // sound = scooterSound(...) albo null (nikt nie jedzie: cisza).
    set(sound) {
      if (!sound) {
        for (const { volume } of Object.values(parts)) glide(volume, 0);
        return;
      }
      const type = sound.square ? 'sawtooth' : 'sine'; // ostre albo gładkie wycie
      if (parts.whine.node.type !== type) parts.whine.node.type = type;
      for (const [name, { freq, volume, q }] of Object.entries(parts)) {
        glide(freq, sound[name].freq);
        glide(volume, sound[name].volume);
        if (sound[name].q) glide(q, sound[name].q);
      }
    },
  };
}
