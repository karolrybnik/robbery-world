// Trafieni ludzie na ulicy: kto zginął, pada bezwładnie (ragdollModel.js), a rowerzyście przewraca się rower.
import * as THREE from 'three';
import { canSee } from './marokoPolice.js';
import { groundAt } from './pumptrack.js';
import { startRagdoll } from './ragdollModel.js';

const LEAN = 1.42; // rower leży prawie na płask
const WALK = 0.012; // wolniejszych kawałków ciała nie sprawdzamy ze ścianami

// Rower odłącza się od ciała, jedzie jeszcze kawałek i przewraca się na bok.
function dropBike(scene, { bike }, walker) {
  if (!bike) return null;
  const home = { parent: bike.group.parent, position: bike.group.position.clone(), quaternion: bike.group.quaternion.clone() };
  scene.attach(bike.group);
  const { group } = bike;
  const [side, speed] = [walker.id % 2 ? 1 : -1, walker.fall.speed ?? 0];
  let [lean, turn] = [0, 0.6];
  let left = speed;
  const flat = new THREE.Euler(0, walker.heading, 0, 'YXZ');
  return {
    step(dt) {
      if (lean >= LEAN && left < 0.05) return;
      turn += 9 * dt * Math.max(0.15, Math.sin(lean));
      lean = Math.min(LEAN, lean + turn * dt);
      left *= Math.exp(-(lean < LEAN ? 1.2 : 5) * dt);
      group.position.x -= Math.sin(walker.heading) * left * dt;
      group.position.z -= Math.cos(walker.heading) * left * dt;
      group.position.y = groundAt(group.position.x, group.position.z) + 0.05 * Math.sin(lean);
      flat.z = side * lean;
      flat.y += side * left * 0.15 * dt;
      group.quaternion.setFromEuler(flat);
    },
    stop() {
      home.parent.add(group);
      group.position.copy(home.position);
      group.quaternion.copy(home.quaternion);
    },
  };
}

export function createFallen(scene) {
  return {
    // Czy ta postać już leży bezwładnie. Kto wstał albo pojawił się na nowo, dostaje z powrotem zwykłe ruchy.
    holds(model, walker) {
      if (!model.fell) return false;
      if (model.fell.push === walker.fall) return Boolean(model.fell.doll);
      model.fell.doll?.stop();
      model.fell.bike?.stop();
      model.fell = null;
      return false;
    },
    // Postać stoi jeszcze tak jak w chwili trafienia. Zwraca false, gdy nie ma szkieletu (wtedy leży po staremu).
    drop(model, walker, walls) {
      if (model.fell) return false;
      const { fall, heading } = walker;
      const speed = fall.speed ?? 0;
      const blocked = walls && ((x1, z1, x2, z2) => Math.abs(x2 - x1) + Math.abs(z2 - z1) > WALK && !canSee({ x: x1, z: z1 }, { x: x2, z: z2 }, walls));
      const doll = startRagdoll(model, fall, { x: -Math.sin(heading) * speed, z: -Math.cos(heading) * speed }, { groundAt, blocked });
      model.fell = { push: fall, doll, bike: doll && dropBike(scene, model, walker) };
      return Boolean(doll);
    },
    step({ fell }, dt) {
      fell.doll.step(dt);
      fell.push.at = fell.doll.spot; // tu leży, więc tam podchodzą ratownicy (rescue.js)
      fell.bike?.step(dt);
    },
  };
}
