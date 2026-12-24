// Trybuny stadionu: betonowe stopnie, krzesełka, ławki, schody, barierki, dach nad krytą trybuną i cztery maszty.
import * as THREE from 'three';
import { painted } from './landmark.js';
import { createBatch } from './batch.js';
import { districtProfile } from './districtGraphics.js';
import { glowAtNight } from './nightLights.js';
import { AISLE, MASTS, RAMP, ROW, STANDS, aislesOf, alongStands, entries, openSides, railParts, standLevel, steps, stretch } from './stadium.js';
import { UP, concrete, floodlit, quad } from './stadiumShapes.js';

const STEEL = 0x8d9499;
const STAIR = 0xd2cdc1;
const WHITE = 0xf1f1ec;
const screen = new THREE.PlaneGeometry();
const PIECE = 2.6; // co tyle metrów dzielimy trybunę wzdłuż, żeby łuk był gładki

// Obrót elementu tak, żeby jego przód (-z) patrzył na tor.
const facing = (q) => {
  const [[v0, u0], [v1, u1]] = [alongStands(q, 0), alongStands(q, 1)];
  return Math.atan2(v1 - v0, u1 - u0);
};

// Krzesełko: profil z boku (z = głębokość, y = wysokość) rozciągnięty na szerokość.
function chairShape() {
  const side = [[-0.21, 0.3], [-0.21, 0.37], [0.15, 0.35], [0.2, 0.7], [0.25, 0.7], [0.21, 0.29]];
  const [points, half] = [[], 0.215];
  const add = (...corners) => corners.forEach((p) => points.push(...p));
  side.forEach(([z, y], i) => {
    const [nz, ny] = side[(i + 1) % side.length];
    const [a, b, c, d] = [[-half, y, z], [half, y, z], [half, ny, nz], [-half, ny, nz]];
    add(a, c, b, a, d, c);
  });
  for (const x of [-half, half]) {
    for (let i = 2; i < side.length; i++) {
      const [a, b, c] = [side[0], side[i - 1], side[i]].map(([z, y]) => [x, y, z]);
      if (x < 0) add(a, b, c); else add(a, c, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}
let shared = null;
function looks() {
  return shared ??= {
    chair: chairShape(),
    plastic: floodlit(new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide })),
    steps: concrete(),
    lamps: glowAtNight(painted('maszt', 256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#7e8589';
      for (let i = 0; i < 6; i++) c.fillRect(0, i * 42 + 18, w, 6);
      for (const x of [2, 124, 246]) c.fillRect(x, 0, 8, h);
      for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 6; x++) {
          c.fillStyle = '#aeb4b7';
          c.fillRect(x * 42 + 4, y * 42 + 4, 36, 34);
          c.fillStyle = '#eef3f4';
          c.beginPath();
          c.arc(x * 42 + 22, y * 42 + 21, 14, 0, Math.PI * 2);
          c.fill();
        }
      }
    }, { alphaTest: 0.5 }), 'smoothstep(.6,.85,diffuseColor.r)*vec3(3.2,3.3,3.5)'),
  };
}

const rowsOf = ({ near, far }) => {
  const count = Math.round((far - near) / ROW);
  const deep = (far - near) / count;
  return Array.from({ length: count }, (_, k) => ({ d: near + k * deep, deep, y: standLevel(near + (k + 0.5) * deep) }));
};
const at = (q, d, y) => {
  const [v, u] = alongStands(q, d);
  return [v, y, u];
};

