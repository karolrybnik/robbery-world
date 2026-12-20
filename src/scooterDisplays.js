// Liczniki hulajnóg, narysowane tak, jak wyglądają oryginalne (spisane ze zdjęć). Nazwa wyświetlacza jest w scooterTypes.js.
// size = szerokość i wysokość w metrach, canvas = obrazek, outline = kształt obudowy (0..1), draw = co widać na ekranie.
// W draw dostajemy: speed (km/h), trip (km), dual (czy dwa silniki włączone), power (0..1, jaka część prędkości maksymalnej).
// Nie ma w grze baterii, dlatego na ekranach jest zawsze pełna.
import { arc, cells, digits, fill, label, line } from './displayTools.js';

const RECT = [[0, 0], [1, 0], [1, 1], [0, 1]];
const HEX = [[0.17, 0], [0.83, 0], [1, 0.5], [0.87, 1], [0.13, 1], [0, 0.5]];
const cut = (x, y) => [[x, 0], [1 - x, 0], [1, y], [1, 1 - y], [1 - x, 1], [x, 1], [0, 1 - y], [0, y]]; // ścięte rogi
const odo = (trip) => String(Math.floor(trip)).padStart(5, '0');

// Minimotors EY4: duży niebieski ekran, prędkość w kółku, po bokach TRIP i ODO, na dole kolorowy pasek i trzy guziki.
function ey4(ctx, { speed, trip, dual, power }) {
  label(ctx, 'MINIMOTORS EY4', 256, 22, 22, '#c9ced6');
  fill(ctx, [[62, 44], [450, 44], [450, 250], [62, 250]], '#061334');
  const blue = '#9fd8ff';
  arc(ctx, 256, 142, 84, -0.18, 1.18, 5, '#1d4ed8');
  arc(ctx, 256, 142, 84, -0.18, -0.18 + 1.36 * power, 9, '#38bdf8');
  label(ctx, 'S', 256, 82, 26, '#ffffff');
  digits(ctx, speed, 256, 140, 72, '#ffffff');
  label(ctx, 'km/h', 256, 194, 18, blue);
  label(ctx, 'TRIP', 108, 88, 17, blue);
  digits(ctx, trip, 112, 115, 28, '#ffffff');
  label(ctx, 'BATTERY', 112, 160, 17, blue);
  label(ctx, '100%', 112, 186, 26, '#ffffff');
  label(ctx, 'ODO', 400, 88, 17, blue);
  digits(ctx, odo(trip), 398, 115, 25, '#ffffff');
  label(ctx, dual ? 'DUAL' : 'SINGLE', 398, 174, 25, dual ? '#facc15' : '#4ade80');
  const colors = ['#ef4444', '#f97316', '#facc15'];
  cells(ctx, 82, 222, 350, 14, 14, 14, (i) => colors[i] ?? '#22c55e');
  for (const x of [196, 256, 316]) fill(ctx, [[x - 22, 268], [x + 22, 268], [x + 18, 284], [x - 18, 284]], '#7b828c');
}

// KuKirin: sześciokątna obudowa, jasne cyfry z kresek, SINGLE/DUAL po lewej i numer biegu po prawej.
function kukirin(ctx, { speed, trip, dual, power }) {
  label(ctx, 'KuKirin', 256, 26, 30, '#e5e7eb', 'center', 'Verdana, sans-serif');
  fill(ctx, [[112, 50], [400, 50], [462, 152], [412, 262], [100, 262], [50, 152]], '#071426');
  const ice = '#bfe6ff';
  line(ctx, [[116, 76], [392, 76]], 3, ice);
  label(ctx, dual ? 'DUAL' : 'SINGLE', 116, 64, 18, ice, 'left');
  digits(ctx, String(speed).padStart(3, '0'), 254, 138, 92, '#ffffff');
  label(ctx, 'Km/h', 372, 172, 20, ice);
  label(ctx, 'Mode', 396, 92, 17, ice);
  line(ctx, [[378, 106], [414, 106], [414, 152], [378, 152], [378, 106]], 3, ice);
  digits(ctx, dual ? 3 : 2, 397, 129, 30, '#ffffff');
  cells(ctx, 112, 206, 118, 20, 10, Math.max(1, Math.round(power * 10)), () => ice, '#12304a');
  label(ctx, 'Trip', 268, 216, 18, ice);
  digits(ctx, trip, 336, 216, 28, '#ffffff');
  label(ctx, 'km', 392, 222, 18, ice);
}

