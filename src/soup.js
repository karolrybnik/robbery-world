// Luźne trójkąty domu, który obrywa z bazooki: dzielenie na mniejsze i wycinanie dziur. Same liczby, bez grafiki.
// Zupa: { sizes: { position: 3, uv: 2, ... }, data: { position: [liczby], ... } }, każdy trójkąt to trzy punkty po kolei.

export const createSoup = (sizes) => ({ sizes, data: Object.fromEntries(Object.keys(sizes).map((name) => [name, []])) });
export const countOf = (soup) => soup.data.position.length / 9;

// Trójkąt jako lista trzech punktów, a punkt = { position: [x, y, z], uv: [u, v], ... }.
export function triangleAt({ sizes, data }, i) {
  return [0, 1, 2].map((k) => Object.fromEntries(Object.entries(sizes).map(([name, size]) => {
    const start = (i * 3 + k) * size;
    return [name, data[name].slice(start, start + size)];
  })));
}

export function addTriangle({ sizes, data }, corners) {
  for (const corner of corners) for (const name of Object.keys(sizes)) data[name].push(...corner[name]);
}

export const middleOf = (corners) => [0, 1, 2].map((n) => (corners[0].position[n] + corners[1].position[n] + corners[2].position[n]) / 3);
const between = (a, b) => Object.fromEntries(Object.keys(a).map((name) => [name, a[name].map((v, n) => (v + b[name][n]) / 2)]));
const far2 = ({ position: a }, { position: b }) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// Przecina trójkąt w połowie najdłuższego boku tak długo, aż każdy bok będzie krótszy niż limitOf(trójkąt).
function halve(corners, limitOf, out, depth) {
  const sides = [far2(corners[0], corners[1]), far2(corners[1], corners[2]), far2(corners[2], corners[0])];
  const longest = Math.max(...sides);
  if (depth > 14 || longest <= limitOf(corners, Math.sqrt(longest)) ** 2) return void out(corners);
  const i = sides.indexOf(longest);
  const [a, b, c] = [corners[i], corners[(i + 1) % 3], corners[(i + 2) % 3]];
  const half = between(a, b);
  halve([a, half, c], limitOf, out, depth + 1);
  halve([half, b, c], limitOf, out, depth + 1);
}

// Nowa zupa z drobniejszych trójkątów. limitOf(trójkąt, najdłuższy bok) = jak długi może być bok. keep(trójkąt) = które zostają.
export function refine(soup, limitOf, keep = () => true) {
  const next = createSoup(soup.sizes);
  for (let i = 0; i < countOf(soup); i++) {
    halve(triangleAt(soup, i), limitOf, (corners) => { if (keep(corners)) addTriangle(next, corners); }, 0);
  }
  return next;
}

// Dokłada zupę do drugiej, takiej samej.
export function pour(from, into) {
  for (const name of Object.keys(into.sizes)) {
    const [values, out] = [from.data[name], into.data[name]];
    for (let k = 0; k < values.length; k++) out.push(values[k]);
  }
  return into;
}

// Poszarpana dziura w ścianie: kula o promieniu r z nierównym brzegiem. Zmienia zupę na miejscu (cały wieżowiec to za dużo do przepisywania)
// i zwraca, ile trójkątów wypadło.
export function punch(soup, { x, y, z, r }) {
  const reach = r * 1.6;
  const distance = (corners) => {
    const [mx, my, mz] = middleOf(corners);
    return Math.hypot(mx - x, my - y, mz - z);
  };
  const edge = (corners) => {
    const [mx, my, mz] = middleOf(corners);
    const turn = Math.atan2(my - y, Math.hypot(mx - x, mz - z) * Math.sign(mx - x + (mz - z) * 0.7 || 1));
    return r * (0.86 + 0.16 * Math.sin(turn * 5 + x) + 0.12 * Math.sin(turn * 11 + z));
  };
  const near = createSoup(soup.sizes);
  const p = soup.data.position;
  const misses = (i, at) => (p[i] > at + reach && p[i + 3] > at + reach && p[i + 6] > at + reach) || (p[i] < at - reach && p[i + 3] < at - reach && p[i + 6] < at - reach);
  for (let t = 0, total = countOf(soup); t < total; t++) {
    const i = t * 9;
    if (misses(i, x) || misses(i + 1, y) || misses(i + 2, z)) continue;
    addTriangle(near, triangleAt(soup, t));
    for (let k = 0; k < 9; k++) p[i + k] = 0; // stary trójkąt znika, a jego resztki dopisujemy na końcu
  }
  let cut = 0;
  const left = refine(near, (corners, side) => (distance(corners) - side < reach ? Math.max(0.45, r * 0.24) : Infinity), (corners) => {
    const stays = distance(corners) > edge(corners);
    if (!stays) cut++;
    return stays;
  });
  pour(left, soup);
  return cut;
}
