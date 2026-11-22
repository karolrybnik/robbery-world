// Helikoptery policji w świecie 3D: kadłub, kręcące się śmigła, migające światło i reflektor świecący w dół.
// Zasady lotu są w helicopter.js.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { createHelis, callHelis, stepHelis, nearestHeli } from './helicopter.js';

const BEAM_LENGTH = 10; // stożek reflektora rozciągamy do ziemi

function box(group, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

// Przód helikoptera jest w stronę -Z (jak auta i gracz).
function buildHelicopter(scene) {
  const group = new THREE.Group();
  const navy = plainMaterial(0x1e3a8a);
  const white = plainMaterial(0xf8fafc);
  const black = plainMaterial(0x111827);
  box(group, 2.2, 1.8, 4.2, navy, 0, 0, 0); // kadłub
  box(group, 2.25, 0.35, 4.25, white, 0, -0.2, 0); // biały pas
  box(group, 1.9, 1.2, 1.2, plainMaterial(0x93c5fd, { transparent: true, opacity: 0.6 }), 0, 0.15, -2.4); // szyba
  box(group, 0.5, 0.5, 4.5, navy, 0, 0.4, 4.2); // ogon
  box(group, 0.15, 1.4, 0.9, navy, 0, 1, 6.2); // statecznik
  box(group, 0.15, 0.15, 4, white, -1.15, -1.4, 0); // płozy
  box(group, 0.15, 0.15, 4, white, 1.15, -1.4, 0);

  const rotor = new THREE.Group(); // główne śmigło
  rotor.position.set(0, 1.15, 0);
  box(rotor, 11, 0.06, 0.35, black, 0, 0, 0);
  box(rotor, 0.35, 0.06, 11, black, 0, 0, 0);
  group.add(rotor);
  const tailRotor = new THREE.Group(); // małe śmigło na ogonie
  tailRotor.position.set(0.25, 1, 6.2);
  box(tailRotor, 0.05, 1.8, 0.2, black, 0, 0, 0);
  group.add(tailRotor);

  const light = box(group, 0.25, 0.25, 0.25, new THREE.MeshBasicMaterial({ color: 0xff0000 }), 0, 1.05, 4.6); // migające światło
  const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xfff7c2, transparent: true, opacity: 0.14, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.5, BEAM_LENGTH, 20, 1, true), beamMaterial); // reflektor
  group.add(beam);
  scene.add(group);
  return { group, rotor, tailRotor, light, beam };
}

export function createHelicopterFlow(scene) {
  let state = createHelis();
  let models = [];

  function syncModels() {
    while (models.length > state.list.length) scene.remove(models.pop().group);
    while (models.length < state.list.length) models.push(buildHelicopter(scene));
  }

  return {
    // Alarm w kantorze: startują helikoptery.
    call() {
      state = callHelis(state);
      syncModels();
    },

    update(dt, player, wantedLevel, time) {
      state = stepHelis(state, player, wantedLevel, dt, time);
      syncModels();
      state.list.forEach((h, i) => {
        const m = models[i];
        m.group.position.set(h.x, h.y, h.z);
        m.group.rotation.set(-0.12, h.heading, 0, 'YXZ'); // lekko pochylony do przodu
        m.rotor.rotation.y += dt * 25;
        m.tailRotor.rotation.x += dt * 35;
        m.light.visible = Math.sin(time * 6 + i) > 0;
        m.beam.visible = state.leaving === 0;
        m.beam.scale.y = h.y / BEAM_LENGTH; // od helikoptera do ziemi
        m.beam.position.y = -h.y / 2;
      });
    },

    // Odległość do najbliższego helikoptera (dla gwiazdek: blisko = policja nas widzi).
    nearest: (player) => nearestHeli(state, player),

    get flying() {
      return state.list.length > 0;
    },
  };
}
