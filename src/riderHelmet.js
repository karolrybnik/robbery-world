// Kaski ridera: crossowy, z szybą, otwarty i orzeszek.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { canvasMap, fabric, patternCanvas } from './riderCloth.js';
import { ball, box, dome, ramp, smoothSeam } from './riderShapes.js';
import { addPart } from './scooterParts.js';

const PAINT = { roughness: 0.28 };
// jaw = jak bardzo wystaje szczęka, side, low, high = jak szeroki i jak wysoki jest otwór.
const CLOSED = {
  cross: { jaw: 0.062, side: 0.5, low: -0.3, high: 0.26 },
  full: { jaw: 0.026, side: 0.3, low: -0.22, high: 0.4 },
};
// Otwór na twarz: 1 = w środku, 0 = poza nim. y, z = miejsce na kuli o promieniu 1.
const windowAt = ({ side, low, high }, y, z) => ramp(-z, side, side + 0.12) * ramp(y, low, low + 0.08) * (1 - ramp(y, high, high + 0.08));

// Skorupa wyrzeźbiona z kuli: płaski dół, szczęka wysunięta do przodu i wgłębienie na gogle albo szybę.
function closedShell(kind) {
  const [across, down] = [72, 54];
  const shell = new THREE.SphereGeometry(1, across, down);
  const at = shell.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const low = ramp(-y, 0.12, 0.5);
    const full = 1 + low * (Math.min(1.45, 1 / Math.max(0.05, Math.hypot(x, z))) - 1); // dół nie zwęża się jak kula
    const front = Math.max(0, -z * full);
    const dent = 1 - 0.1 * windowAt(kind, y, z);
    at.setXYZ(i,
      x * full * 0.13 * (1 - 0.3 * low * front) * dent,
      Math.max(y * 0.145, -0.118 - 0.012 * front),
      (z * full * 0.15 - kind.jaw * low * front ** 1.5) * dent);
  }
  return smoothSeam(shell, across, down);
}

const SIZE = [1024, 512];
const holes = new Map(); // gdzie kask jest czarny: otwór i wlot powietrza
function holesOf(name) {
  if (!holes.has(name)) {
    const [w, h] = SIZE;
    holes.set(name, Float32Array.from({ length: w * h }, (_, i) => {
      const [turn, tip] = [((i % w) / w) * Math.PI * 2, (Math.floor(i / w) / h) * Math.PI];
      const [x, y, z] = [-Math.cos(turn) * Math.sin(tip), Math.cos(tip), Math.sin(turn) * Math.sin(tip)];
      const vent = y < -0.42 && y > -0.6 && z < -0.4 && Math.abs(x) < 0.2;
      return vent ? 1 : windowAt(CLOSED[name], y, z);
    }));
  }
  return holes.get(name);
}

// Kula zaczyna się z boku, a wzory z tyłu, stąd przesunięcie o ćwierć obrotu.
const closedPaint = ({ head, helmet, helmet2, helmetPattern }) => new THREE.MeshStandardMaterial({
  map: canvasMap(patternCanvas(helmetPattern, helmet, helmet2, ...SIZE, 0.75, holesOf(head))), ...PAINT,
});

function buildPeak(head, material, y, z, size = 1) {
  const outline = new THREE.Shape([[-0.085, 0], [0.085, 0], [0.072, 0.1], [0.045, 0.15], [-0.045, 0.15], [-0.072, 0.1]].map(([a, b]) => new THREE.Vector2(a, b * size)));
  addPart(head, new THREE.ExtrudeGeometry(outline, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), material, 0, y, z, -Math.PI / 2 + 0.28);
  for (const x of [-0.088, 0.088]) addPart(head, box(0.012, 0.03, 0.075), material, x, y - 0.008, z + 0.025, 0.28);
}

function buildClosed(head, o, accent, frame) {
  const lens = plainMaterial(o.lens, { roughness: 0.12, metalness: 0.35 });
  const curve = (r, height, angle) => new THREE.CylinderGeometry(r, r, height, 32, 1, true, Math.PI - angle, angle * 2);
  addPart(head, closedShell(CLOSED[o.head]), closedPaint(o), 0, 0, 0);
  if (o.head === 'full') {
    addPart(head, curve(1, 0.094, 1.12), lens, 0, 0.014, 0).scale.set(0.125, 1, 0.146);
    for (const side of [-1, 1]) addPart(head, new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20), accent, side * 0.129, 0.016, -0.022, 0, 0, Math.PI / 2);
    return;
  }
  addPart(head, curve(0.112, 0.082, 0.95), frame, 0, 0.002, -0.042);
  addPart(head, curve(0.115, 0.06, 0.86), lens, 0, 0.002, -0.042);
  addPart(head, new THREE.CylinderGeometry(1, 1, 0.03, 40, 1, true, -2.15, 4.3), frame, 0, 0.002, 0).scale.set(0.132, 1, 0.153);
  buildPeak(head, accent, 0.082, -0.1);
}

export function buildHelmet(head, o) {
  const accent = plainMaterial(o.helmet2, { roughness: 0.45 });
  const frame = plainMaterial(0x16181d, { roughness: 0.5, side: THREE.DoubleSide });
  if (CLOSED[o.head]) {
    buildClosed(head, o, accent, frame);
    return;
  }
  const paint = fabric(o.helmetPattern, o.helmet, o.helmet2, PAINT);
  if (o.head === 'jet') {
    addPart(head, dome([0.125, 0.15, 0.142], (side) => 0.4 - 1.15 * ramp(side, 0.95, 1.35)), paint, 0, 0, 0.006);
    buildPeak(head, accent, 0.072, -0.115, 0.6);
  } else {
    addPart(head, dome([0.112, 0.152, 0.134], (side) => 0.34 - 0.3 * ramp(side, 0.8, 1.3) - 0.35 * ramp(side, 1.7, 2.3)), paint, 0, 0, 0.006);
    for (const x of [-0.05, 0, 0.05]) {
      for (const z of [-0.04, 0.02, 0.08]) { // dziury na powietrze
        addPart(head, ball(0.011), frame, x, 0.15 * Math.sqrt(1 - (x / 0.112) ** 2 - (z / 0.134) ** 2), z + 0.006).scale.y = 0.4;
      }
    }
  }
  addPart(head, new THREE.TorusGeometry(1, 0.05, 8, 32, Math.PI), frame, 0, -0.02, -0.02, 0, 0, Math.PI).scale.set(0.084, 0.108, 0.1); // pasek pod brodą
}