// Kaabo King GTR: pionowy kolorowy ekran, zielone strzałki, czerwona głowa wilka i trzy tabelki na dole.
function kaabo(ctx, { speed, trip, dual, power }) {
  fill(ctx, [[12, 12], [308, 12], [308, 468], [12, 468]], '#050506');
  label(ctx, 'READY', 24, 34, 20, '#4ade80', 'left');
  label(ctx, dual ? 'DUAL' : 'SINGLE', 296, 30, 19, '#ffffff', 'right');
  label(ctx, 'MOTOR', 296, 50, 17, '#ffffff', 'right');
  fill(ctx, [[60, 82], [84, 64], [84, 75], [106, 75], [106, 89], [84, 89], [84, 100]], '#22c55e');
  fill(ctx, [[260, 82], [236, 64], [236, 75], [214, 75], [214, 89], [236, 89], [236, 100]], '#22c55e');
  label(ctx, speed, 148, 164, 124, '#ffffff');
  label(ctx, 'KM/H', 290, 212, 20, '#ffffff', 'right');
  line(ctx, [[14, 236], [96, 236], [118, 262], [118, 350]], 4, '#e5e7eb');
  line(ctx, [[306, 236], [224, 236], [202, 262], [202, 350]], 4, '#e5e7eb');
  fill(ctx, [[132, 244], [148, 258], [172, 258], [188, 244], [186, 278], [160, 300], [134, 278]], '#dc2626'); // głowa wilka
  fill(ctx, [[143, 270], [154, 275], [146, 280]], '#050506');
  fill(ctx, [[177, 270], [166, 275], [174, 280]], '#050506');
  label(ctx, 'S', 160, 328, 46, '#dc2626');
  label(ctx, 'POWER', 62, 262, 17, '#9ca3af');
  label(ctx, `${Math.round(power * 100)}%`, 62, 296, 28, '#f87171');
  label(ctx, '100%', 258, 262, 20, '#ffffff');
  for (let i = 0; i < 5; i++) fill(ctx, [[244, 282 + i * 13], [272, 282 + i * 13], [272, 291 + i * 13], [244, 291 + i * 13]], '#ffffff');
  for (const x of [112, 208]) line(ctx, [[x, 366], [x, 456]], 2, '#374151');
  [['TOTAL', Math.floor(trip)], ['TRIP', trip], ['SPEED', speed]].forEach(([name, value], i) => {
    label(ctx, name, 62 + i * 98, 382, 18, '#9ca3af');
    label(ctx, value, 62 + i * 98, 418, 28, '#ffffff');
  });
}

// VSETT (nowy środkowy licznik): dwa okrągłe zegary, po lewej bieg, po prawej prędkość.
function vsett(ctx, { speed, trip, dual, power }) {
  label(ctx, 'VSETT', 256, 22, 24, '#d1d5db');
  fill(ctx, [[46, 44], [466, 44], [466, 262], [46, 262]], '#05070b');
  arc(ctx, 148, 154, 82, -0.25, 1.25, 4, '#1e3a8a');
  arc(ctx, 148, 154, 72, -0.25, 0.6, 7, '#f59e0b');
  digits(ctx, dual ? 3 : 1, 148, 150, 70, '#60a5fa');
  label(ctx, dual ? 'DUAL' : 'SINGLE', 148, 208, 20, '#f59e0b');
  arc(ctx, 356, 154, 92, -0.25, 1.25, 4, '#1e3a8a');
  arc(ctx, 356, 154, 80, -0.25, -0.25 + 1.5 * power, 11, '#3b82f6');
  digits(ctx, speed, 356, 148, 74, '#ffffff');
  label(ctx, 'km/h', 356, 206, 20, '#93c5fd');
  digits(ctx, trip, 252, 72, 24, '#38bdf8');
  cells(ctx, 222, 238, 64, 12, 5, 5, () => '#22c55e');
}

// NAMI: pionowy ekran, niebieski pierścień mocy z czerwoną końcówką, na dole biegi i przebieg.
function nami(ctx, { speed, trip, dual, power }) {
  label(ctx, 'NAMI', 160, 28, 32, '#f3f4f6', 'center', 'Verdana, sans-serif');
  fill(ctx, [[22, 52], [298, 52], [298, 440], [22, 440]], '#0a0c0f');
  cells(ctx, 236, 66, 48, 16, 5, 5, () => '#4ade80');
  const parts = 20;
  for (let i = 0; i < parts; i++) {
    const on = i < Math.round(power * parts);
    const color = on ? (i > 14 ? '#ef4444' : '#5eead4') : i > 14 ? '#4a1616' : '#17403b';
    arc(ctx, 160, 206, 104, -0.25 + (i * 1.5) / parts, -0.25 + ((i + 0.8) * 1.5) / parts, 24, color);
  }
  label(ctx, 'SPEED', 160, 148, 20, '#e5e7eb');
  digits(ctx, speed, 160, 204, 76, '#ffffff');
  label(ctx, 'KM/H', 160, 262, 20, '#e5e7eb');
  label(ctx, 'MODE', 160, 300, 17, '#9ca3af');
  ['E', 'D', 'S', 'C', 'X'].forEach((name, i) => label(ctx, name, 88 + i * 36, 326, 25, (dual ? 'S' : 'E') === name ? '#ffffff' : '#374151'));
  line(ctx, [[34, 356], [116, 356], [150, 378], [286, 378]], 4, '#e5e7eb');
  label(ctx, 'TRIP', 64, 378, 19, '#e5e7eb');
  label(ctx, dual ? 'DUAL' : 'SINGLE', 72, 412, 21, dual ? '#f87171' : '#4ade80');
  digits(ctx, trip, 216, 410, 34, '#ffffff');
  label(ctx, 'E L E C T R I C', 160, 460, 17, '#9ca3af');
}

