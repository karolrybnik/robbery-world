// Bezwładne ciało na ekranie: przekłada punkty z ragdoll.js na kości postaci z assets/people.
import * as THREE from 'three';
import { createRagdoll, stepRagdoll } from './ragdoll.js';

const JOINTS = {
  pelvis: 'pelvis', chest: 'spine_03', neck: 'neck_01', head: 'head', hipL: 'thigh_l', hipR: 'thigh_r', kneeL: 'calf_l', kneeR: 'calf_r',
  footL: 'foot_l', footR: 'foot_r', toeL: 'ball_l', toeR: 'ball_r', armL: 'upperarm_l', armR: 'upperarm_r', elbowL: 'lowerarm_l', elbowR: 'lowerarm_r', handL: 'hand_l', handR: 'hand_r',
};
// Kość → od którego do którego stawu się ciągnie. Kolejność od tułowia do palców, bo kość potrzebuje gotowego rodzica.
const LIMBS = [
  ['neck_01', 'neck', 'head'], ['upperarm_l', 'armL', 'elbowL'], ['lowerarm_l', 'elbowL', 'handL'], ['upperarm_r', 'armR', 'elbowR'], ['lowerarm_r', 'elbowR', 'handR'],
  ['thigh_l', 'hipL', 'kneeL'], ['calf_l', 'kneeL', 'footL'], ['foot_l', 'footL', 'toeL'], ['thigh_r', 'hipR', 'kneeR'], ['calf_r', 'kneeR', 'footR'], ['foot_r', 'footR', 'toeR'],
];
const TOP = 0.16; // czubek głowy nad jej kością

const v = () => new THREE.Vector3();
const [one, two, three, spot] = [v(), v(), v(), v()];
const [turn, parent, basis] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()];

// Obrót tułowia z osi bioder (albo ramion) i kierunku kręgosłupa.
function frame(left, right, low, high, out) {
  one.subVectors(right, left).normalize();
  two.subVectors(high, low).normalize();
  three.crossVectors(one, two).normalize();
  one.crossVectors(two, three);
  return out.setFromRotationMatrix(basis.makeBasis(one, two, three));
}

// model = postać z createNpcModel. push, walk: jak w ragdoll.js. null = ta postać nie ma takiego szkieletu.
export function startRagdoll(model, push, walk, { groundAt, blocked }) {
  const bones = {};
  model.group.traverse((part) => { if (part.isBone) bones[part.name] ??= part; });
  if (!Object.values(JOINTS).every((name) => bones[name])) return null;
  model.group.updateWorldMatrix(true, true);
  const joints = Object.fromEntries(Object.entries(JOINTS).map(([joint, name]) => [joint, bones[name].getWorldPosition(v())]));
  const up = v().subVectors(joints.head, joints.neck).normalize();
  joints.head.addScaledVector(up, TOP);
  const rest = Object.values(bones).map((bone) => ({ bone, q: bone.quaternion.clone(), p: bone.position.clone() })); // tak wraca do zdrowej postawy
  const quats = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, bone.getWorldQuaternion(new THREE.Quaternion())]));
  const hips = frame(joints.hipL, joints.hipR, joints.pelvis, joints.chest, new THREE.Quaternion()).invert();
  const arms = frame(joints.armL, joints.armR, joints.chest, joints.neck, new THREE.Quaternion()).invert();
  const dirs = Object.fromEntries(LIMBS.map(([name, a, b]) => [name, v().subVectors(joints[b], joints[a]).normalize()]));
  const body = createRagdoll(Object.fromEntries(Object.entries(joints).map(([name, { x, y, z }]) => [name, { x, y, z }])), push, walk);
  const { points: p } = body;
  const [low, high] = [new THREE.Quaternion(), new THREE.Quaternion()];

  const set = (bone, world) => {
    bone.parent.getWorldQuaternion(parent).invert();
    bone.quaternion.copy(parent.multiply(world));
    bone.updateMatrixWorld(true);
  };
  function pose() {
    model.group.position.set(p.pelvis.x, p.pelvis.y - 0.15, p.pelvis.z);
    model.group.updateWorldMatrix(true, true);
    const { pelvis } = bones;
    pelvis.position.copy(pelvis.parent.worldToLocal(spot.copy(p.pelvis)));
    frame(p.hipL, p.hipR, p.pelvis, p.chest, low).multiply(hips);
    frame(p.armL, p.armR, p.chest, p.neck, high).multiply(arms);
    set(pelvis, turn.copy(low).multiply(quats.pelvis));
    ['spine_01', 'spine_02', 'spine_03'].forEach((name, i) => {
      if (bones[name]) set(bones[name], turn.copy(low).slerp(high, (i + 1) / 3).multiply(quats[name]));
    });
    for (const [name, a, b] of LIMBS) {
      one.subVectors(p[b], p[a]).normalize();
      turn.setFromUnitVectors(dirs[name], one);
      // Najpierw obrót razem z tułowiem, potem najkrótszy do właściwego kierunku: ręce i nogi nie skręcają się wokół własnej osi.
      const base = /arm|neck/.test(name) ? high : low;
      two.copy(dirs[name]).applyQuaternion(base);
      turn.setFromUnitVectors(two, one).multiply(base).multiply(quats[name]);
      set(bones[name], turn);
    }
  }
  return {
    get asleep() { return body.asleep; },
    get spot() { return p.pelvis; },
    step(dt) {
      if (body.asleep) return;
      stepRagdoll(body, dt, groundAt, blocked);
      pose();
    },
    stop() { // postać znowu słucha zwykłych animacji
      for (const { bone, q, p: at } of rest) {
        bone.quaternion.copy(q);
        bone.position.copy(at);
      }
    },
  };
}
