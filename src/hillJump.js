// Skoki z górek pumptracku i ramp skateparku: rozpędzona hulajnoga odrywa się od szczytu i leci. Same liczby, bez grafiki.
import { HOP } from './ecrossTricks.js';
import { AIR, turnPoint } from './airTricks.js';
import { terrainAt, hasTerrain } from './terrain.js';
import { groundAt, slopeAt } from './pumptrack.js';
import { depthAt } from './lake.js';
import { RAMP, onRamp, rollingIn } from './ramp.js';
import { PARK, onSkatepark } from './skatepark.js';

export const MAX_LAUNCH = 5.5; // m/s w górę: mocniej górka nie wyrzuci (inaczej 80 km/h = lot nad domami). Wielka rampa i skatepark mają swoje granice
const strongest = (x, z) => (onRamp(x, z) ? RAMP.launch : onSkatepark(x, z) ? PARK.launch : MAX_LAUNCH);

// Zwykła ulica, trawa albo dno pod wodą: nie ma tu żadnej górki do skakania.
const plain = ({ x, z }) => groundAt(x, z) === terrainAt(x, z) || depthAt(x, z) > 0;

// Po każdym kroku jazdy. before = hulajnoga sprzed kroku. hop = wysokość nad ziemią, climb = jak szybko jedzie w górę (m/s).
export function followHills(before, after, dt) {
  if (dt <= 0) return after;
  const rise = groundAt(after.x, after.z) - groundAt(before.x, before.z);
  const rolling = { ...after, hop: 0, hopSpeed: 0, jump: false, climb: rise / dt };
  if (after.trick === 'fall' || (after.hop === 0 && rollingIn(after.x, after.z))) return rolling;
  if (after.hop > 0 && !after.jump) { // bunny hop: opada sam (ecrossTricks.js), tylko ziemia pod nim się zmienia
    const hop = after.hop - rise;
    return hop > 0 ? { ...after, hop, climb: after.hopSpeed } : rolling;
  }
  // Na ulicach zmiana nachylenia na granicy komórek NMT nie jest wybiciem z rampy.
  if(hasTerrain() && !after.jump && !after.hop &&
     plain(before) && plain(after))return rolling;
  const most = strongest(before.x, before.z);
  const hopSpeed = (after.jump ? after.hopSpeed : Math.min(after.climb, most)) - HOP.gravity * dt;
  const hop = after.hop + hopSpeed * dt - rise;
  return hop > 1e-6 ? { ...after, hop, hopSpeed, jump: true, climb: hopSpeed } : rolling;
}

// Pochylenie przodu: na ziemi jak górka, w locie zależy od tego, czy lecimy w górę, czy w dół.
export function noseAngle({ hop, hopSpeed }, pitch) {
  const air = Math.max(-0.4, Math.min(0.4, hopSpeed * 0.06));
  return pitch ? pitch + (air - pitch) * Math.min(1, hop / 0.6) : air;
}

// Oczy kierowcy: eye z scooterEye (płaska ziemia) przesunięte razem z hulajnogą, która stoi na górce.
export function eyeOnHill(eye, scooter) {
  const slope = slopeAt(scooter);
  const pitch = slope.pitch * Math.max(0, 1 - scooter.hop / 0.6);
  const [sin, cos] = [Math.sin(scooter.heading), Math.cos(scooter.heading)];
  const [back, side] = [Math.sin(pitch) * eye.y, -Math.sin(slope.roll) * eye.y];
  const spot = {
    x: eye.x + sin * back + cos * side,
    y: slope.y + eye.y * Math.cos(pitch) * Math.cos(slope.roll),
    z: eye.z + cos * back - sin * side,
  };
  const center = { x: scooter.x, y: slope.y + scooter.hop + AIR.pivot, z: scooter.z };
  return { ...turnPoint(spot, center, scooter), pitch, roll: slope.roll };
}
