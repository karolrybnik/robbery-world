// Rzędy na istniejących parkingach OSM. Rozkład samochodów jest umowny,
// ale zawsze taki sam, żeby gracze niezależnie od ustawień widzieli te same miejsca.
const TYPES = ['sedan', 'hatchback-sports', 'suv', 'sedan-sports', 'van'];
const LENGTHS = [4.35, 3.8, 4.35, 4.32, 4.55];
export const lots = [
  { x: -209.7, z: 123.4, angle: .218, rows: [
    [8,-6.1,'12.30.11.3.2.21.'], [9,6.1,'.30.201.1.31.024.1'], [10,14.4,'1.2.310.1.2.0..3.'],
    [8,-17.5,'1..3.102.1..0.'],
  ] },
  { x: -192, z: -64.7, angle: .202, rows: [
    [20.98,12.6,'1.0.2.14.3..20'],
  ] },
];
export const PITCH = 2.66;
export function lotPoint(lot, u, v) {
  const c = Math.cos(lot.angle), s = Math.sin(lot.angle);
  return [lot.x+u*c-v*s, lot.z+u*s+v*c];
}
export function parkingCars() {
  const cars = [];
  lots.forEach((lot, index) => {
    for (const [first, v, pattern] of lot.rows) {
      [...pattern].forEach((ch,i) => {
        if (ch === '.') return;
        const u = first+i*PITCH;
        const len = LENGTHS[ch];
        const p = [[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b]) => lotPoint(lot,u+a*.93,v+b*len*.5));
        cars.push({ lot:index, u, v, p, len, type:TYPES[ch], flipped:(cars.length*7)%11 < 4 });
      });
    }
  });
  return cars;
}
