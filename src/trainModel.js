// Wygląd pociągów: wagony z pliku assets/trains/rybnik.glb (Blender, tools/buildTrains.py), a na niskiej grafice proste klocki.
// Wszystkie wagony jednego rodzaju to jeden zbiór kopii, więc karta graficzna rysuje je naraz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trainModels } from './districtGraphics.js';
import { material } from './streetCars.js';

const TYPES = ['front', 'middle', 'loco', 'coal'];
const MOST = 70; // tyle wagonów jednego rodzaju naraz
const [NEAR, SEEN] = [110, 1100]; // bliżej niż NEAR dokładny model, dalej niż SEEN nie rysujemy
const PLAIN = { // [szerokość, wysokość, długość, środek y, kolor]
  front: [[2.85, 2.6, 19, 2.2, 0xe9edef], [2.88, 0.9, 16, 2.1, 0x10151a], [2.88, 0.5, 19, 0.9, 0x123f86], [2.2, 0.6, 15, 0.45, 0x202427]],
  loco: [[2.95, 2.8, 18.6, 2.2, 0x23553a], [2.98, 0.3, 18.6, 1.45, 0xe6c04a], [2.2, 0.7, 15, 0.5, 0x202427]],
  coal: [[2.85, 1.8, 13, 2.1, 0x6e3a28], [2.6, 0.2, 12.6, 3.05, 0x17181a], [2, 0.7, 12, 0.7, 0x202427]],
};
PLAIN.middle = PLAIN.front.map(([w, h, , y, color]) => [w, h, 17.4, y, color]);

function plainCar(type) {
  return mergeGeometries(PLAIN[type].map(([w, h, long, y, hex]) => {
    const part = new THREE.BoxGeometry(w, h, long).translate(0, y, 0);
    const color = new THREE.Color(hex);
    part.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: part.attributes.position.count }, () => [color.r, color.g, color.b]).flat(), 3));
    return part;
  }));
}

function createStock(scene) {
  const model = (name) => trainModels()?.getObjectByName(name)?.geometry;
  const copies = (geometry, finish) => {
    const mesh = new THREE.InstancedMesh(geometry, finish, MOST);
    mesh.count = 0;
    mesh.frustumCulled = false; // wagony są rozrzucone po całym mieście
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const simple = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  return new Map(TYPES.map((type) => {
    if (model(type)) return [type, [copies(model(type), material()), copies(model(`${type}-far`), material())]];
    const one = copies(plainCar(type), simple);
    return [type, [one, one]];
  }));
}

export function createTrainModel(scene) {
  let stock = null;
  const [place, spin, spot, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    // cars = wagony wszystkich pociągów (carPoses).
    update(cars, player) {
      stock ??= createStock(scene);
      const all = new Set([...stock.values()].flat());
      for (const mesh of all) mesh.count = 0;
      for (const { type, x, y, z, heading, pitch, hidden } of cars) {
        const far = Math.hypot(x - player.x, z - player.z);
        if (hidden || far > SEEN) continue;
        const back = type === 'back'; // ostatni wagon to ten sam model co pierwszy, tylko odwrócony
        const mesh = stock.get(back ? 'front' : type)[far < NEAR ? 0 : 1];
        if (mesh.count >= MOST) continue;
        turn.set(back ? -pitch : pitch, back ? heading + Math.PI : heading, 0);
        mesh.setMatrixAt(mesh.count++, place.compose(spot.set(x, y, z), spin.setFromEuler(turn), one));
      }
      for (const mesh of all) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
