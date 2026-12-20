// Jak brzmi każda hulajnoga: silnik, opony i hamulce. Same liczby (gra je scooterVoice.js), łatwo to testować.
// Wysokość dźwięku silnika liczymy jak w prawdziwym silniku w kole: z prędkości i wielkości koła.
import { SCOOTERS } from './scooterTypes.js';

// controller = sterownik silnika: 'square' głośno wyje, 'sine' jest cichy i gładki.
// kw = moc (im większa, tym głośniej i niżej buczy). Moce i hamulce: scooterrank.com, instrukcje i strony sklepów.
// brake = 'hydraulic' (tarcze, olej), 'disc' (tarcze na linkę), 'drum' (bęben) albo 'electric' (hamuje silnik).
// tone = barwa dobrana na ucho, żeby dwie podobne hulajnogi nie brzmiały tak samo.
// gear = przełożenie: e-cross ma silnik w ramie i łańcuch, więc silnik kręci się szybciej niż koło.
const sound = (controller, kw, brake, tone, gear = 1) => ({ controller, kw, brake, tone, gear });

export const SCOOTER_SOUNDS = {
  t10: sound('square', 2, 'hydraulic', 1),
  thunder3: sound('square', 11, 'hydraulic', 0.92),
  g2max: sound('square', 1, 'disc', 1.04),
  g3pro: sound('square', 2.4, 'hydraulic', 1.07),
  g4max: sound('square', 3.2, 'hydraulic', 0.96),
  wolfgtr: sound('sine', 13.4, 'hydraulic', 0.88),
  vsett10: sound('square', 4.2, 'hydraulic', 1.1),
  burne2: sound('sine', 8.4, 'hydraulic', 0.94),
  inmotionrs: sound('sine', 8.4, 'hydraulic', 1.06),
  maxg2: sound('sine', 1, 'drum', 1.12),
  xiaomi4pro: sound('sine', 0.7, 'disc', 1.2),
  xlimited: sound('square', 13.4, 'hydraulic', 0.84),
  stormltd: sound('square', 11.5, 'hydraulic', 0.89),
  victorlux: sound('square', 5.2, 'hydraulic', 1.02),
  achilleus: sound('square', 4.6, 'hydraulic', 0.98),
  togo: sound('sine', 0.7, 'drum', 1.15),
  mantisgt: sound('sine', 4.2, 'hydraulic', 1.03),
  mantisx: sound('sine', 2, 'disc', 1.09),
  wolfx: sound('square', 4.4, 'hydraulic', 0.95),
  g4: sound('square', 2, 'disc', 0.9),
  g3: sound('square', 1.2, 'disc', 0.97),
  g2pro: sound('square', 0.6, 'disc', 1.11),
  s1max: sound('square', 0.35, 'electric', 1.22),
  vsett9: sound('square', 2.6, 'disc', 1.06),
  vsett8: sound('square', 1.2, 'drum', 1.13),
  climber: sound('sine', 1.5, 'drum', 1.08),
  s1: sound('sine', 0.5, 'drum', 1.01),
  gt3pro: sound('sine', 7, 'hydraulic', 0.9),
  gt2: sound('sine', 6, 'hydraulic', 0.97),
  gt1: sound('sine', 3, 'hydraulic', 1),
  zt3pro: sound('sine', 1.6, 'disc', 1.05),
  supreme: sound('sine', 15, 'hydraulic', 0.82),
  apollopro: sound('sine', 6, 'drum', 0.93),
  phantom: sound('sine', 3.5, 'disc', 0.99),
  apollogo: sound('sine', 1.5, 'drum', 1.17),
  motusgt: sound('square', 2.8, 'hydraulic', 1.12),
  scooty10: sound('square', 0.7, 'drum', 1.19),
  s10s: sound('square', 2, 'hydraulic', 1.14),
  kqi3max: sound('sine', 0.9, 'disc', 1.16),
  eaglepro: sound('square', 3.6, 'hydraulic', 0.93),
  unagi: sound('sine', 1, 'electric', 1.25),
  lightbeex: sound('sine', 6, 'hydraulic', 1.02, 2.5),
  x1: sound('square', 1.5, 'disc', 1.18, 2.4),
  in10: sound('square', 3.5, 'hydraulic', 0.95, 2.1),
};

