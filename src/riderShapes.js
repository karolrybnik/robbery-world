// Bryły, z których składa się rider: kulki, kończyny, kopuły (czapki, włosy, kaski) i tułów.
import * as THREE from 'three';

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = (r) => new THREE.SphereGeometry(r, 20, 14);
export const ramp = (v, from, to) => {
  const k = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

// Kończyna od (0, 0, 0) w dół, zwężana, z okrągłymi końcami. folds = ile fałd puchówki.
export function limbShape(length, top, bottom, folds = 0) {
  const points = [];
  for (let i = 0; i <= 6; i++) points.push([Math.sin((i / 12) * Math.PI) * bottom, -length - Math.cos((i / 12) * Math.PI) * bottom]);
  const steps = folds ? folds * 8 : 4;
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    points.push([(bottom + (top - bottom) * k) * (1 + (folds ? Math.abs(Math.sin(k * folds * Math.PI)) * 0.28 : 0)), -length + length * k]);
  }
  for (let i = 0; i <= 6; i++) points.push([Math.cos((i / 12) * Math.PI) * top, Math.sin((i / 12) * Math.PI) * top]);
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), 20);
}

// Wyrównuje światło na szwie, gdzie kula się zaczyna i kończy.
export function smoothSeam(shell, across, down) {
  shell.computeVertexNormals();
  const normals = shell.attributes.normal;
  const [one, two] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let row = 0; row <= down; row++) {
    const [first, last] = [row * (across + 1), row * (across + 1) + across];
    one.fromBufferAttribute(normals, first).add(two.fromBufferAttribute(normals, last)).normalize();
    for (const i of [first, last]) normals.setXYZ(i, one.x, one.y, one.z);
  }
  return shell;
}

// Kopuła do linii line(side), side = kąt od twarzy (0 = przód, PI = tył), wynik -1..1. Brzeg zawija się do środka.
// full = jak bardzo pełny jest kształt: 2 = kula, więcej = bardziej płaski czubek i proste boki.
export function dome([w, h, d], line, full = 2) {
  const [across, down] = [56, 40];
  const shell = new THREE.SphereGeometry(1, across, down);
  const at = shell.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const turn = ((i % (across + 1)) / across) * Math.PI * 2;
    const [x, z] = [-Math.cos(turn), Math.sin(turn)];
    const edge = line(Math.atan2(Math.abs(x), -z));
    const y = Math.max(at.getY(i), edge);
    const r = Math.max(0, 1 - Math.abs(y) ** full) ** (1 / full) * (at.getY(i) < edge ? 0.9 : 1);
    at.setXYZ(i, x * r * w, y * h, z * r * d);
  }
  return smoothSeam(shell, across, down);
}

// Przekroje tułowia od pasa do karku: [wysokość, pół szerokości, pół głębokości].
const RINGS = [[-0.13, 0.204, 0.148], [-0.07, 0.206, 0.148], [0.05, 0.186, 0.128], [0.2, 0.178, 0.122], [0.34, 0.2, 0.126], [0.43, 0.205, 0.115], [0.49, 0.16, 0.095], [0.54, 0.07, 0.07]];

function ringAt(y) {
  const i = Math.max(1, RINGS.findIndex(([top]) => top >= y - 1e-6));
  const [a, b] = [RINGS[i - 1], RINGS[i]];
  const k = (y - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Tułów albo jego kawałek (napis, znaczek, zamek). middle = kąt środka (0 = plecy, PI = przód), half = pół szerokości kąta.
export function torsoShape({ from = -0.13, to = 0.54, middle = 0, half = Math.PI, grow = 0, folds = 0 } = {}) {
  const shape = new THREE.CylinderGeometry(1, 1, 1, half === Math.PI ? 32 : 12, 32, true, middle - half, half * 2);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const y = from + (at.getY(i) + 0.5) * (to - from);
    const [wide, deep] = ringAt(y);
    const puff = folds ? Math.abs(Math.sin(((y + 0.13) / 0.63) * folds * Math.PI)) * 0.03 : 0;
    at.setXYZ(i, at.getX(i) * (wide + grow + puff), y, at.getZ(i) * (deep + grow + puff));
  }
  shape.computeVertexNormals();
  return shape;
}
