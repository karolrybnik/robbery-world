// Dokładny e-cross: rama, wahacz z łańcuchem, amortyzator, widelec, plastiki i siedzenie. Miejsca z ecrossShape, więc naklejki i LED-y pasują.
// Punkty [z, y]: z = do tyłu, y = wysokość.
import { ecrossShape } from './ecrossFrame.js';

const mix = ([z1, y1], [z2, y2], k) => [z1 + (z2 - z1) * k, y1 + (y2 - y1) * k];

// Belka ramy ze ściętymi krawędziami: szeroka na h1 na początku i h2 na końcu.
function beam(kit, x, wide, h1, h2, stuff, a, b, edge = 0.005) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const up = [-(b[1] - a[1]) / long / 2, (b[0] - a[0]) / long / 2];
  kit.plate([[a[0] - up[0] * h1, a[1] - up[1] * h1], [b[0] - up[0] * h2, b[1] - up[1] * h2], [b[0] + up[0] * h2, b[1] + up[1] * h2], [a[0] + up[0] * h1, a[1] + up[1] * h1]], wide, stuff, x, edge);
}

// Plastik z zaokrąglonym przekrojem: rows = [z, y, pół szerokości, jak głęboko schodzą boki].
function plastic(kit, stuff, rows) {
  const across = kit.fine ? [-1, -0.94, -0.6, -0.2, 0.2, 0.6, 0.94, 1] : [-1, 0, 1];
  kit.skin(rows.map(([z, y, half, drop]) => across.map((x) => [x * half, y - (Math.abs(x) === 1 ? drop : drop * 0.28 * x * x), z])), stuff);
}

export function crossFront(kit, look) {
  const { wheel, barY } = look;
  const { rake, plate } = ecrossShape(look);
  const axle = [-rake, wheel];
  const top = [0.01, barY - 0.07];
  const at = (k) => mix(axle, top, k);
  const point = (x, k, dz = 0) => [x, at(k)[1], at(k)[0] + dz];
  const x = 0.082;
  for (const s of [-x, x]) { // widelec: chromowana dolna rura wchodzi w lakierowaną górną
    kit.rod(point(s, -0.03), point(s, 0.5), 0.0185, 'chrome', 18);
    kit.rod(point(s, 0.42), point(s, 1.02), 0.0265, 'stem', 20);
    kit.rod(point(s, 0.405), point(s, 0.43), 0.03, 'plastic', 18);
    kit.rod(point(s, 1.015), point(s, 1.03), 0.02, 'accent', 14);
    kit.block([0.036, 0.075, 0.06], 'dark', ...point(s, 0.015), -0.33);
    beam(kit, s, 0.034, 0.036, 0.05, 'fender', [at(0.03)[0] - 0.03, at(0.03)[1] + 0.03], [at(0.4)[0] - 0.034, at(0.4)[1]], 0.008); // osłona goleni
    kit.hose([[s * 0.5, top[1], top[0]], [s * 0.5, barY - 0.02, 0.025], [s * 0.5, barY, 0.03]], 0.013, 'dark', 10);
  }
  for (const [k, z] of [[0.68, 0.006], [0.97, 0.01]]) kit.block([0.225, 0.034, 0.075], 'dark', 0, at(k)[1], at(k)[0] + z, 0.33);
  kit.rod([-0.105, wheel, -rake], [0.105, wheel, -rake], 0.0105, 'steel');
  kit.block([0.034, 0.062, 0.045], 'dark', -0.066, wheel + wheel * 0.27, -rake + wheel * 0.24, -0.7); // zacisk

  const g = wheel * 2 + 0.05;
  plastic(kit, 'fender', [[-0.66, g - 0.085, 0.022, 0.006], [-0.6, g - 0.05, 0.045, 0.012], [-0.5, g - 0.01, 0.056, 0.018], [-0.36, g + 0.022, 0.06, 0.022], [-0.2, g + 0.03, 0.062, 0.03], [-0.06, g + 0.018, 0.056, 0.03], [0.03, g - 0.02, 0.045, 0.02]]);

  // Tablica z lampą.
  const shape = [[-0.062, -0.105], [0.062, -0.105], [0.09, 0.03], [0.075, 0.095], [0.045, 0.108], [-0.045, 0.108], [-0.075, 0.095], [-0.09, 0.03]];
  kit.panel(shape, 0.014, 'accent', 0, plate.y, plate.z, plate.tilt);
  kit.block([0.13, 0.085, 0.05], 'plastic', 0, plate.y - 0.115, plate.z - 0.03, 0.12);
  kit.block([0.098, 0.05, 0.012], 'lamp', 0, plate.y - 0.114, plate.z - 0.06, 0.12);
  if (!kit.fine) return;
  for (const s of [-1, 1]) kit.hose([[s * 0.15, barY - 0.002, -0.012], [s * 0.11, barY - 0.02, -0.075], [s * 0.05, barY - 0.1, plate.z - 0.03], [s * 0.05, plate.y - 0.06, plate.z + 0.045], [s * 0.05, at(0.68)[1] - 0.03, 0.02]], 0.0036, 'plastic', 5);
  kit.hose([[-0.05, at(0.68)[1] - 0.03, 0.02], [-0.1, at(0.45)[1], at(0.45)[0] + 0.02], [-0.108, at(0.2)[1], at(0.2)[0] + 0.02], [-0.075, wheel + wheel * 0.36, -rake + wheel * 0.26]], 0.0036, 'plastic', 5);
}

