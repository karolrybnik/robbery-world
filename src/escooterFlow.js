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
import { createSwitches, switchLife } from './marokoSwitches.js';
import { SCOOTER, topSpeed, stepScooter, stepOff, scooterEye, speedFeel, switchMode } from './scooter.js';
import { lying, noTrick, rideKeys, stepTricks, wobbleAngle } from './scooterTricks.js';
import { scraping, trickKeys } from './ecrossTricks.js';
import { crashed, hitCar, hitWall, whiteness } from './scooterCrash.js';
import { createTrickHud } from './trickHud.js';
import { createFleet, reachable } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';
import { scooterSound } from './scooterSounds.js';
import { createScooterModel } from './scooterModel.js';
import { createBodyModel } from './riderModel.js';
import { dressHands } from './riderHands.js';
import { loadOutfit, saveOutfit } from './outfit.js';
import { chaseCamera } from './chaseCamera.js';
import { createStudio } from './studioFlow.js';
import { createMultiplayer } from './multiplayer.js';
import { START, trackWalls } from './track.js';
import { buildTrack } from './trackModel.js';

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
    // online = połączenie z innymi graczami (online.js) albo null, gdy gramy sami.
    start(online = null) {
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
      const cityWalls = createWalls(map);
      let walls = cityWalls; // na torze: bariery toru
      let track = null; // bariery toru
      let home = null; // na torze: gdzie wrócimy do miasta
      let player = { ...createPlayer(SPAWN), onGround: true };
      const fleet = createFleet(); // wszystkie hulajnogi na mapie
      let current = 0; // numer tej, na której jedziemy (albo ostatnio jechaliśmy)
      let scooter = fleet[current];
      let riding = false;
      const scooterModels = fleet.map(({ model }) => createScooterModel(scene, SCOOTERS[model]));
      const storage = () => localStorage;
      const outfit = loadOutfit(storage); // strój wybrany w studiu
      dressHands(outfit); // rękawy i spodnie widziane z oczu
      const bodyModel = createBodyModel(scene, outfit); // całe ciało gracza, widać je z trzeciej osoby
      const multiplayer = createMultiplayer(scene, online, bodyModel); // inni gracze i nicki
      let ridden = false; // czy już na czymś jechaliśmy (wtedy inni widzą też naszą hulajnogę)
      let third = false; // V: widok z trzeciej osoby
      let chase = null; // gdzie była kamera w poprzedniej klatce
      const studio = createStudio({ // przerabianie hulajnóg i postaci w bloku Orzepowicka 18
        scene, input, models: fleet.map(({ model }) => model), outfit,
        onDress: (next) => {
          bodyModel.dress(next);
          dressHands(next);
          saveOutfit(storage, next);
          online?.setOutfit(next);
        },
        onChange: (model, setup) => {
          const i = fleet.findIndex((s) => s.model === model);
          scooterModels[i].setUp(setup);
          online?.setSetup(model, setup);
          fleet[i] = { ...fleet[i], vesc: setup.vesc };
          if (i === current) scooter = fleet[i];
        },
        onExit: ({ x, z, yaw }) => {
          player = { ...createPlayer({ x, y: 0, z }), onGround: true };
          input.yaw = yaw;
          input.pitch = 0;
        },
      });
      let life = addPatrols(createLife(map, player), player); // auta, przechodnie i radiowozy
      const police = createPoliceFlow(scene, { walls: cityWalls, audio });
      const lifeModel = createLifeModel(scene);
      const switches = createSwitches((id, on) => { // przyciski na górze: policja, przechodnie, auta
        if (id === 'police') police.clear();
        life = switchLife(life, id, on, home?.player ?? player);
        if (!home) lifeModel.update(life, player, 0); // od razu widać, też w pauzie
      });
      const voice = audio.scooter(); // silnik i hamulce hulajnogi, na której jedziemy
      let offTime = Infinity; // ile sekund temu puściliśmy gaz (Dualtron wtedy strzela)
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

      // Shift + J: na tor (zawsze na hulajnodze) i z powrotem dokładnie tam, gdzie byliśmy.
      function toggleTrack() {
        const stopped = (s) => ({ ...s, ...noTrick(), best: s.best, speed: 0, steer: 0, lean: 0 });
        if (home) {
          const { x, z, heading } = home.scooter;
          scooter = { ...stopped(scooter), x, z, heading };
          ({ player, riding } = home);
          input.yaw = home.yaw;
          walls = cityWalls;
          home = null;
          lifeModel.update(life, player, 0);
        } else {
          if (!riding && reachable(player, fleet) >= 0) current = reachable(player, fleet); // pieszo: najbliższa hulajnoga albo ostatnia
          scooter = fleet[current];
          home = { player, scooter, riding, yaw: input.yaw };
          if (police.units.length) { // koniec pościgu, radiowozy wracają do patrolu
            police.clear();
            life = switchLife(life, 'police', true, player);
          }
          lifeModel.update({ ...life, cars: [], walkers: [] }, player, 0); // na torze nikogo nie ma
          if (!track) { // budujemy dopiero przy pierwszym wejściu
            buildTrack(scene);
            track = trackWalls();
          }
          walls = track;
          riding = true;
          scooter = { ...stopped(scooter), ...START };
          player = { ...createPlayer({ x: START.x, y: 0, z: START.z }), onGround: true };
          input.yaw = START.heading;
        }
        input.pitch = 0;
      }

      function play(dt) {
        if (input.usePressed && scooter.trick !== 'fall') toggleScooter();
        if (!riding) {
          player = stepWalker(player, input, dt, walls);
          studio.tryEnter(player);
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
          gas: keys.forward, brake: keys.back, oneHand: keys.oneHand, ...trickKeys(SCOOTERS[scooter.model], keys),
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

      const street = document.getElementById('street');
      const showStreet = (text) => {
        street.textContent = text;
        street.classList.remove('hidden');
      };
      const districtMap = createDistrictMap({ input, map, getPlayer: () => player, getFleet: () => fleet }); // M: mapa z nazwami ulic
      input.yaw = SPAWN.yaw;
      input.pitch = 0;

      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => { // zastępuje pętlę zwykłej gry
        const dt = Math.min(clock.getDelta(), 0.05);
        if (input.locked && !studio.active) {
          switches.press(input.slotPressed);
          if (input.viewPressed) third = !third;
          if (input.trackPressed && !police.holding) toggleTrack();
          const from = player; // gdzie byliśmy przed tą klatką
          if (!police.holding) play(dt); // w czasie mandatu stoimy
          if (home) input.mapPressed = false; // mapa miasta na torze nic by nie pokazała
          else liveStreet(dt, from);
        }
        fleet[current] = scooter;
        audio.setMuted(!input.locked); // w pauzie i na mapie cisza
        const pressed = rideKeys(scooter, input.keys);
        if (!riding) offTime = Infinity;
        else offTime = pressed.forward ? 0 : offTime + dt;
        const gas = pressed.forward || (pressed.back && scooter.vesc && scooter.speed < 0); // VESC jedzie też tyłem
        voice.set(riding ? scooterSound(scooter.model, { speed: scooter.speed, gas, brake: pressed.back, offTime, scrape: scraping(scooter) }) : null);
        sinceCrash += dt;
        flash.style.opacity = whiteness(sinceCrash);
        districtMap.update(dt);
        if (home) showStreet('🏁 TOR · Shift + J = wyjście');
        input.clearPresses();
        scooterModels.forEach((model, i) => model.update(fleet[i], riding && i === current, clock.elapsedTime, player, third));
        bodyModel.update({ third, riding, player, scooter, bike: scooterModels[current].bike, yaw: input.yaw, running: input.keys.run, dt: input.locked ? dt : 0 });
        trickHud.update(scooter, riding);
        police.draw(player, input.locked);
        const near = riding ? -1 : reachable(player, fleet);
        if (near >= 0) hint.textContent = `F  wsiądź: ${SCOOTERS[fleet[near].model].name} (do ${topSpeed(fleet[near])} km/h)`;
        hint.classList.toggle('hidden', near < 0);
        const eye = riding ? scooterEye(scooter) : { x: player.x, y: player.y + SETTINGS.eyeHeight, z: player.z };
        const feel = speedFeel(riding ? scooter.speed : 0, clock.elapsedTime, scooter.mode);
        camera.fov += (feel.fov - camera.fov) * Math.min(1, dt * 5); // płynnie, bez skoków
        camera.updateProjectionMatrix();
        camera.position.set(eye.x, eye.y + (input.locked ? feel.shake : 0), eye.z);
        const roll = scooter.lean * 0.6 + wobbleAngle(scooter, clock.elapsedTime) * 0.12 + lying(scooter) * 1.1;
        const nod = scooter.tilt * (scooter.tilt > 0 ? 0.35 : 0.95) - scooter.stand * 0.42; // w stoppie i stojąc na siedzeniu patrzymy w dół, na kierownicę
        camera.rotation.set(input.pitch + (riding ? nod : 0), input.yaw, riding ? roll : 0);
        if (third) {
          chase = chaseCamera({ x: player.x, y: riding ? scooter.hop : player.y, z: player.z }, input, riding, walls, chase?.distance, dt);
          camera.position.set(chase.x, chase.y, chase.z);
          camera.rotation.set(chase.pitch, chase.yaw, 0);
        }
        followSun(player);
        ridden ||= riding;
        multiplayer.update({ player, yaw: input.yaw, running: input.keys.run, riding, scooter: ridden ? scooter : null }, { camera: camera.position, third, time: clock.elapsedTime, dt });
        const view = studio.frame(dt, { scene, camera }); // w studiu rysujemy studio zamiast ulicy
        renderer.render(view.scene, view.camera);
      });
    },
  };
}
