// Meble willi i wyposażenie tajnej bazy. Same liczby w układzie willi (lx w prawo, lz w stronę drzwi).
// solid: true = gracz się o to obija. look: wygląd specjalny (złoto, szkło, świecenie, pieniądze, ekran).
import { BASEMENT, PLAN_TABLE, BED } from './villa.js';

const WOOD = 0x3b2a20;
const WHITE = 0xf8f8f6;
const B = BASEMENT.floor; // podłoga piwnicy

// Parter: sypialnia (z tyłu po lewej), salon (z przodu po lewej), jadalnia z kuchnią (z przodu po prawej),
// fortepian i obraz (z tyłu na środku). Środek willi jest wolny: tamtędy idzie się do regału.
export const FURNITURE = [
  // sypialnia
  { ...BED, color: WOOD, solid: true }, // łóżko
  { lx: -7, lz: -5.8, y: 0.45, w: 3, h: 0.25, d: 3.4, color: WHITE }, // materac
  { lx: -7, lz: -5.1, y: 0.7, w: 3.05, h: 0.08, d: 2.2, color: 0x5b2a86 }, // kołdra
  { lx: -7.75, lz: -7.05, y: 0.7, w: 1.1, h: 0.2, d: 0.5, color: WHITE }, // poduszki
  { lx: -6.25, lz: -7.05, y: 0.7, w: 1.1, h: 0.2, d: 0.5, color: WHITE },
  { lx: -7, lz: -7.6, w: 3.6, h: 1.7, d: 0.15, color: 0xd4af37, look: 'gold' }, // złote wezgłowie
  { lx: -9.3, lz: -7.3, w: 0.7, h: 0.6, d: 0.6, color: WOOD, solid: true }, // szafki nocne
  { lx: -4.7, lz: -7.3, w: 0.7, h: 0.6, d: 0.6, color: WOOD, solid: true },
  { lx: -9.3, lz: -7.3, y: 0.6, w: 0.3, h: 0.4, d: 0.3, color: 0xffe9a8, look: 'glow' }, // lampki
  { lx: -4.7, lz: -7.3, y: 0.6, w: 0.3, h: 0.4, d: 0.3, color: 0xffe9a8, look: 'glow' },
  { lx: -10.3, lz: -2.8, w: 0.8, h: 2.5, d: 2.6, color: WHITE, solid: true }, // szafa
  { lx: -7, lz: -5, y: 0.02, w: 5, h: 0.02, d: 5, color: 0x7a1f2b }, // dywan

  // salon
  { lx: -10.55, lz: 3.5, y: 1, w: 0.1, h: 1.4, d: 2.6, color: 0x0b1020, look: 'screen' }, // wielki telewizor
  { lx: -10.35, lz: 3.5, w: 0.6, h: 0.5, d: 3, color: 0x1f1f1f, solid: true }, // szafka pod TV
  { lx: -5.5, lz: 3.5, w: 1.1, h: 0.45, d: 3.4, color: WHITE, solid: true }, // kanapa
  { lx: -4.85, lz: 3.5, w: 0.3, h: 1, d: 3.4, color: WHITE, solid: true }, // oparcie
  { lx: -6.3, lz: 6.4, w: 2.6, h: 0.45, d: 1, color: WHITE, solid: true }, // druga część kanapy (L)
  { lx: -8, lz: 3.5, w: 1, h: 0.42, d: 1.8, color: 0xbfe6ff, look: 'glass', solid: true }, // szklany stolik
  { lx: -7.6, lz: 3.8, y: 0.02, w: 5.5, h: 0.02, d: 6, color: 0xd8c3a5 }, // dywan
  { lx: -10.2, lz: 7.2, w: 0.6, h: 0.6, d: 0.6, color: 0x8d6e63, solid: true }, // donica
  { lx: -10.2, lz: 7.2, y: 0.6, w: 0.9, h: 1.2, d: 0.9, color: 0x2e7d32 }, // roślina

  // jadalnia i kuchnia
  { lx: 6.5, lz: 5, w: 3.2, h: 0.8, d: 1.4, color: WOOD, solid: true }, // stół
  ...[5.4, 6.5, 7.6].flatMap((lx) => [
    { lx, lz: 3.9, w: 0.5, h: 0.5, d: 0.5, color: WHITE, solid: true }, // krzesła
    { lx, lz: 6.1, w: 0.5, h: 0.5, d: 0.5, color: WHITE, solid: true },
  ]),
  { lx: 6.5, lz: 5, y: 0.8, w: 0.6, h: 0.3, d: 0.3, color: 0xd4af37, look: 'gold' }, // złota misa
  { lx: 10.3, lz: 4.5, w: 0.8, h: 1, d: 5, color: 0x222222, solid: true }, // blat kuchenny
  { lx: 10.3, lz: 4.5, y: 1, w: 0.85, h: 0.05, d: 5.05, color: WHITE }, // marmurowy wierzch
  { lx: 10.2, lz: 0.2, w: 0.9, h: 2.2, d: 1, color: 0xb0b7bf, solid: true }, // lodówka

  // fortepian i obraz
  { lx: 1.5, lz: -5.4, w: 1.6, h: 1, d: 2.2, color: 0x0a0a0a, solid: true }, // fortepian
  { lx: 1.5, lz: -6.6, y: 1, w: 1.6, h: 0.9, d: 0.08, color: 0x0a0a0a }, // pulpit
  { lx: 1.5, lz: -7.65, y: 1.4, w: 2.6, h: 1.8, d: 0.05, color: 0xd4af37, look: 'gold' }, // rama
  { lx: 1.5, lz: -7.6, y: 1.55, w: 2.3, h: 1.5, d: 0.05, color: 0x2b6cb0 }, // obraz
];

