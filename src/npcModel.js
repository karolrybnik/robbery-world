// Wygląd przechodnia: postać 3D ze szkieletem (paczka Quaternius), a gdyby się nie załadowała, to z klocków.
// Przód jest w stronę -Z (tam ma oczy).
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { NPC } from './npc.js';
import { buildCharacter, playMotion } from './characterModels.js';
import { motionOf } from './characterLooks.js';

const CALM_SHIRTS = [0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x14b8a6, 0xf5f5f5];
const PANTS = [0x1f2937, 0x374151, 0x1e3a8a, 0x78350f];
const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const AGGRESSIVE_SHIRT = 0xb91c1c;
const POLICE_UNIFORM = 0x1e3a8a;

function shirtColor(kind, rng) {
  if (kind === 'aggressive') return AGGRESSIVE_SHIRT;
  if (kind === 'police') return POLICE_UNIFORM;
  if (kind === 'guard' || kind === 'swat') return 0x111111;
  return pick(CALM_SHIRTS, rng);
}

function pantsColor(kind, rng) {
  if (kind === 'aggressive') return 0x111111;
  if (kind === 'police') return 0x0f172a;
  return pick(PANTS, rng);
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Kończyna, która obraca się wokół górnego końca (biodro albo bark).
function limb(group, w, h, material, x, y) {
  const geometry = new THREE.BoxGeometry(w, h, w);
  geometry.translate(0, -h / 2, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, 0);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function box(group, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

// Pistolet w prawej dłoni (kręci się razem z ręką; lufa wzdłuż ręki).
// hand: gdzie jest dłoń (x, y), size: powiększenie, front: w którą stronę (z) jest przód ręki.
function addPistol(arm, hand) {
  const metal = plainMaterial(0x222222, { metalness: 0.6 });
  const s = hand.size;
  box(arm, 0.07 * s, 0.1 * s, 0.12 * s, metal, hand.x, hand.y - 0.02 * s, 0.02 * s * hand.front); // rękojeść
  box(arm, 0.06 * s, 0.26 * s, 0.07 * s, metal, hand.x, hand.y - 0.13 * s, 0.08 * s * hand.front); // lufa
}

// armed = policjant z pistoletem. character = gotowa postać (streetPeople.js) zamiast losowanej z paczki.
export function createNpcModel(scene, kind, rng, armed = false, character = buildCharacter(kind, rng, armed)) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // najpierw obrót w bok, potem przewracanie
  if (character) group.add(character.body);
  const parts = character ?? blockyBody(group, kind, rng);
  if (armed && !character) addPistol(parts.rightArm, parts.hand);
  scene.add(group);
  return { group, ...parts };
}

// Przechodzień z klocków (gdy postacie 3D się nie załadowały).
function blockyBody(group, kind, rng) {
  const shirt = plainMaterial(shirtColor(kind, rng));
  const pants = plainMaterial(pantsColor(kind, rng));
  const skin = plainMaterial(pick(SKIN, rng));
  const eyes = plainMaterial(0x111111);

  const leftLeg = limb(group, 0.18, 0.8, pants, -0.12, 0.8);
  const rightLeg = limb(group, 0.18, 0.8, pants, 0.12, 0.8);
  box(group, 0.5, 0.7, 0.28, shirt, 0, 1.15, 0); // tułów
  const leftArm = limb(group, 0.14, 0.65, shirt, -0.33, 1.48);
  const rightArm = limb(group, 0.14, 0.65, shirt, 0.33, 1.48);
  box(group, 0.3, 0.3, 0.3, skin, 0, 1.68, 0); // głowa
  box(group, 0.06, 0.05, 0.02, eyes, -0.07, 1.72, -0.155); // oczy
  box(group, 0.06, 0.05, 0.02, eyes, 0.07, 1.72, -0.155);
  if (kind === 'aggressive') box(group, 0.24, 0.04, 0.02, eyes, 0, 1.78, -0.155); // groźne brwi
  if (kind === 'police') {
    const cap = plainMaterial(0x0f1d4a);
    box(group, 0.34, 0.12, 0.34, cap, 0, 1.89, 0); // czapka
    box(group, 0.34, 0.03, 0.12, cap, 0, 1.84, -0.2); // daszek
    box(group, 0.08, 0.1, 0.02, plainMaterial(0xffd700, { metalness: 0.7 }), -0.12, 1.3, -0.145); // odznaka
  }
  return {
    leftLeg, rightLeg, leftArm, rightArm, materials: [shirt, pants, skin],
    forward: 1, hand: { x: 0, y: -0.65, size: 1, front: -1 }, lie: 0.15,
  };
}

// Tempo kroków. Postać z podanym stride (metry na sekundę w animacji) stawia je tak szybko, jak naprawdę idzie, więc stopy się nie ślizgają.
function stepRate(model, npc, dt) {
  if (!model.stride) return npc.mode === 'walk' ? 1 : 1.8;
  const walked = npc.step - (model.step ?? npc.step);
  model.step = npc.step;
  return dt > 0 ? Math.min(2.6, Math.max(0, walked / dt / model.stride)) : 1;
}

// dt = czas klatki (do animacji postaci 3D).
export function updateNpcModel(model, npc, dt = 0) {
  const down = npc.mode === 'down';
  model.group.position.set(npc.x, down ? model.lie : 0, npc.z);
  model.group.rotation.set(down ? Math.PI / 2 : 0, npc.heading, 0); // nokaut: leży na plecach

  // Po ciosie miga na czerwono.
  const glow = npc.hurt > 0 ? 0xff0000 : 0x000000;
  for (const m of model.materials) m.emissive.setHex(glow);

  if (model.mixer) {
    // Postać 3D: gotowe animacje. Kto goni albo ucieka, ten biegnie (szybszy chód).
    playMotion(model, motionOf(npc, NPC.attackCooldown));
    const rate = stepRate(model, npc, dt);
    if (model.actions.walk) model.actions.walk.timeScale = rate;
    if (model.actions.carry) model.actions.carry.timeScale = rate;
    model.mixer.update(down ? 0 : dt); // po nokaucie leży bez ruchu
    return;
  }

  // Machanie nogami i rękami w czasie chodzenia.
  const swing = npc.moving ? Math.sin(npc.step * 3) * 0.6 : 0;
  model.leftLeg.rotation.x = swing;
  model.rightLeg.rotation.x = -swing;
  model.leftArm.rotation.x = -swing;
  model.rightArm.rotation.x = swing;

  // Cios: przez chwilę po uderzeniu prawa ręka jest wyciągnięta do przodu.
  const ahead = (Math.PI / 2) * model.forward; // ręka wyciągnięta przed siebie
  if (npc.cooldown > NPC.attackCooldown - 0.25) model.rightArm.rotation.x = ahead;

  // Celowanie: obie ręce wyciągnięte przed siebie, pistolet w stronę gracza.
  if (npc.aiming) {
    model.rightArm.rotation.x = ahead;
    model.leftArm.rotation.set(ahead, 0, -0.35 * model.forward); // lewa podtrzymuje prawą
  } else {
    model.leftArm.rotation.z = 0;
  }
}
