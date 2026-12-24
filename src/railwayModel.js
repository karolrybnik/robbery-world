// Wygląd torów: podsypka z podkładami, szyny, mosty i sieć trakcyjna. Rysujemy tylko kawałki blisko gracza, po jednym na klatkę.
import * as THREE from 'three';
import { createBatch } from './batch.js';
import { makeCanvas, plainMaterial } from './builders.js';
import { createCrossings } from './crossingModel.js';
import { buildPlatform } from './platformModel.js';
import { RAIL, railNear, rails, tunnelMouths } from './railway.js';
import { terrainAt } from './terrain.js';
import { texturedMaterial } from './textures.js';

const CELL = 125;
const [NEAR, FAR] = [650, 800];
const MAST = { every: 52, away: 3.1, high: 7.3, wire: 5.36 };
const [SHINY, RUST, STEEL, CONCRETE] = [0xc9ced2, 0x54392b, 0x8d969b, 0xaaa69d];
const STONES = [0, 0.25];
const SLEEPERS = { concrete: [0.25, 0.625], wood: [0.625, 1] };
const LENGTH = 2.4; // tyle metrów toru jest na obrazku

// Obrazek: sam tłuczeń | podkłady betonowe | podkłady drewniane.
function bedTexture() {
  const [wide, high] = [1024, 512];
  const canvas = makeCanvas(wide, high);
  const c = canvas.getContext('2d');
  c.fillStyle = '#6d665e';
  c.fillRect(0, 0, wide, high);
  const stones = (n, x0, x1) => {
    for (let i = 0; i < n; i++) {
      const [x, y, r] = [x0 + Math.random() * (x1 - x0), Math.random() * high, 2 + Math.random() * 3.4];
      const tone = 74 + Math.random() * 92;
      for (const [dx, k] of [[1.2, 0.42], [0, 1]]) for (const wrap of [-high, 0, high]) { // najpierw cień, potem kamień
        c.fillStyle = `rgb(${tone * k},${tone * 0.95 * k},${tone * 0.88 * k})`;
        c.beginPath();
        c.ellipse(x + dx, y + dx + wrap, r, r * 0.72, i, 0, 7);
        c.fill();
      }
    }
  };
  stones(9000, 0, wide);
  for (const [name, color, light] of [['concrete', [158, 155, 147], '#c9c6bd'], ['wood', [82, 66, 53], '#73604f']]) {
    const [from, to] = SLEEPERS[name].map((u) => u * wide);
    const grime = c.createLinearGradient(from, 0, to, 0); // smar i rdza przy szynach
    for (const [k, a] of [[0, 0], [0.2, 0.05], [0.27, 0.34], [0.5, 0.3], [0.73, 0.34], [0.8, 0.05], [1, 0]]) grime.addColorStop(k, `rgba(58,40,28,${a})`);
    for (let k = 0; k < 4; k++) {
      const [x, y, w, h] = [from + (to - from) * 0.12, 64 + k * 128 - 28, (to - from) * 0.76, 56];
      c.fillStyle = 'rgba(20,16,12,.55)';
      c.fillRect(x + 4, y + 5, w, h);
      const shade = Math.random() * 14 - 7;
      c.fillStyle = `rgb(${color.map((v) => v + shade)})`;
      c.fillRect(x, y, w, h);
      c.fillStyle = light;
      c.fillRect(x, y, w, 5);
      c.fillStyle = 'rgba(45,35,28,.8)'; // przytwierdzenia szyn
      for (const u of [0.264, 0.736]) c.fillRect(from + (to - from) * u - 24, y + 14, 48, 28);
    }
    c.fillStyle = grime;
    c.fillRect(from, 0, to - from, high);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Kierunek w każdym punkcie toru, w prawo od jazdy, i metry od początku.
function prepare(track) {
  const p = track.points;
  let way = 0;
  track.way = p.map((q, i) => (way += i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0));
  track.right = p.map((_, i) => {
    const [a, b] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / far, (b[0] - a[0]) / far];
  });
}
const at = ({ points, right }, i, side, y) => [points[i][0] + right[i][0] * side, points[i][2] + y, points[i][1] + right[i][1] * side];

function quad(batch, [a, b, c, d], normal, [u0, u1, v0, v1], hex) {
  for (const [p, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]]) batch.point(...p, normal, u, v, hex);
}
// Belka z punktu do punktu.
export function beam(batch, a, b, thick, hex, tall = thick) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const along = to.clone().sub(from).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(along);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const up = along.clone().cross(side);
  const corner = (p, s, t) => p.clone().addScaledVector(side, (s * thick) / 2).addScaledVector(up, (t * tall) / 2).toArray();
  for (const [s, t, u, v] of [[-1, -1, -1, 1], [-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1]]) {
    const normal = side.clone().multiplyScalar(s + u).addScaledVector(up, t + v).normalize().toArray();
    quad(batch, [corner(from, s, t), corner(to, s, t), corner(to, u, v), corner(from, u, v)], normal, [0, 1, 0, 1], hex);
  }
}

