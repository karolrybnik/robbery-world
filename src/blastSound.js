// Huk wybuchu i łoskot walącego się domu, wyliczone bez plików z dźwiękiem.
const noise = () => Math.random() * 2 - 1;

// Uderzenie, niskie "bum", które opada, i długi pomruk z echem.
export function booming(data, rate) {
  let [low, rumble, phase] = [0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const open = 0.55 * Math.exp(-t * 7) + 0.035; // filtr się zamyka: najpierw trzask, potem sam dół
    low += (noise() - low) * open;
    rumble += (noise() - rumble) * 0.012;
    phase += (2 * Math.PI * (34 + 70 * Math.exp(-t * 9))) / rate;
    const echo = t > 0.28 ? 0.35 * Math.exp(-(t - 0.28) * 3) : 0;
    const sum = low * (1.5 * Math.exp(-t * 4.5) + echo) + Math.sin(phase) * 0.8 * Math.exp(-t * 3.6) + rumble * 3.2 * Math.exp(-t * 1.5);
    data[i] = Math.tanh(sum * 1.6) * Math.min(1, i / 40) * Math.min(1, (data.length - i) / 4000);
  }
}

// Setki uderzeń kamieni na tle dudnienia.
export function crumbling(data, rate) {
  let [low, deep] = [0, 0];
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const loud = Math.min(1, t * 3) * Math.exp(-Math.max(0, t - 1.4) * 1.3);
    low += (noise() - low) * 0.12;
    deep += (noise() - deep) * 0.015;
    data[i] = (low * 0.5 + deep * 4) * loud;
  }
  for (let n = 0; n < 260; n++) {
    const start = Math.floor((Math.random() ** 1.4) * (data.length - rate * 0.12));
    const t = start / rate;
    const [power, tone] = [(0.15 + Math.random() * 0.5) * Math.exp(-Math.max(0, t - 1.2) * 1.1), 70 + Math.random() * 420];
    for (let i = 0; i < rate * 0.1; i++) data[start + i] += power * Math.exp(-i / (rate * 0.018)) * (Math.sin((2 * Math.PI * tone * i) / rate) * 0.6 + noise() * 0.4);
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * 1.3) * Math.min(1, (data.length - i) / 6000);
}
