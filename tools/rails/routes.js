// Trasy pociągów po prawdziwych torach: najkrótsza droga przez rozjazdy bez zawracania, w każdą stronę po innym torze.
const END = { // gdzie linie wyjeżdżają z mapy (mniej więcej)
  leszczyny: [5000, -1950], sumina: [-2350, -900], zory: [8150, 1420], rydultowy: [-4150, 3400], radlin: [-2000, 5250],
};
const RYBNIK = [1890, 1156];
// kind: pasażerski staje na stacjach, towarowy przejeżdża.
const LINES = [
  { name: 'Racibórz – Katowice', kind: 'pasażerski', via: ['sumina', RYBNIK, 'leszczyny'] },
  { name: 'Racibórz – Pszczyna', kind: 'pasażerski', via: ['rydultowy', RYBNIK, 'zory'] },
  { name: 'Chałupki – Katowice', kind: 'pasażerski', via: ['radlin', RYBNIK, 'leszczyny'] },
  { name: 'węgiel do elektrowni', kind: 'towarowy', via: ['radlin', 'leszczyny'] },
  { name: 'węgiel na Śląsk', kind: 'towarowy', via: ['rydultowy', 'zory'] },
];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function planRoutes(tracks, stations, platforms) {
  tracks.forEach((t, i) => {
    t.id = i;
    t.long = t.points.reduce((sum, p, k) => sum + (k ? gap(p, t.points[k - 1]) : 0), 0);
  });
  const at = new Map();
  const put = (node, move) => node !== null && at.set(node, [...(at.get(node) ?? []), move]);
  for (const t of tracks) {
    if (t.old) continue;
    put(t.from, { t, way: 1 });
    put(t.to, { t, way: -1 });
  }
  const pointsOf = ({ t, way }) => (way > 0 ? t.points : [...t.points].reverse());
  const heading = (a, b) => [(b[0] - a[0]) / gap(a, b), (b[1] - a[1]) / gap(a, b)];
  const smooth = (move, next) => {
    const [p, q] = [pointsOf(move), pointsOf(next)];
    const [u, v] = [heading(p.at(-2), p.at(-1)), heading(q[0], q[1])];
    return u[0] * v[0] + u[1] * v[1] > 0.9;
  };
  // busy = tory, którymi inne pociągi jeżdżą już w drugą stronę (tor i kierunek): omijamy je, gdy się da. Dzięki temu każdy tor ma jeden kierunek.
  const cost = ({ t, way }, busy) => t.long * ((t.main ? 1 : t.yard ? 6 : 2.2) * (t.wire ? 1 : 5)) + (busy.has(`${t.id} ${-way}`) ? 4 * t.long + 600 : 0);

  function search(starts, goal, busy) {
    const open = starts.map((move) => ({ move, far: cost(move, busy), back: null }));
    const seen = new Map();
    while (open.length) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (open[i].far < open[best].far) best = i;
      const [now] = open.splice(best, 1);
      const key = `${now.move.t.id} ${now.move.way}`;
      if (seen.has(key)) continue;
      seen.set(key, now);
      if (goal(now.move)) {
        const path = [];
        for (let n = now; n; n = n.back) path.unshift(n.move);
        return path;
      }
      for (const move of at.get(now.move.way > 0 ? now.move.t.to : now.move.t.from) ?? []) {
        if (move.t !== now.move.t && smooth(now.move, move)) open.push({ move, far: now.far + cost(move, busy), back: now });
      }
    }
    return null;
  }

  const edgeMoves = (place, inwards) => tracks.filter((t) => t.main && !t.old).flatMap((t) => [1, -1].map((way) => ({ t, way })))
    .filter((move) => {
      const p = pointsOf(move);
      const node = move.way > 0 ? [move.t.from, move.t.to] : [move.t.to, move.t.from];
      return inwards ? gap(p[0], place) < 700 && !(at.get(node[0])?.length > 1) : gap(p.at(-1), place) < 700 && !(at.get(node[1])?.length > 1);
    });
  const besidePlatform = (t) => t.main && t.wire && platforms.some(({ at: ring }) => gap(ring[0], RYBNIK) < 260 && ring.some((q) => t.points.some((p) => gap(p, q) < 9)));

  const routes = [];
  const busy = new Set();
  for (const line of LINES) {
    for (const via of [line.via, [...line.via].reverse()]) {
      const places = via.map((v) => END[v] ?? v);
      let path = null;
      if (places.length === 3) {
        const first = search(edgeMoves(places[0], true), ({ t }) => besidePlatform(t), busy);
        const rest = first && search([first.at(-1)], (move) => edgeMoves(places[2], false).some((e) => e.t === move.t && e.way === move.way), busy);
        path = rest && [...first, ...rest.slice(1)];
      } else path = search(edgeMoves(places[0], true), (move) => edgeMoves(places[1], false).some((e) => e.t === move.t && e.way === move.way), busy);
      if (!path) { console.warn('Nie ma trasy:', line.name, via.join(' → ')); continue; }
      for (const { t, way } of path) busy.add(`${t.id} ${way}`);
      const points = path.flatMap((move, i) => pointsOf(move).slice(i ? 1 : 0));
      let far = 0;
      const s = points.map((p, i) => (far += i ? gap(p, points[i - 1]) : 0));
      const stops = [];
      for (const st of line.kind === 'towarowy' ? [] : stations) {
        if (/Towarowy/.test(st.name)) continue;
        // Staje przy środku peronu, który jest tuż obok toru, a gdy go nie ma na mapie, przy znaku stacji.
        const near = platforms.filter(({ at: ring }) => ring.some((q) => gap(q, st.at) < 260)).map(({ at: ring }) => {
          const beside = points.map((p, i) => (ring.some((q) => gap(p, q) < 9) ? s[i] : null)).filter((v) => v !== null);
          return beside.length ? (beside[0] + beside.at(-1)) / 2 : null;
        }).filter((v) => v !== null);
        const i = points.reduce((best, p, k) => (gap(p, st.at) < gap(points[best], st.at) ? k : best), 0);
        if (near.length) stops.push({ name: st.name, s: Math.round(near[0]) });
        else if (gap(points[i], st.at) < 40) stops.push({ name: st.name, s: Math.round(s[i]) });
      }
      routes.push({ name: via === line.via ? line.name : line.name.split(' – ').reverse().join(' – '), kind: line.kind, long: Math.round(far), tracks: path.map(({ t, way: w }) => (w > 0 ? t.id + 1 : -t.id - 1)), stops: stops.sort((a, b) => a.s - b.s) });
    }
  }
  return routes;
}