function drawPiece(track, i, { bed, plain, wires }) {
  const { points, right, way, old, yard, bridge } = track;
  const j = i + 1;
  const [v0, v1] = [way[i] / LENGTH, way[j] / LENGTH];
  const [u0, u1] = SLEEPERS[old || (yard && !track.wire) ? 'wood' : 'concrete'];
  const tone = old ? 0xa08a72 : yard ? 0xc4b8a8 : 0xffffff;
  const top = -RAIL.bed;
  const side = (k, s, y) => at(track, k, s, y);
  quad(bed, [side(i, -RAIL.half, top), side(i, RAIL.half, top), side(j, RAIL.half, top), side(j, -RAIL.half, top)], [0, 1, 0], [u0, u1, v0, v1], tone);
  for (const s of [-1, 1]) {
    const edge = (k) => side(k, s * RAIL.half, top);
    const foot = (k) => {
      const [x, y, z] = edge(k);
      const out = Math.max(0.3, y - terrainAt(x + right[k][0] * s, z + right[k][1] * s) + 0.12) * RAIL.slope;
      return bridge ? [x + right[k][0] * s * 0.35, y, z + right[k][1] * s * 0.35] : [x + right[k][0] * s * out, y - out / RAIL.slope, z + right[k][1] * s * out];
    };
    const slant = [right[i][0] * s * 0.55, 0.83, right[i][1] * s * 0.55];
    quad(bed, [edge(i), foot(i), foot(j), edge(j)], slant, [STONES[0] + 0.01, STONES[1] - 0.01, v0, v1], tone);
    if (bridge) { // dźwigar i poręcz
      const wall = (k, y) => { const [x, h, z] = foot(k); return [x, h + y, z]; };
      const out = [right[i][0] * s, 0, right[i][1] * s];
      quad(plain, [wall(i, 0.12), wall(i, -1.25), wall(j, -1.25), wall(j, 0.12)], out, [0, 1, 0, 1], 0x5d6b62);
      beam(plain, wall(i, 1.1), wall(j, 1.1), 0.06, 0x5d6b62);
      for (const k of [i, j]) beam(plain, wall(k, 0), wall(k, 1.1), 0.06, 0x5d6b62);
    }
    const middle = (s * RAIL.gauge) / 2;
    const [near, far] = [middle - 0.036, middle + 0.036];
    quad(plain, [side(i, near, 0), side(i, far, 0), side(j, far, 0), side(j, near, 0)], [0, 1, 0], [0, 1, 0, 1], old ? RUST : SHINY);
    for (const [x, w] of [[near, -1], [far, 1]]) quad(plain, [side(i, x, 0), side(i, x + w * 0.03, top), side(j, x + w * 0.03, top), side(j, x, 0)], [right[i][0] * w, 0.3, right[i][1] * w], [0, 1, 0, 1], RUST);
  }
  if (bridge) quad(plain, [side(i, -1.95, top - 0.5), side(i, 1.95, top - 0.5), side(j, 1.95, top - 0.5), side(j, -1.95, top - 0.5)], [0, -1, 0], [0, 1, 0, 1], 0x4d5a52);
  if (!track.wire || track.tunnel) return;
  const total = way.at(-1);
  const count = Math.max(1, Math.round(total / MAST.every));
  const upper = (s) => { // lina nośna zwisa między słupami
    const u = ((s / total) * count) % 1;
    return MAST.wire + 0.35 + 0.95 * (2 * u - 1) ** 2;
  };
  const line = (a, b) => wires.push(...a, ...b);
  const n = Math.max(1, Math.round((way[j] - way[i]) / 5));
  for (let k = 0; k < n; k++) {
    const spot = (t, y) => [0, 1, 2].map((m) => side(i, 0, y)[m] * (1 - t) + side(j, 0, y)[m] * t);
    const [a, b] = [k / n, (k + 1) / n];
    const [ha, hb] = [a, b].map((t) => upper(way[i] + (way[j] - way[i]) * t));
    line(spot(a, MAST.wire), spot(b, MAST.wire));
    line(spot(a, ha), spot(b, hb));
    line(spot(a, MAST.wire), spot(a, ha));
  }
}

