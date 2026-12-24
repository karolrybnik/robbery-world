// Jak nachylenie ulicy zmienia ruch: ciężar ciągnie w dół, pod górę jest wolniej. Same liczby, bez grafiki.
// Bez modelu terenu wszystko jest płaskie, więc niczego nie zmienia.
import { roadSlope } from './terrain.js';

const GRAVITY = 9.81;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Ile m/s² zabiera (+, pod górę) albo dokłada (-, z góry) samo nachylenie. pose = { x, z, heading }.
export const pullOf = (pose) => GRAVITY * Math.sin(roadSlope(pose).pitch);

// Ile razy zmienia się prędkość pojazdu kogoś innego niż gracz. strength: auto prawie nie czuje górki, hulajnoga bota bardziej.
export const PACE = { car: 1.2, bot: 2 };
export const hillPace = (pose, strength) => clamp(1 - strength * Math.tan(roadSlope(pose).pitch), 0.65, 1.15);

// Chodzenie: pod górę wolniej, lekko z góry najszybciej, a bardzo stromo w dół znowu ostrożnie (wzór Toblera).
export const walkPace = (pose) => clamp(Math.exp(-3.5 * (Math.abs(Math.tan(roadSlope(pose).pitch) + 0.05) - 0.05)), 0.45, 1.2);
