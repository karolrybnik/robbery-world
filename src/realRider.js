// Dokładny gracz: skóra i ubrania na wspólnym szkielecie (Blender, tools/buildRider.py), ustawiane w pozach z riderPose.js.
// Oddaje to samo co createRider z riderModel.js, więc pasuje do przebieralni, botów i innych graczy.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { freeMemory } from './freeMemory.js';
import { closedHelmet } from './outfit.js';
import { addRiderExtras } from './riderExtras.js';
import { buildHeadwear } from './riderHead.js';
import { BODY, bendJoint } from './riderPose.js';
import { ball } from './riderShapes.js';
import { addPart } from './scooterParts.js';
import { riderParts } from './realRiderParts.js';
import { riderMaterials, riderPieces } from './realRiderCloth.js';

const SKULL = [0, 1.666, -0.052]; // środek głowy w pozie spoczynkowej
const THICK = { slim: -0.009, normal: 0, big: 0.024 }; // o ile dalej od ciała są ubrania i skóra
const LEGS = ['joggers', 'shorts', 'wide', 'cargo', 'cross'];
const OWN_EYES = { back: 0.28, lean: -0.2, arm: 0.6 }; // widok z oczu: tułów jest za kamerą, żeby jej nie zasłaniał
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const vec = (list) => new THREE.Vector3(...list);
const turnX = (angle) => new THREE.Quaternion().setFromAxisAngle(X, angle);
const ramp = (v, a, b) => THREE.MathUtils.smoothstep((v - a) / (b - a), 0, 1);

// Obrót, który przenosi parę kierunków (wzdłuż kości, w bok) na inną parę.
const frame = (along, side) => {
  const a = along.clone().normalize();
  const s = side.clone().addScaledVector(a, -side.dot(a)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, s, new THREE.Vector3().crossVectors(a, s)));
};

let rest = null; // spoczynek szkieletu: { place, turn, parent } dla każdej kości
function restOf({ skeleton }) {
  if (rest?.skeleton === skeleton) return rest;
  const bones = new Map();
  skeleton.bones.forEach((bone, i) => {
    const world = skeleton.boneInverses[i].clone().invert();
    const [place, turn] = [new THREE.Vector3(), new THREE.Quaternion()];
    world.decompose(place, turn, new THREE.Vector3());
    bones.set(bone.name, { place, turn, parent: skeleton.bones.includes(bone.parent) ? bone.parent.name : null });
  });
  const at = (name) => bones.get(name).place;
  const limb = (a, b, c) => {
    const [u, f] = [at(b).clone().sub(at(a)), at(c).clone().sub(at(b))];
    const bend = new THREE.Vector3().crossVectors(u, f);
    return { upper: frame(u, bend).invert(), lower: frame(f, bend).invert(), way: f.normalize() };
  };
  const sides = ['l', 'r'].map((s, i) => {
    const mirror = new THREE.Vector3(i ? -1 : 1, 1, 1);
    const { grip, across } = riderParts();
    const arm = limb(`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`);
    const bar = across.clone().multiply(mirror);
    return {
      s, arm, leg: limb(`thigh_${s}`, `calf_${s}`, `foot_${s}`),
      grip: grip.clone().multiply(mirror).sub(at(`hand_${s}`)), // od nadgarstka do środka pięści
      hold: frame(bar, arm.way).invert(),
    };
  });
  rest = { skeleton, bones, sides, hips: new THREE.Vector3(0, at('thigh_l').y, at('thigh_l').z) };
  return rest;
}

// Grubsza albo chudsza sylwetka: punkty przesunięte wzdłuż normalnych, bez głowy, dłoni i stóp.
const sized = new WeakMap();
function bodySize(geometry, build) {
  const by = THICK[build];
  if (!by) return geometry;
  if (!sized.has(geometry)) sized.set(geometry, {});
  const ready = sized.get(geometry);
  if (ready[build]) return ready[build];
  const next = geometry.clone(); // userData.shared idzie razem z kopią
  const { position, normal } = next.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const hand = Math.abs(x) < 0.3 ? 1 : ramp(Math.abs(x), 0.51, 0.44);
    const belly = by > 0 && Math.abs(x) < 0.2 ? 1 + 1.1 * ramp(-z, 0, 0.12) * ramp(y, 0.9, 1) * ramp(y, 1.35, 1.15) : 1;
    const k = by * hand * ramp(y, 0.07, 0.16) * ramp(y, 1.5, 1.43) * belly;
    position.setXYZ(i, x + normal.getX(i) * k, y + normal.getY(i) * k, z + normal.getZ(i) * k);
  }
  return (ready[build] = next);
}

