// Postacie i auta z intra: brat, czarny motor, radiowozy, policja i SWAT po wypadku, but antyterrorysty.
// Wszystko trzymamy w jednym miejscu, żeby po intrze łatwo to usunąć ze świata.
import * as THREE from 'three';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { createBikeModel } from './bikeModel.js';
import { createPoliceCarModel, updatePoliceCarModel } from './policeCarModel.js';
import { createTracerPool, updateTracerPool } from './tracer.js';
import { plainMaterial } from './builders.js';
import { BODY_CENTER } from './prologue.js';

// Stan postaci w takim kształcie jak przechodzień (npc.js), żeby działały te same animacje.
export function actor(x, z, heading = 0) {
  return { x, z, heading, mode: 'walk', moving: false, aiming: false, cooldown: 0, hurt: 0, step: 0 };
}

// But antyterrorysty: leci prosto w twarz gracza.
function buildBoot(scene) {
  const black = plainMaterial(0x111111);
  const boot = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.34), black);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.15), plainMaterial(0x1c1f24));
  leg.position.set(0, 0.3, 0.08);
  boot.add(sole, leg);
  boot.visible = false;
  scene.add(boot);
  return boot;
}

// sounds = dźwięki gry (strzały brata, policji i nasze).
export function createActors(scene, rng = Math.random, sounds = null) {
  const things = [];
  const keep = (object) => {
    things.push(object);
    return object;
  };
  const brother = { state: actor(0, 0), model: createNpcModel(scene, 'brother', rng, true), pose: null };
  keep(brother.model.group);
  const bike = keep(createBikeModel(scene, 0x141414)); // czarny motor brata
  const tracers = createTracerPool(scene, 10);
  for (const tracer of tracers.tracers) keep(tracer.line);
  return { scene, rng, sounds, things, keep, brother, bike, tracers, boot: keep(buildBoot(scene)), cars: [], people: [] };
}

// Radiowóz (albo czarna furgonetka SWAT). state = { x, z, heading, roll, ... }.
export function addCar(actors, state, swat = false) {
  const car = { state: { roll: 0, ...state }, model: createPoliceCarModel(actors.scene, swat) };
  actors.keep(car.model.group);
  actors.cars.push(car);
  return car;
}

export function removeCars(actors) {
  for (const car of actors.cars) actors.scene.remove(car.model.group);
  actors.cars = [];
}

// Policjant albo antyterrorysta z pistoletem, który w nas celuje.
export function addPerson(actors, kind, x, z, heading) {
  const person = { state: { ...actor(x, z, heading), aiming: true }, model: createNpcModel(actors.scene, kind, actors.rng, true) };
  actors.keep(person.model.group);
  actors.people.push(person);
  return person;
}

// Ustawia postać przechyloną do przodu o tilt, tak żeby środek ciała był w punkcie center.
export function placeTilted(group, center, heading, tilt) {
  group.rotation.set(tilt, heading, 0);
  const lean = BODY_CENTER * Math.sin(tilt);
  group.position.set(
    center.x - lean * Math.sin(heading),
    center.y - BODY_CENTER * Math.cos(tilt),
    center.z - lean * Math.cos(heading),
  );
}

// Motor: pozycja, kierunek i przewrócenie na bok (lying 0..1).
export function placeBike(actors, x, z, heading, lying = 0) {
  actors.bike.position.set(x, 0.15 * lying, z);
  actors.bike.rotation.set(0, heading, (Math.PI / 2) * lying);
}

// Co klatkę: animacje postaci, koguty radiowozów, smugi strzałów.
export function drawActors(actors, dt, time) {
  const { brother } = actors;
  if (brother.pose) {
    updateNpcModel(brother.model, { ...brother.state, mode: 'down' }, 0); // bez ruchu
    placeTilted(brother.model.group, brother.pose.center, brother.state.heading, brother.pose.tilt);
  } else {
    updateNpcModel(brother.model, brother.state, dt);
  }
  for (const person of actors.people) updateNpcModel(person.model, person.state, dt);
  for (const car of actors.cars) {
    updatePoliceCarModel(car.model, car.state, time);
    car.model.group.visible = car.state.visible !== false;
    car.model.group.rotation.z = car.state.roll;
  }
  updateTracerPool(actors.tracers, dt);
}

export function removeActors(actors) {
  for (const object of actors.things) actors.scene.remove(object);
}
