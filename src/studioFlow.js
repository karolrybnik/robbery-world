// Studio hulajnóg: wejście przez drzwi, animacja z napisem, lista po lewej i przeróbki po prawej (studioPanel.js).
import * as THREE from 'three';
import { createScooter } from './scooter.js';
import { createScooterModel } from './scooterModel.js';
import { groupModels } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';
import { atDoor, exitSpot, facingDoor, factorySetup, introAt, outside } from './studio.js';
import { createDressingRoom } from './dressingRoom.js';
import { createPanel } from './studioPanel.js';
import { STAGE, buildStudioDoor, buildStudioRoom } from './studioRoom.js';

const SPIN = 0.5; // jak szybko obraca się podest (radiany na sekundę)
const LEAVE = 0.6; // tyle sekund rozjaśnia się obraz po wyjściu

const FLAT = { y: 0, pitch: 0, roll: 0 }; // podest, a nie teren miasta
const ME = 'postac'; // na liście obok hulajnóg

// models = modele z SCOOTERS, które stoją na mapie, outfit = strój postaci.
// onChange(model, setup) i onDress(strój) = gracz coś zmienił, onExit(miejsce) = wyszedł.
export function createStudio({ scene, input, models, outfit, onChange, onDress, onExit }) {
  const root = document.getElementById('studio');
  const find = (name) => root.querySelector(`.studio-${name}`);
  const [side, black, title, note] = ['right', 'black', 'title', 'note'].map(find);
  const lists = { me: find('rider'), ecross: find('ecross'), scooter: find('scooters') };
  const buttons = [];
  const openDoor = buildStudioDoor(scene);
  const setups = Object.fromEntries(models.map((model) => [model, factorySetup(SCOOTERS[model].look)]));
  const shown = new Map(); // hulajnogi już zbudowane w studiu
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
  let room = null; // budujemy dopiero przy pierwszym wejściu
  let active = false;
  let time = 0; // sekundy od wejścia
  let left = Infinity; // sekundy od wyjścia
  let chosen = null;
  const wardrobe = createDressingRoom({ root: find('me'), outfit, onChange: onDress });

  const panel = createPanel(side, (id, value) => change({ ...setups[chosen], [id]: value }));

  function change(setup) {
    setups[chosen] = setup;
    shown.get(chosen).model.setUp(setup);
    onChange(chosen, setup);
    panel.show(chosen, setup);
  }

  function choose(model) {
    chosen = model;
    for (const [name, { stage }] of shown) stage.visible = name === model;
    for (const button of buttons) button.classList.toggle('on', button.dataset.model === model);
    if (model === ME) {
      note.textContent = 'Moja postać';
      side.classList.add('hidden');
      wardrobe.open(room);
      return;
    }
    wardrobe.close();
    if (!shown.has(model)) {
      const stage = new THREE.Group();
      stage.position.y = STAGE;
      room.add(stage);
      shown.set(model, { stage, model: createScooterModel(stage, SCOOTERS[model], () => FLAT), scooter: createScooter({ x: 0, z: 0, heading: 0, model }) });
      shown.get(model).model.setUp(setups[model]);
    }
    note.textContent = SCOOTERS[model].name;
    side.classList.remove('hidden');
    panel.show(model, setups[model]);
  }

  function addChoice(list, model, name) {
    const button = document.createElement('button');
    button.dataset.model = model;
    button.textContent = name;
    button.addEventListener('click', () => choose(model));
    list.append(button);
    buttons.push(button);
  }
  addChoice(lists.me, ME, '👕 Moja postać');
  for (const [kind, group] of Object.entries(groupModels(models))) {
    for (const model of group) addChoice(lists[kind], model, SCOOTERS[model].name);
  }

  find('reset').addEventListener('click', () => {
    change(factorySetup(SCOOTERS[chosen].look));
  });

  function leave() {
    if (!active || !introAt(time).done) return;
    if (chosen === ME) wardrobe.frame(0, time, camera); // ostatnia zmiana też się liczy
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
      camera.updateProjectionMatrix();
      if (chosen === ME) {
        wardrobe.frame(dt, time, camera);
        return { scene: room, camera };
      }
      const far = SCOOTERS[chosen]?.ecross ? 1.4 : 1; // e-cross jest dłuższy
      camera.position.set(0, 1.35, Math.max(3, 4.6 / camera.aspect) * far); // w wąskim oknie dalej, żeby hulajnoga się zmieściła
      camera.lookAt(0, 0.85, 0);
      const now = shown.get(chosen);
      if (now) {
        now.stage.rotation.y = 0.9 + time * SPIN;
        now.model.update(now.scooter, false, time, now.scooter);
      }
      return { scene: room, camera };
    },
  };
}
