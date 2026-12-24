// Jedna klatka jazdy na hulajnodze: triki, silnik, skoki z górek, rampy i lot. Zwraca { start, scooter, hit }: start = hulajnoga przed ruchem, hit = uderzyliśmy w ścianę.
import { stepScooter } from './scooter.js';
import { rideKeys, stepTricks } from './scooterTricks.js';
import { trickKeys } from './ecrossTricks.js';
import { hitWall } from './scooterCrash.js';
import { SCOOTERS } from './scooterTypes.js';
import { rampSpeed } from './ramp.js';
import { airKeys, stepAir } from './airTricks.js';
import { gripAt } from './pumptrack.js';
import { followHills } from './hillJump.js';

export function stepRide(rolling, { input, armed, powers, walls }, dt) {
  const { keys } = input;
  const start = stepTricks(rolling, {
    wheelie: input.wheeliePressed, lower: input.attackHeld && !armed, raise: input.rightHeld, stoppie: keys.run && keys.forward,
    gas: keys.forward, brake: keys.back, oneHand: keys.oneHand, ...trickKeys(SCOOTERS[rolling.model], keys), ...airKeys(keys),
  }, dt);
  let scooter = followHills(start, stepScooter(start, rideKeys(start, keys), dt, powers.walls(start, walls), gripAt(start)), dt);
  scooter = powers.ride(start, stepAir(rampSpeed(scooter, keys, dt), airKeys(keys), dt), keys, dt, walls);
  return { start, scooter, hit: scooter.hop < 1.5 && hitWall(start, scooter) }; // wysoko w powietrzu nie ma wywrotki
}
