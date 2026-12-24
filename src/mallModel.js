// Galerie handlowe, duże markety i hale fabryczne: okładziny z paneli, przeszklone wejścia, świecące szyldy i urządzenia na dachu.
import * as THREE from 'three';
import { createBatch, flatShape, wallPiece } from './batch.js';
import { painted } from './landmark.js';
import { place, repeated } from './placeParts.js';
import { glowAtNight } from './nightLights.js';
import { windowShader } from './districtLandscape.js';
import { makeSignTexture } from './builders.js';
import { insidePolygon } from './marokoMap.js';
import { edgesOf, lengthOf } from './marokoFacades.js';
import { bayOpening, mallBays } from './mallPlan.js';

// Kolory: panele, akcent (pas nad witryną i co kilka przęseł), tło i litery szyldu.
const STYLES = {
  'FOCUS PARK': [0xc4c1b9, 0x94503c, '#1f1f22', '#f7f4ec'],
  'RYBNIK PLAZA': [0xd8cfbc, 0xa8322c, '#a8322c', '#ffffff'],
  HERMES: [0xb7a08e, 0x5b4a42, '#4a3b34', '#f0dfae'],
  AUCHAN: [0xe5e5e2, 0xc52b2b, '#c52b2b', '#ffffff'],
  KAUFLAND: [0xe8e6e1, 0xc8232c, '#ffffff', '#c8232c'],
};
const PLAIN = [0xcfcdc7, 0x44586b, '#1e3a5f', '#ffffff'];

const HALLS = [[0xaab4b8, 0x3f6d8c], [0xc9c6b8, 0x7a4a3a], [0xb9c0b4, 0x47705a], [0xa3a7ad, 0xc08a2c]]; // hale bez szyldu

let looks = null;
function skins() {
  if (looks) return looks;
  const panels = repeated(painted('panele', 512, 512, (c, w, h, random) => { // obrazek = 6 × 6 metrów
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 2; x++) {
        const light = 232 + random() * 22;
        c.fillStyle = `rgb(${light},${light},${light + 2})`;
        c.fillRect(x * 256, y * 128, 256, 128);
        c.fillStyle = '#00000014';
        for (let i = 0; i < 5; i++) c.fillRect(x * 256 + random() * 250, y * 128, 2 + random() * 5, 128);
        c.fillStyle = '#4a4d50';
        c.fillRect(x * 256, y * 128, 256, 2.5);
        c.fillRect(x * 256, y * 128, 2.5, 128);
        c.fillStyle = '#ffffff90';
        c.fillRect(x * 256 + 3, y * 128 + 3, 250, 1.5);
      }
    }
  }, { roughness: 0.62 }));
  const glass = repeated(painted('witryny', 512, 512, (c, w, h, random) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(58,72,80,.3)';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { // wystawy widoczne za szybą
      c.fillStyle = `hsla(${random() * 360},35%,${30 + random() * 35}%,.42)`;
      c.fillRect(20 + random() * 440, 300 + random() * 90, 20 + random() * 50, 60 + random() * 110);
    }
    c.fillStyle = '#33383b';
    for (let x = 0; x <= 4; x++) c.fillRect(x * 128 - 5, 0, 10, h);
    for (const y of [0, 170, 506]) c.fillRect(0, y, w, 7);
  }, { roughness: 0.25 }));
  glowAtNight(glass, '(1.-diffuseColor.a)*vec3(1.05,.86,.60)*(.35+.4*fract(sin(floor(vMapUv.x*4.)*12.9898+floor(vMapUv.y)*78.233)*43758.5453))', windowShader);
  const roof = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  return looks = { panels, glass, roof };
}

function sign(root, text, [bg, fg], edge, y, width) {
  const [a, b] = edge;
  const length = lengthOf(edge);
  const normal = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
  const map = makeSignTexture(text, bg, fg);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set((a[0] + b[0]) / 2 + normal[0] * 0.45, y, (a[1] + b[1]) / 2 + normal[1] * 0.45);
  mesh.rotation.y = Math.atan2(...normal);
  mesh.userData.own = true;
  root.add(mesh);
}

