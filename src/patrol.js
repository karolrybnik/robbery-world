// Patrol: wszystkie radiowozy razem z ich wyglądem w świecie 3D.
import { createPoliceCar, updatePoliceCar, startHeading, deploySpots, pickSpawn } from './policeCar.js';
import { createPoliceCarModel, updatePoliceCarModel } from './policeCarModel.js';
import { policeCarCount, isSwatLevel } from './wanted.js';

export function createPatrol(scene) {
  return { scene, cars: [] };
}

// Dopasowuje liczbę radiowozów do gwiazdek.
export function syncPatrol(patrol, wantedLevel, player) {
  const want = policeCarCount(wantedLevel);
  while (patrol.cars.length > want) patrol.scene.remove(patrol.cars.pop().model.group);
  while (patrol.cars.length < want) {
    const at = pickSpawn(patrol.cars.map((c) => c.state), player);
    const car = createPoliceCar(at, startHeading(at, player)); // przodem wzdłuż trasy
    const swat = isSwatLevel(wantedLevel); // przy 4 gwiazdkach dojeżdżają furgonetki SWAT
    patrol.cars.push({ state: car, swat, model: createPoliceCarModel(patrol.scene, swat) });
  }
}

// Jazda wszystkich radiowozów. onBike = czy gracz jedzie motorem.
// Zwraca { damage: ile zdrowia zabrały graczowi, deploys: [{ spots: gdzie stają wysiadający, kind: 'police' albo 'swat' }] }.
export function updatePatrol(patrol, player, dt, solids, onBike = false) {
  let damage = 0;
  const deploys = [];
  for (const car of patrol.cars) {
    const result = updatePoliceCar(car.state, player, dt, solids, onBike);
    car.state = result.car;
    damage += result.damage;
    if (result.deploy) deploys.push({ spots: deploySpots(car.state), kind: car.swat ? 'swat' : 'police' });
  }
  return { damage, deploys };
}

export function drawPatrol(patrol, time) {
  for (const car of patrol.cars) updatePoliceCarModel(car.model, car.state, time);
}

// Odległość do najbliższego radiowozu (Infinity, gdy żadnego nie ma).
export function nearestCar(patrol, player) {
  return patrol.cars.reduce(
    (best, c) => Math.min(best, Math.hypot(c.state.x - player.x, c.state.z - player.z)),
    Infinity,
  );
}
