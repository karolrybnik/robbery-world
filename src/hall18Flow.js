// Klatka 18A: wejście, wybór miejsca na mapie, Potwierdź, wybór hulajnogi albo e-crossa i teleport.
import * as THREE from 'three';
import { atDoor, exitFrom } from './studio.js';
import { HALL_DOOR, landing } from './hall18.js';
import { buildHallRoom, buildHallSign } from './hall18Room.js';
import { createMapCanvas } from './marokoMapCanvas.js';
import { NEAR_STREET, nearestStreet, streetLabel } from './marokoStreets.js';
import { topSpeed } from './scooter.js';
import { groupModels } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';

const FADE = 0.4; // tyle sekund robi się ciemno, a potem znowu jasno

// onTravel(model, { x, z, heading }) = teleport, onExit(miejsce) = wyjście drzwiami.
export function createHall({ scene, input, map, walls, getPlayer, getFleet, onTravel, onExit }) {
  const root = document.getElementById('hall');
  const find = (name) => root.querySelector(`.hall-${name}`);
  const [info, confirm, places, rides] = ['info', 'confirm', 'places', 'rides'].map(find);
  const lists = { ecross: find('ecross'), scooter: find('scooters') };
  const black = find('black');
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
  camera.position.set(0, 1.65, 3);
  let room = null; // budujemy dopiero przy pierwszym wejściu
  let active = false;
  let time = 0; // sekundy od wejścia
  let left = Infinity; // sekundy od wyjścia
  let spot = null; // zaznaczone miejsce
  buildHallSign(scene);

  const city = createMapCanvas({ canvas: root.querySelector('canvas'), map, getPlayer, getFleet, getYaw: () => input.yaw, getPin: () => spot, onPick: pick });

  function pick(point) {
    spot = landing(point, map, walls);
    const street = spot && nearestStreet(spot.x, spot.z, map.find.roads.near(spot.x, spot.z, NEAR_STREET));
    info.textContent = spot ? `📍 ${street ? streetLabel(street) : 'Wybrane miejsce'}` : 'Tam nie da się stanąć. Kliknij w środku miasta.';
    confirm.disabled = !spot;
    city.draw();
  }

  function show(step) {
    places.classList.toggle('hidden', step !== 'places');
    rides.classList.toggle('hidden', step !== 'rides');
  }

  function fillRides() {
    const fleet = getFleet();
    for (const [kind, models] of Object.entries(groupModels(fleet.map(({ model }) => model)))) {
      lists[kind].replaceChildren(...models.map((model) => {
        const button = document.createElement('button');
        button.textContent = `${SCOOTERS[model].name} · ${topSpeed(fleet.find((s) => s.model === model))} km/h`;
        button.addEventListener('click', () => leave(() => onTravel(model, spot)));
        return button;
      }));
    }
  }

  function leave(then) {
    if (!active || time < FADE) return;
    active = false;
    left = 0;
    root.classList.remove('ready');
    document.body.classList.remove('in-studio');
    input.keepOverlayHidden = false;
    input.lock();
    then();
  }
  const walkOut = () => leave(() => onExit(exitFrom(HALL_DOOR)));

  confirm.addEventListener('click', () => {
    fillRides();
    show('rides');
  });
  find('back').addEventListener('click', () => {
    show('places');
    city.draw();
  });
  for (const button of root.querySelectorAll('.hall-exit')) button.addEventListener('click', walkOut);
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape') walkOut(); });

  return {
    get active() { return active; },

    tryEnter(player) {
      if (active || !atDoor(player, HALL_DOOR)) return;
      active = true;
      time = 0;
      room ??= buildHallRoom();
      spot = null;
      info.textContent = 'Kliknij na mapie, gdzie chcesz się znaleźć';
      confirm.disabled = true;
      show('places');
      document.body.classList.add('in-studio'); // chowa napisy z ulicy, tak jak w studiu
      input.keepOverlayHidden = true;
      document.exitPointerLock();
    },

    // Co klatkę: dostaje widok z ulicy, a oddaje to, co trzeba narysować.
    frame(dt, street) {
      if (!active) {
        left += dt;
        black.style.opacity = Math.max(0, 1 - left / FADE);
        return street;
      }
      const before = time;
      time += dt;
      black.style.opacity = time < FADE ? time / FADE : Math.max(0, 2 - time / FADE);
      if (time < FADE) return street;
      if (before < FADE) {
        root.classList.add('ready');
        city.reset();
      }
      camera.aspect = street.camera.aspect;
      camera.updateProjectionMatrix();
      return { scene: room, camera };
    },
  };
}
