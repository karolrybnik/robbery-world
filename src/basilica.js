// Bazylika św. Antoniego z zewnątrz: neogotyk z czerwonej cegły, dwie wieże z miedzianymi hełmami. Obrys z mapy, detale z głowy.
// Środek jest w basilicaInside.js, a wymiary w church.js.
import * as THREE from 'three';
import { boxWalls, createBatch, face, gable, place, repeated, roofTiles, round, stainedGlass, window3 } from './placeParts.js';
import { brickwork } from './university.js';
import { bothSidesLit, flatTriangle, wallPiece } from './batch.js';
import { painted } from './landmark.js';
import { toPoints } from './marokoMap.js';
import { CHURCH, churchEdges, toChurch } from './church.js';
import { churchInside } from './basilicaInside.js';

const STONE = 0xcfc0a4;
const COPPER = 0x86ac98;
const [NAVE, AISLE] = [20, CHURCH.aisle]; // wysokość ścian nawy głównej i bocznych
const TOWER = { u: 10.8, w: 13, half: 4, top: 54, spire: 38 };
const PI = Math.PI;

const spire = new THREE.ConeGeometry(1, 1, 8, 1).translate(0, 0.5, 0);
let copper = null;
function copperSheet() {
  return copper ??= repeated(painted('miedz', 128, 256, (c, w, h, random) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = random() < 0.5 ? '#5f8a7430' : '#d8f0e02c';
      c.fillRect(random() * w, random() * h, 2 + random() * 5, 14 + random() * 60);
    }
    for (let x = 0; x < w; x += 16) {
      c.fillStyle = '#3c5a4c66';
      c.fillRect(x, 0, 2, h);
    }
  }, { roughness: 0.55, metalness: 0.15 }));
}

let brick = null;
const redBrick = () => (brick ??= bothSidesLit(repeated(brickwork('churchBrick', 9, 33))));
let lead = null;
const leadSheet = () => (lead ??= new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }));
let oak = null;
const oakDoor = () => (oak ??= new THREE.MeshStandardMaterial({ color: 0x4a2f1e, roughness: 0.7 }));

function tower(m, walls, side, low) { // low = od jakiej wysokości jest widoczna (w otwartym kościele nad stropem nawy bocznej)
  const { put, box } = m;
  const [u, w] = [TOWER.u, TOWER.w * side];
  const { half, top } = TOWER;
  boxWalls(walls, [u - half, u + half], [w - half, w + half], [low, top]);
  for (const y of [AISLE + 1.4, 24, 36.5, top - 0.3]) box([u, y, w], [half * 2 + 0.5, 0.42, half * 2 + 0.5], STONE);
  for (const du of [-1, 1]) {
    for (const dw of [-1, 1]) {
      const foot = dw === side ? 0 : low;
      box([u + du * half, (foot + 38) / 2, w + dw * half], [1.3, 38 - foot, 1.3], 0x8a4a3a);
      box([u + du * half, 38.3, w + dw * half], [1.5, 0.6, 1.5], STONE);
      box([u + du * (half - 0.4), top + 1.6, w + dw * (half - 0.4)], [0.95, 3.4, 0.95], 0x8a4a3a);
      put(spire, [u + du * (half - 0.4), top + 3.3, w + dw * (half - 0.4)], [0.75, 4.6, 0.75], COPPER);
    }
  }
  const walls4 = [[0, 1, 0], [PI / 2, 0, 1], [PI, -1, 0], [-PI / 2, 0, -1]]; // kierunek, przesunięcie w bok i w głąb
  for (const [yaw] of walls4) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const at = (s, y, d = half) => [u + sin * d + cos * s, y, w + cos * d - sin * s];
    for (const s of [-1.45, 1.45]) window3(put, at(s, 39.4), 1.5, 9.6, yaw, STONE); // dzwonnica
    window3(put, at(0, 26.5), 1.5, 7, yaw, STONE);
    window3(put, at(0, 14), 1.3, 6, yaw, STONE);
    face(walls, [at(-half, top), at(half, top), at(0, top + 6.4)], 0xffffff, 3.4); // szczyty pod hełmem
    round(put, at(0, top + 1.9, half + 0.06), 1.5, yaw, STONE);
  }
  put(spire, [u, top - 0.2, w], [4.75, TOWER.spire, 4.75], COPPER, [0, PI / 8, 0], copperSheet());
  box([u, top + TOWER.spire + 1.1, w], [0.12, 2.8, 0.12], 0xc9a545);
  box([u, top + TOWER.spire + 1.6, w], [0.12, 0.12, 1.3], 0xc9a545);
}

