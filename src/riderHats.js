// Czapki ridera: z daszkiem (też tyłem do przodu), zimowa i korona. Kolory i wzór te same co na kasku.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { fabric } from './riderCloth.js';
import { ball, dome, ramp } from './riderShapes.js';
import { addPart } from './scooterParts.js';

// Czapki na prawdziwą głowę (realRider.js): pełniejsze, niższe i z wygiętym daszkiem.
function buildRealHat(head, o, cloth, trim) {
  if (o.head === 'beanie') {
    addPart(head, dome([0.09, 0.143, 0.11], (side) => 0.2 - 0.32 * ramp(side, 0.8, 2), 2.5), cloth, 0, 0.004, 0.004);
    addPart(head, dome([0.0945, 0.085, 0.1145], (side) => 0.18 - 0.52 * ramp(side, 0.8, 2), 9), trim, 0, 0.004, 0.004).scale.y = 0.98; // wywinięty brzeg
    addPart(head, new THREE.IcosahedronGeometry(0.03, 2), trim, 0, 0.165, 0.004);
    return;
  }
  const cap = new THREE.Group();
  const back = o.head === 'capback';
  if (back) cap.rotation.y = Math.PI;
  head.add(cap);
  addPart(cap, dome([0.0895, 0.132, 0.11], (side) => 0.27 - 0.17 * ramp(side, 1, 2.4) * (back ? -0.4 : 1), 2.6), cloth, 0, 0, back ? -0.004 : 0.004);
  const outline = new THREE.Shape();
  outline.absellipse(0, 0, 0.078, 0.092, 0, Math.PI);
  const brim = new THREE.ExtrudeGeometry(outline, { depth: 0.003, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 24 });
  const at = brim.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) - at.getX(i) ** 2 * 3.6);
  brim.computeVertexNormals();
  addPart(cap, brim, trim, 0, 0.05, back ? -0.084 : -0.078, -Math.PI / 2 - 0.12);
  addPart(cap, ball(0.007), trim, 0, 0.133, 0.004).scale.y = 0.6;
}

function buildCrown(head, o, trim) {
  const gold = plainMaterial(o.helmet, { metalness: 0.5, roughness: 0.25, side: THREE.DoubleSide });
  addPart(head, new THREE.CylinderGeometry(0.094, 0.088, 0.04, 32, 1, true), gold, 0, 0.105, 0).scale.z = 1.12;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addPart(head, new THREE.ConeGeometry(0.024, 0.055, 4), gold, Math.sin(a) * 0.092, 0.15, Math.cos(a) * 0.103, 0, a);
    addPart(head, ball(0.009), trim, Math.sin(a) * 0.094, 0.182, Math.cos(a) * 0.105);
  }
}

export function buildHat(head, o, real = false) {
  const trim = plainMaterial(o.helmet2, { roughness: 0.85 });
  if (o.head === 'crown') {
    buildCrown(head, o, trim);
    return;
  }
  const cloth = fabric(o.helmetPattern, o.helmet, o.helmet2);
  if (real) {
    buildRealHat(head, o, cloth, trim);
    return;
  }
  if (o.head === 'beanie') {
    addPart(head, dome([0.093, 0.148, 0.114], (side) => 0.26 - 0.3 * ramp(side, 0.8, 2)), cloth, 0, 0.004, 0.004);
    addPart(head, new THREE.TorusGeometry(1, 0.15, 12, 40), trim, 0, 0.034, 0.004, Math.PI / 2 + 0.17).scale.set(0.088, 0.108, 0.11);
    addPart(head, ball(0.032), trim, 0, 0.165, 0.004);
    return;
  }
  const cap = new THREE.Group();
  const back = o.head === 'capback';
  if (back) cap.rotation.y = Math.PI;
  head.add(cap);
  addPart(cap, dome([0.091, 0.14, 0.112], () => 0.3), cloth, 0, 0, back ? -0.004 : 0.004);
  const brim = new THREE.Shape();
  brim.absellipse(0, 0, 0.074, 0.085, 0, Math.PI);
  addPart(cap, new THREE.ExtrudeGeometry(brim, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 20 }), trim, 0, 0.044, -0.085, -Math.PI / 2 - 0.14);
  addPart(cap, ball(0.009), trim, 0, 0.141, 0.004);
}
