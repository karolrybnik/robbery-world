import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOTEL, HOTEL_STOPS, HOTEL_SPOT, ROOF_Y, PENTHOUSE, hotelParts } from '../src/hotel.js';
import { startElevator, stepElevator, elevatorStopNear, ELEVATOR_STOPS } from '../src/tower.js';
import { HEISTS, heistNear } from '../src/heist.js';
import { toSolid } from '../src/rooms.js';
import { walk } from './walk.js';

const GROUND = { minX: 300, maxX: 600, minY: -1, maxY: 0, minZ: -150, maxZ: 150 };
const parts = hotelParts();
const solids = [GROUND, ...[...parts.lobby, parts.middle, ...parts.parapet, parts.shaft, ...parts.penthouse].map(toSolid)];
const standAt = (spot) => ({ x: spot.x, y: spot.y ?? 0, z: spot.z, vy: 0, onGround: true });
const STREET = { x: HOTEL.x, z: HOTEL.z + HOTEL.facing * (HOTEL.d / 2 + 4) };

test('z ulicy wchodzimy do holu hotelu i dochodzimy do windy', () => {
  const p = walk(standAt(STREET), [HOTEL_STOPS.hotelLobby], solids);
  assert.equal(elevatorStopNear(p, HOTEL_STOPS), 'hotelLobby');
  assert.equal(elevatorStopNear(p), null, 'to nie jest winda wieżowca');
});

test('winda hotelu wwozi na dach i zwozi na parter', () => {
  let ride = startElevator(standAt(HOTEL_STOPS.hotelLobby), HOTEL_STOPS);
  assert.equal(ride.to, 'hotelRoof');
  let arrived = null;
  for (let t = 0; t < 30 && ride; t += 1 / 60) {
    const step = stepElevator(ride, 1 / 60);
    arrived = step.arrived ?? arrived;
    ride = step.ride;
  }
  assert.equal(arrived, HOTEL_STOPS.hotelRoof);
  assert.equal(arrived.y, ROOF_Y);
  assert.ok(arrived.arrive.length > 0, 'napis po przyjeździe');
  assert.equal(startElevator(standAt(HOTEL_STOPS.hotelRoof), HOTEL_STOPS).to, 'hotelLobby');
  assert.equal(startElevator(standAt(ELEVATOR_STOPS.lobby)).to, 'kantor', 'winda wieżowca działa jak dawniej');
});

test('na dachu dochodzimy do sejfu w apartamencie i tam jest napad', () => {
  const door = { x: PENTHOUSE.x, z: PENTHOUSE.z + PENTHOUSE.facing * (PENTHOUSE.d / 2 + 1.5) };
  const corner = { x: HOTEL_STOPS.hotelRoof.x, z: door.z };
  const p = walk(standAt(HOTEL_STOPS.hotelRoof), [corner, door, HOTEL_SPOT], solids);
  assert.ok(Math.abs(p.y - ROOF_Y) < 0.01, 'dalej na dachu');
  assert.ok(Math.hypot(p.x - HOTEL_SPOT.x, p.z - HOTEL_SPOT.z) < 0.5, 'doszliśmy do sejfu');
  assert.equal(heistNear(p), HEISTS.find((h) => h.id === 'hotel'));
  assert.equal(heistNear({ ...p, y: 0 }), null, 'z parteru nie');
});

test('z dachu nie da się spaść: murek zatrzymuje', () => {
  const edge = { x: HOTEL.x - HOTEL.w / 2 - 5, z: HOTEL_STOPS.hotelRoof.z };
  const p = walk(standAt(HOTEL_STOPS.hotelRoof), [edge], solids);
  assert.ok(Math.abs(p.y - ROOF_Y) < 0.01);
  assert.ok(p.x > HOTEL.x - HOTEL.w / 2);
});