export function crossBack(kit, look) {
  const { rear, base, seatY: s } = look;
  const { head, pivot, panel, panelX } = ecrossShape(look);
  const spine = [0.12, s - 0.11];
  const belly = [-0.2, pivot[1] + 0.02];

  // Wahacz, oś, łańcuch na zębatkach i zacisk hamulca.
  for (const x of [-0.081, 0.081]) {
    beam(kit, x, 0.026, 0.066, 0.04, 'body', [pivot[0] - 0.02, pivot[1]], [base + 0.035, rear], 0.006);
    kit.block([0.02, 0.05, 0.06], 'dark', x * 1.16, rear, base + 0.005);
    kit.bolts(1, 0, x * 1.32, 0.013, 'chrome', [0, rear, base]);
  }
  kit.rod([-0.1, rear, base], [0.1, rear, base], 0.0105, 'steel');
  kit.rod([-0.1, pivot[1], pivot[0]], [0.1, pivot[1], pivot[0]], 0.02, 'dark');
  const sprocket = rear * 0.41;
  for (const way of [-1, 1]) {
    const [a, b] = [[pivot[0] - 0.09, pivot[1] - 0.01 + way * 0.03], [base, rear + way * sprocket]];
    const links = kit.fine ? 22 : 1;
    for (let i = 0; i < links; i++) beam(kit, 0.062, i % 2 ? 0.007 : 0.011, 0.012, 0.012, i % 2 ? 'dark' : 'steel', mix(a, b, i / links), mix(a, b, (i + (kit.fine ? 0.86 : 1)) / links), 0.001);
  }
  kit.block([0.034, 0.04, 0.062], 'dark', -0.066, rear + rear * 0.33, base - rear * 0.2, 0.55);
  const [low, high] = [[0.25, pivot[1] + 0.035], [0.13, s - 0.115]];
  kit.shock([0, low[1], low[0]], [0, high[1], high[0]], 0.031, 'accent', 6);
  kit.rod([0.045, high[1] - 0.05, high[0] + 0.02], [0.045, high[1] + 0.02, high[0] - 0.02], 0.017, 'chrome');

  // Rama po bokach baterii.
  for (const x of [-0.09, 0.09]) {
    beam(kit, x, 0.03, 0.1, 0.066, 'body', [head[0] - 0.01, head[1]], spine, 0.007);
    beam(kit, x, 0.03, 0.08, 0.055, 'body', [head[0] + 0.005, head[1] - 0.05], belly, 0.007);
    beam(kit, x, 0.03, 0.055, 0.075, 'body', [belly[0] - 0.01, belly[1]], [pivot[0] + 0.03, pivot[1] - 0.02], 0.007);
    beam(kit, x, 0.03, 0.062, 0.095, 'body', [spine[0], spine[1] + 0.02], pivot, 0.007);
    beam(kit, x * 0.8, 0.018, 0.036, 0.026, 'body', [0.1, s - 0.15], [0.56, s + 0.02]);
    beam(kit, x * 0.8, 0.016, 0.026, 0.022, 'body', [pivot[0] + 0.03, s - 0.2], [0.42, s - 0.01]);
    for (const p of [spine, belly, pivot]) kit.bolts(1, 0, x * 1.18, 0.011, 'chrome', [0, p[1], p[0]]);
  }
  kit.rod([0, head[1] - 0.085, head[0] + 0.03], [0, head[1] + 0.075, head[0] - 0.022], 0.038, 'body', 22);
  kit.plate([[head[0] + 0.05, head[1] - 0.05], [0.1, s - 0.12], [0.07, pivot[1] + 0.02], [-0.2, pivot[1] + 0.03]], 0.14, 'plastic', 0, 0.01);
  kit.plate(panel, panelX * 2, 'accent', 0, 0.012);
  if (kit.fine) for (const side of [-1, 1]) kit.plate(panel.map(([z, y]) => [z * 0.62 - 0.03, (y - s + 0.2) * 0.62 + s - 0.2]), 0.006, 'plastic', side * (panelX - 0.0045), 0.001);

  // Silnik z żebrami, płyta pod spodem i podnóżki.
  const motor = [0, pivot[1] - 0.012, 0];
  kit.turned([[-0.1, 0], [-0.1, 0.066], [-0.09, 0.08], [0.09, 0.08], [0.1, 0.066], [0.1, 0]], 'dark', motor);
  if (kit.fine) for (let i = -4; i <= 4; i++) kit.turned([[i * 0.016 - 0.003, 0.08], [i * 0.016 - 0.003, 0.091], [i * 0.016 + 0.003, 0.091], [i * 0.016 + 0.003, 0.08]], 'dark', motor);
  for (const x of [-1, 1]) kit.turned([[x * 0.1, 0.045], [x * 0.107, 0.042], [x * 0.107, 0]], 'steel', motor).bolts(6, 0.054, x * 0.101, 0.0045, 'steel', motor);
  kit.plate([[belly[0] - 0.02, belly[1] - 0.05], [belly[0] + 0.03, belly[1] - 0.09], [0.12, pivot[1] - 0.105], [0.12, pivot[1] - 0.098], [belly[0] + 0.03, belly[1] - 0.08]], 0.15, 'plastic', 0, 0.002);
  kit.rod([-0.14, pivot[1] - 0.075, 0.13], [0.14, pivot[1] - 0.075, 0.13], 0.013, 'dark');
  for (const x of [-0.19, 0.19]) {
    kit.block([0.092, 0.014, 0.05], 'steel', x, pivot[1] - 0.062, 0.13);
    if (kit.fine) for (let i = -3; i <= 3; i++) for (const z of [0.109, 0.151]) kit.box([0.004, 0.009, 0.004], 'steel', x + i * 0.0135, pivot[1] - 0.052, z);
  }

  // Siedzenie, ogon i światło.
  const start = head[0] + 0.1;
  const rows = [[start - 0.01, head[1] - 0.012, 0.03, 0.03], [start + 0.03, head[1] - 0.002, 0.055, 0.06], [start + 0.13, s + 0.012, 0.072, 0.08], [0.02, s, 0.08, 0.075], [0.14, s, 0.084, 0.07], [0.32, s + 0.022, 0.082, 0.05], [0.48, s + 0.044, 0.074, 0.03], [0.51, s + 0.036, 0.066, 0.02]];
  plastic(kit, 'seat', rows);
  if (kit.fine) for (const side of [-1, 1]) kit.hose(rows.slice(1, -1).map(([z, y, half, drop]) => [side * half, y - drop * 0.28, z]), 0.0025, 'plastic', 5); // szew
  plastic(kit, 'fender', [[0.36, s + 0.006, 0.07, 0.035], [0.5, s + 0.03, 0.068, 0.034], [base + 0.08, s + 0.072, 0.062, 0.03], [base + 0.2, s + 0.105, 0.052, 0.022], [base + 0.28, s + 0.122, 0.036, 0.012]]);
  for (const side of [-1, 1]) kit.plate([[0.3, s - 0.045], [0.5, s - 0.02], [0.62, s + 0.055], [0.48, s + 0.03], [0.3, s + 0.006]], 0.01, 'fender', side * 0.075, 0.003);
  kit.block([0.082, 0.026, 0.016], 'tail', 0, s + 0.094, base + 0.262, 0.3);
}
