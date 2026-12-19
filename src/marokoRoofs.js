// Spadziste dachy domów na mapie Maroko-Nowiny. Same liczby, bez grafiki.
// Dach idzie dokładnie po kształcie domu (także z wcięciami), więc nic nie wisi w powietrzu.
import { edgesOf, lengthOf } from './marokoFacades.js';

const dot = (p, axis) => p[0] * axis[0] + p[1] * axis[1];
const range = (ring, axis) => {
  const values = ring.map((p) => dot(p, axis));
  return [Math.min(...values), Math.max(...values)];
};

// Kalenica (szczyt) biegnie środkiem, wzdłuż dłuższego boku domu. dir = wzdłuż niej, side = w poprzek.
// front = [x, z]: gdy podany, dach opada w tę stronę. Zwraca null, gdy dom ma zbyt dziwny kształt (wtedy dach zostaje płaski).
export function gableRoof(ring, area, front = null) {
  const [a, b] = edgesOf(ring).reduce((best, edge) => (lengthOf(edge) > lengthOf(best) ? edge : best));
  const l = lengthOf([a, b]);
  let dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  let side = [-dir[1], dir[0]];
  const size = (axis) => range(ring, axis)[1] - range(ring, axis)[0];
  if (area < size(dir) * size(side) * 0.6) return null;
  if (front ? Math.abs(dot(dir, front)) > Math.abs(dot(side, front)) : size(side) > size(dir)) [dir, side] = [side, dir];
  const [from, to] = range(ring, side);
  const half = (to - from) / 2;
  const rise = Math.min(3.5, half * 0.76);
  const across = (p) => dot(p, side) - (from + to) / 2; // ile metrów od kalenicy
  return { dir, side, half, rise, across, along: (p) => dot(p, dir), heightAt: (p) => rise * (1 - Math.abs(across(p)) / half) };
}

// Punkt, w którym odcinek a-b przecina kalenicę (albo null).
function crossing(roof, a, b) {
  const [p, q] = [roof.across(a), roof.across(b)];
  if (p * q >= 0) return null;
  const t = p / (p - q);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Tnie trójkąt dachu wzdłuż kalenicy. Zwraca kawałki { way: 1 lub -1 (która połać), points }.
export function splitAtRidge(roof, triangle) {
  return [1, -1].map((way) => {
    const points = [];
    triangle.forEach((a, i) => {
      if (roof.across(a) * way >= 0) points.push(a);
      const cut = crossing(roof, a, triangle[(i + 1) % 3]);
      if (cut) points.push(cut);
    });
    return { way, points };
  }).filter(({ points }) => points.length > 2);
}

// Kawałki ściany od góry piętra do dachu: { a, b, tops: [wysokość nad a, wysokość nad b] }.
export function wallsUnderRoof(roof, ring) {
  return edgesOf(ring).flatMap(([a, b]) => {
    const cut = crossing(roof, a, b);
    const parts = cut ? [[a, cut], [cut, b]] : [[a, b]];
    return parts.map(([p, q]) => ({ a: p, b: q, tops: [roof.heightAt(p), roof.heightAt(q)] }));
  }).filter(({ a, b, tops }) => lengthOf([a, b]) > 0.01 && Math.max(...tops) > 0.01);
}

// Ten sam kształt powiększony o size metrów z każdej strony: dach wystaje trochę za ściany.
export function widen(ring, size) {
  const outward = ([a, b]) => [(b[1] - a[1]) / lengthOf([a, b]), -(b[0] - a[0]) / lengthOf([a, b])];
  const clean = ring.filter((p, i) => lengthOf([p, ring[(i + 1) % ring.length]]) > 0.4); // bez malutkich ząbków
  return clean.map((p, i) => {
    const m = outward([clean[(i + clean.length - 1) % clean.length], p]);
    const n = outward([p, clean[(i + 1) % clean.length]]);
    const stretch = size / Math.max(0.5, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * stretch, p[1] + (m[1] + n[1]) * stretch];
  });
}
