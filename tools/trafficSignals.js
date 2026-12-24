// Sygnalizacja z punktów OSM: które punkty należą do jednego skrzyżowania, skąd nadjeżdżają auta i gdzie jest linia zatrzymania.
const TOGETHER = 45; // metry: bliższe światła sterują jednym skrzyżowaniem
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6;

function junctions(points) {
  const left = [...points];
  const found = [];
  while (left.length > 0) {
    const group = [left.pop()];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) {
        if (Math.hypot(left[j][0] - group[i][0], left[j][1] - group[i][1]) < TOGETHER) group.push(...left.splice(j, 1));
      }
    }
    found.push(group);
  }
  return found;
}

// segments = odcinki jezdni { ends: [x1, z1, x2, z2], a: kąt, d: długość, r: ulica }. Zwraca { x, z, a, w, group, r } dla każdego wjazdu.
// x, z = linia zatrzymania, a = kierunek jazdy, group = 0 albo 1 (ulice poprzeczne mają na zmianę zielone).
export function approaches(points, segments) {
  return junctions(points).flatMap((group) => {
    const middle = [0, 1].map((k) => group.reduce((sum, p) => sum + p[k], 0) / group.length);
    const list = group.flatMap((p) => {
      const arms = []; // odcinki dochodzące do punktu, kąt w stronę punktu
      for (const { ends: [x, z, u, v], a, r } of segments) {
        const [atStart, atEnd] = [same(p, [x, z]), same(p, [u, v])];
        const along = (p[0] - x) * Math.cos(a) + (p[1] - z) * Math.sin(a);
        const inside = !atStart && !atEnd && along > 0 && along < Math.hypot(u - x, v - z)
          && Math.abs((p[0] - x) * Math.sin(a) - (p[1] - z) * Math.cos(a)) < 0.6;
        if (atEnd || inside) arms.push({ a, r, enters: true });
        if (atStart || inside) arms.push({ a: a + Math.PI, r, enters: !r.o }); // pod prąd nikt nie wjedzie
      }
      const crossing = arms.length > 2;
      const entering = arms.filter((arm) => arm.enters);
      const back = crossing ? 7 : 3.5; // przed skrzyżowaniem albo przed samym przejściem
      if (crossing || group.length === 1) return entering.map((arm) => ({ ...arm, x: p[0] - Math.cos(arm.a) * back, z: p[1] - Math.sin(arm.a) * back }));
      // Punkt przed skrzyżowaniem: liczy się tylko jazda w jego stronę.
      const toward = ({ a }) => (middle[0] - p[0]) * Math.cos(a) + (middle[1] - p[1]) * Math.sin(a);
      const best = entering.filter((arm) => toward(arm) > 0).sort((a, b) => toward(b) - toward(a))[0];
      return best ? [{ ...best, x: p[0], z: p[1] }] : [];
    });
    return list.map(({ x, z, a, r }) => ({ x, z, a, r, w: r.w, group: Math.abs(Math.cos(a - list[0].a)) > 0.72 ? 0 : 1 }));
  });
}
