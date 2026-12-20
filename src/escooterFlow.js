// Tryb Escooter Life: osobna mapa (Rybnik, Maroko-Nowiny, Smolna i Śródmieście), chodzenie i jazda hulajnogą. Jeżdżą auta i chodzą ludzie, a policja goni za szybką jazdę.
import * as THREE from 'three';
import { fitToWindow } from './screen.js';
import { createPlayer, SETTINGS } from './player.js';
import { SPAWN, slide } from './marokoMap.js';
import { buildMaroko } from './marokoModel.js';
import { createDistrictMap } from './marokoMapScreen.js';
import { createLife, pushAlong, stepLife } from './marokoLife.js';
import { addPatrols } from './marokoPolice.js';
import { createPoliceFlow } from './marokoPoliceFlow.js';
import { createLifeModel } from './marokoLifeModel.js';
import { createSwitches, switchLife } from './marokoSwitches.js';
import { SCOOTER, topSpeed, stepScooter, stepOff, switchMode } from './scooter.js';
import { noTrick, rideKeys, stepTricks } from './scooterTricks.js';
import { trickKeys } from './ecrossTricks.js';
import { crashed, hitCar, hitWall, whiteness } from './scooterCrash.js';
import { createTrickHud } from './trickHud.js';
import { createFleet, reachable } from './scooterFleet.js';
import { SCOOTERS } from './scooterTypes.js';
import { createRideVoice } from './rideVoice.js';
import { createScooterModel } from './scooterModel.js';
import { createBodyModel } from './riderModel.js';
import { dressHands } from './riderHands.js';
import { loadOutfit, saveOutfit } from './outfit.js';
import { createRideCamera } from './escooterCamera.js';
import { createTrainFlow } from './trainFlow.js';
import { createStudio } from './studioFlow.js';
import { createMultiplayer } from './multiplayer.js';
import { createBotsFlow } from './botsFlow.js';
import { createHall } from './hall18Flow.js';
import { createArenas } from './arenaFlow.js';
import { createPowersFlow } from './powersFlow.js';
import { createGunFlow } from './gunFlow.js';
import { createTruck } from './truckFlow.js';
import { RAMP_START, rampDone, rampSpeed } from './ramp.js';
import { airKeys, stepAir } from './airTricks.js';
import { loadDistrict } from './marokoLoad.js';
import { createCityWalls } from './rybnikCity.js';
import { gripAt } from './pumptrack.js';
import { followHills } from './hillJump.js';

