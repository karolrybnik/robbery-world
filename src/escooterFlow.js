// Tryb Escooter Life: osobna mapa (Rybnik, Maroko-Nowiny, Smolna i Śródmieście), chodzenie i jazda hulajnogą. Jeżdżą auta i chodzą ludzie, a policja goni za szybką jazdę. Bez walki i misji.
import * as THREE from 'three';
import { fitToWindow } from './screen.js';
import { createPlayer, SETTINGS } from './player.js';
import { SPAWN, createWalls, slide, stepWalker } from './marokoMap.js';
import { buildMaroko } from './marokoModel.js';
import { createDistrictMap } from './marokoMapScreen.js';
import { createLife, pushAlong, stepLife } from './marokoLife.js';
import { addPatrols } from './marokoPolice.js';
import { createPoliceFlow } from './marokoPoliceFlow.js';
import { createLifeModel } from './marokoLifeModel.js';
import { SCOOTER, stepScooter, stepOff, scooterEye, speedFeel, switchMode } from './scooter.js';
import { lying, noTrick, rideKeys, stepTricks, wobbleAngle } from './scooterTricks.js';
import { crashed, hitCar, hitWall, whiteness } from './scooterCrash.js';
import { createTrickHud } from './trickHud.js';
import { createFleet, reachable } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';
import { createScooterModel } from './scooterModel.js';