// Włosy pod czapką: nic nie wystaje ponad nią.
const tucked = new WeakMap();
function underHat(geometry) {
  if (tucked.has(geometry)) return tucked.get(geometry);
  const next = geometry.clone();
  const { position } = next.attributes;
  const size = [0.088, 0.126, 0.106];
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)].map((v, k) => v - SKULL[k]);
    if (p[1] < -0.02) continue;
    const far = Math.hypot(...p.map((v, k) => v / size[k]));
    if (far > 1) position.setXYZ(i, ...p.map((v, k) => SKULL[k] + v / far));
  }
  tucked.set(geometry, next);
  return next;
}

export function createRealRider(outfit) {
  const { meshes, skeleton } = riderParts();
  const { bones: resting, sides, hips } = restOf(riderParts());
  const body = new THREE.Group();
  const root = skeleton.bones[0].clone(true);
  body.add(root);
  const byName = new Map();
  root.traverse((bone) => byName.set(bone.name, bone));
  const own = new THREE.Skeleton(skeleton.bones.map(({ name }) => byName.get(name)), skeleton.boneInverses);
  const bound = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
  const state = new Map([...resting].map(([name, { place }]) => [name, { place: place.clone(), turn: new THREE.Quaternion() }])); // gdzie jest i jak obrócona kość
  let worn = [];
  let hands = [];
  let ghosts = []; // to, co znika w widoku z oczu, ale dalej rzuca cień
  let first = false;

  // Miejsce na kości ustawione w osiach ciała: at = punkt pozy spoczynkowej, który ma być zerem.
  function mount(name, at) {
    const { place, turn } = resting.get(name);
    const spot = new THREE.Group();
    spot.quaternion.copy(turn).invert();
    spot.position.copy(vec(at)).sub(place).applyQuaternion(spot.quaternion);
    byName.get(name).add(spot);
    worn.push(spot);
    return spot;
  }

  function dress(o) {
    worn.forEach(freeMemory);
    [worn, hands, ghosts] = [[], [], []];
    const closed = closedHelmet(o);
    const material = riderMaterials(o);
    const hat = !closed && !['bare', 'crown'].includes(o.head);
    for (const name of riderPieces(o, closed)) {
      for (const { geometry, role } of meshes.get(name)) {
        const shape = hat && name.startsWith('hair') ? underHat(geometry) : bodySize(geometry, o.build);
        const mesh = new THREE.SkinnedMesh(shape, material(role, LEGS.includes(name)));
        mesh.bind(own, new THREE.Matrix4());
        mesh.boundingSphere = bound;
        mesh.castShadow = !['print', 'badge', 'eyes', 'brows'].includes(role);
        mesh.receiveShadow = true;
        body.add(mesh);
        worn.push(mesh);
        if (mesh.morphTargetInfluences) hands.push(mesh);
        if (/^(face|hair|eyes|brows|beard)/.test(name)) ghosts.push(mesh);
      }
    }
    const head = mount('head', SKULL);
    head.scale.setScalar(1.03);
    buildHeadwear(head, o, true);
    const torso = mount('spine_03', [0, 0.943, -0.012]);
    addRiderExtras(torso, o);
    if (o.pads !== null) addPads(o.pads);
    head.traverse((part) => { if (part.isMesh) ghosts.push(part); });
    look(first);
  }

  function addPads(color) {
    const hard = plainMaterial(color, { roughness: 0.38 });
    for (const s of ['l', 'r']) {
      const elbow = resting.get(`lowerarm_${s}`).place;
      addPart(mount(`lowerarm_${s}`, elbow.toArray()), ball(0.05), hard, elbow.x * 0.03, 0.008, 0.026).scale.set(1, 1.25, 0.8);
      const knee = resting.get(`calf_${s}`).place;
      addPart(mount(`calf_${s}`, knee.toArray()), ball(0.066), hard, 0, -0.005, -0.034).scale.set(0.95, 1.35, 0.75);
    }
  }

  // Widok z oczu: głowa nie zasłania kamery, ale rzuca cień razem z resztą.
  function look(on) {
    first = on;
    for (const { material } of ghosts) material.colorWrite = material.depthWrite = !on;
  }

  function set(name, turn) {
    const { place, parent } = resting.get(name);
    const now = state.get(name);
    const above = state.get(parent);
    now.turn.copy(turn);
    now.place.copy(place).sub(resting.get(parent).place).applyQuaternion(above.turn).add(above.place);
    return now.place;
  }

  function limb(names, { upper, lower }, to, lengths, pole) {
    const from = state.get(names[0]).place;
    const { joint, end } = bendJoint(from.toArray(), to.toArray(), ...lengths, pole.toArray());
    const [u, f] = [vec(joint).sub(from), vec(end).sub(vec(joint))];
    const way = vec(end).sub(from);
    const bend = pole.clone().addScaledVector(way, -pole.dot(way) / way.lengthSq()).cross(way);
    return { turns: [frame(u, bend).multiply(upper), frame(f, bend).multiply(lower)], way: f.normalize() };
  }

  function apply(pose) {
    const lean = pose.lean + (first ? OWN_EYES.lean : 0);
    const { head: nod, raise, elbow = [0.7, -0.6, 0.45], bar = null, fist = 0, feetPitch = [0, 0], feetYaw = [0, 0] } = pose;
    const pelvis = state.get('pelvis');
    pelvis.turn.copy(turnX(-lean * 0.62));
    pelvis.place.copy(resting.get('pelvis').place).sub(hips).applyQuaternion(pelvis.turn).add(vec(pose.hips));
    if (first) pelvis.place.z += OWN_EYES.back;
    for (const [name, k] of [['spine_01', 0.85], ['spine_02', 1.05], ['spine_03', 1.18]]) set(name, turnX(-lean * k));
    set('neck_01', turnX(-lean * 0.6 + nod * 0.5));
    set('head', turnX(-lean * 0.08 + nod));

    sides.forEach(({ s, arm, leg, grip, hold }, i) => {
      const side = i ? 1 : -1;
      const chest = state.get('spine_03').turn;
      set(`clavicle_${s}`, chest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.42 * raise[i])));
      const shoulder = set(`upperarm_${s}`, chest);
      // Z oczu: bark jest tak blisko gripu, żeby prawie prosta ręka sięgała do niego od dołu ekranu.
      const keep = first && shoulder.clone().sub(vec(pose.hands[i])).setLength(OWN_EYES.arm).lerp(shoulder.clone().sub(vec(pose.hands[i])), raise[i]).add(vec(pose.hands[i]));
      if (keep) shoulder.copy(keep);
      const high = shoulder.clone().add(new THREE.Vector3(side * 0.26, 0.42, -0.08));
      const goal = vec(pose.hands[i]).lerp(high, raise[i]);
      const pole = new THREE.Vector3(side * elbow[0], elbow[1], elbow[2]);
      const names = [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`];
      const lengths = [BODY.upperArm, BODY.forearm];
      let result = limb(names, arm, goal, [BODY.upperArm, BODY.forearm + BODY.palm], pole);
      let hand = result.turns[1].clone();
      if (bar) { // dłoń zaciśnięta na gripie: tunel pięści leży na rurze kierownicy
        const along = vec(bar).multiplyScalar(-side);
        const held = frame(along, result.way).multiply(hold);
        hand.slerp(held, 1 - raise[i]);
        const wrist = goal.clone().sub(grip.clone().applyQuaternion(hand));
        result = limb(names, arm, wrist, lengths, pole);
        // Połowę skrętu nadgarstka bierze przedramię, inaczej rękaw zwija się jak cukierek.
        const twist = hand.clone().multiply(result.turns[1].clone().invert());
        const along2 = result.way.clone().multiplyScalar(result.way.dot(new THREE.Vector3(twist.x, twist.y, twist.z)));
        const roll = new THREE.Quaternion(along2.x, along2.y, along2.z, twist.w).normalize();
        result.turns[1].premultiply(new THREE.Quaternion().slerp(roll, 0.5));
      }
      const start = set(names[0], result.turns[0]);
      if (keep) start.copy(keep);
      set(names[1], result.turns[1]);
      set(names[2], hand);

      const hip = [`thigh_${s}`, `calf_${s}`, `foot_${s}`];
      set(hip[0], pelvis.turn);
      const pitch = feetPitch[i]; // + = palce w dół, pięta w górze
      const ankle = vec(pose.feet[i]);
      ankle.y += Math.max(0, Math.sin(pitch)) * 0.12;
      const step = limb(hip, leg, ankle, [BODY.thigh, BODY.shin], new THREE.Vector3(side * 0.3 - Math.sin(feetYaw[i]) * 0.6, 0.1, -1));
      set(hip[0], step.turns[0]);
      set(hip[1], step.turns[1]);
      const yaw = new THREE.Quaternion().setFromAxisAngle(Y, feetYaw[i]);
      set(hip[2], yaw.clone().multiply(turnX(-pitch)));
      set(`ball_${s}`, yaw.multiply(turnX(-pitch * (pitch > 0 ? 0.35 : 1))));
    });
    for (const mesh of hands) mesh.morphTargetInfluences[0] = bar ? 1 - Math.min(...raise) : fist; // jedna ręka w górze to uniesiona pięść
    place();
  }

  // Położenia w osiach ciała → obroty kości względem rodziców.
  const [inverse, now] = [new THREE.Quaternion(), new THREE.Quaternion()];
  function place() {
    for (const [name, { place: at, turn }] of state) {
      const { parent, turn: resting0 } = resting.get(name);
      if (!parent) continue;
      const above = state.get(parent);
      inverse.copy(above.turn).multiply(resting.get(parent).turn).invert();
      const bone = byName.get(name);
      bone.quaternion.copy(inverse).multiply(now.copy(turn).multiply(resting0));
      bone.position.copy(at).sub(above.place).applyQuaternion(inverse);
    }
  }

  dress(outfit);
  return { body, get head() { return byName.get('neck_01'); }, dress, apply, look };
}
