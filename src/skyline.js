// Wysokie budowle widać z drugiego końca miasta, choć domy znikają już po kilkuset metrach. Same liczby, bez grafiki.
// Daleka rzecz stoi w tym samym kierunku, ale bliżej i jest odpowiednio mniejsza, więc z oczu wygląda dokładnie tak samo.
export const REACH = 440; // metry: dalej kamera już prawie nic nie rysuje

// spot = prawdziwe miejsce, eye = kamera. Zwraca { x, y, z, scale, haze }, haze = ile zasłania mgiełka (0..1).
export function placeFar(spot, eye) {
  const [dx, dy, dz] = [spot.x - eye.x, spot.y - eye.y, spot.z - eye.z];
  const distance = Math.hypot(dx, dz);
  const haze = 0.86 * (1 - Math.exp(-distance / 3600));
  if (distance <= REACH) return { x: spot.x, y: spot.y, z: spot.z, scale: 1, haze };
  const scale = (REACH + Math.min(50, distance / 200)) / distance; // dalsze są ciut dalej, żeby dobrze się zasłaniały
  return { x: eye.x + dx * scale, y: eye.y + dy * scale, z: eye.z + dz * scale, scale, haze };
}

// Ile zostało z budowli po bombie: 1 = cała, 0.04 = gruz. at = { x, y, z, w }, low = siła, jak w cityShader.js.
export function standing(spot, at, low) {
  const wave = Math.max(0, Math.min(1, (at.z - Math.hypot(spot.x - at.x, spot.z - at.y)) / at.w));
  return 1 - 0.96 * low * wave * wave * (3 - 2 * wave);
}

// Co stoi na horyzoncie. rings = okrągłe bryły elektrowni z mapy: { x, z, wide }.
// Elektrownia Rybnik ma dwie szerokie chłodnie i kominy. Wysokości są przybliżone.
export function plantShapes(rings) {
  const chimneys = rings.filter((r) => r.wide < 60).sort((a, b) => b.wide - a.wide);
  const heights = [300, 260, 120, 90];
  return [
    ...rings.filter((r) => r.wide >= 60).map((r) => ({ ...r, kind: 'cooling', h: 120 })),
    ...chimneys.map((r, i) => ({ ...r, kind: 'chimney', h: heights[Math.min(i, heights.length - 1)] })),
  ];
}