// Tajna baza w piwnicy. Pieniądze leżą z tyłu po lewej, schody schodzą z tyłu po prawej.
export const BASE_ITEMS = [
  // schowane pieniądze na paletach
  ...[[-9.2, -6.6], [-9.2, -4.2], [-6.6, -6.6]].flatMap(([lx, lz]) => [
    { lx, lz, y: B, w: 2, h: 0.15, d: 1.6, color: 0x9c7a4d, solid: true }, // paleta
    { lx, lz, y: B + 0.15, w: 1.8, h: 1.1, d: 1.4, color: 0x4caf50, look: 'money', solid: true }, // paczki banknotów
  ]),
  { lx: -3.6, lz: -7.1, y: B, w: 2, h: 0.8, d: 1, color: WOOD, solid: true }, // stół ze złotem
  ...[-4.2, -3.6, -3].map((lx) => ({ lx, lz: -7.1, y: B + 0.8, w: 0.5, h: 0.2, d: 0.3, color: 0xffc400, look: 'gold' })),
  { lx: -3.9, lz: -7.1, y: B + 1, w: 0.5, h: 0.2, d: 0.3, color: 0xffc400, look: 'gold' },
  { lx: -3.3, lz: -7.1, y: B + 1, w: 0.5, h: 0.2, d: 0.3, color: 0xffc400, look: 'gold' },

  // stół z planem napadu
  { ...PLAN_TABLE, y: B, color: 0x2b2b2b, solid: true },
  ...[[-1.2, -1.5], [1.2, -1.5], [-1.2, 1.5], [1.2, 1.5]].map(([lx, lz]) => (
    { lx, lz, y: B, w: 0.5, h: 0.5, d: 0.5, color: 0x444444, solid: true } // krzesła
  )),

  // komputery przy przedniej ścianie
  { lx: -4, lz: 7.2, y: B, w: 4.5, h: 0.8, d: 0.9, color: 0x1f1f1f, solid: true },
  ...[-5.4, -4, -2.6].map((lx) => ({ lx, lz: 7.4, y: B + 0.85, w: 1.2, h: 0.75, d: 0.06, color: 0x1e88e5, look: 'screen' })),

  // stojak z bronią na lewej ścianie
  { lx: -10.6, lz: 2, y: B + 0.3, w: 0.1, h: 1.9, d: 3.4, color: 0x5d4037 },
  ...[1, 2, 3].map((k) => ({ lx: -10.45, lz: 2, y: B + 0.4 + k * 0.5, w: 0.12, h: 0.12, d: 2.6, color: 0x2f2f2f })),

  // kanapa, sejf i czerwone światełka
  { lx: 9.9, lz: 3.5, y: B, w: 1, h: 0.45, d: 2.8, color: 0x5d4037, solid: true },
  { lx: 10.45, lz: 3.5, y: B, w: 0.3, h: 1, d: 2.8, color: 0x5d4037, solid: true },
  { lx: 10, lz: -1.6, y: B, w: 1.1, h: 1.5, d: 1.1, color: 0x546e7a, solid: true }, // sejf
  { lx: 0, lz: -7.6, y: BASEMENT.ceiling - 0.15, w: 21, h: 0.08, d: 0.08, color: 0xff1744, look: 'glow' },
  { lx: 0, lz: 7.6, y: BASEMENT.ceiling - 0.15, w: 21, h: 0.08, d: 0.08, color: 0xff1744, look: 'glow' },
];
