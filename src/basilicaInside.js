// Wnętrze bazyliki: posadzka, filary z łukami, sklepienie, ławki, ołtarz i żyrandole. Miejsca filarów i ławek są w church.js.
import * as THREE from 'three';
import { bothSidesLit, createBatch, flatTriangle, trianglesOf, wallPiece } from './batch.js';
import { painted } from './landmark.js';
import { face, repeated, window3 } from './placeParts.js';
import { glowAtNight } from './nightLights.js';
import { signedArea, toPoints } from './marokoMap.js';
import { terrainAt } from './terrain.js';
import { ALTAR, CHURCH, PEWS, PILLARS, churchEdges, floorCell, miter, toChurch, toMap } from './church.js';

const CREAM = 0xe9dfca;
const GOLD = 0xc79b3c;
const WOOD = 0x6b4226;
const VAULT = { low: 14.2, rise: 4.2 }; // sklepienie nawy głównej, niższe od okapów transeptu
const DEEP = 0.14; // metry: tynk jest przed cegłą

let plaster = null;
const CANDLES = 'diffuseColor.rgb*vec3(.5,.36,.2)'; // tyle światła dają nocą żyrandole
const plasterSkin = () => (plaster ??= bothSidesLit(glowAtNight(new THREE.MeshStandardMaterial({ roughness: 0.93, emissive: 0x3a3227, emissiveIntensity: 0.5 }), CANDLES))); // lekko świeci, bo światło wpada tu tylko przez drzwi
let carved = null;
const furniture = () => (carved ??= glowAtNight(new THREE.MeshStandardMaterial({ roughness: 0.7 }), CANDLES));
let stone = null;
const marble = () => (stone ??= repeated(glowAtNight(painted('posadzka', 256, 256, (c, w, h, random) => {
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const light = (x + y) % 2 ? 62 : 38;
      c.fillStyle = `hsl(32 14% ${light + random() * 6}%)`;
      c.fillRect(x * 64, y * 64, 63, 63);
    }
  }
}, { roughness: 0.35 }), CANDLES)));

// Posadzka układa się na terenie co 2 metry, żeby gracz nie stał ani pod nią, ani nad nią.
function floor(ring, base) {
  const batch = createBatch();
  const lift = { point: (x, y, z, ...rest) => batch.point(x, terrainAt(...toMap(x, z)) - base + y, z, ...rest) };
  for (let u = -1; u < 62; u += 2) {
    for (let w = -20; w < 22; w += 2) {
      const cell = floorCell(ring, u, w, 2);
      if (cell.length < 3 || Math.abs(signedArea(cell)) < 0.01) continue;
      for (const [a, b, c] of trianglesOf(cell)) flatTriangle(lift, a, b, c, 0.05, 4);
    }
  }
  return batch;
}

