// Identyfikatory dróg OSM (obrysów budynków), niezależne od indeksów w pliku mapy.
// Kalibracja zdjęcia Kamila Czaińskiego z 30.09.2022 w układzie 1960 × 1470.
// Każda krawędź obrazu: x góry, y góry, x dołu, y dołu.
export const SIX = 35553219;
export const FOUR = 35553225;
export const SIDES = [
  { way: SIX, normal: [.22,-.98], left: [235,265,231,1034], right: [1011,590,1021,1024], columns: 36 },
  { way: SIX, normal: [.98,.22], left: [94,349,80,1032], right: [232,267,229,1034], columns: 10, end: true },
  { way: FOUR, normal: [.98,.23], left: [1022,684,1030,1023], right: [1765,532,1791,1035], columns: 36 },
];
export function photoSide(way, [a,b]) {
  const x = b[1]-a[1], z = a[0]-b[0];
  return SIDES.find(s => s.way === way && s.normal[0]*x+s.normal[1]*z > .96*Math.hypot(x,z));
}

// Odleglejsze okna zajmują na zdjęciu mniej pikseli. Współczynnik wynika z proporcji wysokości.
export function photoUV(side, t, down) {
  const {left:l, right:r} = side;
  const ratio = (l[3]-l[1])/(r[3]-r[1]);
  const s = t*ratio/(1-t+t*ratio);
  const x = l[0]*(1-s)+r[0]*s;
  const y = l[1]*(1-s)+r[1]*s;
  const px = x+(l[2]*(1-s)+r[2]*s-x)*down;
  const py = y+(l[3]*(1-s)+r[3]*s-y)*down;
  return [(px-72)/1728, 1-(py-252)/776];
}

// Pierwszy pas to attyka. Zasłonięte fragmenty zastępujemy pasem z innego piętra
// tej samej elewacji. Nie kopiujemy samochodów, tablic ani chodnika na ściany.
export function sourceRow(side, col, row) {
  if (row < 0) return row;
  if (side.end) return row >= 7 ? 6 : row;
  if (side.way === SIX) {
    if (row === 10) return col >= 4 && col < 10 ? 6 : 3;
    if (row === 9 && col < 4) return 6;
    if (row === 9 && col >= 20) return 3;
    if ((row === 5 || row === 6) && col >= 20 && col <= 23) return 3;
    if (row >= 8 && col >= 8 && col < 10) return 5;
  } else {
    if (col >= 16 && row >= 2) return 0;
    if (col >= 24 && col < 30 && row === 1) return 0;
    if (row === 10) return 4;
    if (col >= 10 && col < 16 && row >= 6) return row-5;
    if (row >= 8) return 4;
  }
  return row;
}

export const boundary = row => row < 0 ? 0 : .05 + .95*row/11;

// Fragment żółtego pasa przesłonięty słupem pochodzi z sąsiednich okien.
export function sourceColumn(side, col, row, dx) {
  if (side.way === SIX && !side.end && row >= 7 && row <= 8) {
    // Pierwsza przerwa przed oknem wypada nieco przed granicą kolumny 15.
    if (col === 20) return col+dx*.53;
    if (col >= 21 && col < 33) return 14.66 + (col-21)%6 + dx;
  }
  return col+dx;
}
