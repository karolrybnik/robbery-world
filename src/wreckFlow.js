// Wybuchające auta w grze: dym z maski, pożar, podskok, odłamki i wrak, który dopala się na ulicy. Liczby: carWreck.js.
import * as THREE from 'three';
import { WRECK, createTumble, stepTumble } from './carWreck.js';
import { createDebris } from './debris.js';
import { groundAt } from './pumptrack.js';

const PARTS = [ // [szerokość, grubość, długość]: drzwi, maska, zderzak, drobne blachy
  [0.95, 0.05, 0.7], [1.05, 0.05, 0.65], [1.3, 0.05, 1], [1.5, 0.14, 0.2], [0.4, 0.04, 0.3], [0.3, 0.05, 0.25], [0.5, 0.06, 0.2],
];
const SEE = 220; // dalej ognia prawie nie widać

export function createWrecks({ scene, blasts }) {
  const metal = createDebris(scene, { count: 160, material: new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.35 }), groundAt });
  const tires = createDebris(scene, { count: 24, geometry: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), material: new THREE.MeshStandardMaterial({ roughness: 0.95 }), groundAt });
  const bodies = new Map(); // numer auta → { tumble, wreck, age }
  const fuses = new Map(); // numer płonącego auta → ile sekund już się pali

  function scatter(car, up) {
    const spot = { x: car.x, y: groundAt(car.x, car.z) + 0.9, z: car.z };
    for (const [i, size] of [...PARTS, ...PARTS.slice(4), ...PARTS.slice(4), ...PARTS.slice(4)].entries()) {
      const [turn, out] = [Math.random() * Math.PI * 2, 2.5 + Math.random() * 6];
      metal.throw(spot, [Math.cos(turn) * out, 3 + Math.random() * up * 1.3, Math.sin(turn) * out], size.map((s) => s * (0.8 + Math.random() * 0.4)), { hex: i % 3 ? 0x1b1a19 : 0x4a4038, life: 45 + Math.random() * 40, bounce: 0.32 });
    }
    for (let i = 0; i < 2; i++) {
      const turn = Math.random() * Math.PI * 2;
      tires.throw(spot, [Math.cos(turn) * 6, 4 + Math.random() * 3, Math.sin(turn) * 6], [0.64, 0.22, 0.64], { hex: 0x17171a, life: 80, bounce: 0.5, spin: 4 });
    }
  }

  return {
    // Jak stoi wrak: { y, roll, pitch } albo null, gdy auto jest całe.
    poseOf: (car) => (car.wreck ? bodies.get(car.id)?.tumble ?? null : null),
    // Straż jest w drodze: ogień nie gaśnie sam. A gdy leją wodę, gaśnie kilka razy szybciej.
    hold(id) {
      const body = bodies.get(id);
      if (body) body.age = Math.min(body.age, 14);
    },
    douse(id, dt) {
      const body = bodies.get(id);
      if (body) body.age += dt * 4;
    },
    clear() {
      bodies.clear();
      fuses.clear();
      metal.clear();
      tires.clear();
    },
    // blowUp(numer auta) = płonące auto właśnie wybuchło.
    step(cars, player, dt, blowUp) {
      for (const car of cars) {
        const near = Math.hypot(car.x - player.x, car.z - player.z) < SEE;
        const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
        const hood = (up) => ({ x: car.x - sin * 1.5, y: groundAt(car.x, car.z) + up, z: car.z - cos * 1.5 });
        if (!car.wreck) {
          bodies.delete(car.id);
          const burning = !car.down && car.hurt > WRECK.flames;
          const age = burning ? (fuses.get(car.id) ?? 0) + dt : 0;
          if (near && !car.down && car.hurt > WRECK.smoke) blasts.fire.burn(hood(1), burning ? 0.3 + (0.6 * age) / WRECK.fuse : 0.02, 0.7, dt);
          if (burning) fuses.set(car.id, age);
          else fuses.delete(car.id);
          if (age > WRECK.fuse) blowUp(car.id);
          continue;
        }
        let body = bodies.get(car.id);
        if (body?.wreck !== car.wreck) {
          bodies.set(car.id, body = { wreck: car.wreck, tumble: createTumble(car.wreck), age: 0 });
          if (near) scatter(car, Math.min(9, car.wreck.up + 2));
        }
        body.age += dt;
        stepTumble(body.tumble, dt);
        const heat = Math.max(0, 1 - body.age / WRECK.burn);
        if (near && body.age < WRECK.burn * 1.6) blasts.fire.burn({ x: car.x, y: groundAt(car.x, car.z) + body.tumble.y * 0.4 + 0.8, z: car.z }, heat, 1.25, dt);
      }
      metal.update(dt);
      tires.update(dt);
    },
  };
}
