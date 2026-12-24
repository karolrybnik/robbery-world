// Wspólne kawałki modelu stadionu: czworokąty, pasy ułożone na ziemi i materiały, które nocą oświetlają maszty.
import * as THREE from 'three';
import { glowAtNight } from './nightLights.js';
import { painted } from './landmark.js';
import { repeated } from './placeParts.js';
import { textureImage } from './textures.js';
import { worldPoint } from './campus.js';
import { steps } from './stadium.js';
import { terrainAt } from './terrain.js';

const FLOOD = 'diffuseColor.rgb*.64'; // tyle światła dają nocą maszty
export const floodlit = (material) => glowAtNight(material, FLOOD);
export const UP = [0, 1, 0];

const plain = {}; // elementy malowane na jeden kolor: osobno klocki i osobno modele z createBatch, bo te drugie mają kolor w każdym punkcie
const look = (kind) => (plain[kind] ??= floodlit(new THREE.MeshStandardMaterial({ roughness: 0.8 })));
export const painting = () => look('boxes');
export const plaster = () => look('walls');

// Drobne ziarno na malowanych nawierzchniach. photo = z delikatnym zdjęciem asfaltu pod spodem.
export function grain(c, w, h, random, count = 26000, photo = true) {
  const picture = photo && textureImage('asphalt');
  if (picture) {
    c.globalAlpha = 0.22;
    c.drawImage(picture, 0, 0, w, h);
    c.globalAlpha = 1;
  }
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? '#ffffff1c' : '#2a1a0c22';
    c.fillRect(w * random(), h * random(), 2, 2);
  }
}

// Jasny, wydeptany beton. Obrazek = 6 × 6 metrów, wspólny dla trybun i placów.
let slab = null;
export function concrete(options) {
  slab ??= repeated(painted('beton-stadionu', 1024, 1024, (c, w, h, random) => {
    c.fillStyle = '#c6bdab';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [random() * w, random() * h, 30 + random() * 150];
      const spot = c.createRadialGradient(x, y, 0, x, y, r);
      const ink = random() < 0.5 ? '104,94,78' : '232,224,206';
      spot.addColorStop(0, `rgba(${ink},.13)`);
      spot.addColorStop(1, `rgba(${ink},0)`);
      c.fillStyle = spot;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    grain(c, w, h, random);
  })).map;
  return floodlit(new THREE.MeshStandardMaterial({ map: slab, roughness: 0.94, ...options }));
}


// Wysokość ziemi w układzie miejsca (v, u), liczona od poziomu base.
export const groundOf = (place, base) => (v, u) => terrainAt(...worldPoint(place, v, u)) - base;

const [first, second, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
// Cztery rogi po kolei. facing = mniej więcej w którą stronę ma patrzeć (sam obraca się właściwą stroną).
export function quad(batch, corners, uvs, facing, color = 0xffffff) {
  const [a, b, c, d] = corners;
  first.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  second.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]);
  normal.crossVectors(first, second).normalize();
  const flip = normal.x * facing[0] + normal.y * facing[1] + normal.z * facing[2] < 0;
  if (flip) normal.negate();
  const side = [normal.x, normal.y, normal.z];
  for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) batch.point(...corners[i], side, ...uvs[i], color);
}

// Pas ziemi między krzywymi a(t) i b(t). parts = na ile kawałków dzielimy go w poprzek.
// paint(v, u) = kolor, uv(v, u, t, s) = miejsce na obrazku (s: 0 przy a, 1 przy b).
export function strip(batch, ground, a, b, ts, { parts = 1, y = 0.02, uv, paint = () => 0xffffff }) {
  const rows = ts.map((t) => {
    const [[v0, u0], [v1, u1]] = [a(t), b(t)];
    return Array.from({ length: parts + 1 }, (_, k) => {
      const [v, u] = [v0 + ((v1 - v0) * k) / parts, u0 + ((u1 - u0) * k) / parts];
      return { at: [v, ground(v, u) + y, u], uv: uv(v, u, t, k / parts) };
    });
  });
  for (let i = 1; i < rows.length; i++) {
    for (let k = 0; k < parts; k++) {
      const corners = [rows[i - 1][k], rows[i][k], rows[i][k + 1], rows[i - 1][k + 1]];
      const [v, , u] = corners[0].at;
      quad(batch, corners.map((p) => p.at), corners.map((p) => p.uv), UP, paint(v, u));
    }
  }
}

// Prostokąt na ziemi: v i u = [od, do].
export function patch(batch, ground, [v0, v1], [u0, u1], options) {
  strip(batch, ground, (u) => [v0, u], (u) => [v1, u], steps(u0, u1, 3), { parts: Math.max(1, Math.ceil(Math.abs(v1 - v0) / 3)), ...options });
}

// Murek między krzywymi a(t) i b(t): góra i dwa boki. inner = osobny model na bok od strony a (np. z reklamami).
export function ridge(batch, ground, a, b, ts, high, { color = 0xffffff, inner = batch, along = (t) => t } = {}) {
  for (let i = 1; i < ts.length; i++) {
    const [t0, t1] = [ts[i - 1], ts[i]];
    const [p0, p1, q0, q1] = [a(t0), a(t1), b(t0), b(t1)];
    const at = ([v, u], y) => [v, ground(v, u) + y, u];
    const out = [q0[0] - p0[0], 0, q0[1] - p0[1]];
    const uvs = [[along(t0), 0], [along(t1), 0], [along(t1), 1], [along(t0), 1]];
    quad(inner, [at(p0, -0.2), at(p1, -0.2), at(p1, high), at(p0, high)], uvs, out.map((x) => -x), inner === batch ? color : 0xffffff);
    quad(batch, [at(q0, -0.2), at(q1, -0.2), at(q1, high), at(q0, high)], uvs, out, color);
    quad(batch, [at(p0, high), at(p1, high), at(q1, high), at(q0, high)], uvs, UP, color);
  }
}
