// Wygląd radiowozu: auto policyjne 3D z paczki Kenneya z migającymi kogutami na dachu.
// SWAT: czarna (przyciemniona) furgonetka z napisem SWAT. Gdyby modele 3D się nie wczytały: auto z klocków z pasami.
import * as THREE from 'three';
import { plainMaterial, makeSignTexture } from './builders.js';
import { createCarGroup } from './carModel.js';
import { kenneyCar } from './vehicleModel.js';
import { streetCar } from './streetCars.js';
import { headlightsOn } from './nightLights.js';
import { CAR_SIZE } from './layout.js';

const SWAT_VAN_LENGTH = 4.6;

function addTo(group, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

// Napis SWAT na obu bokach. width = szerokość auta, y = wysokość napisu.
function swatLabels(group, width, y) {
  const label = new THREE.MeshBasicMaterial({ map: makeSignTexture('SWAT', '#15171a', '#ffffff') });
  for (const side of [-1, 1]) {
    const sign = addTo(group, new THREE.PlaneGeometry(1.2, 0.3), label, side * (width / 2 + 0.02), y, 0);
    sign.rotation.y = side * Math.PI / 2;
  }
}

// Auto z klocków (zapasowe): białe z niebieskimi pasami albo czarne z szarymi. Zwraca { group, roof }.
function blockyCar(swat) {
  const { group } = createCarGroup({ color: swat ? 0x15171a : 0xf8f8f8 });
  const s = CAR_SIZE;
  const stripe = plainMaterial(swat ? 0x6b7280 : 0x1d4ed8);
  const stripeY = s.bodyBottom + s.bodyHeight / 2;
  addTo(group, new THREE.BoxGeometry(0.02, 0.25, s.length - 0.2), stripe, s.width / 2 + 0.01, stripeY, 0);
  addTo(group, new THREE.BoxGeometry(0.02, 0.25, s.length - 0.2), stripe, -s.width / 2 - 0.01, stripeY, 0);
  if (swat) swatLabels(group, s.width, stripeY + 0.27);
  return { group, roof: s.bodyBottom + s.bodyHeight + s.cabinHeight };
}

// Auto 3D: radiowóz albo przyciemniona furgonetka. Zwraca { group, roof } albo null.
// W Rybniku jest srebrny radiowóz z niebieskim pasem (streetCars.js), bar = o ile kogut jest cofnięty.
function modelCar(swat) {
  const polish = swat ? null : streetCar('police');
  if (polish) return { group: polish, roof: polish.userData.height, bar: 0.35 };
  const group = swat ? kenneyCar('van', { length: SWAT_VAN_LENGTH, tint: 0x2a2a2a }) : kenneyCar('police', { length: CAR_SIZE.length });
  if (!group) return null;
  const { width, height } = group.userData;
  if (swat) swatLabels(group, width, height * 0.5);
  return { group, roof: height };
}

// swat = czarna furgonetka antyterrorystów zamiast radiowozu.
export function createPoliceCarModel(scene, swat = false) {
  const { group, roof, bar = 0 } = modelCar(swat) ?? blockyCar(swat);
  addTo(group, new THREE.BoxGeometry(1.2, 0.08, 0.35), plainMaterial(0x222222), 0, roof + 0.04, bar);
  const red = addTo(group, new THREE.BoxGeometry(0.5, 0.15, 0.3), plainMaterial(0xff2222), -0.3, roof + 0.15, bar);
  const blue = addTo(group, new THREE.BoxGeometry(0.5, 0.15, 0.3), plainMaterial(0x2255ff), 0.3, roof + 0.15, bar);
  const wheels = bar ? group.getObjectsByProperty('name', 'wheel') : [];
  scene.add(group);
  return { group, red, blue, wheels, beam: group.getObjectByName('reflektor') };
}

// time = czas gry w sekundach (do migania kogutów). lights = czy koguty są włączone.
export function updatePoliceCarModel(model, car, time, lights = true) {
  const moved = Math.hypot(car.x - model.group.position.x, car.z - model.group.position.z);
  for (const wheel of model.wheels) wheel.rotation.x -= moved / model.group.userData.radius;
  if (model.beam) model.beam.visible = headlightsOn() && !car.down;
  model.group.position.set(car.x, 0, car.z);
  model.group.rotation.y = car.heading;
  const redOn = Math.floor(time * 6) % 2 === 0;
  model.red.material.emissive.setHex(lights && redOn ? 0xff0000 : 0x000000);
  model.blue.material.emissive.setHex(lights && !redOn ? 0x0044ff : 0x000000);
}
