// Tor do jazdy (Shift + J): długie proste i co jakiś czas zakręt, w kółko. Same liczby, bez grafiki.
// Leży na osobnej łące daleko za miastem, więc nie ma tam aut, ludzi ani policji.
import { closestOnSegment, createWalls } from './marokoMap.js';

const ORIGIN = [-9000, 0];
export const TRACK = { width: 17, line: 6.8 }; // szerokość między barierami i gdzie są białe linie (metry od środka)

// Zakręty po kolei: miejsce [x, z] i promień łuku. Między nimi są proste. Nowy zakręt = nowy wpis.
export const CORNERS = [
  { at: [0, 500], radius: 250 }, { at: [0, -700], radius: 250 }, { at: [700, -1200], radius: 250 }, { at: [1400, -700], radius: 250 },
  { at: [1150, 0], radius: 300 }, { at: [1400, 700], radius: 250 }, { at: [700, 1100], radius: 250 },
];
export const START = { x: ORIGIN[0], z: ORIGIN[1] + 300, heading: 0 }; // na pierwszej prostej, przodem do jazdy

const unit = ([ax, az], [bx, bz]) => {
  const length = Math.hypot(bx - ax, bz - az);
  return [(bx - ax) / length, (bz - az) / length];
};

// Środek toru: punkty [x, z, numer zakrętu]. Ostatni łączy się z pierwszym.
export function centerLine(corners = CORNERS, origin = ORIGIN) {
  return corners.flatMap(({ at, radius }, i) => {
    const before = unit(corners.at(i - 1).at, at);
    const after = unit(at, corners[(i + 1) % corners.length].at);
    const turn = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
    const cut = radius * Math.tan(Math.abs(turn) / 2); // tyle metrów przed rogiem zaczyna się łuk
    const way = Math.sign(turn);
    const start = [at[0] - before[0] * cut, at[1] - before[1] * cut];
    const middle = [start[0] - before[1] * radius * way, start[1] + before[0] * radius * way];
    const steps = Math.ceil(Math.abs(turn) / 0.05);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const angle = (turn * k) / steps;
      const [x, z] = [start[0] - middle[0], start[1] - middle[1]];
      return [
        origin[0] + middle[0] + x * Math.cos(angle) - z * Math.sin(angle),
        origin[1] + middle[1] + x * Math.sin(angle) + z * Math.cos(angle), i,
      ];
    });
  });
}

// Linia obok środka toru: distance metrów w prawo (minus = w lewo), patrząc w stronę jazdy.
export function sideLine(line, distance) {
  return line.map(([x, z, corner], i) => {
    const [dx, dz] = unit(line.at(i - 1), line[(i + 1) % line.length]);
    return [x - dz * distance, z + dx * distance, corner];
  });
}

export const barriers = (line = centerLine()) => [-TRACK.width / 2, TRACK.width / 2].map((distance) => sideLine(line, distance));

export function trackWalls() {
  const [left, right] = barriers().map((ring) => ring.flatMap(([x, z]) => [x, z]));
  return createWalls({ wall: left, buildings: [{ p: right }], trees: [] });
}

export function distanceToLine(x, z, line) {
  return Math.min(...line.map(([ax, az], i) => {
    const [bx, bz] = line[(i + 1) % line.length];
    const c = closestOnSegment(x, z, ax, az, bx, bz);
    return Math.hypot(x - c.x, z - c.z);
  }));
}

// Drzewa po obu stronach, żeby było czuć prędkość. Płaska lista [x, z, x, z, ...], jak w pliku mapy.
export function trackTrees(line = centerLine()) {
  return line.flatMap(([ax, az], i) => {
    const [bx, bz] = line[(i + 1) % line.length];
    const length = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = unit([ax, az], [bx, bz]);
    return Array.from({ length: Math.floor(length / 22) }, (_, k) => {
      const away = (k % 2 ? 1 : -1) * (16 + ((k * 7) % 5) * 4);
      return [ax + dx * k * 22 - dz * away, az + dz * k * 22 + dx * away];
    }).filter(([x, z]) => distanceToLine(x, z, line) > 14);
  }).flat();
}
