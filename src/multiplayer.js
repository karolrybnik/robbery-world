// Inni gracze w Escooter Life: ich postacie, hulajnogi i nicki. Dane przychodzą z online.js.
import * as THREE from 'three';
import { createBodyModel } from './riderModel.js';
import { createScooterModel } from './scooterModel.js';
import { SCOOTERS } from './scooterTypes.js';
import { factorySetup } from './studio.js';
import { createNickTag } from './nickTag.js';
import { packState, sampleAt, unpackScooter } from './netState.js';

const VISIBLE = 130; // dalej postaci nie rysujemy (metry), tak jak hulajnóg

function freeMemory(root) {
  root.traverse(({ geometry, material }) => {
    geometry?.dispose();
    material?.map?.dispose();
    material?.dispose();
  });
  root.removeFromParent();
}

// Postać innego gracza albo bota (botsFlow.js).
export function createOther(scene, { nick, outfit }) {
  const place = new THREE.Group(); // wszystko, co należy do tego gracza
  scene.add(place);
  const body = createBodyModel(place, outfit, true);
  const tag = createNickTag(scene, nick);
  let worn = outfit;
  let fresh = true;
  let bike = null; // { model, root, view, setup }

  function takeBike(model) {
    if (bike?.model === model) return;
    body.leave(); // postać nie może zniknąć razem ze starą hulajnogą
    if (bike) freeMemory(bike.root);
    const root = new THREE.Group();
    place.add(root);
    bike = { model, root, view: createScooterModel(root, SCOOTERS[model]) };
  }

  return {
    update({ outfit: look, setups }, state, viewer, camera, time, dt) {
      if (look !== worn) body.dress(look);
      worn = look;
      const far = Math.hypot(state.x - viewer.x, state.z - viewer.z);
      place.visible = far < VISIBLE || Boolean(state.scooter);
      const scooter = state.scooter && unpackScooter(state.scooter);
      if (scooter) {
        takeBike(scooter.model);
        const setup = setups[scooter.model];
        if (setup !== bike.setup) bike.view.setUp(setup ?? factorySetup(SCOOTERS[scooter.model].look)); // przeróbki ze studia
        bike.setup = setup;
        bike.view.update(scooter, state.riding, time, viewer, true);
      }
      const pose = { riding: state.riding, player: state, scooter, bike: bike?.view.bike, yaw: state.yaw, running: state.running, dt };
      if (fresh) body.update({ ...pose, third: false }); // od razu stoi twarzą tam, gdzie patrzy
      fresh = false;
      body.update({ ...pose, third: far < VISIBLE });
      tag.update(body, far < VISIBLE, Math.hypot(state.x - camera.x, state.z - camera.z));
    },
    remove() {
      body.leave();
      tag.remove();
      freeMemory(place);
    },
  };
}

// online = null: gramy sami i nic się nie dzieje. ownBody = nasza postać, nad nią też jest nick (widok z trzeciej osoby).
export function createMultiplayer(scene, online, ownBody) {
  if (!online) return { update() {} };
  const others = new Map(); // player z online.js → model
  const ownTag = createNickTag(scene, online.nick);
  const status = document.getElementById('online');
  status.classList.remove('hidden');

  return {
    // me = { player, yaw, running, riding, scooter }, viewer = gdzie jesteśmy, camera = skąd patrzymy.
    update(me, { camera, third, time, dt }) {
      online.publish(packState(me));
      const alive = new Set(online.players.values());
      for (const [player, model] of others) {
        if (alive.has(player)) continue;
        model.remove();
        others.delete(player);
      }
      for (const player of alive) {
        const state = sampleAt(player.samples, performance.now() / 1000);
        if (!state) continue; // dopiero się wczytuje
        if (!others.has(player)) others.set(player, createOther(scene, player));
        others.get(player).update(player, state, me.player, camera, time, dt);
      }
      ownTag.update(ownBody, third, 0);
      const text = online.connected ? `🟢 ${online.nick} · graczy: ${alive.size + 1}` : `🔴 ${online.problem ?? 'Brak połączenia, łączę...'}`;
      if (status.textContent !== text) status.textContent = text;
    },
  };
}
