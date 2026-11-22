// Ręka gracza widoczna w prawym dolnym rogu ekranu: pusta pięść albo broń z katalogu.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { WEAPONS } from './weaponCatalog.js';
import { buildWeaponModel } from './weaponModel.js';

const PUNCH_ANIMATION = 0.25; // sekundy: wysunięcie i powrót ręki (cios, dźgnięcie)
const SHOT_ANIMATION = 0.12; // sekundy: odrzut pistoletu
const FLASH_TIME = 0.05; // jak długo widać błysk z lufy
const REST = new THREE.Vector3(0.32, -0.32, -0.55); // gdzie ręka czeka (względem oczu)

function box(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function createFist(camera) {
  const group = new THREE.Group();
  const skin = plainMaterial(0xf1c27d);
  const sleeve = plainMaterial(0x2f3e46);

  box(group, 0.11, 0.11, 0.4, sleeve, 0, 0, 0.2); // ramię
  box(group, 0.14, 0.13, 0.14, skin, 0, 0, 0); // dłoń

  // Błysk z lufy: przenosimy go do tej broni, którą trzymamy.
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd34d }),
  );
  flash.visible = false;

  group.position.copy(REST);
  camera.add(group); // ręka porusza się razem z kamerą
  return { group, models: {}, flash, timer: 0, shot: 0 };
}

// Pokazuje w ręce wybraną broń (pięści = pusta dłoń). Modele powstają dopiero przy pierwszym wyborze.
export function setWeaponView(view, id) {
  const spec = WEAPONS[id]?.model;
  if (spec && !view.models[id]) {
    view.models[id] = buildWeaponModel(spec);
    view.group.add(view.models[id]);
  }
  for (const [key, model] of Object.entries(view.models)) model.visible = key === id;
  if (spec) {
    view.models[id].add(view.flash);
    view.flash.position.copy(view.models[id].userData.muzzle);
  } else {
    view.group.add(view.flash);
    view.flash.position.set(0, 0, -0.1);
  }
}

export function startPunch(view) {
  view.timer = PUNCH_ANIMATION;
}

export function startShot(view) {
  view.shot = SHOT_ANIMATION;
}

// Gdzie w świecie jest wylot lufy (początek smugi pocisku).
export function muzzlePosition(view) {
  return view.flash.getWorldPosition(new THREE.Vector3());
}

export function updateFist(view, dt, visible) {
  view.group.visible = visible;
  view.timer = Math.max(0, view.timer - dt);
  view.shot = Math.max(0, view.shot - dt);

  const progress = 1 - view.timer / PUNCH_ANIMATION; // 0..1
  const reach = view.timer > 0 ? Math.sin(progress * Math.PI) : 0;
  const kick = view.shot / SHOT_ANIMATION; // 1 zaraz po strzale, potem maleje do 0

  view.group.position.set(REST.x - reach * 0.2, REST.y + reach * 0.15, REST.z - reach * 0.35 + kick * 0.08);
  view.group.rotation.x = kick * 0.35; // lufa podskakuje w górę
  view.flash.visible = view.shot > SHOT_ANIMATION - FLASH_TIME;
}
