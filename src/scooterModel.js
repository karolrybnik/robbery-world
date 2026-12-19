// Wygląd hulajnogi na mapie: rama (scooterFrame.js), kierownica z licznikiem, ręce i noga z tricku. Przód w stronę -Z.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { WHEEL_Z, lying, tiltPoint, wobbleAngle } from './scooterTricks.js';
import { addDisplay, addPart, mergeParts } from './scooterParts.js';
import { BAR_HEIGHT, box, buildFrame, tube } from './scooterFrame.js';
import { addExtras } from './scooterExtras.js';
import { factorySetup } from './studio.js';

const VISIBLE = 130; // dalej hulajnogi są za małe, żeby je rysować (metry)

export function createScooterModel(scene, type) {
  const black = plainMaterial(0x1c1c1f, { roughness: 0.6 });
  const rubber = plainMaterial(0x0d0d0e, { roughness: 0.95 });
  const grey = plainMaterial(0x5b5f66, { metalness: 0.5, roughness: 0.4 });

  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const front = new THREE.Group(); // skręca razem z kierownicą
  front.position.z = -WHEEL_Z;
  group.add(front);

  const paint = buildFrame(group, front, type);
  const dress = addExtras(group, front, type, BAR_HEIGHT);
  const setUp = (setup) => { paint(setup); dress(setup); };
  setUp(factorySetup(type.look));
  const stand = addPart(group, box(0.015, 0.2, 0.02), grey, -0.13, 0.1, 0.2, 0, 0, -0.35); // nóżka, gdy hulajnoga stoi

  // Kierownica: rura, gripy, klamki hamulców i manetka gazu.
  const bars = new THREE.Group();
  bars.position.set(0, BAR_HEIGHT, 0.05);
  front.add(bars);
  addPart(bars, tube(0.014, 0.62), black, 0, 0, 0, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    addPart(bars, tube(0.02, 0.14), rubber, side * 0.25, 0, 0, 0, 0, Math.PI / 2);
    addPart(bars, box(0.15, 0.012, 0.02), grey, side * 0.2, -0.005, -0.055, 0, side * 0.2);
    addPart(bars, box(0.04, 0.04, 0.045), black, side * 0.15, 0, 0);
  }

  mergeParts(bars);

  // Licznik na środku, pochylony w stronę oczu.
  const unit = new THREE.Group();
  unit.position.set(0, 0.085, -0.01);
  unit.rotation.x = -0.5;
  bars.add(unit);
  const updateDisplay = addDisplay(unit, type);

  // Ręce na kierownicy: widać je tylko podczas jazdy.
  const hands = new THREE.Group();
  bars.add(hands);
  const skin = plainMaterial(0xf1c27d);
  const sleeve = plainMaterial(0x2f3e46);
  const [leftHand] = [-1, 1].map((side) => {
    const hand = new THREE.Group();
    hands.add(hand);
    addPart(hand, box(0.095, 0.065, 0.085), skin, side * 0.25, 0.012, 0.005);
    const arm = addPart(hand, box(0.085, 0.085, 0.42), sleeve, side * 0.29, -0.035, 0.24, 0.22, side * 0.2);
    arm.castShadow = false;
    return hand;
  });

  // Noga przełożona za ramę (trick F2): udo, łydka i but przed kolumną kierownicy.
  const leg = new THREE.Group();
  group.add(leg);
  const trousers = plainMaterial(0x1f2937);
  const limb = (from, to, size, material) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    addPart(leg, box(size, size, a.distanceTo(b)), material, ...a.clone().lerp(b, 0.5)).lookAt(b);
  };
  limb([0.14, 0.82, 0.12], [0.2, 0.86, -0.42], 0.14, trousers);
  limb([0.2, 0.86, -0.42], [-0.06, 0.62, -0.62], 0.11, trousers);
  limb([-0.02, 0.62, -0.62], [-0.26, 0.6, -0.6], 0.1, plainMaterial(0xf3f4f6));
  scene.add(group);

  return {
    setUp, // wygląd ze studia: kolory, naklejki, LED-y i VESC (factorySetup w studio.js)
    // viewer = gdzie jest gracz: dalekich hulajnóg nie rysujemy.
    update(scooter, riding, time, viewer) {
      group.visible = Math.hypot(scooter.x - viewer.x, scooter.z - viewer.z) < VISIBLE;
      if (!group.visible) return;
      stand.visible = !riding;
      const { heading, tilt } = scooter;
      const base = tiltPoint(0, 0, tilt); // gdzie po przechyleniu jest środek hulajnogi
      const down = lying(scooter);
      group.position.set(scooter.x + Math.sin(heading) * base.z, base.y + down * 0.1, scooter.z + Math.cos(heading) * base.z);
      group.rotation.set(tilt, heading, scooter.lean + down * 1.4);
      // Przy dużej prędkości kierownica skręca się tylko odrobinę.
      front.rotation.y = (scooter.steer * 0.45) / (1 + Math.abs(scooter.speed) / 4) + wobbleAngle(scooter, time);
      hands.visible = riding && scooter.trick !== 'fall';
      leftHand.position.set(-0.22 * scooter.hand, 0.3 * scooter.hand, 0);
      leftHand.rotation.x = 0.9 * scooter.hand;
      leg.visible = riding && scooter.leg > 0.02;
      leg.position.y = (scooter.leg - 1) * 0.6;
      updateDisplay(scooter);
    },
  };
}