export function churchInside({ root, box: anyBox, put: anyPut }, b, base, aislesOnly) {
  const box = (pos, size, color, rotation, mat = furniture(), shadow) => anyBox(pos, size, color, rotation, mat, shadow);
  const put = (geo, pos, size, color, rotation, mat = furniture(), shadow) => anyPut(geo, pos, size, color, rotation, mat, shadow);
  const ring = toPoints(b.p).map(toChurch);
  const { nave, aisle, door } = CHURCH;
  const walls = createBatch();
  floor(ring, base).addTo(root, marble());
  const edges = churchEdges(b).map((edge) => edge.map(toChurch)).filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02);
  edges.forEach(([a, c], i) => {
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (length < 1.5 && a[0] < 2) return; // małe uskoki przy portalu zostają z cegły
    const [du, dw] = [(c[0] - a[0]) / length, (c[1] - a[1]) / length];
    const before = miter(edges.at(i - 1)[0], a, c, DEEP);
    const after = miter(a, c, edges[(i + 1) % edges.length][1], DEEP);
    wallPiece(walls, { a: [a[0] - dw * DEEP - du * before, a[1] + du * DEEP - dw * before], b: [c[0] - dw * DEEP + du * after, c[1] + du * DEEP + dw * after], y: [0, aisle], u: [0, 1], v: [0, 1] }, CREAM, true);
  });
  aislesOnly(ring, (p, q, r) => flatTriangle(walls, p, q, r, aisle - 0.1, 4, 0xd8cbb0));
  // Strop naw bocznych i ściany nad łukami. Nawa główna jest wyższa i ma sklepienie.
  for (const side of [-1, 1]) {
    wallPiece(walls, { a: [0, side * (nave - 0.05)], b: [52, side * (nave - 0.05)], y: [8.4, VAULT.low], u: [0, 1], v: [0, 1] }, CREAM, side < 0);
  }
  wallPiece(walls, { a: [1.15, nave], b: [1.15, -nave], y: [door.height, VAULT.low + VAULT.rise], u: [0, 1], v: [0, 1] }, CREAM, true);
  wallPiece(walls, { a: [51.9, -nave], b: [51.9, nave], y: [VAULT.low, VAULT.low + VAULT.rise], u: [0, 1], v: [0, 1] }, 0xd9c9a4, true);
  const arch = (i) => [VAULT.low + Math.sin((i * Math.PI) / 10) * VAULT.rise, -Math.cos((i * Math.PI) / 10) * nave];
  for (let i = 0; i < 10; i++) {
    const [[y0, z0], [y1, z1]] = [arch(i), arch(i + 1)];
    for (let u = 0; u < 52; u += 6.5) face(walls, [[u, y0, z0], [u + 6.5, y0, z0], [u + 6.5, y1, z1], [u, y1, z1]], (u / 6.5) % 2 ? 0xbfcbd6 : 0xcbd5dc);
    for (let u = 7; u <= 46; u += 6.5) { // żebra
      const long = Math.hypot(y1 - y0, z1 - z0);
      box([u, (y0 + y1) / 2 - 0.06, (z0 + z1) / 2], [0.42, 0.22, long + 0.05], GOLD, [-Math.atan2(y1 - y0, z1 - z0), 0, 0]);
    }
  }
  const apse = Array.from({ length: 7 }, (_, i) => [52 + Math.sin((i * Math.PI) / 6) * (nave - 0.1), -Math.cos((i * Math.PI) / 6) * (nave - 0.1)]);
  apse.slice(1).forEach((p, i) => {
    const a = apse[i];
    wallPiece(walls, { a, b: p, y: [0, VAULT.low], u: [0, 1], v: [0, 1] }, 0xd9c9a4, true);
    face(walls, [[a[0], VAULT.low, a[1]], [p[0], VAULT.low, p[1]], [52, VAULT.low + VAULT.rise, 0]], 0x9fb2c4);
    const mid = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2];
    window3(put, [mid[0] - (mid[0] - 52) * 0.03, 6.2, mid[1] * 0.97], 1.4, 7, Math.atan2(52 - mid[0], -mid[1]), GOLD);
  });
  walls.addTo(root, plasterSkin());

  for (const { u, w, size } of PILLARS) {
    box([u, 0.5, w], [size + 0.35, 1, size + 0.35], 0x9b8f7b);
    box([u, 4.7, w], [size * 0.8, 7.6, size * 0.8], CREAM);
    box([u, 4.7, w], [size * 0.8, 7.6, size * 0.8], CREAM, [0, Math.PI / 4, 0]);
    box([u, 8.3, w], [size + 0.3, 0.5, size + 0.3], GOLD);
  }
  for (const { u, w, long } of PEWS) {
    box([u, 0.5, w], [0.42, 0.07, long], WOOD);
    box([u + 0.24, 0.8, w], [0.06, 0.75, long], WOOD, [0, 0, -0.12]);
    for (const s of [-1, 1]) box([u + 0.05, 0.5, w + (s * long) / 2], [0.7, 1, 0.08], 0x55331d);
  }
  // Ołtarz główny: stopnie, stół i wysokie retabulum z wieżyczkami.
  for (let i = 0; i < 3; i++) box([53.2, 0.08 + i * 0.12, 0], [6 - i * 0.8, 0.14, 9.6 - i * 1.2], 0xb8ab95);
  box([ALTAR.u, 0.95, 0], [ALTAR.deep, 1.1, ALTAR.long], 0xded4bf);
  box([ALTAR.u, 1.53, 0], [ALTAR.deep + 0.25, 0.09, ALTAR.long + 0.35], 0xf7f3e8);
  for (const [w, h, wide] of [[0, 8.6, 1.9], [-1.9, 6.4, 1.5], [1.9, 6.4, 1.5], [-3.4, 4.6, 1.1], [3.4, 4.6, 1.1]]) {
    box([56.3, h / 2, w], [0.7, h, wide], WOOD);
    box([55.93, h * 0.52, w], [0.06, h * 0.66, wide * 0.62], GOLD);
    put(cone, [56.3, h, w], [wide * 0.5, h * 0.3, wide * 0.5], GOLD, [0, Math.PI / 4, 0]);
  }
  box([55.8, 5.2, 0], [0.12, 2.2, 0.14], 0x3c2415);
  box([55.8, 5.6, 0], [0.12, 0.14, 1.3], 0x3c2415);
  for (const u of [12, 23.5, 38.8]) { // żyrandole
    box([u, 13.4, 0], [0.04, 7.6, 0.04], 0x2c2620);
    for (let i = 0; i < 10; i++) {
      const [s, c] = [Math.sin((i * Math.PI) / 5), Math.cos((i * Math.PI) / 5)];
      box([u + s * 1.1, 9.55, c * 1.1], [0.08, 0.08, 0.72], GOLD, [0, (i * Math.PI) / 5 + Math.PI / 2, 0]);
      box([u + s * 1.1, 9.78, c * 1.1], [0.09, 0.3, 0.09], 0xffffff, undefined, candle(), false);
    }
  }
}
const cone = new THREE.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0);
let flame = null;
const candle = () => (flame ??= new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