// Trójkąty obrysu bez nawy głównej, która jest wyższa. Tak samo dla dachu i dla stropu w środku.
export function aislesOnly(ring, draw) {
  const { nave } = CHURCH;
  const hole = [[1.2, -nave], [1.2, nave], [52, nave], [52, -nave]];
  const points = [...ring, ...hole];
  const flat = (list) => list.map(([u, w]) => new THREE.Vector2(u, w));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat(ring), [flat(hole)])) draw(points[a], points[b], points[c]);
}

export function basilica(scene, b, base) {
  const m = place(scene, CHURCH.x, CHURCH.z, CHURCH.turn, base);
  const { put, box, root } = m;
  const [walls, roof, flat] = [createBatch(), createBatch(), createBatch()];
  const ring = toPoints(b.p).map(toChurch);

  // Nawy boczne i kaplice: cały obrys z mapy, w którym są już przypory. Nad drzwiami zostaje ściana.
  const open = b.church ? churchEdges(b).map((edge) => edge.map(toChurch)) : null;
  const edges = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
  for (const [a, c] of open ?? edges) {
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    wallPiece(walls, { a, b: c, y: [0, AISLE], u: [0, length / 3.75], v: [0, AISLE / 3.15] }, 0xffffff);
  }
  const { door, nave } = CHURCH;
  if (open) boxWalls(walls, [-0.35, 0.5], [door.w - door.width / 2 - 0.2, door.w + door.width / 2 + 0.2], [door.height, AISLE]);
  aislesOnly(ring, (a, c, d) => flatTriangle(flat, a, c, d, AISLE, 4, 0x6b6660));
  for (const side of [-1, 1]) { // dachy naw bocznych
    face(roof, [[1, AISLE, side * 11.4], [33, AISLE, side * 11.4], [33, AISLE + 4.4, side * nave], [1, AISLE + 4.4, side * nave]]);
  }

  // Nawa główna, transept i półokrągłe prezbiterium.
  const brickWall = (a, c, y) => wallPiece(walls, { a, b: c, y, u: [0, Math.hypot(c[0] - a[0], c[1] - a[1]) / 3.75], v: y.map((v) => v / 3.15) }, 0xffffff);
  brickWall([0, -nave], [52, -nave], [AISLE, NAVE]);
  brickWall([52, nave], [0, nave], [AISLE, NAVE]);
  brickWall([0, nave], [0, -nave], [AISLE, NAVE]); // czwartej ściany nie ma, bo z tyłu jest prezbiterium
  gable(roof, walls, [0, 52], [-nave, nave], NAVE, 9.4);
  const arm = [AISLE - 0.05, NAVE - 0.6];
  for (const [near, far] of [[-nave, -17.3], [17.3, nave]]) { // ramiona transeptu nie przechodzą przez środek nawy
    brickWall([33, near], [33, far], arm);
    brickWall([44.6, far], [44.6, near], arm);
  }
  brickWall([33, -17.3], [44.6, -17.3], arm);
  brickWall([44.6, 17.3], [33, 17.3], arm);
  gable(roof, walls, [33, 44.6], [-17.3, 17.3], NAVE - 0.6, 8.6, true);
  const apse = Array.from({ length: 7 }, (_, i) => [52 + Math.sin((i * PI) / 6) * nave, -Math.cos((i * PI) / 6) * nave]);
  apse.slice(1).forEach((p, i) => {
    const a = apse[i];
    wallPiece(walls, { a, b: p, y: [0, NAVE], u: [0, 0.95], v: [0, NAVE / 3.15] }, 0xffffff);
    face(roof, [[a[0], NAVE, a[1]], [p[0], NAVE, p[1]], [52, NAVE + 9.4, 0]]);
    const yaw = Math.atan2((a[0] + p[0]) / 2 - 52, (a[1] + p[1]) / 2);
    window3(put, [(a[0] + p[0]) / 2, 12.2, (a[1] + p[1]) / 2], 1.35, 6.2, yaw, STONE);
  });

  // Okna: wysokie w nawie głównej, szerokie w bocznych, duże w transepcie.
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? 0 : PI;
    for (const u of [17.5, 21.5, 25.5, 29.5, 47.5]) window3(put, [u, 15.3, side * nave], 1.4, 3.9, yaw, STONE);
    window3(put, [38.8, 8.6, side * 17.3], 3.6, 9.6, yaw, STONE);
    round(put, [38.8, NAVE + 2.4, side * 17.36], 2.4, yaw, STONE);
    round(put, [38.8, NAVE + 2.4, side * 17.4], 1.9, yaw, 0xffffff, stainedGlass());
    box([26, NAVE - 0.2, side * (nave + 0.08)], [52, 0.5, 0.35], STONE);
  }
  edges.forEach(([a, c]) => { // okna naw bocznych na dłuższych ścianach obrysu
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (length < 4.6 || mid[0] < 3) return;
    const yaw = Math.atan2(c[1] - a[1], -(c[0] - a[0]));
    window3(put, [mid[0], 2.7, mid[1]], 1.9, 6.2, yaw, STONE);
  });

  // Front: portal, rozeta i trójkątny szczyt z krzyżem.
  const front = -PI / 2;
  if (b.church) { // otwarte wrota w kamiennym portalu
    for (const side of [-1, 1]) {
      box([-0.3, door.height / 2, door.w + side * (door.width / 2 + 0.25)], [0.7, door.height, 0.5], STONE);
      box([-0.95, 2.5, door.w + side * (door.width / 2 + 0.12)], [1.6, 5, 0.12], 0xffffff, [0, side * 0.3, 0], oakDoor());
      box([-0.36, door.height + 1.35, door.w + side * 1.12], [0.6, 0.4, 3.1], STONE, [side * 0.62, 0, 0]);
    }
    box([-0.3, door.height + 0.2, door.w], [0.7, 0.45, door.width + 1], STONE);
  } else window3(put, [-0.02, 0, door.w], door.width + 0.5, door.height + 1.5, front, STONE, oakDoor());
  round(put, [-0.12, 15.6, 0], 6.6, front, STONE);
  round(put, [-0.17, 15.6, 0], 5.5, front, 0xffffff, stainedGlass());
  for (let i = 0; i < 6; i++) box([-0.2, 15.6, 0], [0.1, 5.6, 0.16], STONE, [(i * PI) / 6, 0, 0]);
  for (const w of [-4.6, 4.6]) window3(put, [-0.05, 11.6, w], 1.1, 6.4, front, STONE);
  for (const [y, wide] of [[NAVE, nave * 2 + 0.6], [AISLE + 0.2, 23.4]]) box([-0.12, y, 0.1], [0.4, 0.4, wide], STONE);
  box([0, NAVE + 11, 0], [0.16, 2.8, 0.16], 0xc9a545);
  box([0, NAVE + 11.5, 0], [0.16, 0.16, 1.4], 0xc9a545);
  for (const side of [-1, 1]) tower(m, walls, side, b.church ? AISLE - 0.05 : 0);

  if (b.church) churchInside(m, b, base, aislesOnly);
  walls.addTo(root, redBrick(), { shadow: true });
  roof.addTo(root, roofTiles(), { shadow: true });
  flat.addTo(root, leadSheet(), { shadow: true });
  return m.done();
}
