// Wygląd kolei: tory z podkładami, perony z daszkiem i tablicą, oraz pociąg z prostych klocków.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { createBatch, flatTriangle } from './batch.js';
import { addPart } from './scooterParts.js';
import { box } from './scooterFrame.js';
import { LENGTH, PLATFORM, RAIL, STATIONS, railPoint } from './railway.js';
import { TRAIN } from './train.js';

// Płaski kawałek wzdłuż toru: od s do t, od left do right metrów w bok.
function strip(batch, [s, t], [left, right], y, tile, color) {
  const [a, b, c, d] = [railPoint(s, left), railPoint(s, right), railPoint(t, right), railPoint(t, left)].map(({ x, z }) => [x, z]);
  flatTriangle(batch, a, b, c, y, tile, color);
  flatTriangle(batch, a, c, d, y, tile, color);
}

function addStation(scene, { name, s }) {
  const middle = railPoint(s, (PLATFORM.near + PLATFORM.far) / 2);
  const [from, to] = [railPoint(s - 1), railPoint(s + 1)];
  const group = new THREE.Group(); // X = wzdłuż toru, Z = od toru na zewnątrz
  group.position.set(middle.x, 0, middle.z);
  group.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
  const blue = plainMaterial(0x1e3a8a);
  for (const x of [-7, 7]) addPart(group, box(0.15, 3, 0.15), blue, x, 1.5, 1.1);
  addPart(group, box(16, 0.12, 2.4), blue, 0, 3, 0.4); // daszek
  addPart(group, box(5, 0.1, 0.5), plainMaterial(0x92400e), 0, 0.5, 1); // ławka
  const board = new THREE.MeshBasicMaterial({ map: makeSignTexture(name, '#1e3a8a', '#ffffff') });
  for (const way of [1, -1]) { // tablica czytelna z obu stron
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), board);
    sign.position.set(0, 4, 1.1 + way * 0.03);
    sign.rotation.y = way > 0 ? 0 : Math.PI;
    group.add(sign);
  }
  scene.add(group);
}

export function buildRailway(scene) {
  const [stones, wood, steel, platform, line] = Array.from({ length: 5 }, createBatch);
  for (let s = 0; s < LENGTH; s += 5) {
    strip(stones, [s, s + 5], [-1.7, 1.7], 0.04, TILE.asfalt, 0xb8aa98);
    for (const side of [-1, 1]) strip(steel, [s, s + 5], [(side * RAIL.gauge) / 2 - 0.06, (side * RAIL.gauge) / 2 + 0.06], 0.1, 1);
    for (let k = 0; k < 5; k++) strip(wood, [s + k, s + k + 0.3], [-1.25, 1.25], 0.07, 1);
  }
  const { near, far, length } = PLATFORM;
  for (const station of STATIONS) {
    for (let k = -length / 2; k < length / 2; k += 5) {
      const part = [station.s + k, station.s + k + 5];
      strip(platform, part, [near, far], 0.06, TILE.kostka);
      strip(line, part, [near + 0.4, near + 0.6], 0.09, 1);
    }
    addStation(scene, station);
  }
  stones.addTo(scene, texturedMaterial('asfalt', 1, 1));
  wood.addTo(scene, plainMaterial(0x5b4636));
  steel.addTo(scene, plainMaterial(0xc3c9d1, { roughness: 0.4, metalness: 0.4 }));
  platform.addTo(scene, texturedMaterial('kostka', 1, 1));
  line.addTo(scene, plainMaterial(0xfacc15));
}

function buildWagon(index) {
  const wagon = new THREE.Group(); // przód = -Z
  const { width, length, roof, cars } = TRAIN;
  const [body, dark, orange, grey] = [plainMaterial(0xf1f5f9, { roughness: 0.5 }), plainMaterial(0x111827, { roughness: 0.3 }), plainMaterial(0xf59e0b), plainMaterial(0x4b5563)];
  addPart(wagon, box(width, roof - 0.85, length), body, 0, (roof + 0.75) / 2, 0);
  addPart(wagon, box(width + 0.04, 0.8, length - 2), dark, 0, 2.4, 0); // okna
  addPart(wagon, box(width + 0.04, 0.3, length - 0.1), orange, 0, 1.2, 0);
  addPart(wagon, box(width - 0.1, 0.1, length), grey, 0, roof - 0.05, 0); // dach, po którym się chodzi
  for (const z of [-6, 6]) addPart(wagon, box(1.9, 0.7, 2.6), dark, 0, 0.45, z); // wózki z kołami
  const end = index === 0 ? 1 : index === cars - 1 ? -1 : 0; // kabiny na obu końcach
  if (end) {
    addPart(wagon, box(width - 0.5, 1, 0.1), dark, 0, 2.5, end * (length / 2 + 0.02));
    for (const side of [-1, 1]) addPart(wagon, box(0.3, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff7cc }), side * 0.95, 1.6, end * (length / 2 + 0.05));
  }
  return wagon;
}

export function createTrainModel(scene) {
  let wagons = null; // budujemy dopiero, gdy pociąg pierwszy raz przyjedzie
  return {
    // poses = carPoses(...) albo [], gdy pociągu nie ma.
    update(poses) {
      if (!poses.length && !wagons) return;
      wagons ??= Array.from({ length: TRAIN.cars }, (_, i) => buildWagon(i));
      wagons.forEach((wagon, i) => {
        if (!poses[i]) return void wagon.removeFromParent();
        scene.add(wagon);
        wagon.position.set(poses[i].x, 0, poses[i].z);
        wagon.rotation.y = poses[i].heading;
      });
    },
  };
}
