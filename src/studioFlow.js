// Studio hulajnóg: wejście przez drzwi, animacja z napisem, lista po lewej i przeróbki po prawej (studioPanel.js).
import * as THREE from 'three';
import { createScooter } from './scooter.js';
import { createScooterModel } from './scooterModel.js';
import { SCOOTERS } from './scooterTypes.js';
import { atDoor, exitSpot, facingDoor, factorySetup, introAt, outside } from './studio.js';
import { createPanel } from './studioPanel.js';
import { STAGE, buildStudioDoor, buildStudioRoom } from './studioRoom.js';

const SPIN = 0.5; // jak szybko obraca się podest (radiany na sekundę)
const LEAVE = 0.6; // tyle sekund rozjaśnia się obraz po wyjściu

// models = modele z SCOOTERS, które stoją na mapie. onChange(model, setup) = gracz coś zmienił, onExit(miejsce) = wyszedł.
export function createStudio({ scene, input, models, onChange, onExit }) {
  const root = document.getElementById('studio');
  const find = (name) => root.querySelector(`.studio-${name}`);
  const [list, side, black, title, note] = ['list', 'right', 'black', 'title', 'note'].map(find);
  const openDoor = buildStudioDoor(scene);
  const setups = Object.fromEntries(models.map((model) => [model, factorySetup(SCOOTERS[model].look)]));
  const shown = new Map(); // hulajnogi już zbudowane w studiu
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
  let room = null; // budujemy dopiero przy pierwszym wejściu
  let active = false;
  let time = 0; // sekundy od wejścia
  let left = Infinity; // sekundy od wyjścia
  let chosen = null;

  const panel = createPanel(side, (id, value) => change({ ...setups[chosen], [id]: value }));

  function change(setup) {
    setups[chosen] = setup;
    shown.get(chosen).model.setUp(setup);
    onChange(chosen, setup);
    panel.show(chosen, setup);
  }

  function choose(model) {
    chosen = model;
    if (!shown.has(model)) {
      const stage = new THREE.Group();
      stage.position.y = STAGE;
      room.add(stage);
      shown.set(model, { stage, model: createScooterModel(stage, SCOOTERS[model]), scooter: createScooter({ x: 0, z: 0, heading: 0, model }) });
      shown.get(model).model.setUp(setups[model]);
    }
    for (const [name, { stage }] of shown) stage.visible = name === model;
    for (const button of list.children) button.classList.toggle('on', button.dataset.model === model);
    note.textContent = SCOOTERS[model].name;
    side.classList.remove('hidden');
    panel.show(model, setups[model]);
  }

  for (const model of [...models].sort((a, b) => SCOOTERS[a].name.localeCompare(SCOOTERS[b].name))) {
    const button = document.createElement('button');
    button.dataset.model = model;
    button.textContent = SCOOTERS[model].name;
    button.addEventListener('click', () => choose(model));
    list.append(button);
  }

  find('reset').addEventListener('click', () => {
    change(factorySetup(SCOOTERS[chosen].look));
  });

  function leave() {
    if (!active || !introAt(time).done) return;
    active = false;
    left = 0;
    openDoor(0);
    root.classList.remove('ready');
    document.body.classList.remove('in-studio');
    input.keepOverlayHidden = false;
    input.lock();
    onExit(exitSpot);
  }
  find('exit').addEventListener('click', leave);
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape') leave(); });

  // Wejście: kamera idzie do drzwi, które się rozsuwają.
  function walkIn(view, k) {
    const door = outside(0.3);
    view.position.x += (door.x - view.position.x) * k;
    view.position.z += (door.z - view.position.z) * k;
    const turn = facingDoor - view.rotation.y;
    view.rotation.set(view.rotation.x * (1 - k), view.rotation.y + Math.atan2(Math.sin(turn), Math.cos(turn)) * k, 0);
    openDoor(Math.min(1, k * 1.6));
  }

  return {
    get active() { return active; },

    // Sprawdza, czy gracz wszedł w drzwi.
    tryEnter(player) {
      if (active || !atDoor(player)) return;
      active = true;
      time = 0;
      room ??= buildStudioRoom();
      document.body.classList.add('in-studio');
      input.keepOverlayHidden = true;
      document.exitPointerLock();
    },

    // Co klatkę: dostaje widok z ulicy, a oddaje to, co trzeba narysować.
    frame(dt, street) {
      if (!active) {
        left += dt;
        black.style.opacity = Math.max(0, 1 - left / LEAVE);
        return street;
      }
      time += dt;
      const intro = introAt(time);
      black.style.opacity = intro.black;
      title.style.opacity = intro.title;
      title.style.transform = `scale(${0.7 + intro.title * 0.3})`;
      root.classList.toggle('ready', intro.done);
      if (!intro.inside) {
        walkIn(street.camera, intro.walk);
        return street;
      }
      camera.aspect = street.camera.aspect;
      camera.position.set(0, 1.35, Math.max(3, 4.6 / camera.aspect)); // w wąskim oknie dalej, żeby hulajnoga się zmieściła
      camera.lookAt(0, 0.85, 0);
      camera.updateProjectionMatrix();
      const now = shown.get(chosen);
      if (now) {
        now.stage.rotation.y = 0.9 + time * SPIN;
        now.model.update(now.scooter, false, time, now.scooter);
      }
      return { scene: room, camera };
    },
  };
}
