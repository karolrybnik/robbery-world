// Co widać przy trickach na e-crossie: nogi, gdy stoimy na siedzeniu, i iskry spod błotnika.
import * as THREE from 'three';
import { addPart, mergeParts } from './scooterParts.js';
import { OWN } from './riderHands.js';
import { scraping } from './ecrossTricks.js';
import { groundAt } from './pumptrack.js';

const SPARKS = 26;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Zwraca update(scooter, riding, time, fromOutside). bike = cały motocykl (pochyla się), scene = iskry lecą po ulicy.
export function createEcrossRider(scene, bike, { look }) {
  const legs = new THREE.Group();
  legs.visible = false;
  bike.add(legs);
  for (const x of [-0.07, 0.07]) {
    addPart(legs, box(0.085, 0.07, 0.26), OWN.shoe, x, look.seatY + 0.05, 0.1);
    addPart(legs, box(0.1, 0.42, 0.11), OWN.shin, x * 1.15, look.seatY + 0.28, 0.16, 0.15);
  }
  mergeParts(legs);

  const sparks = new THREE.Group();
  sparks.visible = false;
  scene.add(sparks);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc94d });
  const bits = Array.from({ length: SPARKS }, () => addPart(sparks, box(0.02, 0.02, 0.09), glow, 0, 0, 0));
  for (const bit of bits) bit.castShadow = false;

  return function update(scooter, riding, time, fromOutside) {
    legs.visible = riding && !fromOutside && scooter.stand > 0.3;
    sparks.visible = riding && scraping(scooter);
    if (!sparks.visible) return;
    sparks.position.set(scooter.x, groundAt(scooter.x, scooter.z), scooter.z);
    sparks.rotation.y = scooter.heading;
    bits.forEach((bit, i) => { // każda iskra leci łukiem do tyłu i zaczyna od nowa
      const age = (time * 2.6 + i * 0.618) % 1;
      const side = Math.sin(i * 12.9) * 0.9;
      bit.position.set(side * age, 0.05 + age * (1 - age) * (1 + (i % 4) * 0.5), look.base + look.seatY * 0.8 + age * 2.2);
      bit.rotation.x = age * 2 - 1;
    });
  };
}