export function createEscooterLife({ renderer, input, audio }) {
  let map = null;

  return {
    // Wczytuje plik mapy (razem z resztą gry). Gdy się nie uda, zwykła gra i tak działa.
    async load() {
      try {
        const response = await fetch('assets/maps/maroko-nowiny.json');
        if (!response.ok) throw new Error(response.status);
        map = await response.json();
      } catch (error) {
        console.warn('Nie udało się wczytać mapy Maroko-Nowiny.', error);
      }
    },

    // Od teraz zamiast miasta działa tylko ta mapa (powrót do menu: odświeżenie strony).
    start() {
      if (!map) {
        alert('Nie udało się wczytać mapy. Odśwież stronę (F5) i spróbuj jeszcze raz.');
        return;
      }
      document.body.classList.add('escooter');
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 600);
      camera.rotation.order = 'YXZ';
      fitToWindow(renderer, camera);
      const followSun = buildMaroko(scene, map);
      const walls = createWalls(map);
      let player = { ...createPlayer(SPAWN), onGround: true };
      const fleet = createFleet(); // wszystkie hulajnogi na mapie
      let current = 0; // numer tej, na której jedziemy (albo ostatnio jechaliśmy)
      let scooter = fleet[current];
      let riding = false;
      const scooterModels = fleet.map(({ model }) => createScooterModel(scene, SCOOTERS[model]));
      let life = addPatrols(createLife(map, player), player); // auta, przechodnie i radiowozy
      const police = createPoliceFlow(scene, { walls, audio });
      const lifeModel = createLifeModel(scene, life);
      const hint = document.getElementById('hint');
      const trickHud = createTrickHud();
      const flash = document.getElementById('flash');
      let sinceCrash = Infinity; // sekundy od zderzenia (biały ekran)

      function crash() {
        scooter = crashed(scooter);
        sinceCrash = 0;
      }

      // Ctrl + W zamyka kartę w przeglądarce. Gra nie może tego zablokować, ale przeglądarka najpierw zapyta.
      window.addEventListener('beforeunload', (e) => {
        if (riding && input.keys.wheelie) e.preventDefault();
      });

      // F: wsiadanie na hulajnogę i zsiadanie.
      function toggleScooter() {
        if (riding) {
          player = { ...createPlayer({ y: 0, ...stepOff(scooter, walls) }), onGround: true };
          scooter = { ...scooter, ...noTrick(), best: scooter.best, speed: 0, steer: 0, lean: 0 };
          riding = false;
        } else if (reachable(player, fleet) >= 0) {
          current = reachable(player, fleet);
          scooter = fleet[current];
          riding = true;
          input.yaw = scooter.heading; // patrzymy do przodu
          input.pitch = 0;
        }
      }

      function play(dt) {
        if (input.usePressed && scooter.trick !== 'fall') toggleScooter();
        if (!riding) {
          player = stepWalker(player, input, dt, walls);
          return;
        }
        if (input.mapPressed) { // na hulajnodze M zmienia Single/Dual, a mapa jest pod N
          scooter = switchMode(scooter);
          input.mapPressed = false;
        }
        if (input.rideMapPressed) input.mapPressed = true;
        const before = scooter.heading;
        const { keys } = input;
        scooter = stepTricks(scooter, {
          wheelie: input.wheeliePressed, lower: input.attackHeld, raise: input.rightHeld, stoppie: keys.run && keys.forward,
          gas: keys.forward, brake: keys.back, oneHand: keys.oneHand, leg: keys.leg,
        }, dt);
        const rolling = scooter;
        scooter = stepScooter(scooter, rideKeys(scooter, keys), dt, walls);
        if (hitWall(rolling, scooter)) crash();
        input.yaw += scooter.heading - before; // głowa skręca razem z hulajnogą
        player = { ...player, x: scooter.x, y: 0, z: scooter.z };
      }

      // Auta i ludzie ruszają się, a gracz nie może przez nich przejść.
      function liveStreet(dt, from) {
        const patrol = police.update(life, player, scooter, riding, dt);
        if (patrol.caught) scooter = { ...scooter, ...noTrick(), best: scooter.best, speed: 0, steer: 0, lean: 0 };
        life = stepLife(patrol.life, player, dt, police.units);
        const bump = pushAlong({ ...life, cars: [...life.cars, ...police.units] }, from, player, riding ? SCOOTER.radius : SETTINGS.radius);
        if (bump.dx || bump.dz) player = { ...player, ...slide(player, bump.dx, bump.dz, walls) };
        if (riding) {
          if (bump.car && hitCar(scooter, bump.car, from)) crash();
          scooter = { ...scooter, x: player.x, z: player.z, speed: bump.car ? Math.min(scooter.speed, 2) : scooter.speed };
        }
        lifeModel.update(life, player, dt);
      }

      const districtMap = createDistrictMap({ input, map, getPlayer: () => player, getFleet: () => fleet }); // M: mapa z nazwami ulic
      input.yaw = SPAWN.yaw;
      input.pitch = 0;

      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => { // zastępuje pętlę zwykłej gry
        const dt = Math.min(clock.getDelta(), 0.05);
        if (input.locked) {
          const from = player; // gdzie byliśmy przed tą klatką
          if (!police.holding) play(dt); // w czasie mandatu stoimy
          liveStreet(dt, from);
        }
        fleet[current] = scooter;
        sinceCrash += dt;
        flash.style.opacity = whiteness(sinceCrash);
        districtMap.update(dt);
        input.clearPresses();
        scooterModels.forEach((model, i) => model.update(fleet[i], riding && i === current, clock.elapsedTime, player));
        trickHud.update(scooter, riding);
        police.draw(player, input.locked);
        const near = riding ? -1 : reachable(player, fleet);
        if (near >= 0) hint.textContent = `F  wsiądź: ${SCOOTERS[fleet[near].model].name} (do ${SCOOTERS[fleet[near].model].top} km/h)`;
        hint.classList.toggle('hidden', near < 0);
        const eye = riding ? scooterEye(scooter) : { x: player.x, y: player.y + SETTINGS.eyeHeight, z: player.z };
        const feel = speedFeel(riding ? scooter.speed : 0, clock.elapsedTime, scooter.mode);
        camera.fov += (feel.fov - camera.fov) * Math.min(1, dt * 5); // płynnie, bez skoków
        camera.updateProjectionMatrix();
        camera.position.set(eye.x, eye.y + (input.locked ? feel.shake : 0), eye.z);
        const roll = scooter.lean * 0.6 + wobbleAngle(scooter, clock.elapsedTime) * 0.12 + lying(scooter) * 1.1;
        const nod = scooter.tilt * (scooter.tilt > 0 ? 0.35 : 0.95); // w stoppie patrzymy w dół, na kierownicę
        camera.rotation.set(input.pitch + (riding ? nod : 0), input.yaw, riding ? roll : 0);
        followSun(player);
        renderer.render(scene, camera);
      });
    },
  };
}