// InMotion RS: szeroki ekran, biały łuk nad prędkością, pomarańczowy trapez z napędem i pasek na dole.
function inmotion(ctx, { speed, trip, dual, power }) {
  fill(ctx, [[100, 18], [412, 18], [482, 150], [438, 262], [74, 262], [30, 150]], '#07090d');
  arc(ctx, 256, 150, 112, 0, 1, 8, '#27303d');
  arc(ctx, 256, 150, 112, 0, power, 14, '#e8f1ff');
  label(ctx, speed, 256, 116, 96, '#ffffff');
  label(ctx, 'km/h', 256, 170, 20, '#cbd5e1');
  fill(ctx, [[204, 184], [308, 184], [336, 218], [176, 218]], '#ff7a1a');
  label(ctx, dual ? '2WD' : '1WD', 256, 202, 24, '#111111');
  label(ctx, 'TRIP', 96, 130, 18, '#94a3b8');
  label(ctx, trip, 96, 158, 28, '#ffffff');
  label(ctx, 'BATT', 416, 130, 18, '#94a3b8');
  label(ctx, '100%', 416, 158, 27, '#ffffff');
  cells(ctx, 96, 234, 320, 12, 16, Math.round(power * 16), () => '#ff7a1a');
  label(ctx, 'INMOTION', 256, 282, 20, '#d1d5db');
}

// Joyor: pionowy ekran, numer biegu w ramce między żółtymi kreskami, prędkość i kolorowa bateria.
function joyor(ctx, { speed, trip, dual }) {
  fill(ctx, [[14, 14], [306, 14], [306, 466], [14, 466]], '#03060a');
  const ice = '#c8f1ff';
  const lime = '#d9f32b';
  line(ctx, [[130, 50], [190, 50], [196, 60], [184, 106], [136, 106], [124, 60], [130, 50]], 5, ice);
  digits(ctx, dual ? 3 : 1, 161, 78, 36, ice);
  line(ctx, [[30, 72], [80, 72], [112, 100]], 7, lime);
  line(ctx, [[290, 72], [240, 72], [208, 100]], 7, lime);
  label(ctx, dual ? 'Dual-Drv' : 'Single-Drv', 160, 132, 24, ice);
  digits(ctx, speed, 160, 212, 120, '#e6f9ff');
  label(ctx, 'Km/h', 288, 282, 22, ice, 'right');
  line(ctx, [[30, 304], [200, 304], [222, 298], [290, 298]], 7, lime);
  line(ctx, [[38, 336], [52, 336], [52, 328], [72, 328], [72, 336], [86, 336], [86, 448], [38, 448], [38, 334]], 4, ice);
  ['#38bdf8', '#22c55e', '#a3e635', '#f59e0b', '#ef4444'].forEach((color, i) => {
    fill(ctx, [[44, 344 + i * 20], [80, 344 + i * 20], [80, 360 + i * 20], [44, 360 + i * 20]], color);
  });
  label(ctx, 'TRIP km', 196, 350, 22, ice);
  digits(ctx, trip, 196, 406, 62, '#e6f9ff');
}

// Segway i Xiaomi: wąski czarny panel na kolumnie, białe cyfry, znaczki trybu, kreski baterii i guzik na dole.
const panel = (brand, brandColor, modes, active, modeColor) => (ctx, { speed, dual }) => {
  label(ctx, brand, 96, 30, 30, brandColor);
  fill(ctx, [[8, 54], [184, 54], [184, 416], [152, 468], [40, 468], [8, 416]], '#030304');
  digits(ctx, speed, 96, 142, speed > 99 ? 76 : 108, '#ffffff'); // trzy cyfry (z VESC) muszą się zmieścić
  label(ctx, 'km/h', 96, 222, 24, '#ffffff');
  modes.forEach((name, i) => label(ctx, name, 42 + i * 54, 266, 26, name === active ? modeColor : '#3f444c'));
  if (dual) label(ctx, 'DUAL', 96, 344, 24, modeColor); // dwa silniki włączone
  cells(ctx, 30, 304, 136, 16, 5, 5, () => '#ffffff');
  arc(ctx, 96, 410, 30, 0, 2, 5, '#4b5563');
  line(ctx, [[96, 394], [96, 412]], 5, '#9ca3af');
};

