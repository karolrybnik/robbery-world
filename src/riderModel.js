// Całe ciało gracza w widoku z trzeciej osoby: ten sam rider jeździ (ridePose) i chodzi (walkPose). Wygląd: riderBody.js.
import * as THREE from 'three';
import { buildRiderBody } from './riderBody.js';
import { freeMemory } from './freeMemory.js';
import { mergeParts } from './scooterParts.js';
import { lying } from './scooterTricks.js';
import { STRIDE, bodyPoints, ridePose, walkPose } from './riderPose.js';
import { SCOOTERS } from './scooterTypes.js';
import { groundAt } from './pumptrack.js';
import { createRealRider } from './realRider.js';
import { riderParts } from './realRiderParts.js';

const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
const BACK = new THREE.Vector3(0, 0, 1);

// Kładzie część od punktu from w stronę to (część rośnie w dół, czyli w -Y). Przód części zostaje z przodu.
function stretch(part, from, to) {
  const up = new THREE.Vector3(...from).sub(new THREE.Vector3(...to)).normalize();
  const right = new THREE.Vector3().crossVectors(up, BACK);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  part.position.set(...from);
  part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, new THREE.Vector3().crossVectors(right, up)));
}

// Ubrany rider: dress(strój) przebiera go (body jest wtedy nowe), apply(poza) ustawia stawy.
// merged = każda część ciała sklejona w jedną bryłę. Przy wielu postaciach naraz gra rysuje dużo mniej rzeczy.
export function createRider(outfit, merged = false) {
  if (riderParts()) return createRealRider(outfit); // dokładna grafika: ciało z Blendera
  const build = (look) => {
    const parts = buildRiderBody(look);
    if (merged) {
      const groups = [];
      parts.body.traverse((part) => { if (!part.isMesh) groups.push(part); });
      groups.forEach(mergeParts);
    }
    return parts;
  };
  let { body, torso, head, sides } = build(outfit);

  function dress(next) {
    const old = body;
    ({ body, torso, head, sides } = build(next));
    old.parent?.add(body);
    body.position.copy(old.position);
    body.rotation.copy(old.rotation);
    body.visible = old.visible;
    freeMemory(old);
  }

  function apply(pose) {
    const points = bodyPoints(pose);
    torso.position.set(...points.hips);
    torso.rotation.x = -points.lean;
    head.position.set(...points.neck);
    head.rotation.x = pose.head;
    sides.forEach((part, i) => {
      const [arm, leg] = [points.arms[i], points.legs[i]];
      stretch(part.upperArm, arm.from, arm.joint);
      stretch(part.forearm, arm.joint, arm.end);
      stretch(part.hand, arm.joint, arm.end);
      part.hand.translateY(-0.25);
      stretch(part.thigh, leg.from, leg.joint);
      stretch(part.shin, leg.joint, leg.end);
      part.shoe.position.set(...leg.end);
    });
  }
  return { get body() { return body; }, get head() { return head; }, dress, apply };
}

// update(...) co klatkę ustawia ridera na pojeździe albo na ziemi.
// merged = to inny gracz albo bot, a nie my.
export function createBodyModel(scene, outfit, merged = false) {
  const rider = createRider(outfit, merged);
  const whole = !merged && Boolean(rider.look); // na pojeździe widzimy swoje prawdziwe ręce i nogi także z oczu
  let heading = 0;
  let last = null;
  const walk = { phase: 0, go: 0, run: 0, air: 0, time: 0 };

  function ride(bike, scooter) {
    const { body } = rider;
    if (body.parent !== bike.group) bike.group.add(body);
    body.position.set(0, 0, 0);
    body.rotation.y = 0;
    const pose = ridePose(SCOOTERS[scooter.model], scooter);
    bike.group.updateWorldMatrix(true, true);
    const toBike = (point) => bike.group.worldToLocal(bike.bars.localToWorld(new THREE.Vector3(...point)));
    pose.hands = pose.hands.map(([x, y, z]) => toBike(rider.look ? [x, 0, 0] : [x, y, z]).toArray()); // kierownica skręca, a dokładna dłoń obejmuje środek gripu
    pose.bar = toBike([1, 0, 0]).sub(toBike([0, 0, 0])).toArray();
    rider.apply(pose);
  }

  function onFoot(player, moved, running, dt) {
    const { body } = rider;
    if (body.parent !== scene) scene.add(body);
    const distance = Math.hypot(...moved);
    const moving = dt > 0 && distance > 0.2 * dt;
    const wanted = moving ? Math.atan2(-moved[0], -moved[1]) : heading; // idzie przodem tam, dokąd idziemy
    heading += Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading)) * Math.min(1, dt * 12);
    walk.time += dt;
    walk.go = toward(walk.go, moving ? 1 : 0, dt * 6);
    walk.run = toward(walk.run, moving && running ? 1 : 0, dt * 5);
    walk.air = toward(walk.air, player.onGround ? 0 : 1, dt * 7);
    walk.phase += distance / (STRIDE.walk + (STRIDE.run - STRIDE.walk) * walk.run);
    body.position.set(player.x, player.y + groundAt(player.x, player.z), player.z);
    body.rotation.y = heading;
    rider.apply(walkPose(walk));
  }

  return {
    dress: rider.dress,
    whole,
    neckAt: (target) => rider.head.getWorldPosition(target), // gdzie jest szyja: nad nią wisi nick
    leave() { scene.add(rider.body); }, // zsiada, zanim hulajnoga zniknie ze sceny
    update({ third, riding, player, scooter, bike, yaw, running, dt }) {
      let moved = last ? [player.x - last.x, player.z - last.z] : [0, 0];
      if (player.train) moved = [0, 0]; // na dachu pociągu to on jedzie, a nie my biegniemy
      last = { x: player.x, z: player.z };
      const own = !third && riding && whole && lying(scooter) < 0.02; // leżąc po upadku mielibyśmy oczy w swojej nodze
      rider.body.visible = third || own;
      rider.look?.(own);
      if (!third || riding) heading = yaw;
      if (!third && !own) return;
      if (riding) ride(bike, scooter);
      else onFoot(player, moved, running, dt);
    },
  };
}
