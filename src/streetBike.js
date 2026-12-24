// Rower miejski rowerzysty: rama, koła ze szprychami i korba z pedałami. Wymiary zgadzają się z pozą Bike z tools/people/poses.py.
// Środek to oś korby, przód jest w stronę -Z.
import * as THREE from 'three';
import { parts } from './streetGeometry.js';

export const WHEEL = 0.345; // promień koła z oponą
const [REAR, FRONT] = [0.44, -0.62]; // gdzie są osie kół
const CRANK = { long: 0.17, high: 0.285 };
const PAINTS = [0x1f4e79, 0x8a1f2b, 0x2e6b4a, 0xd8d3c4, 0x22252a];
const [STEEL, RUBBER, LEATHER] = [0xb9bfc4, 0x17191b, 0x5a3520];

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide });
const solid = (g) => {
  const mesh = new THREE.Mesh(g.finish(), material);
  mesh.castShadow = true;
  return mesh;
};

function wheelMesh() {
  const g = parts();
  g.place(new THREE.TorusGeometry(WHEEL - 0.019, 0.019, 7, 34).rotateY(Math.PI / 2), [0, 0, 0], RUBBER);
  g.place(new THREE.TorusGeometry(WHEEL - 0.043, 0.011, 5, 34).rotateY(Math.PI / 2), [0, 0, 0], STEEL);
  g.rod([-0.045, 0, 0], [0.045, 0, 0], 0.017, STEEL, 0, 10);
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    g.rod([(i % 2 ? 1 : -1) * 0.028, 0, 0], [0, Math.sin(a) * (WHEEL - 0.045), Math.cos(a) * (WHEEL - 0.045)], 0.0014, STEEL, 0, 3);
  }
  return solid(g);
}

function frameMesh(saddle, paint, low) {
  const g = parts();
  const tube = (a, b, r = 0.016, color = paint, tip = r) => g.rod(a, b, r, color, 0, 9, tip);
  const axle = [0, CRANK.high, 0];
  const seat = [0, saddle - 0.17, 0.165];
  const [top, bottom] = [[0, 0.93, -0.405], [0, 0.79, -0.445]];
  tube(axle, seat, 0.017);
  tube(seat, [0, saddle - 0.03, 0.19], 0.013, STEEL);
  tube(axle, bottom, 0.019);
  tube(low ? [0, CRANK.high + 0.2, 0.05] : seat, low ? bottom : top, 0.016); // damka ma niską ramę
  tube(bottom, top, 0.022);
  for (const s of [-1, 1]) {
    tube([s * 0.03, CRANK.high, 0.02], [s * 0.062, WHEEL, REAR], 0.01);
    tube([s * 0.018, seat[1], seat[2]], [s * 0.062, WHEEL, REAR], 0.008);
    tube([s * 0.045, 0.77, -0.452], [s * 0.058, WHEEL, FRONT], 0.014, paint, 0.009);
    tube([0, 1.0, -0.43], [s * 0.16, 1.035, -0.43], 0.012, STEEL); // kierownica
    tube([s * 0.16, 1.035, -0.43], [s * 0.27, 1.03, -0.36], 0.012, STEEL);
    tube([s * 0.2, 1.035, -0.405], [s * 0.29, 1.028, -0.345], 0.017, RUBBER);
    tube([s * 0.055, 0.735, REAR - 0.12], [s * 0.062, WHEEL, REAR], 0.005, STEEL); // bagażnik
    tube([s * 0.055, 0.735, REAR - 0.22], [s * 0.055, 0.735, REAR + 0.2], 0.006, STEEL);
    tube([0.047, CRANK.high + s * 0.085, 0], [0.047, WHEEL + s * 0.035, REAR], 0.004, 0x3a3d40); // łańcuch
  }
  tube(top, [0, 1.0, -0.43], 0.014, STEEL);
  for (const z of [-0.15, 0, 0.15]) tube([-0.055, 0.735, REAR + z], [0.055, 0.735, REAR + z], 0.005, STEEL);
  // Błotniki: łuki nad kołami.
  for (const [z, from, long] of [[REAR, -0.35, 2.5], [FRONT, 0.75, 1.75]]) {
    g.place(new THREE.CylinderGeometry(WHEEL + 0.022, WHEEL + 0.022, 0.05, 18, 1, true, from, long).rotateZ(Math.PI / 2), [0, WHEEL, z], paint);
  }
  // Siodełko, lampki i dzwonek.
  g.place(new THREE.SphereGeometry(1, 14, 8).scale(0.085, 0.032, 0.085), [0, saddle, 0.255], LEATHER);
  g.place(new THREE.SphereGeometry(1, 12, 8).scale(0.035, 0.028, 0.13), [0, saddle, 0.17], LEATHER);
  g.box([0, 0.9, -0.47], [0.06, 0.055, 0.05], 0xf4efd8);
  g.box([0, 0.72, REAR + 0.21], [0.05, 0.035, 0.02], 0xb01d1d);
  g.place(new THREE.SphereGeometry(0.02, 8, 6), [0.12, 1.055, -0.43], STEEL);
  return solid(g);
}

// saddle = wysokość siodełka dla tej osoby (w pliku postaci). Zwraca grupę oraz turn(korba w obrotach, koła w metrach).
export function streetBike(saddle, index) {
  const group = new THREE.Group();
  group.add(frameMesh(saddle, PAINTS[index % PAINTS.length], index % 2 === 1));
  const wheels = [REAR, FRONT].map((z) => {
    const wheel = wheelMesh();
    wheel.position.set(0, WHEEL, z);
    group.add(wheel);
    return wheel;
  });
  const arms = parts();
  for (const s of [-1, 1]) { // lewy pedał (-X) zaczyna na górze
    arms.rod([s * 0.06, 0, 0], [s * 0.075, -s * CRANK.long, 0], 0.012, STEEL, 0, 8);
    arms.rod([s * 0.075, -s * CRANK.long, 0], [s * 0.15, -s * CRANK.long, 0], 0.006, STEEL, 0, 6);
  }
  arms.rod([-0.065, 0, 0], [0.065, 0, 0], 0.02, STEEL, 0, 10);
  arms.rod([0.043, 0, 0], [0.05, 0, 0], 0.09, 0x4a4e52, 0, 22);
  const crank = solid(arms);
  crank.position.y = CRANK.high;
  group.add(crank);
  const pedals = [-1, 1].map((s) => {
    const g = parts();
    g.box([0, 0, 0], [0.085, 0.022, 0.075], 0x26292c);
    const pedal = solid(g);
    pedal.position.set(s * 0.118, -s * CRANK.long, 0);
    crank.add(pedal);
    return pedal;
  });
  return {
    group,
    turn(phase, meters) {
      crank.rotation.x = -phase * 2 * Math.PI;
      for (const pedal of pedals) pedal.rotation.x = -crank.rotation.x; // pedały zostają poziomo
      for (const wheel of wheels) wheel.rotation.x = -meters / WHEEL;
    },
  };
}
