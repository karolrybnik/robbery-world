// Wygląd hulajnogi na mapie: dokładny pojazd (realRide.js) albo prosty (scooterFrame.js, a e-cross ecrossFrame.js),
// kierownica z licznikiem, ręce i noga z tricku. Przód w stronę -Z.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { WHEEL_Z, lying, tiltPoint, wheelsOf, wobbleAngle } from './scooterTricks.js';
import { addDisplay, addPart, mergeParts, stemLabel } from './scooterParts.js';
import { BAR_HEIGHT, box, buildFrame, tube } from './scooterFrame.js';
import { buildEcross, ecrossShape } from './ecrossFrame.js';
import { createEcrossRider } from './ecrossRider.js';
import { seatGap } from './ecrossTricks.js';
import { OWN } from './riderHands.js';
import { addExtras } from './scooterExtras.js';
import { factorySetup, labelColor } from './studio.js';
import { districtProfile } from './districtGraphics.js';
import { addWheel, buildRide, wheelPlaces } from './realRide.js';
import { rideMaterial } from './rideKit.js';
import { rolled, wheelTurn } from './wheelSpin.js';
import { slopeAt } from './pumptrack.js';
import { noseAngle } from './hillJump.js';
import { AIR } from './airTricks.js';

const VISIBLE = 130; // dalej hulajnogi są za małe, żeby je rysować (metry)

// Dokładny pojazd i napis z marką w tym samym miejscu co na prostym.
function buildDetailed(group, front, bars, type) {
  const { look, ecross, brand } = type;
  const ride = buildRide(group, front, bars, type);
  const label = stemLabel(brand);
  for (const s of [-1, 1]) {
    const part = addPart(ecross ? group : front, new THREE.PlaneGeometry(...(ecross ? [0.2, 0.042] : [0.3, 0.055])), label, ...labelPlace(type, s));
    part.rotation.order = 'YXZ';
    part.castShadow = false;
  }
  return {
    wheels: ride.wheels,
    detail: ride.detail,
    paint(colors) {
      ride.paint({ ...look, ...colors });
      label.color.set(labelColor(ecross ? colors.accent : colors.stem));
    },
  };
}
function labelPlace({ look, ecross }, s) {
  if (!ecross) return [s * ((look.twin ? 0.1 : 0) + look.column + 0.002), 0.82, look.twin ? 0.035 : 0.05, 0, (s * Math.PI) / 2, Math.PI / 2];
  const { panel, panelX } = ecrossShape(look);
  return [s * (panelX + 0.003), look.seatY - 0.145, (panel[0][0] + panel[1][0]) / 2 + 0.01, 0, (s * Math.PI) / 2, 0];
}

// Prosty pojazd (grafika Niska i Oryginalna): bryły z trzech materiałów, tylko koła są osobno, żeby się kręciły.
function buildSimple(group, front, bars, type) {
  const black = plainMaterial(0x1c1c1f, { roughness: 0.6 });
  const rubber = plainMaterial(0x0d0d0e, { roughness: 0.95 });
  const grey = plainMaterial(0x5b5f66, { metalness: 0.5, roughness: 0.4 });
  const paintFrame = (type.ecross ? buildEcross : buildFrame)(group, front, type);
  // Kierownica: rura, gripy, klamki hamulców i manetka gazu.
  addPart(bars, tube(0.014, 0.62), black, 0, 0, 0, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    addPart(bars, tube(0.02, 0.14), rubber, side * 0.25, 0, 0, 0, 0, Math.PI / 2);
    addPart(bars, box(0.15, 0.012, 0.02), grey, side * 0.2, -0.005, -0.055, 0, side * 0.2);
    addPart(bars, box(0.04, 0.04, 0.045), black, side * 0.15, 0, 0);
  }
  mergeParts(bars);
  const { material, paint } = rideMaterial();
  const wheels = wheelPlaces(type.ecross, type.look).map(([rear, y, z, shape]) => addWheel(rear ? group : front, y, z, y, shape, material, false));
  return { wheels, detail() {}, paint(colors) { paintFrame(colors); paint({ ...type.look, ...colors }); } };
}

