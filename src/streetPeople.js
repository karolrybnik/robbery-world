// Przechodnie Rybnika z plików assets/people/rybnik (Blender, tools/buildPeople.py): zwykli ludzie w zwykłych ubraniach.
// Oddaje postać w tym samym kształcie co buildCharacter z characterModels.js.
import * as THREE from 'three';
import { clone as cloneWithSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { districtProfile, rescuerModel, streetPeopleModels } from './districtGraphics.js';
import { colorsOf, repaint } from './peopleColors.js';

const REACH = 1; // zapas w metrach na krok i wyciągnięte ręce, żeby nie liczyć kości co klatkę

const CLIPS = { idle: 'Idle', walk: 'Walk', sit: 'Sit', phone: 'Phone', talk: 'Talk', sitPhone: 'SitPhone', bike: 'Bike', hose: 'Hose', kneel: 'Kneel', carry: 'Carry' };
const PHONE_ARM = /^(clavicle_r|upperarm_r|lowerarm_r|hand_r|neck_01|head)\./; // te kości w pozie z telefonem na siedząco

// Telefon w prawej dłoni. Widać go tylko wtedy, gdy ktoś na niego patrzy.
let phone = null;
function addPhone(rig, skeleton, actions) {
  if (!phone) {
    phone = new THREE.Mesh(new THREE.BoxGeometry(.075, .155, .009), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: .35 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(.068, .145), new THREE.MeshBasicMaterial({ color: 0xa9c4e6 }));
    screen.position.z = .005;
    phone.add(screen);
  }
  const i = skeleton.bones.findIndex((bone) => bone.name === 'hand_r');
  if (i < 0) return;
  const copy = phone.clone();
  // Wnętrze dłoni jest w spoczynku zwrócone do ciała (+X w pliku), palce idą wzdłuż osi Y kości.
  const palm = new THREE.Vector3(1, 0, 0).transformDirection(skeleton.boneInverses[i]);
  palm.y = 0;
  palm.normalize();
  copy.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0).cross(palm), new THREE.Vector3(0, 1, 0), palm));
  copy.position.set(0, .1, 0).addScaledVector(palm, .035);
  copy.visible = false;
  skeleton.bones[i].add(copy);
  rig.userData.phone = copy;
}

// Raz na plik: potrzebne tylko obroty kości i wysokość miednicy, reszta ścieżek animacji stoi w miejscu.
function prepare(file) {
  if (file.userData.ready) return;
  file.userData.ready = true;
  for (const clip of file.animations) {
    clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'pelvis.position');
  }
  const [sit, phoning] = ['Sit', 'Phone'].map((name) => file.animations.find((clip) => clip.name === name));
  if (sit && phoning) { // siedzi i patrzy w telefon: nogi z jednego ruchu, ręka i głowa z drugiego
    const [base, arm] = [sit.tracks.filter((t) => !PHONE_ARM.test(t.name)), phoning.tracks.filter((t) => PHONE_ARM.test(t.name))];
    file.animations.push(new THREE.AnimationClip('SitPhone', -1, [...base, ...arm]));
  }
  file.scene.traverse((part) => {
    if (!part.isSkinnedMesh) return;
    part.castShadow = true;
    part.geometry.computeBoundingSphere();
    part.boundingSphere = part.geometry.boundingSphere.clone();
    part.boundingSphere.radius += REACH;
  });
}

// Ci, którzy mają w pliku jazdę na rowerze. Jadą w innych kolorach niż ich kopie na chodniku.
export function streetCyclist(i) {
  const files = streetPeopleModels();
  const able = files.map((_, k) => k).filter((k) => files[k]?.animations.some((clip) => clip.name === CLIPS.bike));
  return able.length ? streetPerson(able[i % able.length] + 3 * files.length) : null;
}

// Osoba nr index albo null (wtedy przechodzień wygląda po staremu).
export function streetPerson(index, rng = Math.random) {
  const files = streetPeopleModels();
  return personFrom(files[index % files.length], rng, colorsOf(index % files.length, Math.floor(index / files.length)));
}

// Ktoś z załogi straży albo karetki. hat = hełm, który trzyma się głowy (przód w stronę -Z).
const CROWN = new THREE.Vector3(0, .115, .018); // o tyle środek hełmu jest nad stawem głowy
export function rescuer(name, hat = null) {
  const person = personFrom(rescuerModel(name), Math.random);
  if (!person || !hat) return person;
  const { bones, boneInverses } = person.skeleton;
  const i = bones.findIndex((bone) => bone.name === 'head');
  const spot = new THREE.Vector3().setFromMatrixPosition(boneInverses[i].clone().invert()).add(CROWN);
  hat.applyMatrix4(boneInverses[i].clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(spot)));
  bones[i].add(hat);
  return person;
}

function personFrom(file, rng, colors = null) {
  if (!file) return null;
  prepare(file);
  const body = cloneWithSkeleton(file.scene);
  body.rotation.y = Math.PI; // w plikach ludzie patrzą na +Z, a u nas przód to -Z
  let rig = null;
  const meshes = [];
  body.traverse((part) => {
    if (part.isSkinnedMesh) meshes.push(part);
    rig ??= part.userData.speed ? part : null;
  });
  if (colors && rig.userData.tones) {
    const painted = repaint(meshes[0].material, colors, rig.userData.tones);
    for (const mesh of meshes) mesh.material = painted;
  }
  // Z daleka ta sama osoba z czterokrotnie prostszą siatką.
  const lod = new THREE.LOD();
  rig.add(lod);
  meshes.sort((a, b) => b.geometry.index.count - a.geometry.index.count)
    .forEach((mesh, i) => lod.addLevel(mesh, i * districtProfile().detail / 7, .1));

  const mixer = new THREE.AnimationMixer(body);
  const action = (name) => mixer.clipAction(file.animations.find((clip) => clip.name === name));
  const actions = Object.fromEntries(Object.entries(CLIPS).filter(([, name]) => file.animations.some((clip) => clip.name === name)).map(([key, name]) => [key, action(name)]));
  addPhone(rig, meshes[0].skeleton, actions);
  // Każdy zaczyna w innym momencie kroku. Materiał jest wspólny, bo tych ludzi nikt nie bije (nie migają na czerwono).
  return { body, mixer, actions, materials: [], motion: null, lie: .15, stride: rig.userData.speed, phase: rng(), phone: rig.userData.phone, saddle: rig.userData.saddle, skeleton: meshes[0].skeleton };
}
