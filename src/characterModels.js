// Postacie 3D ze szkieletem (łokcie i kolana się zginają) z paczki Quaternius (licencja CC0).
// Ładujemy je raz, przed startem gry. Każda postać ma swoje animacje: stanie, chód, cios, strzał.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone as cloneWithSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import {
  ALL_LOOKS, SWAT_LOOK, ANIMATIONS, AGGRESSIVE_SHIRT, FRANKLIN_SHIRT, SKIN_TONES, MODEL_HEIGHT, PERSON_HEIGHT, lookFor, pick,
} from './characterLooks.js';

const templates = {};

// W plikach z paczki kolory są zapisane "liniowo", a przezroczystość jest zerowa. Poprawiamy to raz.
function fixMaterial(material) {
  const color = new THREE.Color().setHex(material.color.getHex(), THREE.LinearSRGBColorSpace);
  return new THREE.MeshStandardMaterial({ name: material.name, color, roughness: 0.75 });
}

function prepare(model) {
  model.traverse((part) => {
    if (!part.isMesh) return;
    part.material = Array.isArray(part.material) ? part.material.map(fixMaterial) : fixMaterial(part.material);
    part.castShadow = true;
    // Stały zapas na wyciągnięte ręce, krok i przewrót. Bez liczenia kości co klatkę.
    if (part.isSkinnedMesh) {
      part.geometry.computeBoundingSphere();
      part.boundingSphere = part.geometry.boundingSphere.clone();
      part.boundingSphere.radius += MODEL_HEIGHT;
    }
  });
  return model;
}

// onFile = wywoływane po każdym pliku (do paska wczytywania).
export async function loadCharacters(onFile) {
  const loader = new FBXLoader();
  await Promise.all(ALL_LOOKS.map(async (look) => {
    try {
      templates[look] = prepare(await loader.loadAsync(`assets/people/${look}.fbx`));
    } catch {
      console.warn(`Brak postaci ${look}, będzie przechodzień z klocków.`);
    }
    onFile?.();
  }));
}

// SWAT to ten sam model co policjant, tylko w czarnym mundurze i hełmie.
const SWAT_COLORS = { Main: 0x1c1f24, Helmet: 0x111317, Grey: 0x3a3f45 };

// Każda postać dostaje własne materiały (miga na czerwono osobno) i kolor skóry.
function ownMaterials(body, kind, rng) {
  const skin = pick(SKIN_TONES, rng);
  const materials = [];
  body.traverse((part) => {
    if (!part.isMesh) return;
    const own = [].concat(part.material).map((m) => {
      const copy = m.clone();
      if (copy.name === 'Skin') copy.color.setHex(skin); // "Face" to w tej paczce oczy, a "Skin" to skóra
      if (copy.name === 'Shirt' && kind === 'aggressive') copy.color.setHex(AGGRESSIVE_SHIRT);
      if (copy.name === 'Shirt' && kind === 'franklin') copy.color.setHex(FRANKLIN_SHIRT);
      if (kind === 'swat' && SWAT_COLORS[copy.name]) copy.color.setHex(SWAT_COLORS[copy.name]);
      materials.push(copy);
      return copy;
    });
    part.material = own.length === 1 ? own[0] : own;
  });
  return materials;
}

// Pistolet w prawej dłoni (rozmiar w metrach, niezależnie od skali kości).
function addPistol(body) {
  const fist = body.getObjectByName('FistR');
  if (!fist) return;
  body.updateMatrixWorld(true);
  const scale = fist.getWorldScale(new THREE.Vector3()).x;
  const gun = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.6 });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), metal);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.2), metal);
  barrel.position.set(0, 0.06, 0.07);
  gun.add(grip, barrel);
  gun.scale.setScalar(1 / scale);
  fist.add(gun);
}

// Gotowa postać albo null (wtedy przechodzień będzie z klocków).
export function buildCharacter(kind, rng, armed) {
  const template = templates[kind === 'swat' ? SWAT_LOOK : lookFor(kind, rng)];
  if (!template) return null;
  const body = cloneWithSkeleton(template);
  body.scale.setScalar(PERSON_HEIGHT / MODEL_HEIGHT);
  body.rotation.y = Math.PI; // w paczce postacie patrzą na +Z, a u nas przód to -Z
  const materials = ownMaterials(body, kind, rng);
  if (armed) addPistol(body);

  const mixer = new THREE.AnimationMixer(body);
  const actions = {};
  for (const [motion, name] of Object.entries(ANIMATIONS)) {
    const clip = template.animations.find((a) => a.name.endsWith(`|${name}`));
    if (clip) actions[motion] = mixer.clipAction(clip);
  }
  mixer.update(rng() * 2); // każdy zaczyna ruch w innym momencie, żeby nie chodzili równo jak w wojsku
  return { body, mixer, actions, materials, motion: null, lie: 0.2 };
}

// Płynne przejście do innego ruchu (np. ze stania w chód).
export function playMotion(model, motion) {
  if (model.motion === motion) return;
  const next = model.actions[motion] ?? model.actions.idle;
  if (!next) return;
  model.actions[model.motion]?.fadeOut(0.2);
  next.reset().fadeIn(0.2).play();
  if (model.phase) next.time = model.phase * next.getClip().duration; // każdy w innym momencie kroku
  model.motion = motion;
}
