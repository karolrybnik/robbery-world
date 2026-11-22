// Auta 3D z paczki "Car Kit" od Kenneya (assets/cars, licencja CC0): nasz pojazd z salonu, auto Franklina,
// auta na ulicach i radiowozy. Auta ładujemy raz, przed startem gry. Motor jest z klocków (bikeModel.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createBikeModel } from './bikeModel.js';
import { createCarGroup } from './carModel.js';
import { VEHICLES, CAR_MODELS } from './garage.js';

const templates = {};
const DEFAULT_LENGTH = 4.4;

// Auto z pliku: skalujemy do prawdziwej długości, stawiamy kołami na ziemi i obracamy przodem w stronę -Z.
function prepare(scene, length) {
  scene.traverse((part) => {
    if (part.isMesh) part.castShadow = true;
  });
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const scale = length / Math.max(size.x, size.z);
  const center = box.getCenter(new THREE.Vector3());
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  const holder = new THREE.Group();
  holder.add(scene);
  holder.rotation.y = Math.PI; // w paczce przód auta jest w stronę +Z
  const outer = new THREE.Group();
  outer.add(holder);
  outer.userData = { length, width: Math.min(size.x, size.z) * scale, height: size.y * scale };
  return outer;
}

// Auta na ulicach: który model dla którego rodzaju auta (traffic.js CAR_TYPES). Kolejne auto tego rodzaju
// dostaje kolejny model z listy (np. drugi sedan to taksówka).
export const TRAFFIC_LOOKS = { sedan: ['sedan', 'taxi'], hatchback: ['hatchback-sports'], sport: ['sedan-sports'], pickup: ['truck'], van: ['van'] };

// Nowe auto 3D z pliku albo null (gdy plik się nie wczytał). length = długość w metrach (inna niż w salonie),
// tint = przyciemnienie kolorem (np. czarna furgonetka SWAT). userData: { length, width, height } w metrach.
export function kenneyCar(id, { length, tint } = {}) {
  const template = templates[id];
  if (!template) return null;
  const body = template.clone();
  const k = length ? length / template.userData.length : 1;
  body.scale.setScalar(k);
  const car = new THREE.Group(); // bez skali: rzeczy doklejone do auta (drzwi, koguty) mają prawdziwe wymiary
  car.add(body);
  car.userData = { length: template.userData.length * k, width: template.userData.width * k, height: template.userData.height * k };
  if (tint) {
    const tinted = (m) => {
      const copy = m.clone(); // własny materiał: inne auta tego rodzaju zostają w swoim kolorze
      copy.color.multiply(new THREE.Color(tint));
      return copy;
    };
    car.traverse((part) => {
      if (part.isMesh) part.material = Array.isArray(part.material) ? part.material.map(tinted) : tinted(part.material);
    });
  }
  return car;
}

// onFile = wywoływane po każdym pliku (do paska wczytywania).
export async function loadCars(onFile) {
  const loader = new GLTFLoader();
  await Promise.all(CAR_MODELS.map(async (id) => {
    try {
      const gltf = await loader.loadAsync(`assets/cars/${id}.glb`);
      templates[id] = prepare(gltf.scene, VEHICLES[id]?.length ?? DEFAULT_LENGTH);
    } catch {
      console.warn(`Brak auta ${id}, będzie auto z klocków.`);
    }
    onFile?.();
  }));
}

// Nowe auto z pliku (albo z klocków, gdyby plik się nie wczytał). Przód w stronę -Z, środek na ziemi.
export function carModel(id) {
  return kenneyCar(id) ?? createCarGroup({ color: 0x111827, type: 'sport' }).group;
}

// Nasz pojazd na scenie. Każdy pojazd tworzymy raz i pokazujemy tylko ten, którym teraz jeździmy.
export function createVehicleModel(scene) {
  return { scene, shown: {}, current: null };
}

function modelFor(model, id) {
  if (!model.shown[id]) {
    const v = VEHICLES[id] ?? VEHICLES.motor;
    if (v.kind === 'car') {
      const group = carModel(id);
      model.scene.add(group);
      model.shown[id] = group;
    } else {
      model.shown[id] = createBikeModel(model.scene, v.color);
    }
  }
  return model.shown[id];
}

export function updateVehicleModel(model, bike) {
  const id = VEHICLES[bike.model] ? bike.model : 'motor';
  const group = modelFor(model, id);
  if (model.current !== group) {
    if (model.current) model.current.visible = false;
    group.visible = true;
    model.current = group;
  }
  group.position.set(bike.x, 0, bike.z);
  group.rotation.y = bike.heading;
}