// ground = wysokość i nachylenie podłoża pod pojazdem (w studiu płaski podest).
export function createScooterModel(scene, type, ground = slopeAt) {
  const grey = plainMaterial(0x5b5f66, { metalness: 0.5, roughness: 0.4 });
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const front = new THREE.Group(); // skręca razem z kierownicą
  front.position.z = type.ecross ? ecrossShape(type.look).head[0] : -WHEEL_Z;
  group.add(front);
  const barHeight = type.ecross ? type.look.barY : BAR_HEIGHT;
  const bars = new THREE.Group();
  bars.position.set(0, barHeight, type.ecross ? 0.03 : 0.05);
  front.add(bars);

  const { paint, wheels: turning, detail } = (districtProfile()?.detail ? buildDetailed : buildSimple)(group, front, bars, type);
  const dress = addExtras(group, front, type, barHeight);
  const setUp = (setup) => { paint(setup); dress(setup); };
  setUp(factorySetup(type.look));
  const stand = type.ecross // nóżka, gdy hulajnoga stoi
    ? addPart(group, box(0.02, type.look.rear, 0.025), grey, -0.17, type.look.rear * 0.47, 0.16, 0, 0, -0.4)
    : addPart(group, box(0.015, 0.2, 0.02), grey, -0.13, 0.1, 0.2, 0, 0, -0.35);

  // Licznik na środku, pochylony w stronę oczu.
  const unit = new THREE.Group();
  unit.position.set(0, 0.085, -0.01);
  unit.rotation.x = -0.5;
  bars.add(unit);
  const updateDisplay = addDisplay(unit, type);

  // Ręce na kierownicy: widać je tylko podczas jazdy.
  const hands = new THREE.Group();
  bars.add(hands);
  const [leftHand, rightHand] = [-1, 1].map((side) => {
    const hand = new THREE.Group();
    hands.add(hand);
    addPart(hand, box(0.095, 0.065, 0.085), OWN.glove, side * 0.25, 0.012, 0.005);
    const arm = addPart(hand, box(0.085, 0.085, 0.42), OWN.sleeve, side * 0.29, -0.035, 0.24, 0.22, side * 0.2);
    arm.castShadow = false;
    return hand;
  });

  // Noga przełożona za ramę (trick F2): udo, łydka i but przed kolumną kierownicy.
  const leg = new THREE.Group();
  group.add(leg);
  const limb = (from, to, size, material) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    addPart(leg, box(size, size, a.distanceTo(b)), material, ...a.clone().lerp(b, 0.5)).lookAt(b);
  };
  limb([0.14, 0.82, 0.12], [0.2, 0.86, -0.42], 0.14, OWN.thigh);
  limb([0.2, 0.86, -0.42], [-0.06, 0.62, -0.62], 0.11, OWN.shin);
  limb([-0.02, 0.62, -0.62], [-0.26, 0.6, -0.6], 0.1, OWN.shoe);
  scene.add(group);
  const updateRider = type.ecross ? createEcrossRider(scene, group, type) : () => {};

  const wheels = wheelsOf(type);
  const pivot = new THREE.Vector3();
  let last = null; // gdzie pojazd był w poprzedniej klatce
  return {
    bike: { group, bars }, // tu siedzi kierowca (riderModel.js)
    setUp, // wygląd ze studia: kolory, naklejki, LED-y i VESC (factorySetup w studio.js)
    // viewer = gdzie jest gracz: dalekich hulajnóg nie rysujemy.
    // fromOutside = widok z trzeciej osoby: ręce i nogi rysuje wtedy riderModel.js.
    update(scooter, riding, time, viewer, fromOutside = false) {
      const far = Math.hypot(scooter.x - viewer.x, scooter.z - viewer.z);
      group.visible = far < VISIBLE;
      if (!group.visible) return;
      detail(far);
      const way = rolled(last, scooter);
      for (const { hub, radius } of turning) hub.rotation.x += wheelTurn(way, radius);
      last = { x: scooter.x, z: scooter.z };
      stand.visible = !riding;
      const { heading, tilt } = scooter;
      const base = tiltPoint(0, 0, tilt, wheels); // gdzie po przechyleniu jest środek hulajnogi
      const down = lying(scooter);
      const hill = ground(scooter); // na pumptracku stoimy na górce
      group.position.set(scooter.x + Math.sin(heading) * base.z, hill.y + base.y + down * 0.1 + scooter.hop, scooter.z + Math.cos(heading) * base.z);
      group.rotation.set(tilt + noseAngle(scooter, hill.pitch), heading, scooter.lean + hill.roll + down * 1.4);
      if (scooter.flip || scooter.spin) { // salto i obrót: kręcimy się wokół środka kierowcy, a nie kół
        group.position.add(pivot.set(0, AIR.pivot, 0).applyEuler(group.rotation));
        group.rotation.x += scooter.flip;
        group.rotation.y += scooter.spin;
        group.position.sub(pivot.set(0, AIR.pivot, 0).applyEuler(group.rotation));
      }
      // Przy dużej prędkości kierownica skręca się tylko odrobinę.
      front.rotation.y = (scooter.steer * 0.45) / (1 + Math.abs(scooter.speed) / 4) + wobbleAngle(scooter, time);
      hands.visible = riding && !fromOutside && scooter.trick !== 'fall';
      const reach = -1.1 * scooter.stand - 1.2 * seatGap(scooter); // ramiona idą w górę razem z nami
      for (const [hand, side, off] of [[leftHand, -1, Math.max(scooter.hand, scooter.noHands)], [rightHand, 1, scooter.noHands]]) {
        hand.position.set(side * 0.22 * off, 0.3 * off, 0);
        hand.rotation.x = 0.9 * off + reach * (1 - off);
        hand.scale.z = 1 + 1.3 * scooter.stand * (1 - off); // gdy stoimy, ręce są wyprostowane
      }
      updateRider(scooter, riding, time, fromOutside);
      leg.visible = riding && !fromOutside && scooter.leg > 0.02;
      leg.position.y = (scooter.leg - 1) * 0.6;
      updateDisplay(scooter);
    },
  };
}