// Stopnie, ściana z przodu, ściana z tyłu i boki.
function terraces(batch, ground, s) {
  const rows = rowsOf(s);
  const low = (q, d) => ground(...alongStands(q, d)) - 0.4;
  const points = steps(s.from, s.to, PIECE);
  const last = rows.at(-1).y;
  const top = s.open ? last : last + 1.15; // za ostatnim rzędem stoi mur, a na łuku jest promenada
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const [p, r] = [alongStands(a, 0), alongStands(a, 1)];
    const back = [r[0] - p[0], 0, r[1] - p[1]];
    const front = back.map((x) => -x);
    rows.forEach(({ d, deep, y }, k) => {
      const under = k ? [rows[k - 1].y, rows[k - 1].y] : [low(a, d), low(b, d)];
      const uvs = (h0, h1, h2) => [[a / 3, h0 / 3], [b / 3, h1 / 3], [b / 3, h2 / 3], [a / 3, h2 / 3]];
      quad(batch, [at(a, d, under[0]), at(b, d, under[1]), at(b, d, y), at(a, d, y)], uvs(...under, y), front, k ? 0xe2ded4 : 0xffffff);
      quad(batch, [at(a, d, y), at(b, d, y), at(b, d + deep, y), at(a, d + deep, y)], uvs(d, d, d + deep), UP, 0xf4f1ea);
    });
    const wall = (d, y0, y1, way) => quad(batch, [at(a, d, y0[0]), at(b, d, y0[1]), at(b, d, y1), at(a, d, y1)], [[a / 3, y0[0] / 3], [b / 3, y0[1] / 3], [b / 3, y1 / 3], [a / 3, y1 / 3]], way, 0xffffff);
    const thick = s.far + 0.2;
    wall(thick, [low(a, thick), low(b, thick)], top, back);
    if (!s.open) wall(s.far, [last, last], top, front);
    quad(batch, [at(a, s.far, top), at(b, s.far, top), at(b, thick, top), at(a, thick, top)], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], UP, 0xffffff);
  }
  for (const [q, from, to] of openSides(s)) {
    const [p, r] = [alongStands(q, 5), alongStands(q + (q === s.from ? -1 : 1), 5)];
    for (const { d, deep, y } of rows) {
      const [d0, d1] = [Math.max(d, from), Math.min(d + deep, to)];
      if (d1 - d0 < 0.05) continue;
      quad(batch, [at(q, d0, low(q, d0)), at(q, d1, low(q, d1)), at(q, d1, y), at(q, d0, y)], [[d0 / 3, 0], [d1 / 3, 0], [d1 / 3, y / 3], [d0 / 3, y / 3]], [r[0] - p[0], 0, r[1] - p[1]], 0xffffff);
    }
  }
}

// Krzesełka albo długie ławki w każdym rzędzie, z przerwami na schody.
function seats({ put, box }, s) {
  const { chair, plastic } = looks();
  const wide = districtProfile()?.detail ? 1 : 2; // w prostszej grafice jest ich o połowę mniej, za to szerszych
  const shade = new THREE.Color();
  const aisles = aislesOf(s);
  for (const { d, deep, y } of rowsOf(s)) {
    aisles.slice(1).forEach((end, i) => {
      const [from, to] = [aisles[i] + AISLE / stretch(aisles[i], d), end - AISLE / stretch(end, d)];
      const middle = d + deep * 0.6;
      const length = (to - from) * stretch((from + to) / 2, middle);
      if (s.seats === 'benches') {
        const [q, turn] = [(from + to) / 2, [0, facing((from + to) / 2), 0]];
        box(at(q, middle, y + 0.42), [length, 0.06, 0.34], s.color, turn);
        box(at(q, middle, y + 0.2), [length - 0.3, 0.4, 0.1], 0xaaa69b, turn, undefined, false);
        return;
      }
      const count = Math.floor(length / (0.52 * wide));
      for (let k = 0; k < count; k++) {
        const q = from + ((to - from) * (k + 0.5)) / count;
        shade.setHex(s.color).multiplyScalar(0.9 + (((k * 7 + Math.round(d * 13)) % 9) / 9) * 0.16);
        put(chair, at(q, middle, y), [wide, 1, 1], shade, [0, facing(q), 0], plastic, false);
      }
    });
  }
}

// Schody między sektorami i zejścia na ziemię.
function stairs({ box }, ground, s) {
  const rows = rowsOf(s);
  for (const q of aislesOf(s)) {
    const turn = [0, facing(q), 0];
    const edge = q === s.from ? 1 : q === s.to ? -1 : 0; // na skraju trybuny jest połowa schodów, resztę ma sąsiednia
    const put = (d, y, high, deep) => {
      const wide = edge ? AISLE : AISLE * 2;
      box(at(q + (edge * AISLE) / 2 / stretch(q, d), d, y - high / 2), [wide, high, deep], STAIR, turn);
    };
    rows.slice(1).forEach(({ d, deep, y }, k) => put(d - deep / 4, (y + rows[k].y) / 2, (y - rows[k].y) / 2, deep / 2));
    for (const back of [false, true]) {
      if (!entries(s, back).includes(q)) continue;
      const [border, way, count] = [back ? s.far : s.near, back ? 1 : -1, 7];
      for (let k = 0; k < count; k++) {
        const part = (k + 0.5) / count;
        const d = border + way * part * RAMP;
        const floor = ground(...alongStands(q, d));
        const y = floor + (standLevel(border) - floor) * (1 - part);
        put(d, y, y - floor + 0.3, RAMP / count);
      }
    }
  }
}

