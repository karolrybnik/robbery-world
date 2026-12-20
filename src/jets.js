// Skrzydła i silniki odrzutowe z ogniem: ma je pojazd, na którym właśnie jedziemy, gdy włączone jest latanie (powers.js).
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { addPart, mergeParts } from './scooterParts.js';
import { box } from './scooterFrame.js';
import { glowing } from './truckModel.js';

export function createJets() {
  const jets = new THREE.Group(); // przód w stronę -Z, jak w hulajnodze
  const [paint, steel] = [plainMaterial(0xdc2626, { roughness: 0.3 }), plainMaterial(0x7c8694, { roughness: 0.35, metalness: 0.4 })];
  const body = new THREE.Group();
  const flames = [];
  for (const side of [-1, 1]) {
    addPart(body, box(0.6, 0.035, 0.42), paint, side * 0.42, 0, 0.35, 0, side * -0.35, side * 0.18); // skrzydło
    addPart(body, box(0.03, 0.2, 0.3), paint, side * 0.7, 0.15, 0.45); // końcówka skrzydła
    addPart(body, new THREE.CylinderGeometry(0.09, 0.12, 0.6, 16), steel, side * 0.24, 0, 0.5, Math.PI / 2);
    addPart(body, new THREE.TorusGeometry(0.11, 0.02, 8, 20), glowing(0x22b8ff), side * 0.24, 0, 0.8);
    const flame = addPart(jets, new THREE.ConeGeometry(0.09, 1, 14).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.85 }), side * 0.24, 0, 0.82, Math.PI / 2);
    flame.castShadow = false;
    flames.push(flame);
  }
  mergeParts(body);
  jets.add(body);

  return {
    // bike = grupa pojazdu albo null (bez silników), power = 0..1 (gaz w górę).
    update(bike, ecross, power, time) {
      if (!bike) {
        jets.removeFromParent();
        return;
      }
      if (jets.parent !== bike) bike.add(jets);
      jets.position.y = ecross ? 0.62 : 0.3;
      flames.forEach((flame, i) => flame.scale.set(1, 0.25 + power * 0.9 + Math.sin(time * 40 + i * 2) * 0.08, 1));
    },
  };
}