export function createEscooterLife({ renderer, input, audio, getCommands }) {
  let map = null;

  return {
    // Wczytuje plik mapy (razem z resztą gry). Gdy się nie uda, zwykła gra i tak działa.
    async load() { map = await loadDistrict(); },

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
      const cityWalls = createCityWalls(map);
      let walls = cityWalls; // na torze i rampie: bariery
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
      const bots = createBotsFlow(scene); // Shift + B
      let ridden = false; // czy już na czymś jechaliśmy (wtedy inni widzą też naszą hulajnogę)
      let third = false; // V: widok z trzeciej osoby
      const aim = createRideCamera(camera);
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
        onExit: stepOut,
      });
      const hall = createHall({ // klatka Orzepowicka 18A: mapa i teleport
        scene, input, map, walls: cityWalls, getPlayer: () => player, getFleet: () => fleet, onExit: stepOut,
        onTravel: travel,
      });
      function travel(model, spot) { // od razu na tym pojeździe w innym miejscu
        game.current = fleet.findIndex((s) => s.model === model);
        putAt(spot);
        input.pitch = 0;
        endChase();
      }
      function stepOut({ x, z, yaw }) { // wychodzimy z drzwi na ulicę
        player = { ...createPlayer({ x, y: 0, z }), onGround: true };
        input.yaw = yaw;
        input.pitch = 0;
      }
      let life = addPatrols(createLife(map, player), player); // auta, przechodnie i radiowozy
      const train = createTrainFlow({ scene, input, commands: getCommands(), getPlayer: () => player }); // klawisz `: spawntrain
      const police = createPoliceFlow(scene, { walls: cityWalls, audio });
      const lifeModel = createLifeModel(scene);
      const switches = createSwitches((id, on) => { // przyciski na górze: policja, przechodnie, auta
        if (id === 'police') police.clear();
        life = switchLife(life, id, on, arenas.home?.player ?? player);
        if (!arenas.home) lifeModel.update(life, player, 0); // od razu widać, też w pauzie
      });
      const voice = createRideVoice(audio); // silnik i hamulce hulajnogi, na której jedziemy
      const hint = document.getElementById('hint');
      const trickHud = createTrickHud();
      const flash = document.getElementById('flash');
      let sinceCrash = Infinity; // sekundy od zderzenia (biały ekran)

      function crash() {
        if (powers.state.shield) return;
        scooter = crashed(scooter);
        sinceCrash = 0;
      }

      // Ctrl + W zamyka kartę w przeglądarce. Gra nie może tego zablokować, ale przeglądarka najpierw zapyta.
      window.addEventListener('beforeunload', (e) => {
        if (riding && input.keys.wheelie) e.preventDefault();
      });

      // F: wsiadanie na hulajnogę i zsiadanie.
      function toggleScooter() {
        const climbed = riding ? null : train.climb(player); // przy pociągu F = na dach
        if (climbed) player = climbed;
        else if (riding) {
          player = { ...createPlayer({ y: 0, ...stepOff(scooter, walls) }), onGround: true };
          scooter = stopped(scooter);
          riding = false;
        } else if (reachable(player, fleet) >= 0) {
          current = reachable(player, fleet);
          scooter = fleet[current];
          riding = true;
          input.yaw = scooter.heading; // patrzymy do przodu
          input.pitch = 0;
        }
      }

      function endChase() { // koniec pościgu, radiowozy wracają do patrolu
        if (!police.units.length) return;
        police.clear();
        life = switchLife(life, 'police', true, player);
      }

      const stopped = (s) => ({ ...s, ...noTrick(), best: s.best, speed: 0, steer: 0, lean: 0 });
      function putAt(spot) { // stawia nas na hulajnodze na starcie toru albo rampy, albo po teleporcie
        riding = true;
        scooter = { ...stopped(scooter), ...spot };
        player = { ...createPlayer({ x: spot.x, y: 0, z: spot.z }), onGround: true };
        input.yaw = spot.heading;
      }

      const game = { // to wszystko mogą zmieniać: tor i rampa, panel świata i broń
        map, cityWalls, bots, stopped, crash, endChase,
        get player() { return player; }, set player(next) { player = next; },
        get scooter() { return scooter; }, set scooter(next) { fleet[current] = scooter = next; },
        get life() { return life; }, set life(next) { life = next; },
        get riding() { return riding; }, set riding(next) { riding = next; },
        get walls() { return walls; }, set walls(next) { walls = next; },
        set current(i) { current = i; scooter = fleet[i]; },
        get units() { return police.units; },
        get away() { return Boolean(arenas.home); }, // na torze albo na rampie
        say: police.say, callTrain: train.spawn, goTo: putAt, goOut: stepOut, ride: travel,
        toggleArena: (name) => arenas.toggle(name),
      };
      const arenas = createArenas({ scene, input, fleet, cityWalls, lifeModel, game }); // Shift + J i Shift + K
      const powers = createPowersFlow({ scene, camera, canvas: renderer.domElement, input, audio, online, game });
      const guns = createGunFlow({ scene, camera, audio, online, powers, game });
      const truck = createTruck({ input, audio, powers, guns, game }); // tajna ciężarówka przy pumptracku

      function play(dt) {
        if (powers.god.up) {
          player = powers.walk(player, dt, walls);
          return;
        }
        const flying = riding && powers.state.fly && scooter.hop > 1; // wysoko w powietrzu nie da się zsiąść
        if (!riding && truck.tryEnter(player)) return;
        if (input.usePressed && scooter.trick !== 'fall' && !flying) toggleScooter();
        if (!riding) {
          const carried = train.walk(player, dt);
          player = carried ?? powers.walk(player, dt, walls);
          if (carried) return;
          studio.tryEnter(player);
          hall.tryEnter(player);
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
          wheelie: input.wheeliePressed, lower: input.attackHeld && !guns.held, raise: input.rightHeld, stoppie: keys.run && keys.forward,
          gas: keys.forward, brake: keys.back, oneHand: keys.oneHand, ...trickKeys(SCOOTERS[scooter.model], keys), ...airKeys(keys),
        }, dt);
        const rolling = scooter;
        scooter = followHills(rolling, stepScooter(scooter, rideKeys(scooter, keys), dt, powers.walls(scooter, walls), gripAt(scooter)), dt);
        scooter = powers.ride(rolling, stepAir(rampSpeed(scooter, keys, dt), airKeys(keys), dt), keys, dt, walls);
        if (scooter.hop < 1.5 && hitWall(rolling, scooter)) crash(); // wysoko w powietrzu nie ma wywrotki
        if (rampDone(scooter)) return putAt(RAMP_START); // koniec rampy: od razu z powrotem na górę
        input.yaw += scooter.heading - before; // głowa skręca razem z hulajnogą
        player = { ...player, x: scooter.x, y: 0, z: scooter.z };
      }

      // Auta i ludzie ruszają się, a gracz nie może przez nich przejść.
      function liveStreet(dt, from) {
        if (powers.state.freeze) return lifeModel.update(life, player, 0, powers.fun());
        const patrol = police.update(life, player, scooter, riding, dt, guns.offence);
        if (patrol.caught) scooter = stopped(scooter);
        const big = [...police.units, ...train.bodies]; // radiowozy w pościgu i wagony
        bots.step(player, { ...patrol.life, cars: [...patrol.life.cars, ...big] }, dt);
        const { riders } = bots;
        life = stepLife(patrol.life, player, dt, [...big, ...riders]);
        const bump = player.train || powers.god.up || (riding && scooter.hop > 3) ? {} : pushAlong({ cars: [...life.cars, ...big], walkers: [...life.walkers, ...riders] }, from, player, riding ? SCOOTER.radius : SETTINGS.radius);
        if (bump.dx || bump.dz) player = { ...player, ...slide(player, bump.dx, bump.dz, walls) };
        if (riding) {
          if (bump.car && !bump.car.down && hitCar(scooter, bump.car, from)) crash();
          scooter = { ...scooter, x: player.x, z: player.z, speed: bump.car ? Math.min(scooter.speed, 2) : scooter.speed };
        }
        lifeModel.update(life, player, dt, powers.fun());
      }

      const street = document.getElementById('street');
      const districtMap = createDistrictMap({ input, map, getPlayer: () => player, getFleet: () => fleet }); // M: mapa z nazwami ulic
      input.yaw = SPAWN.yaw;
      input.pitch = 0;

      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => { // zastępuje pętlę zwykłej gry
        const dt = Math.min(clock.getDelta() * powers.tempo, 0.05);
        truck.step(dt);
        const playing = input.locked && !studio.active && !hall.active && !truck.active;
        if (playing) {
          switches.press(input.slotPressed);
          if (input.viewPressed) third = !third;
          if (input.botsPressed) bots.toggle();
          if (input.trackPressed && !police.holding && !powers.god.up) arenas.toggle('track');
          if (input.rampPressed && !police.holding && !powers.god.up) arenas.toggle('ramp');
          const from = player; // gdzie byliśmy przed tą klatką
          if (!police.holding) { // w czasie mandatu stoimy
            train.step(dt);
            play(dt);
          }
          if (arenas.home) input.mapPressed = false; // mapa miasta na torze nic by nie pokazała
          else liveStreet(dt, from);
          guns.step(input, dt, third);
          powers.step(dt);
        }
        fleet[current] = scooter;
        audio.setMuted(!input.locked); // w pauzie i na mapie cisza
        voice.update(scooter, riding, input.keys, dt);
        sinceCrash += dt;
        flash.style.opacity = Math.max(whiteness(sinceCrash), powers.glare);
        districtMap.update(dt);
        if (arenas.home) {
          street.textContent = arenas.label;
          street.classList.remove('hidden');
        }
        input.clearPresses();
        scooterModels.forEach((model, i) => model.update(fleet[i], riding && i === current, clock.elapsedTime, player, third));
        bodyModel.update({ third, riding, player, scooter, bike: scooterModels[current].bike, yaw: input.yaw, running: input.keys.run, dt: input.locked ? dt : 0 });
        trickHud.update(scooter, riding);
        police.draw(player, input.locked);
        const near = riding || powers.god.up ? -1 : reachable(player, fleet);
        const board = powers.god.hint() ?? (riding ? powers.hint(scooter) : truck.hint(player) ?? train.hint(player));
        if (board) hint.textContent = board;
        else if (near >= 0) hint.textContent = `F  wsiądź: ${SCOOTERS[fleet[near].model].name} (do ${topSpeed(fleet[near])} km/h)`;
        hint.classList.toggle('hidden', near < 0 && !board);
        aim({ player, scooter, riding, third, input, walls, time: clock.elapsedTime, dt });
        guns.draw(dt, third);
        powers.frame(dt, playing, riding ? { group: scooterModels[current].bike.group, ecross: SCOOTERS[scooter.model].ecross } : null, input.keys.jump);
        followSun(player);
        ridden ||= riding;
        multiplayer.update({ player, yaw: input.yaw, running: input.keys.run, riding, scooter: ridden ? scooter : null }, { camera: camera.position, third, time: clock.elapsedTime, dt });
        bots.draw(!arenas.home, player, camera.position, clock.elapsedTime, input.locked ? dt : 0);
        const view = truck.frame(dt, hall.frame(dt, studio.frame(dt, { scene, camera }))); // w studiu, w klatce i w ciężarówce rysujemy środek zamiast ulicy
        renderer.render(view.scene, view.camera);
      });
    },
  };
}
