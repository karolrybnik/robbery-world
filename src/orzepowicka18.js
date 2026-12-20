// Elewacja bloku Orzepowicka 18: układ kolorów i okien jak na prawdziwym bloku, narysowany od nowa (bez żadnego zdjęcia bloku).
// Same liczby. Ściany składa z tego marokoFacades.js, a wejścia, napis i rynnę rysuje orzepowicka18Model.js.
const FLOORS = 11;
const YELLOW = '#dcae35';
const GREEN = '#868c5a';
const STAIRS = '#a8a68e';
const BASE = '#b3b293';
const DOORWAY = '#8a8069';

// Pół ściany od ulicy, licząc od rogu: ile okien w rzędzie i jakie to kolory. Drugie pół to lustrzane odbicie.
const SECTIONS = [
  { part: 'end', windows: 2 }, { part: 'green', windows: 2 }, { part: 'stairs', windows: 1 }, { part: 'middle', windows: 4 },
];
const HALF = 9; // okien w połowie ściany
export const STAIRS_AT = 4.5 / (HALF * 2); // środek klatki schodowej (część długości ściany)
const THREES = [0, 3, 6, 9]; // na tych piętrach obok klatki są trzy wąskie okna zamiast dwóch szerokich

function colorOf(part, floor) {
  if (part === 'stairs') return floor ? STAIRS : DOORWAY;
  if (floor === 8 || floor === 9) return YELLOW;
  if (part === 'green' || floor === 6) return GREEN;
  return floor < 2 ? BASE : undefined; // undefined = zwykły kolor bloku
}

// Ściana od ulicy. Kawałek: t = od-do (0-1 długości), y = od-do (0-1 wysokości), color, window = numer okna (null = sam tynk).
export function frontWall() {
  const pieces = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    const add = (from, to, color, window) => {
      for (const t of [[from, to], [HALF * 2 - to, HALF * 2 - from]]) {
        pieces.push({ t: t.map((v) => v / (HALF * 2)), y: [floor / FLOORS, (floor + 1) / FLOORS], color, window });
      }
    };
    let at = 0;
    for (const { part, windows } of SECTIONS) {
      const color = colorOf(part, floor);
      const look = (i) => (part === 'stairs' && !floor ? null : at * 5 + i * 3 + floor * 7); // raz firanka, raz niebo w szybie
      const narrow = THREES.includes(floor) && ['green', 'middle'].includes(part);
      if (narrow) for (let i = 0; i < 3; i++) add(at + (i * 2) / 3, at + ((i + 1) * 2) / 3, color, look(i));
      for (let i = narrow ? 2 : 0; i < windows; i++) add(at + i, at + i + 1, color, look(i));
      at += windows;
    }
  }
  return pieces;
}

// Boczna ściana bez okien: na dole ciemniej, wyżej zielony pas i żółty prostokąt z napisem. Zaczynają się przy ścianie od ulicy (t = 0).
export const PLATE = { t: [0, 0.82], y: [8 / FLOORS, 10 / FLOORS] }; // żółty prostokąt
export function sideWall() {
  const stripe = (from, to, width, color) => [
    { t: [0, width], y: [from, to], color, window: null },
    ...(width < 1 ? [{ t: [width, 1], y: [from, to], window: null }] : []),
  ];
  return [
    ...stripe(0, 2 / FLOORS, 1, BASE), ...stripe(2 / FLOORS, 6 / FLOORS, 1), ...stripe(6 / FLOORS, 7 / FLOORS, 0.9, GREEN),
    ...stripe(7 / FLOORS, 8 / FLOORS, 1), ...stripe(...PLATE.y, PLATE.t[1], YELLOW), ...stripe(10 / FLOORS, 1, 1),
  ];
}
