// Gdzie na mapie okolicy (landscapeMap.js) leży dane miejsce miasta. 1 piksel = 1 m. Same liczby, bez grafiki.
// Mapa powtarza się jak tapeta: kwadraty miasta trafiają na nią po kolei, a nowy zastępuje taki, który jest 2 km dalej.
import { TILE_SIZE } from './rybnikCity.js';

export const SPAN = TILE_SIZE * 8;
// Kanał A = wysokość terenu: 1 to low metrów, każdy następny o step wyżej. 0 = tego kwadratu jeszcze nie narysowano.
export const LAND = { low: -45, step: 0.6 };

const wrap = (metres) => ((Math.floor(metres) % SPAN) + SPAN) % SPAN;
export const pixelAt = (x, z) => 4 * (wrap(x) + wrap(z) * SPAN);

// Lewy górny piksel kwadratu o środku (x, z).
export const cornerOf = ({ x, z }) => ({ x: wrap(x - TILE_SIZE / 2), y: wrap(z - TILE_SIZE / 2) });

export const encodeLand = (height) => Math.max(1, Math.min(255, 1 + Math.round((height - LAND.low) / LAND.step)));
export const decodeLand = (value) => LAND.low + (value - 1) * LAND.step;

// Czy w tym miejscu i 2 m dookoła jest sama trawa (bez dróg, domów i pni drzew).
export function isOpen(data, x, z) {
  return data[pixelAt(x, z) + 3] > 0
    && [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dz]) => {
      const i = pixelAt(x + dx, z + dz);
      return data[i + 2] <= 15 && data[i + 1] <= 120;
    });
}
