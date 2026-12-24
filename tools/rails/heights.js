// Wysokość torów: nasypy i wykopy są już w modelu terenu, ale mostów w nim nie ma, a kolej nie skacze po każdej nierówności.
// Wszystkie tory liczymy razem jak jedną sieć sprężyn, więc w rozjazdach nic się nie rozjeżdża w pionie.
export function levelTracks(tracks, { land, crossings, lift }) {
  const spots = []; // { y, want, weight, near: [spot] }
  const ends = new Map(); // węzeł → wspólny punkt kilku torów
  const link = (a, b) => { a.near.push(b); b.near.push(a); };
  for (const t of tracks) {
    t.spots = t.points.map(([x, z], i) => {
      const node = i === 0 ? t.from : i === t.points.length - 1 ? t.to : null;
      if (node !== null && ends.has(node)) return ends.get(node);
      const [a, b] = [t.points[Math.max(0, i - 1)], t.points[Math.min(t.points.length - 1, i + 1)]];
      const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const side = [-(b[1] - a[1]) / far, (b[0] - a[0]) / far];
      const heights = [-1.6, 0, 1.6].map((k) => land(x + side[0] * k, z + side[1] * k)).sort((p, q) => p - q);
      const crossing = crossings.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 9);
      const spot = { x, z, want: (crossing ? land(x, z) + 0.06 : heights[1] + lift), weight: crossing ? 4 : 0.2, near: [] };
      if (t.bridge || t.tunnel) spot.weight = 0;
      spots.push(spot);
      if (node !== null) ends.set(node, spot);
      return spot;
    });
    t.spots.slice(1).forEach((spot, i) => link(t.spots[i], spot));
  }
  // Tuż przy moście teren opada do ulicy pod nim, więc i tam nie wierzymy terenowi.
  for (const t of tracks) if (t.bridge || t.tunnel) for (const end of [t.spots[0], t.spots.at(-1)]) for (const n of end.near) if (!t.spots.includes(n)) n.weight = Math.min(n.weight, 0.02);
  const free = spots.filter((s) => s.weight < 0.1);
  for (const s of spots) s.y = s.want;
  // Najpierw mosty: prosta między przyczółkami.
  for (let i = 0; i < 4000; i++) for (const s of free) if (s.near.length) s.y = s.near.reduce((sum, n) => sum + n.y, 0) / s.near.length;
  for (const s of free) s.want = s.y;
  const settle = (times) => {
    for (let i = 0; i < times; i++) for (const s of spots) {
      if (s.near.length) s.y = (s.want * s.weight + s.near.reduce((sum, n) => sum + n.y, 0)) / (s.weight + s.near.length);
    }
  };
  for (const s of free) s.weight = 0.02;
  settle(150);
  // Pojedynczy dołek albo garb to przepust lub mostek, którego nie ma w danych: tor idzie prosto.
  for (let round = 0; round < 3; round++) {
    for (const s of spots) if (s.weight < 1 && Math.abs(s.y - s.want) > 0.35) s.weight = 0.015;
    settle(150);
  }
  for (const t of tracks) t.y = t.spots.map((s) => s.y);
}
