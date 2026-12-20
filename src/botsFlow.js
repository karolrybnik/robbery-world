// Boty na ekranie: wyglądają jak inni gracze (multiplayer.js), z nickiem nad głową. Jazda: bots.js.
import * as THREE from 'three';
import { createBots, stepBots } from './bots.js';
import { knockBot } from './knock.js';
import { createOther } from './multiplayer.js';
import { DEFAULT_OUTFIT, TEXT_MAX, randomOutfit } from './outfit.js';

const NO_SETUPS = {}; // hulajnogi prosto z fabryki

export function createBotsFlow(scene) {
  const place = new THREE.Group(); // wszystkie boty razem, łatwo je schować
  place.visible = false;
  scene.add(place);
  let models = null; // budujemy dopiero przy pierwszym włączeniu
  let bots = [];

  return {
    toggle() {
      if (bots.length) {
        bots = [];
        return;
      }
      bots = createBots();
      models ??= bots.map(({ nick }) => {
        const outfit = randomOutfit({ ...DEFAULT_OUTFIT, text: nick.toUpperCase().slice(0, TEXT_MAX) });
        return { outfit, view: createOther(place, { nick, outfit }) };
      });
    },
    // Hulajnogi botów na ulicach: auta się przed nimi zatrzymują, a gracz przez nie nie przejedzie.
    get riders() { return bots.filter((b) => b.where).map((b) => b.scooter); },
    get list() { return bots; },
    // Przewraca boty, dla których close(bot) to prawda.
    knock(close) { bots = bots.map((bot) => (bot.where && !bot.down && close(bot) ? knockBot(bot) : bot)); },
    step(player, life, dt) {
      if (bots.length) bots = stepBots(bots, { player, cars: life.cars, roads: life.roads, dt, rng: life.rng });
    },
    // visible = false na torze (Shift + J): tam nikogo nie ma.
    draw(visible, viewer, camera, time, dt) {
      place.visible = visible && bots.some((b) => b.where);
      if (!place.visible) return;
      bots.forEach(({ where, scooter }, i) => {
        if (!where) return;
        const { x, z, heading } = scooter;
        const state = { x, y: 0, z, yaw: heading, onGround: true, running: false, riding: true, scooter };
        const { outfit, view } = models[i];
        view.update({ outfit, setups: NO_SETUPS }, state, viewer, camera, time, dt);
      });
    },
  };
}
