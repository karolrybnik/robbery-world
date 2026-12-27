// Wspólne części własnych modeli znanych miejsc (ratusz, bazylika, dworzec, galerie): ściany z cegły, dachy, ostrołuki i zegary.
// Modele stoją w swoim układzie: x wzdłuż budynku, z w poprzek. Po bombie walą się jak zwykłe domy.
import * as THREE from 'three';
import { landmark, painted } from './landmark.js';
import { bothSidesLit, createBatch, wallPiece } from './batch.js';
import { texturedMaterial } from './textures.js';
import { glowAtNight } from './nightLights.js';

const skin = new THREE.MeshStandardMaterial({ roughness: 0.8 });

// Jak landmark, ale na podanej wysokości i podatny na burzenie. done() kończy model. look = materiał elementów bez własnego.
export function place(parent, x, z, turn, base, look = skin) {
  const model = landmark(parent, x, z, turn, look);
  model.root.position.y = base;
  model.root.userData.strong = false;
  return {
    ...model,
    done() {
      model.finish();
      model.root.traverse((part) => { if (part.isMesh && part.renderOrder >= 0) part.userData.facade = true; }); // dla cityShader.js to dom, a nie drzewo (ziemia zostaje ziemią)
      return model.root;
    },
  };
}

// Układ jednej ściany: x wzdłuż niej, z na zewnątrz to wartości ujemne. edge = [a, b] z obrysu domu.
export function frontPlace(scene, [a, b], base) {
  const m = place(scene, a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), base);
  return { ...m, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

export function repeated(material) {
  material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  return material;
}

let tiles = null;
export const roofTiles = () => (tiles ??= bothSidesLit(texturedMaterial('dachowka', 1, 1, 0xd8b4a4)));

// Cztery ściany prostopadłościanu. tile = ile metrów ma jeden obrazek.
export function boxWalls(batch, [x0, x1], [z0, z1], y, color = 0xffffff, tile = [3.75, 3.15]) {
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    wallPiece(batch, { a, b, y, u: [0, length / tile[0]], v: y.map((v) => v / tile[1]) }, color);
  });
}

// Dowolny płaski kawałek (3 albo 4 rogi) z normalną skierowaną w górę lub na zewnątrz od środka (cx, cz).
export function face(batch, points, color = 0xffffff, tile = 3) {
  const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  if (normal.y < -1e-6) normal.negate();
  const along = b.clone().sub(a).normalize();
  const up = normal.clone().cross(along);
  for (let i = 2; i < points.length; i++) {
    for (const p of [points[0], points[i - 1], points[i]]) {
      const v = new THREE.Vector3(...p).sub(a);
      batch.point(...p, normal.toArray(), v.dot(along) / tile, v.dot(up) / tile, color);
    }
  }
}

// Dach dwuspadowy z kalenicą wzdłuż x (albo wzdłuż z, gdy across) i trójkątne szczyty z cegły.
export function gable(roof, walls, [x0, x1], [z0, z1], y, rise, across = false, eaves = 0.5) {
  const at = across ? (s, h, t) => [t, h, s] : (s, h, t) => [s, h, t];
  const [s0, s1, t0, t1] = across ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const mid = (t0 + t1) / 2;
  const low = y - (rise * eaves) / (mid - t0); // okap wystaje poza ścianę
  for (const t of [t0 - eaves, t1 + eaves]) face(roof, [at(s0 - eaves, low, t), at(s1 + eaves, low, t), at(s1 + eaves, y + rise, mid), at(s0 - eaves, y + rise, mid)]);
  for (const s of [s0, s1]) face(walls, [at(s, y, t0), at(s, y, t1), at(s, y + rise, mid)], 0xffffff, 3.4);
}

// Ostrołukowe okno: szerokość i wysokość 1, dół w punkcie 0. Skaluje je put z landmark.js.
function lancetShape(grow = 0) {
  const [w, top] = [0.5 + grow, 0.62];
  const shape = new THREE.Shape();
  shape.moveTo(-w, -grow * 0.4);
  shape.lineTo(w, -grow * 0.4);
  shape.lineTo(w, top);
  shape.quadraticCurveTo(w * 0.92, 0.86 + grow * 0.3, 0, 1 + grow * 0.45);
  shape.quadraticCurveTo(-w * 0.92, 0.86 + grow * 0.3, -w, top);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 0.5);
  return geometry;
}
const lancet = lancetShape();
const lancetFrame = lancetShape(0.13);
const disc = new THREE.CircleGeometry(0.5, 32);

let glass = null;
export function stainedGlass() {
  return glass ??= glowAtNight(painted('witraz', 128, 256, (c, w, h, random) => {
    c.fillStyle = '#1b222b';
    c.fillRect(0, 0, w, h);
    const colors = ['#27406b', '#5c2a33', '#6d5a2c', '#2d5548', '#3b3560', '#56707f'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 8; x++) {
        c.fillStyle = colors[Math.floor(random() * colors.length)];
        c.fillRect(x * 16 + 1.5, y * 16 + 1.5, 13, 13);
      }
    }
    c.fillStyle = '#1b222b';
    c.fillRect(w / 2 - 4, 0, 8, h);
  }, { roughness: 0.8 }), 'diffuseColor.rgb*vec3(3.4,2.7,1.9)');
}

// yaw = w którą stronę patrzy okno (0 = w stronę +z).
export function window3(put, [x, y, z], w, h, yaw, frame, mat = stainedGlass()) {
  const out = (d) => [x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d];
  put(lancetFrame, out(0.05), [w, h, 1], frame, [0, yaw, 0], undefined, false);
  put(lancet, out(0.09), [w, h, 1], 0xffffff, [0, yaw, 0], mat, false);
}

export function round(put, [x, y, z], size, yaw, color, mat) {
  put(disc, [x, y, z], [size, size, 1], color, [0, yaw, 0], mat, false);
}

let dial = null;
// Tarcza zegara. Wskazówki pokazują 10:10, jak w reklamach zegarków.
export function clockFace() {
  return dial ??= glowAtNight(painted('zegar', 256, 256, (c) => {
    c.fillStyle = '#2b2a28';
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.fillStyle = '#f3efe2';
    c.beginPath();
    c.arc(0, 0, 116, 0, 7);
    c.fill();
    c.strokeStyle = '#1d1c1a';
    c.lineCap = 'round';
    const line = (turn, from, to, wide) => {
      c.lineWidth = wide;
      c.beginPath();
      c.moveTo(Math.sin(turn) * from, -Math.cos(turn) * from);
      c.lineTo(Math.sin(turn) * to, -Math.cos(turn) * to);
      c.stroke();
    };
    for (let i = 0; i < 12; i++) line((i * Math.PI) / 6, 88, 105, i % 3 ? 5 : 11);
    line((10.17 * Math.PI) / 6, -12, 60, 11);
    line(Math.PI / 3, -16, 88, 7);
  }), 'diffuseColor.rgb*.9');
}

export { createBatch };
