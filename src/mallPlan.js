// Które budynki dostają własny model i jak podzielić ścianę galerii na przęsła. Same liczby, bez grafiki.
import { signedArea } from './marokoMap.js';

const HALL = { area: 2500, deep: 38 }; // hala jest duża i głęboka, a blok mieszkalny długi i wąski (ok. 12 m)
const BIG = 3000; // m²: od takiej wielkości market wygląda jak galeria

// Nazwa modelu z cityPlaces.js albo null (zwykły dom).
export function placeKind(b, ring) {
  if (b.closed || b.photo || b.design || b.truck) return null;
  if (b.place) return b.place; // 'substation' i 'cottage' z orzepowickaPassage.js
  if (b.sign === 'BAZYLIKA' && b.t) return 'basilica';
  if (b.sign === 'RATUSZ' && b.t) return 'townHall';
  if (b.sign === 'DWORZEC PKP') return 'station';
  if (isPlant(b)) return 'plant';
  const named = ['FOCUS PARK', 'RYBNIK PLAZA', 'HERMES'].includes(b.sign);
  if (named || (b.sign && b.k === 'shop' && Math.abs(signedArea(ring)) > BIG)) return 'mall';
  return isHall(b, ring) ? 'hall' : null;
}

// Hale fabryk, magazynów i kotłownie elektrowni są na mapie zwykłymi „blokami”, więc poznajemy je po kształcie.
function isHall(b, ring) {
  if (b.k !== 'block' || b.sign || b.a || b.t || ring.length > 60) return false; // bardzo poszarpany obrys to raczej szkoła niż hala
  const area = Math.abs(signedArea(ring));
  const around = ring.reduce((sum, [x, z], i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - z), 0);
  return area > HALL.area && (4 * area) / around > HALL.deep;
}

// Kominy i chłodnie elektrowni: na mapie to okrągłe bryły o wysokości 60 m nad Zalewem. Rysuje je powerPlant.js.
// Zburzony ma na mapie wysokość gruzu, a prawdziwą w whole (fellFlow.js).
export const isPlant = (b) => (b.whole ?? b.h) === 60 && b.p[1] < -3600 && b.p[1] > -4100;

// Przęsła po ok. 6 m: 'shop' = witryna na dole, 'glass' = szkło na całą wysokość, 'accent' = kolorowy pas, 'panel' = sama okładzina.
// Hala ma inaczej: 'strip' = pas okien pod dachem, 'gate' = brama.
export function mallBays(length, height, hall = false) {
  if (length < 5) return [{ from: 0, to: length, kind: 'panel' }];
  const count = Math.max(1, Math.round(length / 6));
  const middle = Math.floor(count / 2);
  return Array.from({ length: count }, (_, i) => {
    let kind = i % 2 ? 'shop' : 'panel';
    if (i % 5 === 3) kind = 'accent';
    if (hall) kind = i % 7 === 3 ? 'gate' : i % 7 === 6 ? 'panel' : 'strip';
    else if (count > 4 && height > 10 && Math.abs(i - middle) <= 1) kind = 'glass'; // wejście główne
    return { from: (i / count) * length, to: ((i + 1) / count) * length, kind };
  });
}

// Od jakiej do jakiej wysokości jest szkło albo brama. null = pełna ściana.
export function bayOpening(kind, h) {
  const shop = Math.min(4.6, h * 0.68);
  return { shop: [0.25, shop], gate: [0.25, shop], glass: [0.25, h - 1.2], strip: [h * 0.62, h * 0.82] }[kind] ?? null;
}
