// Wzory na ubrania i kaski. Same liczby, bez grafiki (maluje je riderCloth.js).
// at(u, v): u = dookoła (0 i 1 to plecy, 0.5 to przód), v = od dołu (0) do góry (1). Wynik: 0 = kolor 1, 1 = kolor 2.
const TURN = Math.PI * 2;
const part = (v) => v - Math.floor(v);
const on = (yes) => (yes ? 1 : 0);
const zigzag = (v) => Math.abs(part(v) * 2 - 1);
const blobs = (u, v) => Math.sin(TURN * (3 * u + 0.3 * Math.sin(9 * v))) + Math.sin(TURN * (2 * u - 1.7 * v)) + Math.sin(TURN * (5 * u + 2.3 * v + 0.4)) * 0.7;

// Kratki cols x rows: gdzie jesteśmy w swojej kratce (-1..1), co drugi rząd przesunięty.
function cell(u, v, cols, rows) {
  const row = Math.floor(v * rows);
  return [part(u * cols + (row % 2) * 0.5) * 2 - 1, part(v * rows) * 2 - 1];
}

export const PATTERNS = [
  { id: 'plain', name: 'Gładki', at: () => 0 },
  { id: 'hoops', name: 'Paski w poprzek', at: (u, v) => on(part(v * 6) < 0.5) },
  { id: 'lines', name: 'Paski w dół', at: (u) => on(part(u * 14) < 0.4) },
  { id: 'check', name: 'Szachownica', at: (u, v) => (Math.floor(u * 16) + Math.floor(v * 8)) % 2 },
  { id: 'plaid', name: 'Krata', at: (u, v) => (on(part(u * 8) < 0.4) + on(part(v * 5) < 0.4)) / 2 },
  { id: 'half', name: 'Pół na pół', at: (u) => on(part(u) < 0.5) },
  { id: 'fade', name: 'Przejście', at: (u, v) => Math.max(0, Math.min(1, 1.25 - v * 1.5)) },
  { id: 'camo', name: 'Moro', at: (u, v) => (blobs(u, v) > 0.5 ? 1 : blobs(u + 0.37, v * 1.3 + 2) > 0.7 ? 0.5 : 0) },
  { id: 'swirl', name: 'Kolorowe fale', at: (u, v) => 0.5 + 0.5 * Math.sin(TURN * (2 * v + u) + 1.6 * blobs(u, v)) },
  { id: 'flames', name: 'Płomienie', at: (u, v) => on(v < 0.22 + 0.4 * zigzag(u * 7 + 0.08 * Math.sin(v * 20)) ** 1.6 * (0.7 + 0.3 * Math.sin(TURN * 3 * u))) },
  { id: 'zigzag', name: 'Zygzak', at: (u, v) => on(Math.abs(v - 0.42 - 0.16 * zigzag(u * 8)) < 0.07) },
  { id: 'dots', name: 'Kropki', at: (u, v) => on(Math.hypot(...cell(u, v, 10, 7)) < 0.6) },
  { id: 'stars', name: 'Gwiazdki', at: (u, v) => {
    const [x, y] = cell(u, v, 8, 5);
    return on(Math.hypot(x, y) < 0.42 + 0.3 * Math.cos(5 * Math.atan2(x, y)));
  } },
  { id: 'carbon', name: 'Karbon', at: (u, v) => 0.35 * ((Math.floor(u * 48) + Math.floor(v * 32)) % 2) },
];
export const patternAt = (id, u, v) => PATTERNS.find((p) => p.id === id).at(u, v);
