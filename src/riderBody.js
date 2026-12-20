// Ubrany rider według stroju z szafy (outfit.js): tułów, ręce, nogi i buty. Głowa: riderHead.js, dodatki: riderExtras.js.
// Przód w stronę -Z. Zwraca części, które riderModel.js ustawia na stawach.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { bareShins, sleeveOf } from './outfit.js';
import { fabric, printMaterial } from './riderCloth.js';
import { addRiderExtras } from './riderExtras.js';
import { buildHead } from './riderHead.js';
import { BODY } from './riderPose.js';
import { ball, box, limbShape, torsoShape } from './riderShapes.js';
import { addPart } from './scooterParts.js';
import { stickerMaterial } from './stickers.js';

const BUILD = { slim: 0.86, normal: 1, big: 1.22 }; // grubość tułowia, rąk i nóg

function buildTorso(o, cloth) {
  const torso = new THREE.Group();
  const puffer = o.top === 'puffer';
  addPart(torso, torsoShape({ folds: puffer ? 6 : 0, grow: puffer ? 0.012 : 0 }), cloth.top, 0, 0, 0);
  addPart(torso, ball(0.14), cloth.pants, 0, -0.07, 0).scale.set(1.08, 0.75, 0.85);
  const onTop = (puffer ? 0.045 : 0) + 0.003; // napis i zamek leżą na ubraniu
  const strip = (spec, material) => addPart(torso, torsoShape({ grow: onTop, ...spec }), material, 0, 0, 0);
  const collar = (r, thick, material) => addPart(torso, new THREE.TorusGeometry(r, thick, 12, 28), material, 0, 0.54, 0.002, Math.PI / 2 - 0.1);
  if (o.top === 'hoodie') {
    addPart(torso, new THREE.TorusGeometry(0.088, 0.042, 12, 24), cloth.top, 0, 0.5, 0.035, Math.PI / 2 - 0.35).scale.set(1.12, 1.15, 1.2);
    addPart(torso, ball(0.085), cloth.top, 0, 0.44, 0.1).scale.set(1.25, 1, 0.65); // kaptur na plecach
    strip({ from: 0, to: 0.11, middle: Math.PI, half: 0.65, grow: 0.01 }, cloth.top); // kieszeń z przodu
    for (const x of [-0.035, 0.035]) addPart(torso, new THREE.CylinderGeometry(0.004, 0.004, 0.13, 6), cloth.top2, x, 0.37, -0.131, 0.06); // sznurki
  } else if (o.top === 'varsity' || puffer) {
    collar(0.07, 0.026, puffer ? cloth.top : cloth.top2);
    strip({ from: -0.12, to: 0.49, middle: Math.PI, half: 0.07, grow: onTop + 0.004 }, cloth.top2); // zapięcie
    strip({ from: -0.13, to: -0.07, grow: 0.008 }, cloth.top2); // ściągacz
  } else {
    collar(0.068, 0.015, cloth.top2);
  }
  strip({ from: 0.11, to: 0.35, half: 0.95, grow: onTop + 0.002 }, printMaterial(o)).castShadow = false;
  if (o.badge) strip({ from: 0.16, to: 0.3, middle: Math.PI, half: 0.42, grow: onTop + 0.006 }, stickerMaterial(o.badge)).castShadow = false;
  addRiderExtras(torso, o);
  return torso;
}

const limb = (material, ...shape) => {
  const group = new THREE.Group();
  addPart(group, limbShape(...shape), material, 0, 0, 0);
  return group;
};

