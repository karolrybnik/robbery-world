// Psy na smyczy: idą obok kilku przechodniów, a gdy właściciel stanie, rozglądają się i merdają ogonem.
// Modele: assets/animals (tools/buildAnimals.py). Tylko w nowej grafice.
import * as THREE from 'three';
import { clone as cloneWithSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { animalModel } from './districtGraphics.js';
import { terrainAt } from './terrain.js';

const OWNERS = { 2: 'terier', 5: 'labrador', 8: 'owczarek', 12: 'terier', 18: 'labrador', 23: 'owczarek' }; // numer przechodnia → pies
const SIDE = [0.52, 0.55]; // gdzie idzie pies: w prawo i do przodu od właściciela (metry)
const STRETCH = 1.25; // łapy stawia trochę rzadziej, niż wychodzi z długości kroku
const leather = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.7 });
const piece = new THREE.CylinderGeometry(0.006, 0.006, 1, 5);
const collarRing = new THREE.TorusGeometry(0.079, 0.0095, 6, 18).rotateX(Math.PI / 2);
const up = new THREE.Vector3(0, 1, 0);

function createDog(scene, kind) {
  const file = animalModel(kind);
  if (!file) return null;
  const body = cloneWithSkeleton(file.scene);
  body.rotation.y = Math.PI; // w pliku patrzy na +Z, a u nas przód to -Z
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  group.add(body);
  let speed = 1;
  body.traverse((part) => {
    speed = part.userData.speed ?? speed;
    if (part.isSkinnedMesh) [part.castShadow, part.frustumCulled] = [true, false];
  });
  const collar = new THREE.Mesh(collarRing, leather);
  collar.position.y = 0.11;
  body.getObjectByName('neck').add(collar);
  const leash = [0, 1].map(() => new THREE.Mesh(piece, leather));
  scene.add(group, ...leash);
  const mixer = new THREE.AnimationMixer(body);
  const [walk, idle] = ['Walk', 'Idle'].map((name) => mixer.clipAction(file.animations.find((clip) => clip.name === name)));
  walk.play();
  idle.play();
  return { group, collar, leash, mixer, walk, idle, speed, going: 0, x: NaN, z: 0, heading: 0 };
}

const [from, to, middle] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function stretch(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  const way = b.clone().sub(a);
  mesh.scale.y = way.length();
  mesh.quaternion.setFromUnitVectors(up, way.normalize());
}

export function createDogs(scene) {
  const dogs = Object.fromEntries(Object.entries(OWNERS).map(([id, kind]) => [id, createDog(scene, kind)]).filter(([, dog]) => dog));
  return {
    hide() {
      for (const { group, leash } of Object.values(dogs)) for (const part of [group, ...leash]) part.visible = false;
    },
    // owner = przechodzień z marokoLife.js, model = jego postać (npcModel.js).
    walk(owner, model, dt) {
      const dog = dogs[owner.id];
      if (!dog) return;
      const [sin, cos] = [Math.sin(owner.heading), Math.cos(owner.heading)];
      const sway = Math.sin(owner.step * 0.35 + owner.id) * 0.16; // nie idzie jak po sznurku
      const goal = [owner.x + cos * (SIDE[0] + sway) - sin * SIDE[1], owner.z - sin * (SIDE[0] + sway) - cos * SIDE[1]];
      const [dx, dz] = [goal[0] - dog.x, goal[1] - dog.z];
      const left = Math.hypot(dx, dz);
      let moved = 0;
      if (!(left < 5)) [dog.x, dog.z, dog.heading] = [...goal, owner.heading]; // właściciel pojawił się w nowym miejscu
      else if (!owner.down) {
        moved = Math.min(left, Math.max(0, left - 0.03) * Math.min(1, dt * 5));
        if (left > 0.001) [dog.x, dog.z] = [dog.x + (dx / left) * moved, dog.z + (dz / left) * moved];
        const way = left > 0.12 ? Math.atan2(-dx, -dz) : owner.heading;
        dog.heading += Math.atan2(Math.sin(way - dog.heading), Math.cos(way - dog.heading)) * Math.min(1, dt * 5);
      }
      const pace = dt > 0 ? moved / dt : 0;
      dog.going += ((pace > 0.15 ? 1 : 0) - dog.going) * Math.min(1, dt * 7);
      dog.walk.setEffectiveWeight(dog.going);
      dog.idle.setEffectiveWeight(1 - dog.going);
      dog.walk.timeScale = Math.min(3.4, pace / dog.speed / STRETCH);
      dog.mixer.update(dt);
      const [fx, fz] = [-Math.sin(dog.heading) * 0.3, -Math.cos(dog.heading) * 0.3];
      dog.group.position.set(dog.x, terrainAt(dog.x, dog.z), dog.z);
      dog.group.rotation.set(Math.atan2(terrainAt(dog.x + fx, dog.z + fz) - terrainAt(dog.x - fx, dog.z - fz), 0.6), dog.heading, 0);
      dog.group.visible = true;
      model.lead ??= model.body.getObjectByName('hand_r');
      const held = !owner.down && model.lead;
      for (const part of dog.leash) part.visible = Boolean(held);
      if (!held) return;
      dog.group.updateMatrixWorld(true);
      model.group.updateMatrixWorld(true);
      model.lead.getWorldPosition(from);
      dog.collar.getWorldPosition(to);
      middle.copy(from).lerp(to, 0.55).y -= 0.12; // smycz lekko zwisa
      stretch(dog.leash[0], from, middle);
      stretch(dog.leash[1], middle, to);
    },
  };
}