// Słupy stoją na zewnątrz torów: tylko tam, gdzie obok nie ma drugiego toru.
function mastsOf(track) {
  if (!track.wire || track.tunnel || track.bridge || track.old) return [];
  const total = track.way.at(-1);
  if (total < 24) return [];
  const count = Math.max(1, Math.round(total / MAST.every));
  const list = [];
  for (let k = 0; k <= count; k++) {
    const s = Math.min(total - 0.1, Math.max(0.1, (total * k) / count));
    const i = Math.max(0, track.way.findIndex((v) => v > s) - 1);
    for (const side of [1, -1]) {
      const [x, , z] = at(track, i, side * MAST.away, 0);
      if ((railNear(x, z)?.distance ?? 9) < MAST.away - 0.4 || (k === count && total > MAST.every)) continue;
      list.push({ track, i, side, x, z });
      break;
    }
  }
  return list;
}
function drawMast({ track, i, side, x, z }, plain) {
  const ground = Math.min(terrainAt(x, z), track.points[i][2]) - 0.3;
  const y = track.points[i][2];
  const spot = (s, h) => at(track, i, side * s, h);
  beam(plain, [x, ground, z], [x, ground + 0.6, z], 0.6, CONCRETE);
  beam(plain, [x, ground, z], [x, y + MAST.high, z], 0.2, STEEL, 0.26);
  beam(plain, spot(MAST.away, MAST.high - 0.7), spot(0, MAST.wire + 1.3), 0.07, STEEL);
  beam(plain, spot(MAST.away, MAST.wire + 0.35), spot(0.1, MAST.wire + 1.25), 0.06, STEEL);
  beam(plain, spot(MAST.away - 0.6, MAST.wire + 0.55), spot(-0.25, MAST.wire + 0.04), 0.045, 0x5c3a2a);
  beam(plain, spot(MAST.away - 0.12, MAST.wire + 0.35), spot(MAST.away - 0.5, MAST.wire + 0.5), 0.13, 0x6e3b2a); // izolator
}

// Betonowy wjazd do tunelu: ściany i strop wchodzą w zbocze, a w środku jest ciemno.
function drawPortal({ x, y, z, out, deep }, plain) {
  const spot = (side, h, s = 0) => [x + out[1] * side - out[0] * s, y + h, z - out[0] * side - out[1] * s];
  const [half, high, thick] = [2.35, RAIL.tunnel, 0.6];
  for (const side of [-1, 1]) beam(plain, spot(side * (half + thick / 2), high / 2 - 0.6), spot(side * (half + thick / 2), high / 2 - 0.6, deep), thick, 0x9a968c, high + 1.2);
  beam(plain, spot(0, high + thick / 2), spot(0, high + thick / 2, deep), 2 * (half + thick), 0x9a968c, thick);
  beam(plain, spot(-half - 0.8, high + thick + 0.15, 0.1), spot(half + 0.8, high + thick + 0.15, 0.1), 0.5, CONCRETE, 0.45);
  quad(plain, [spot(-half, -1, 0.7), spot(half, -1, 0.7), spot(half, high, 0.7), spot(-half, high, 0.7)], [out[0], 0, out[1]], [0, 1, 0, 1], 0x050505);
}

export function buildRailway(scene, map) {
  const net = rails();
  if (!net.tracks.length) return null;
  const cells = new Map();
  const cellAt = (x, z) => {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (!cells.has(key)) cells.set(key, { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, pieces: [], masts: [], platforms: [], crossings: [], portals: [] });
    return cells.get(key);
  };
  for (const track of net.tracks) {
    prepare(track);
    if (track.tunnel) {
      for (const mouth of tunnelMouths(track)) cellAt(mouth.x, mouth.z).portals.push(mouth);
      continue;
    }
    for (let i = 0; i < track.points.length - 1; i++) cellAt((track.points[i][0] + track.points[i + 1][0]) / 2, (track.points[i][1] + track.points[i + 1][1]) / 2).pieces.push([track, i]);
    for (const mast of mastsOf(track)) cellAt(mast.x, mast.z).masts.push(mast);
  }
  for (const deck of net.platforms) cellAt(deck.x, deck.z).platforms.push(deck);
  net.crossings.forEach((c, i) => cellAt(c.x, c.z).crossings.push(i));

  const crossings = createCrossings(net.crossings, map);
  const materials = {
    bed: new THREE.MeshStandardMaterial({ map: bedTexture(), roughness: 1 }),
    plain: plainMaterial(0xffffff, { roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }),
    paving: texturedMaterial('kostka', 1, 1),
    wires: new THREE.LineBasicMaterial({ color: 0x34383b }),
  };
  function build(cell) {
    const group = new THREE.Group();
    const [bed, plain, paving, wires] = [createBatch(), createBatch(), createBatch(), []];
    for (const [track, i] of cell.pieces) drawPiece(track, i, { bed, plain, wires });
    for (const mast of cell.masts) drawMast(mast, plain);
    for (const mouth of cell.portals) drawPortal(mouth, plain);
    for (const deck of cell.platforms) buildPlatform(group, deck, { paving, plain });
    bed.addTo(group, materials.bed);
    plain.addTo(group, materials.plain, { shadow: true });
    paving.addTo(group, materials.paving);
    if (wires.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
      group.add(new THREE.LineSegments(geometry, materials.wires));
    }
    for (const i of cell.crossings) group.add(crossings.build(i));
    return group;
  }

  return (player) => {
    let best = null;
    for (const cell of cells.values()) {
      const far = Math.hypot(cell.x - player.x, cell.z - player.z);
      if (cell.group && far > FAR) {
        cell.group.removeFromParent();
        cell.group.traverse((thing) => thing.geometry?.dispose());
        for (const i of cell.crossings) crossings.forget(i);
        cell.group = null;
      } else if (!cell.group && far < NEAR && (!best || far < best.far)) best = { cell, far };
    }
    if (best) scene.add(best.cell.group = build(best.cell));
    crossings.update(player);
  };
}