function buildArm(o, cloth) {
  const sleeve = sleeveOf(o);
  const folds = o.top === 'puffer' ? 4 : 0;
  if (sleeve === 'long') {
    const forearm = limb(cloth.sleeve, BODY.forearm, 0.052, 0.04, folds);
    addPart(forearm, new THREE.CylinderGeometry(0.045, 0.044, 0.035, 20), o.top === 'hoodie' ? cloth.sleeve : cloth.top2, 0, -BODY.forearm + 0.005, 0); // ściągacz
    return { upperArm: limb(cloth.sleeve, BODY.upperArm, 0.066, 0.052, folds), forearm };
  }
  const upperArm = limb(cloth.skin, BODY.upperArm, 0.057, 0.044);
  if (sleeve === 'short') addPart(upperArm, limbShape(0.13, 0.069, 0.066), cloth.sleeve, 0, 0, 0);
  return { upperArm, forearm: limb(cloth.skin, BODY.forearm, 0.045, 0.033) };
}

function buildHand(side, o, cloth) {
  const hand = new THREE.Group(); // od nadgarstka w dół
  addPart(hand, ball(0.045), cloth.hand, 0, -0.055, 0).scale.set(0.95, 1.15, 0.75);
  addPart(hand, new THREE.CapsuleGeometry(0.016, 0.075, 4, 8), cloth.hand, 0, -0.095, -0.018, 0, 0, Math.PI / 2); // zaciśnięte palce
  addPart(hand, new THREE.CapsuleGeometry(0.014, 0.035, 4, 8), cloth.hand, -side * 0.035, -0.055, -0.03, 0.5); // kciuk
  if (o.gloves === 'yes') addPart(hand, box(0.045, 0.045, 0.01), plainMaterial(o.glove2, { roughness: 0.5 }), 0, -0.055, 0.034); // ochraniacz
  hand.scale.setScalar(1.15);
  return hand;
}

const SHIN = BODY.shin - 0.03; // nogawka kończy się nad butem

function buildTrousers(side, o, cloth) {
  if (bareShins(o)) {
    const thigh = limb(cloth.skin, BODY.thigh, 0.075, 0.056);
    addPart(thigh, limbShape(0.31, 0.092, 0.09), cloth.pants, 0, 0, 0);
    return { thigh, shin: limb(cloth.skin, SHIN, 0.056, 0.038) };
  }
  const [hip, knee, cuff] = { wide: [0.096, 0.085, 0.082], cargo: [0.095, 0.074, 0.058] }[o.bottom] ?? [0.088, 0.064, 0.045];
  const thigh = limb(cloth.pants, BODY.thigh, hip, knee);
  const shin = limb(cloth.pants, SHIN, knee, cuff);
  if (o.bottom === 'cargo') { // kieszeń z klapką
    addPart(thigh, box(0.03, 0.13, 0.11), cloth.pants2, side * 0.085, -0.24, 0);
    addPart(thigh, box(0.034, 0.035, 0.115), cloth.pants2, side * 0.086, -0.185, 0);
  }
  if (o.bottom === 'joggers') addPart(shin, new THREE.CylinderGeometry(0.05, 0.048, 0.04, 20), cloth.pants2, 0, -SHIN + 0.02, 0);
  if (o.bottom === 'cross') { // pas z boku i wzmocnione kolano
    addPart(thigh, box(0.018, 0.26, 0.07), cloth.pants2, side * 0.072, -0.2, 0, 0, 0, side * -0.06);
    addPart(shin, ball(0.07), cloth.pants2, 0, -0.02, -0.014).scale.set(0.9, 1.25, 1);
  }
  return { thigh, shin };
}

// Cholewka buta albo skarpeta: to, co jest nad kostką.
function addCuff(shin, { shoes }, cloth) {
  if (shoes === 'boots') {
    addPart(shin, limbShape(0.2, 0.073, 0.062), cloth.shoe, 0, -SHIN + 0.22, 0);
    for (const y of [0.06, 0.12, 0.18]) addPart(shin, new THREE.CylinderGeometry(0.0715, 0.0705, 0.02, 20), cloth.shoe2, 0, -SHIN + y, 0); // klamry
  }
  if (shoes === 'high') addPart(shin, new THREE.CylinderGeometry(0.056, 0.052, 0.1, 20), cloth.shoe, 0, -SHIN + 0.03, 0);
  if (shoes === 'slides') addPart(shin, limbShape(0.14, 0.05, 0.046), cloth.sock, 0, -SHIN + 0.12, 0);
}

