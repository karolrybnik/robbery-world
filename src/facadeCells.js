// Pola wspólnego obrazka fasad (districtAtlas.js): 10 kolumn × 10 rzędów po 192 px. Gdzie w polu jest otwór okna,
// drzwi albo bramy. Z tych samych liczb rysuje się obrazek i liczy wnęka oraz pokój w shaderze (facadeShader.js).
export const CELL = 192;
const WIDTHS = [96, 112, 88, 121, 99];
// Od którego pola, szerokość (null = z WIDTHS), wysokość i odległość od góry w pikselach, głębokość wnęki w metrach.
const KINDS = [
  { from: 0, w: null, h: 93, y: 40, deep: 0.13 }, // okna
  { from: 60, w: 168, h: 62, y: 58, deep: 0.1 }, // rząd małych okienek (pas pod dachem, półpiętra)
  { from: 70, w: 137, h: 139, y: 38, deep: 0.16 }, // okna balkonowe
  { from: 80, w: 74, h: 148, y: 42, deep: 0.2 }, // wejścia
  { from: 90, w: 164, h: 133, y: 57, deep: 0.17 }, // bramy garażowe
  { from: 94, w: 164, h: 128, y: 62, deep: 0.12 }, // witryny
];
export const BLIND = 98; // od tego pola ściany bez okien

export function openingOf(id) {
  if (id >= BLIND) return null;
  const { w, h, y, deep } = KINDS.findLast(({ from }) => id >= from);
  const width = w ?? WIDTHS[id % 5];
  return { x: (CELL - width) / 2, y, w: width, h, deep };
}

const f = (v) => v.toFixed(4);
// To samo dla karty graficznej: vec4(lewo, dół, prawo, góra) w ułamkach pola, od dołu do góry. Poza oknami zwraca pusty otwór.
export const openingShader = `
vec4 openingOf(float id,out float deep){
  float k=mod(id,5.);
  float w=k<.5?${f(WIDTHS[0])}:k<1.5?${f(WIDTHS[1])}:k<2.5?${f(WIDTHS[2])}:k<3.5?${f(WIDTHS[3])}:${f(WIDTHS[4])};
  float h=${f(KINDS[0].h)},y=${f(KINDS[0].y)};
  deep=${f(KINDS[0].deep)};
  ${KINDS.slice(1).map((kind) => `if(id>${kind.from - 0.5}){w=${f(kind.w)};h=${f(kind.h)};y=${f(kind.y)};deep=${f(kind.deep)};}`).join('\n  ')}
  if(id>${BLIND - 0.5})return vec4(2.);
  return vec4(.5-w/${2 * CELL}.,1.-(y+h)/${CELL}.,.5+w/${2 * CELL}.,1.-y/${CELL}.);
}`;

// Każde okno dostaje własny numer pokoju: całkowita część współrzędnej obrazka (obrazek się powtarza, więc wygląd jest ten sam).
const ROOMS = 61;
export function cellUV(id, column = 0, floor = 0) {
  const [x, y] = [id % 10, Math.floor(id / 10)];
  const [i, j] = [column % ROOMS, floor % ROOMS];
  return { u: [i + (x + 0.016) / 10, i + (x + 0.984) / 10], v: [j + 1 - (y + 0.984) / 10, j + 1 - (y + 0.016) / 10] };
}
