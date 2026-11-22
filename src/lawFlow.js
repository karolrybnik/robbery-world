// Jedna klatka policji i przechodniów: ruch, strzały policji, radiowozy i wysiadający policjanci.
// Zwraca { damage: ile zdrowia nam zabrali, nearest: jak daleko jest najbliższa policja }.
import { updateCrowd, nearestPolice, addArmedPolice } from './crowd.js';
import { updatePatrol, nearestCar } from './patrol.js';
import { showPooled } from './tracer.js';

// inVehicle = jedziemy motorem albo autem (radiowozy wtedy taranują zamiast wypuszczać policjantów).
export function updateLaw({ crowd, patrol, player, dt, solids, wantedLevel, inVehicle, tracers, sounds, hud }) {
  const people = updateCrowd(crowd, player, dt, solids, wantedLevel > 0);
  const cars = updatePatrol(patrol, player, dt, solids, inVehicle);
  for (const shot of people.shots) {
    showPooled(tracers, shot.from, shot.to);
    sounds.shotAt(shot.from, player);
  }
  const officers = cars.deploys.reduce((sum, d) => sum + addArmedPolice(crowd, d.spots, solids, d.kind), 0);
  if (officers > 0) hud.message('Policja wysiada z radiowozu!', 2);
  return { damage: people.damage + cars.damage, nearest: Math.min(nearestPolice(crowd, player), nearestCar(patrol, player)) };
}
