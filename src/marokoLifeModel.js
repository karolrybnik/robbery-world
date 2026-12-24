// Ruch na osiedlu. Szczegółowe auta mają osobne nadwozia i koła.
import { terrainAt,roadSlope } from './terrain.js';
import { groundAt } from './pumptrack.js';
import { kenneyCar } from './vehicleModel.js';
import { createCarGroup } from './carModel.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { toss } from './knock.js';
import { setBurnt } from './burnt.js';
import { createFallen } from './fallen.js';
import { BUS_ID, CARS, WALKERS } from './marokoLife.js';
import { BUS, LINES } from './buses.js';
import { CYCLISTS } from './cyclists.js';
import { WAITERS } from './waiters.js';
import { streetBike } from './streetBike.js';
import { createDogs } from './streetDogs.js';
import { streetBus } from './streetBus.js';
import { districtProfile } from './districtGraphics.js';
import { paintTraffic } from './districtCars.js';
import { streetCar } from './streetCars.js';
import { streetCyclist, streetPerson } from './streetPeople.js';
import { headlightsOn } from './nightLights.js';

const MODELS = ['sedan', 'hatchback-sports', 'suv', 'sedan-sports', 'van', 'sedan', 'suv-luxury', 'hatchback-sports', 'taxi', 'truck'];
const TINTS = [null, '#b9d4ff', '#ffd0c4', '#d0d0d0', '#cdeccb']; // lekko inne kolory, żeby auta się nie powtarzały
const PEDAL = 4.6; // metry na jeden obrót korby
const SEE_WALKERS = 120; // dalej i tak prawie ich nie widać
const NO_FUN = { dance: false, size: 1, carSize: 1, people: null, cars: null, bounce: false, time: 0, wrecks: null, walls: null };

// Auto, jego koła i reflektor. spin = obrót koła na metr drogi: modele z Blendera mają przód w stronę -Z, a Kenneya +Z, więc kręcą się w przeciwne strony.
function carParts(scene, group, spin) {
  const wheels = [];
  group.traverse((part) => { if (part.name.startsWith('wheel')) wheels.push(part); });
  scene.add(group);
  return { group, wheels, spin, beam: group.getObjectByName('reflektor'), openDoors: group.userData.openDoors };
}

function createCyclist(scene, i) {
  const person = streetCyclist(i);
  if (!person) return null;
  const model = createNpcModel(scene, 'calm', Math.random, false, person);
  model.bike = streetBike(person.saddle, i);
  model.group.add(model.bike.group);
  return model;
}

// Rowerzysta: nogi kręcą się razem z korbą, a po wywrotce leży na boku razem z rowerem.
function pose(model, rider) {
  const { bike: action } = model.actions;
  const phase = (rider.pedal / PEDAL) % 1;
  action.timeScale = 0;
  action.time = phase * action.getClip().duration;
  model.bike.turn(phase, rider.step);
  if (!rider.down) return;
  model.group.rotation.set(0, rider.heading, Math.PI * 0.46);
  model.group.position.y = 0.2;
}

