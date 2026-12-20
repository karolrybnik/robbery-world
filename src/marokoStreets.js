// Nazwy ulic w Escooter Life: przy jakiej ulicy stoimy i gdzie napisać nazwy na mapie (M). Same liczby, bez rysowania.
import { closestOnSegment, toPoints } from './marokoMap.js';

export const NEAR_STREET = 25; // tyle metrów od ulicy jeszcze pokazujemy jej nazwę
export const MAX_ZOOM = 60; // zoom 1 = całe miasto
export const START_ZOOM = 5; // po otwarciu mapy widać okolicę gracza
const LABEL_GAP = 14; // tyle pikseli odstępu między napisami

// "Budowlanych" → "ul. Budowlanych", ale "Rondo Mazamet" zostaje bez zmian.
export function streetLabel(name) {
  return /^(Rondo|Osiedle|Plac|Aleja|Bulwary)/.test(name) ? name : `ul. ${name}`;
}

// Nazwa najbliższej ulicy albo null, gdy żadnej nie ma w pobliżu.
export function nearestStreet(x, z, roads) {
  let best = NEAR_STREET;
  let name = null;
  for (const road of roads) {
    if (!road.n) continue;
    for (let i = 2; i < road.p.length; i += 2) {
      const c = closestOnSegment(x, z, road.p[i - 2], road.p[i - 1], road.p[i], road.p[i + 1]);
      const distance = Math.hypot(x - c.x, z - c.z);
      if (distance < best) [best, name] = [distance, road.n];
    }
  }
  return name;
}

// Wymiary dzielnicy (prostokąt dookoła muru).
export function boundsOf(wall) {
  const points = toPoints(wall);
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

// Jak przeliczyć metry na piksele. zoom 1 = cała dzielnica, center = co jest na środku obrazka.
export function districtView(bounds, width, height, { zoom = 1, center = null } = {}) {
  const margin = 16;
  const fit = Math.min((width - 2 * margin) / (bounds.maxX - bounds.minX), (height - 2 * margin) / (bounds.maxZ - bounds.minZ));
  const middle = center ?? { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
  return { scale: fit * zoom, x: middle.x, z: middle.z, width, height };
}

export function toScreen(view, x, z) {
  return { x: view.width / 2 + (x - view.x) * view.scale, y: view.height / 2 + (z - view.z) * view.scale };
}

export function toWorld(view, x, y) {
  return { x: view.x + (x - view.width / 2) / view.scale, z: view.z + (y - view.height / 2) / view.scale };
}

// Miejsca na napisy: środek każdego kawałka ulicy i kąt, pod jakim biegnie. Najdłuższe na początku.
export function labelSpots(roads) {
  const spots = roads.filter((r) => r.n).map((r) => {
    const points = toPoints(r.p);
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const length = lengths.reduce((sum, l) => sum + l, 0);
    let left = length / 2;
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    const [a, b] = [points[i], points[i + 1]];
    const t = lengths[i] ? left / lengths[i] : 0;
    let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (angle > Math.PI / 2) angle -= Math.PI; // napis nigdy nie jest do góry nogami
    if (angle <= -Math.PI / 2) angle += Math.PI;
    if (r.n.startsWith('Rondo')) angle = 0; // rondo jest okrągłe, więc napis poziomo
    return { name: r.n, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, angle, length };
  });
  return spots.sort((a, b) => b.length - a.length);
}

// Wybiera napisy, które się zmieszczą i nie wejdą na siebie. Każda nazwa najwyżej raz. widthOf(tekst) = szerokość w pikselach.
export function pickLabels(spots, view, widthOf) {
  const taken = [];
  const done = new Set();
  const labels = [];
  for (const spot of spots) {
    if (done.has(spot.name)) continue;
    const at = toScreen(view, spot.x, spot.z);
    if (at.x < 0 || at.y < 0 || at.x > view.width || at.y > view.height) continue;
    const half = widthOf(spot.name) / 2;
    const dots = [];
    for (let s = -half; s <= half + 5; s += 6) dots.push([at.x + Math.cos(spot.angle) * s, at.y + Math.sin(spot.angle) * s]);
    if (dots.some(([x, y]) => taken.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < LABEL_GAP))) continue;
    taken.push(...dots);
    done.add(spot.name);
    labels.push({ name: spot.name, x: at.x, y: at.y, angle: spot.angle });
  }
  return labels;
}