// Prosty kolorowy ekran dla marek bez swojego rysunku: nazwa, duża prędkość, łuk mocy, tryb i TRIP.
const color = (brand, accent) => (ctx, { speed, trip, dual, power }) => {
  label(ctx, brand, 256, 24, 26, '#e5e7eb');
  fill(ctx, [[40, 46], [472, 46], [472, 270], [40, 270]], '#06080c');
  arc(ctx, 256, 160, 98, -0.2, 1.2, 8, '#27303d');
  arc(ctx, 256, 160, 98, -0.2, -0.2 + 1.4 * power, 12, accent);
  digits(ctx, speed, 256, 152, 82, '#ffffff');
  label(ctx, 'km/h', 256, 214, 20, '#cbd5e1');
  label(ctx, dual ? 'DUAL' : 'SINGLE', 100, 84, 22, accent);
  label(ctx, 'TRIP', 416, 84, 18, '#94a3b8');
  digits(ctx, trip, 416, 112, 26, '#ffffff');
  cells(ctx, 64, 244, 70, 12, 5, 5, () => '#22c55e');
};

const WIDE = { size: [0.25, 0.146], canvas: [512, 300] };
const TALL = { size: [0.135, 0.2], canvas: [320, 480] };
const SMALL = { size: [0.15, 0.088], canvas: [512, 300] }; // mały ekran e-crossa
const PILL = { size: [0.08, 0.2], canvas: [192, 480], outline: [[0.06, 0], [0.94, 0], [1, 0.08], [1, 0.88], [0.82, 1], [0.18, 1], [0, 0.88], [0, 0.08]] };

export const DISPLAYS = {
  joyor: { ...TALL, outline: RECT, draw: joyor },
  ey4: { ...WIDE, outline: cut(0.08, 0.14), draw: ey4 },
  kukirin: { ...WIDE, outline: HEX, draw: kukirin },
  kaabo: { ...TALL, outline: RECT, draw: kaabo },
  vsett: { ...WIDE, outline: cut(0.1, 0.2), draw: vsett },
  nami: { ...TALL, outline: RECT, draw: nami },
  inmotion: { ...WIDE, outline: HEX, draw: inmotion },
  segway: { ...PILL, draw: panel('ninebot', '#f5c518', ['ECO', 'D', 'S'], 'S', '#22d3ee') },
  segwaygt: { ...WIDE, outline: cut(0.06, 0.1), draw: color('SEGWAY', '#f97316') },
  dualtron: { ...WIDE, outline: cut(0.08, 0.14), draw: color('DUALTRON', '#ef4444') },
  kaabotft: { ...WIDE, outline: cut(0.06, 0.1), draw: color('KAABO', '#84cc16') },
  teverun: { ...WIDE, outline: HEX, draw: color('TEVERUN', '#a3e635') },
  apollo: { ...WIDE, outline: cut(0.1, 0.2), draw: color('APOLLO', '#fb923c') },
  motus: { ...WIDE, outline: cut(0.08, 0.14), draw: color('MOTUS', '#f87171') },
  varla: { ...WIDE, outline: cut(0.08, 0.14), draw: color('VARLA', '#ef4444') },
  inmotionpanel: { ...PILL, draw: panel('inmotion', '#ff7a1a', ['E', 'D', 'S'], 'S', '#ff7a1a') },
  apollopanel: { ...PILL, draw: panel('apollo', '#fb923c', ['E', 'D', 'S'], 'S', '#fb923c') },
  motuspanel: { ...PILL, draw: panel('motus', '#4ade80', ['1', '2', '3'], '3', '#4ade80') },
  niu: { ...PILL, draw: panel('NIU', '#f87171', ['E', 'D', 'S'], 'S', '#f87171') },
  unagi: { ...PILL, draw: panel('unagi', '#e2e8f0', ['1', '2', '3'], '3', '#38bdf8') },
  surron: { ...SMALL, outline: cut(0.08, 0.14), draw: color('SUR-RON', '#84cc16') },
  yozma: { ...SMALL, outline: cut(0.06, 0.1), draw: color('YOZMA', '#ef4444') },
  xiaomi: { ...PILL, draw: panel('xiaomi', '#d1d5db', ['P', 'D', 'S'], 'S', '#f87171') },
};