function rails({ beam }, s) {
  const line = (points) => {
    for (const p of points) beam(p, [p[0], p[1] + 1.05, p[2]], 0.025, STEEL);
    for (let i = 1; i < points.length; i++) {
      for (const h of [0.55, 1.05]) beam([points[i - 1][0], points[i - 1][1] + h, points[i - 1][2]], [points[i][0], points[i][1] + h, points[i][2]], 0.025, STEEL);
    }
  };
  const rows = rowsOf(s);
  for (const [a, b] of railParts(s, s.near)) line(steps(a, b, PIECE).map((q) => at(q, s.near + 0.08, rows[0].y)));
  if (s.open) for (const [a, b] of railParts(s, s.far, true)) line(steps(a, b, PIECE).map((q) => at(q, s.far + 0.1, rows.at(-1).y)));
  for (const [q, from, to] of openSides(s)) line(steps(from, to, PIECE).map((d) => at(q, d, standLevel(d) + 0.1)));
}

// Płaski biały dach na słupach za ostatnim rzędem.
function roof({ box, beam, panel }, ground, s) {
  const [front, back] = [s.near - 1.8, s.far + 0.8];
  const [low, high] = [standLevel(s.far) + 3.4, standLevel(s.far) + 4.5];
  const length = s.to - s.from + 1.6;
  const middle = (s.from + s.to) / 2;
  const [cv, , cu] = at(middle, (front + back) / 2, 0);
  const tilt = Math.atan2(high - low, back - front);
  const deep = Math.hypot(high - low, back - front);
  box([cv, (low + high) / 2 + 0.2, cu], [deep, 0.16, length], WHITE, [0, 0, tilt]);
  for (const q of steps(s.from, s.to, 6.8)) {
    beam(at(q, back, low - 0.1), at(q, front, high - 0.1), 0.13, STEEL, true);
    beam(at(q, s.far + 0.45, ground(...alongStands(q, s.far + 0.45)) - 0.3), at(q, s.far + 0.45, low), 0.15, WHITE, true);
    beam(at(q, s.far + 0.45, low - 2), at(q, front + 6.5, low + (high - low) * 0.6 - 0.1), 0.08, WHITE, true);
  }
  const [fv, , fu] = at(middle, front, 0);
  box([fv, high + 0.05, fu], [0.14, 0.95, length], WHITE);
  panel([fv + 0.09, high + 0.05, fu], 24, 0.86, sign(), 0xffffff, Math.PI / 2);
}
const sign = () => floodlit(painted('stadion-napis', 1536, 64, (c, w, h) => {
  c.fillStyle = '#f1f1ec';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#1f6b46';
  c.font = '800 50px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('STADION MIEJSKI W RYBNIKU', w / 2, h / 2 + 3, w - 40);
}));

function mast({ box, beam, put }, ground, [v, u]) {
  const base = ground(v, u);
  const top = base + 38;
  box([v, base + 0.3, u], [1.6, 1.4, 1.6], 0xb9b5ab);
  [[0, 0.42], [13, 0.34], [25, 0.27], [38, 0.22]].forEach(([y, r], i, all) => i && beam([v, base + all[i - 1][0], u], [v, base + y, u], (r + all[i - 1][1]) / 2, WHITE));
  const yaw = Math.atan2(-v, -u); // lampy patrzą na środek murawy
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, yaw, 0, 'YXZ'));
  put(screen, [v + Math.sin(yaw) * 0.7, top, u + Math.cos(yaw) * 0.7], [6.2, 7, 1], 0xffffff, turn, looks().lamps);
  for (const h of [-2.6, 0, 2.6]) box([v + Math.sin(yaw) * (0.45 + h * 0.44), top + h * 0.9, u + Math.cos(yaw) * (0.45 + h * 0.44)], [6, 0.18, 0.18], STEEL, turn);
}

export function buildStands(m, ground) {
  const batch = createBatch();
  for (const s of STANDS) {
    terraces(batch, ground, s);
    seats(m, s);
    stairs(m, ground, s);
    rails(m, s);
    if (s.roof) roof(m, ground, s);
  }
  for (const spot of MASTS) mast(m, ground, spot);
  batch.addTo(m.root, looks().steps, { shadow: true });
}
