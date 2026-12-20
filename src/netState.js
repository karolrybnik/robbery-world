// Co gracze wysyłają sobie przez internet: gdzie są, na czym jadą i jaki trick robią. Same liczby, bez grafiki.
import { SCOOTERS } from './scooterTypes.js';
import { noTrick } from './scooterTricks.js';

const FAR = 100000; // większych liczb nie przyjmujemy
const RIDE = ['x', 'z', 'heading', 'speed', 'steer', 'lean', 'trip', 'tilt', 'wobble', 'fall', 'hand', 'leg', 'bounce', 'noHands', 'stand', 'clock', 'hop', 'hopSpeed', 'flip', 'spin']; // liczby hulajnogi potrzebne do rysowania
const WALK = ['x', 'y', 'z', 'yaw'];
const ANGLES = ['heading', 'yaw', 'flip', 'spin'];
const NEWER = { flip: 0, spin: 0 }; // tych liczb nie wysyła starsza wersja gry albo serwera
const TRICKS = ['none', 'wheelie', 'stoppie', 'fall'];
const SNAP = 30; // metry: taki skok (np. wejście na tor) pokazujemy od razu, bez przesuwania

const short = (v) => Math.round(v * 1000) / 1000; // krótsze wiadomości
const numbers = (from, names) => Object.fromEntries(names.map((name) => [name, short(from[name])]));

// scooter = hulajnoga, na której jedziemy albo którą zostawiliśmy (null = jeszcze na żadnej nie jechaliśmy).
export function packState({ player, yaw, running, riding, scooter }) {
  return {
    ...numbers({ ...player, yaw }, WALK),
    onGround: player.onGround, running, riding,
    scooter: scooter && { ...numbers(scooter, RIDE), model: scooter.model, trick: scooter.trick, mode: scooter.mode, vesc: Boolean(scooter.vesc) },
  };
}

const good = (from, names) => names.every((name) => Number.isFinite(from[name]) && Math.abs(from[name]) < FAR);

// Sprawdza wiadomość od obcej osoby: zwraca tylko to, co znamy, albo null, gdy coś jest zepsute.
export function cleanState(raw) {
  if (!raw || typeof raw !== 'object' || !good(raw, WALK)) return null;
  const s = raw.scooter && { ...NEWER, ...raw.scooter };
  if (s && !(good(s, RIDE) && Object.hasOwn(SCOOTERS, s.model) && TRICKS.includes(s.trick))) return null;
  if (raw.riding && !s) return null;
  return packState({
    player: { ...raw, onGround: Boolean(raw.onGround) }, yaw: raw.yaw, running: Boolean(raw.running), riding: Boolean(raw.riding),
    scooter: s ? { ...s, mode: s.mode === 'dual' ? 'dual' : 'single' } : null,
  });
}

// Pełna hulajnoga do rysowania (reszta liczb jak na postoju).
export const unpackScooter = (s) => ({ ...noTrick(), ...s });

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; // najkrótszą drogą
const blend = (a, b, k, names) => Object.fromEntries(names.map((name) => [name, ANGLES.includes(name) ? turn(a[name] ?? 0, b[name] ?? 0, k) : a[name] + (b[name] - a[name]) * k]));

// Stan pomiędzy a i b (k = 0..1), żeby inni gracze ruszali się płynnie, a nie skakali 10 razy na sekundę.
export function mixStates(a, b, k) {
  if (Math.hypot(b.x - a.x, b.z - a.z) > SNAP) return b;
  const same = a.scooter && b.scooter && a.scooter.model === b.scooter.model;
  return { ...b, ...blend(a, b, k, WALK), scooter: same ? { ...b.scooter, ...blend(a.scooter, b.scooter, k, RIDE) } : b.scooter };
}

export const DELAY = 0.15; // sekundy: tyle za prawdziwym miejscem pokazujemy innych
// samples = [{ time, state }] od najstarszego. Zwraca stan z chwili time - DELAY i wyrzuca niepotrzebne próbki.
export function sampleAt(samples, time) {
  const when = time - DELAY;
  while (samples.length > 1 && samples[1].time <= when) samples.shift();
  const [a, b] = samples;
  if (!a) return null;
  if (!b || when <= a.time) return a.state;
  return mixStates(a.state, b.state, (when - a.time) / (b.time - a.time));
}