export function createLifeModel(scene) {
  const cars = Array.from({ length: CARS.count }, (_, i) => { // radiowozy rysuje marokoPoliceFlow.js
    const type = MODELS[i % MODELS.length];
    const real = districtProfile()?.detail;
    const detailed = streetCar(type, i);
    const group = detailed ??
      kenneyCar(type, { tint: real ? null : TINTS[i % TINTS.length] }) ?? createCarGroup({ color: 0x3b82f6 }).group;
    if(real && !detailed) paintTraffic(group,i,type==='taxi');
    return carParts(scene, group, detailed ? -1 / group.userData.radius : 1 / 0.35);
  });
  const buses = Array.from({ length: BUS.count }, (_, i) => streetBus(LINES[i % LINES.length])).filter(Boolean)
    .map((group) => carParts(scene, group, -1 / group.userData.radius));
  const walkers = Array.from({ length: WALKERS.count }, (_, i) => createNpcModel(scene, 'calm', Math.random, false, streetPerson(i) ?? undefined));
  // Czekający na przystankach i na ławkach: kolejni ludzie z tej samej listy.
  const waiters = districtProfile()?.detail
    ? Array.from({ length: WAITERS.count }, (_, i) => streetPerson(WALKERS.count + i)).filter(Boolean).map((person) => createNpcModel(scene, 'calm', Math.random, false, person)) : [];
  const cyclists = districtProfile()?.detail ? Array.from({ length: CYCLISTS.count }, (_, i) => createCyclist(scene, i)).filter(Boolean) : [];

  const dogs = createDogs(scene);
  const fallen = createFallen(scene);

  return {
    // fun = zabawy z panelu świata (powersFlow.js): taniec, rozmiary i skaczące auta. people, cars = zamienieni w obrazki (godModel.js), wtedy modeli nie widać.
    update(now, player, dt, fun = NO_FUN) {
      for (const { group } of [...cars, ...buses, ...walkers, ...waiters, ...cyclists]) group.visible = false; // wyłączonych aut i ludzi nie widać
      dogs.hide();
      now.cars.filter((car) => !car.police).forEach((car, i) => {
        const model = car.bus ? buses[car.id - BUS_ID] : cars[i];
        if (!model) return;
        const { group, wheels, spin, beam, openDoors } = model;
        openDoors?.(car.doors);
        if (beam) beam.visible = headlightsOn() && !car.down;
        group.visible = !fun.cars;
        group.scale.setScalar(fun.carSize);
        const { y, roll, pitch = 0 } = fun.wrecks?.poseOf(car) ?? toss(car); // wrak albo wyrzucone w górę
        setBurnt(group, Boolean(car.wreck));
        const jump = fun.bounce && !car.down ? Math.abs(Math.sin(fun.time * 5 + i)) * 1.1 : 0;
        const slope=roadSlope(car);
        group.position.set(car.x, terrainAt(car.x,car.z)+y+jump, car.z);
        group.rotation.set(slope.pitch+pitch,car.heading,roll+slope.roll,'YXZ');
        for (const wheel of wheels) wheel.rotation.x += car.speed * dt * spin;
      });
      now.walkers.forEach((walker, i) => {
        const model = walker.bike ? cyclists[walker.id - CYCLISTS.first] : walker.place ? waiters[walker.id - WAITERS.first] : walkers[walker.id];
        if (!model) return;
        const { group } = model;
        group.visible = !fun.people && Math.hypot(walker.x - player.x, walker.z - player.z) < SEE_WALKERS;
        const walks = !walker.place && !walker.bike;
        if (fallen.holds(model, walker) && group.visible) {
          fallen.step(model, dt);
          if (walks) dogs.walk(walker, model, dt);
          return;
        }
        if (!group.visible) return;
        if (walker.pose === 'talk') model.phase = 0.02 + (walker.spot % 2) * 0.5; // jeden mówi, gdy drugi słucha
        if (model.phone) model.phone.visible = !walker.moving && !walker.down && /phone/i.test(walker.pose);
        const fresh = walker.fall && !model.fell; // właśnie trafiony: jeszcze stoi
        updateNpcModel(model, { ...walker, mode: walker.down && !fresh ? 'down' : 'walk', hurt: 0, cooldown: 0 }, dt);
        if (model.bike) pose(model, fresh ? { ...walker, down: 0 } : walker);
        group.position.y+=groundAt(walker.x,walker.z)+(walker.lift ?? 0); // na peronie wyżej
        group.scale.setScalar(fun.size);
        if (fresh && fallen.drop(model, walker, fun.walls)) return;
        const { y, roll } = toss(walker); // wyrzucony mocną bombą
        if (y) {
          group.position.y += y;
          group.rotation.z += roll;
        }
        if (walks) dogs.walk(walker, model, dt);
        if (!fun.dance || walker.down) return;
        group.position.y += Math.abs(Math.sin(fun.time * 7 + i)) * 0.35;
        group.rotation.y += Math.sin(fun.time * 3.5 + i) * 1.6;
      });
    },
  };
}