export function mall(scene, b, ring, base) {
  const hall = !b.sign;
  const [panel, accent, ...letters] = STYLES[b.sign] ?? (hall ? HALLS[Math.abs(Math.round(ring[0][0])) % HALLS.length] : PLAIN);
  const [x, z] = ring[0];
  const m = place(scene, x, z, 0, base);
  const { box, root } = m;
  const local = ring.map(([u, v]) => [u - x, v - z]);
  const [walls, glass, top] = [createBatch(), createBatch(), createBatch()];
  const { h } = b;
  const shop = Math.min(4.6, h * 0.68);
  const edges = edgesOf(local);
  for (const edge of edges) {
    const [a, c] = edge;
    const length = lengthOf(edge);
    if (length < 0.05) continue;
    const at = (s) => [a[0] + ((c[0] - a[0]) * s) / length, a[1] + ((c[1] - a[1]) * s) / length];
    const put = (batch, from, to, y, color) => wallPiece(batch, { a: at(from), b: at(to), y, u: [from / 6, to / 6], v: y.map((v) => v / 6) }, color);
    for (const { from, to, kind } of mallBays(length, h, hall)) {
      const open = bayOpening(kind, h);
      const color = kind === 'accent' ? accent : panel;
      if (open) put(kind === 'gate' ? walls : glass, from, to, open, kind === 'gate' ? accent : undefined);
      if (open?.[0] > 0.3) put(walls, from, to, [0.25, open[0]], color);
      put(walls, from, to, [open?.[1] ?? 0.25, h], color);
      put(walls, from, to, [-0.05, 0.25], 0x6c6a66);
    }
    const yaw = Math.atan2(c[1] - a[1], c[0] - a[0]);
    const out = [(c[1] - a[1]) / length, -(c[0] - a[0]) / length];
    const beam = (y, high, deep, color) => box([(a[0] + c[0]) / 2 + (out[0] * deep) / 2, y, (a[1] + c[1]) / 2 + (out[1] * deep) / 2], [length + 0.12, high, deep], color, [0, -yaw, 0]);
    beam(h + 0.35, 0.7, 0.34, 0x5a5d5f); // attyka
    if (length > 9 && !hall) beam(shop + 0.2, 0.42, length > 14 ? 1.5 : 0.4, accent); // daszek nad witrynami
  }
  flatShape(top, local, h, 6, 0x77746e);
  // Klimatyzatory i świetliki na dachu.
  const xs = local.map((p) => p[0]);
  const zs = local.map((p) => p[1]);
  for (let u = Math.min(...xs) + 9; u < Math.max(...xs) - 6; u += 15) {
    for (let v = Math.min(...zs) + 9; v < Math.max(...zs) - 6; v += 17) {
      if (![[-5, -5], [5, -5], [5, 5], [-5, 5]].every(([p, q]) => insidePolygon(u + p, v + q, local))) continue;
      const odd = Math.round(u / 15 + v / 17) % 3;
      if (odd === 0) box([u, h + 0.5, v], [6.4, 1, 2.2], 0xb9cbd3);
      else {
        box([u, h + 0.95, v], [3.6, 1.9, 2.1], 0xb4b7b8);
        box([u + 3, h + 0.35, v], [3, 0.5, 0.6], 0x8e9294);
      }
    }
  }
  walls.addTo(root, skins().panels, { shadow: true });
  glass.addTo(root, skins().glass, { shadow: true });
  top.addTo(root, skins().roof, { shadow: true });
  m.done();
  if (hall) return root;
  const longest = [...edges].sort((p, q) => lengthOf(q) - lengthOf(p));
  for (const edge of longest.slice(0, b.h > 10 ? 3 : 2)) sign(root, b.sign, letters, edge, h > 10 ? h - 3.2 : (shop + 0.4 + h) / 2 + 0.3, Math.min(h > 10 ? 15 : 7, lengthOf(edge) * 0.6));
  return root;
}
