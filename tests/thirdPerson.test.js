import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHASE, chaseCamera } from '../src/chaseCamera.js';
import { createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { BODY, bendJoint, bodyPoints, ridePose, walkPose } from '../src/riderPose.js';
import { createScooter } from '../src/scooter.js';
import { SCOOTERS } from '../src/scooterTypes.js';

const EMPTY = new Map();
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} zamiast ${b}`);

test('kamera stoi za plecami gracza i dalej od niego na hulajnodze', () => {
  const from = { x: 10, y: 0, z: 20 };
  const walk = chaseCamera(from, { yaw: 0, pitch: 0 }, false, EMPTY);
  assert.ok(walk.z > 20 + 2.5 && Math.abs(walk.x - 10) < 1e-9, 'patrzymy w -Z, więc kamera jest w +Z');
  assert.ok(chaseCamera(from, { yaw: 0, pitch: 0 }, true, EMPTY).distance > walk.distance);
  assert.ok(chaseCamera(from, { yaw: Math.PI / 2, pitch: 0 }, false, EMPTY).x > 12.5);
  assert.ok(chaseCamera({ ...from, y: 1 }, { yaw: 0, pitch: 0 }, false, EMPTY).y > walk.y + 0.9, 'podnosi się przy skoku');
});

test('kamera nie schodzi pod ziemię ani nie wchodzi w budynki', () => {
  for (let pitch = -1.5; pitch <= 1.5; pitch += 0.1) {
    assert.ok(chaseCamera({ x: 0, y: 0, z: 0 }, { yaw: 1, pitch }, true, EMPTY).y >= CHASE.floor - 1e-9, `${pitch}`);
  }
  const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
  const walls = createWalls(map);
  for (let yaw = 0; yaw < 6.3; yaw += 0.1) {
    const c = chaseCamera({ x: -174.4, y: 0, z: -118 }, { yaw, pitch: 0 }, true, walls); // tuż przy ścianie bloku
    assert.ok(!map.buildings.some((b) => insidePolygon(c.x, c.z, toPoints(b.p))), `${yaw}`);
  }
});

test('w dolinie i na wzgórzu kamera stoi tak samo jak na płaskim, też gdy patrzymy w górę', () => {
  for (const ground of [-14, 0, 30]) {
    let before = CHASE.ride;
    for (let pitch = -1.5; pitch <= 1.5; pitch += 0.01) {
      const flat = chaseCamera({ x: 0, y: 0, z: 0, ground: 0 }, { yaw: 1, pitch }, true, EMPTY);
      const c = chaseCamera({ x: 0, y: ground, z: 0, ground }, { yaw: 1, pitch }, true, EMPTY, before, 1);
      close(c.distance, flat.distance);
      close(c.y - ground, flat.y);
      assert.ok(c.distance > 0.5 && c.distance <= CHASE.ride, `ziemia ${ground}, patrzy ${pitch}: kamera ${c.distance} m za graczem`);
      before = c.distance;
    }
  }
});

test('przy ścianie kamera zbliża się od razu, a oddala płynnie', () => {
  const walls = createWalls({ wall: [-50, -50, 50, -50, 50, 1.5, -50, 1.5], trees: [], buildings: [] });
  const near = chaseCamera({ x: 0, y: 0, z: 0 }, { yaw: 0, pitch: 0 }, true, walls, CHASE.ride, 0.016);
  assert.ok(near.z < 1.5 - CHASE.gap + 0.01 && near.distance > 0.5);
  const back = chaseCamera({ x: 0, y: 0, z: 0 }, { yaw: 0, pitch: 0 }, true, EMPTY, near.distance, 0.1);
  close(back.distance, near.distance + CHASE.back * 0.1);
});

test('łokieć i kolano: kości mają stałą długość, a za daleki cel prostuje rękę', () => {
  const bent = bendJoint([0, 1, 0], [0.1, 0.7, -0.3], 0.3, 0.33, [0, -1, 0]);
  close(far([0, 1, 0], bent.joint), 0.3);
  close(far(bent.joint, bent.end), 0.33);
  close(far(bent.end, [0.1, 0.7, -0.3]), 0);
  const straight = bendJoint([0, 0, 0], [0, 0, -5], 0.3, 0.3, [0, 1, 0]);
  assert.ok(Math.abs(straight.end[2] + 0.6) < 0.001);
  assert.ok(bendJoint([0, 0, 0], [0, 0, 0], 0.3, 0.3, [0, 1, 0]).joint.every(Number.isFinite));
});

const barsOf = ({ ecross, look }) => (ecross ? [0, look.barY, 0.27 - look.base + 0.03] : [0, 1.22, -0.47]); // środek kierownicy
const onBars = (type, pose) => ({ ...pose, hands: pose.hands.map((h) => h.map((v, i) => v + barsOf(type)[i])) });

test('rider sięga do kierownicy i podnóżków na każdym modelu, też stojąc na siedzeniu i podskakując', () => {
  for (const [model, type] of Object.entries(SCOOTERS)) {
    const s = createScooter({ model });
    const tricks = type.ecross ? [{}, { stand: 1 }, { bounce: 1, beat: 0.26 }] : [{}, { leg: 1 }];
    for (const trick of tricks) {
      const pose = onBars(type, ridePose(type, { ...s, ...trick }));
      const { arms, legs } = bodyPoints(pose);
      arms.forEach(({ end }, i) => assert.ok(far(end, pose.hands[i]) < 0.02, `${type.name} ${JSON.stringify(trick)}: ręka`));
      legs.forEach(({ end }, i) => assert.ok(far(end, pose.feet[i]) < 0.02, `${type.name} ${JSON.stringify(trick)}: noga`));
    }
  }
});

test('chód: nogi na zmianę idą do przodu, stopy nie wchodzą w ziemię i zawsze do nich sięga', () => {
  for (const run of [0, 1]) {
    for (let phase = 0; phase < 1; phase += 0.05) {
      const pose = walkPose({ phase, go: 1, run });
      for (const foot of pose.feet) assert.ok(foot[1] >= BODY.ankle - 1e-9);
      assert.ok(pose.feet[0][2] * pose.feet[1][2] <= 1e-9, 'jedna z przodu, druga z tyłu');
      bodyPoints(pose).legs.forEach(({ end }, i) => assert.ok(far(end, pose.feet[i]) < 0.06, `${run} ${phase}`));
    }
  }
  const still = walkPose({});
  assert.equal(Math.abs(still.feet[0][2]), 0);
  assert.ok(walkPose({ air: 1 }).feet.every(([, y]) => y > BODY.ankle + 0.1), 'w skoku podkurcza nogi');
});

test('ciało robi tricki', () => {
  for (const [model, type] of Object.entries(SCOOTERS)) {
    const s = createScooter({ model });
    const calm = ridePose(type, s);
    assert.deepEqual(calm.raise, [0, 0]);
    assert.ok(calm.feet.every(([, y]) => y < calm.hips[1] - 0.4), `${type.name}: stopy są pod biodrami`);
    assert.deepEqual(ridePose(type, { ...s, hand: 1 }).raise, [1, 0], 'jedna ręka w górze');
    const up = bodyPoints(ridePose(type, { ...s, noHands: 1 }));
    assert.ok(up.arms.every(({ from, end }) => end[1] > from[1] + 0.3), 'bez rąk: obie w górze');
    if (type.ecross) {
      assert.ok(ridePose(type, { ...s, stand: 1 }).feet.every(([, y]) => y >= type.look.seatY), 'stoi na siedzeniu');
      assert.ok(ridePose(type, { ...s, bounce: 1, beat: 0.26 }).hips[1] > calm.hips[1] + 0.1, 'podskakuje');
    } else assert.ok(ridePose(type, { ...s, leg: 1 }).feet[1][0] < 0, 'noga po drugiej stronie ramy');
  }
});