// Hamulce. rub = szum tarcia: wysokość (Hz), q = jak wąski, volume. squeal = pisk tuż przed zatrzymaniem. regen = jak mocno wyje silnik.
export const BRAKES = {
  hydraulic: { rub: 2400, q: 1.6, volume: 0.16, squeal: 0.012, regen: 0.6 }, // gładkie "szszsz"
  disc: { rub: 3300, q: 4, volume: 0.22, squeal: 0.05, regen: 0.5 }, // ostre szuranie i pisk
  drum: { rub: 520, q: 1.1, volume: 0.3, squeal: 0, regen: 0.7 }, // głuche, niskie tarcie w środku koła
  electric: { rub: 900, q: 1, volume: 0, squeal: 0, regen: 1.6 }, // tylko wycie silnika, które opada
};

// Dualtrony strzelają po puszczeniu gazu: głośność strzałów (duże mocniej, mały Togo słabiej). Inne marki tego nie mają.
export const CRACKLE = { thunder3: 0.42, xlimited: 0.45, stormltd: 0.42, victorlux: 0.34, achilleus: 0.34, togo: 0.16 };
const CRACKLE_FADE = 1.1; // sekundy: tak szybko strzały cichną po puszczeniu gazu

const POLE_PAIRS = 15; // tyle par magnesów ma zwykle silnik w kole
const SQUEAL_SPEED = 5; // m/s: wolniej niż tyle hamulce zaczynają piszczeć
const part = (volume, freq) => ({ volume, freq });

// Co teraz słychać. speed = prędkość z licznika w m/s, gas i brake = wciśnięte klawisze,
// scrape = błotnik trze o asfalt (12 o'clock), offTime = ile sekund temu puściliśmy gaz (Infinity = jeszcze go nie było).
// Zwraca głośność (0..1) i wysokość (Hz): hum = buczenie, whine = wycie, roll = opony i wiatr, rub = tarcie, squeal = pisk,
// crackle = strzelanie Dualtrona (tu freq to szybkość strzałów, 1 = normalnie).
export function scooterSound(model, { speed, gas = false, brake = false, offTime = Infinity, scrape = false }) {
  const { controller, kw, brake: kind, tone, gear } = SCOOTER_SOUNDS[model];
  const { wheel, tire } = SCOOTERS[model].look;
  const brakes = BRAKES[kind];
  const v = Math.abs(speed);
  const braking = brake && speed > 0.3;
  const moving = Math.min(1, v / 1.5);
  const loud = 0.35 + 0.65 * Math.sqrt(Math.min(1, kw / 13));
  const load = braking ? brakes.regen : gas ? 1 : 0.3; // bez gazu silnik tylko się kręci
  const hertz = (v / (2 * Math.PI * wheel)) * POLE_PAIRS * tone * gear;
  const square = controller === 'square';
  const bite = braking ? Math.min(1, v / 4) : 0;
  const shots = gas ? 0 : Math.exp(-offTime / CRACKLE_FADE) * Math.min(1, v / 6); // im szybciej jechaliśmy, tym mocniej
  const stopping = braking ? Math.max(0, 1 - v / SQUEAL_SPEED) * moving : 0;
  return {
    square,
    hum: part((square ? 0.1 : 0.13) * loud * load * moving, hertz),
    whine: part((square ? 0.07 : 0.018) * loud * load * moving, Math.min(5200, hertz * 6)), // sześć przełączeń prądu na obrót
    roll: part(Math.min(0.3, 0.12 * (v / 14) ** 1.3 * (tire / 0.09)), 260 + v * 24),
    rub: scrape ? { ...part(0.2, 4200), q: 2.5 } : { ...part(brakes.volume * bite, brakes.rub * tone), q: brakes.q },
    squeal: part(brakes.squeal * stopping, 2700 * tone),
    crackle: part((CRACKLE[model] ?? 0) * shots, Math.min(1.2, 0.9 + v / 100) * tone),
  };
}