function buildShoe(o, cloth) {
  const shoe = new THREE.Group(); // kostka w (0, 0, 0)
  const down = -BODY.ankle;
  const slides = o.shoes === 'slides';
  const upper = slides ? cloth.sock : cloth.shoe;
  const outline = (grow) => {
    const s = new THREE.Shape();
    s.absellipse(0, 0.135, 0.046 + grow, 0.06 + grow, 0, Math.PI); // czubek
    s.absellipse(0, -0.045, 0.036 + grow, 0.045 + grow, Math.PI, Math.PI * 2); // pięta
    return s;
  };
  const flat = (shape, depth, material, y) => addPart(shoe, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }), material, 0, down + y, 0, -Math.PI / 2);
  flat(outline(0.004), 0.028, cloth.sole, 0);
  flat(outline(slides ? -0.008 : -0.002), 0.03, upper, 0.028);
  addPart(shoe, ball(0.05), upper, 0, down + 0.058, -0.1).scale.set(slides ? 0.8 : 0.86, slides ? 0.5 : 0.62, 1.45);
  addPart(shoe, ball(0.05), upper, 0, down + 0.07, 0.005).scale.set(0.86, 1.1, 1.05);
  if (slides) addPart(shoe, ball(0.05), cloth.shoe, 0, down + 0.05, -0.095).scale.set(1, 0.85, 0.75);
  else addPart(shoe, box(0.086, 0.014, 0.07), cloth.shoe2, 0, down + 0.062, -0.035, 0.35); // pasek
  return shoe;
}

// Materiały według stroju. Korzystają z nich też ręce i nogi w widoku z oczu (riderHands.js).
export function clothOf(o) {
  const skin = plainMaterial(o.skin, { roughness: 0.65 });
  const top = fabric(o.topPattern, o.top1, o.top2);
  const top2 = plainMaterial(o.top2, { roughness: 0.9 });
  return {
    skin, top, top2,
    sleeve: o.top === 'varsity' ? top2 : top, // bejsbolówka ma rękawy w drugim kolorze
    hand: o.gloves === 'yes' ? plainMaterial(o.glove, { roughness: 0.8 }) : skin,
    pants: fabric(o.pantsPattern, o.pants1, o.pants2),
    pants2: plainMaterial(o.pants2, { roughness: 0.9 }),
    shoe: plainMaterial(o.shoe, { roughness: 0.6 }),
    shoe2: plainMaterial(o.shoe2, { roughness: 0.5 }),
    sole: plainMaterial(o.sole, { roughness: 0.8 }),
    sock: plainMaterial(0xf1f5f9, { roughness: 0.95 }),
  };
}

export function buildRiderBody(outfit) {
  const cloth = clothOf(outfit);
  const body = new THREE.Group();
  const thick = BUILD[outfit.build];
  const sides = [-1, 1].map((side) => {
    const limbs = { ...buildArm(outfit, cloth), ...buildTrousers(side, outfit, cloth) };
    addCuff(limbs.shin, outfit, cloth);
    if (outfit.pads !== null) { // ochraniacze na łokcie i kolana
      const pad = plainMaterial(outfit.pads, { roughness: 0.4 });
      addPart(limbs.forearm, ball(0.06), pad, 0, 0, 0.02).scale.set(0.95, 1.2, 0.95);
      addPart(limbs.shin, ball(0.076), pad, 0, -0.01, -0.022).scale.set(0.95, 1.3, 1);
    }
    for (const part of Object.values(limbs)) part.scale.set(thick, 1, thick);
    return { ...limbs, hand: buildHand(side, outfit, cloth), shoe: buildShoe(outfit, cloth) };
  });
  const torso = buildTorso(outfit, cloth);
  torso.scale.set(thick, 1, thick);
  const head = buildHead(outfit, cloth.skin);
  body.add(torso, head);
  for (const side of sides) body.add(...Object.values(side));
  return { body, torso, head, sides };
}
