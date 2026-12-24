// Materiały i model są współdzielone przez kolejne wczytania kwadratu.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texturedMaterial } from './textures.js';
import { pilotIndex } from './districtPilot.js';
import { photoWall } from './facadeShader.js';
import { shopIndex, shopKey } from './shopPlan.js';
import { RESCUERS, STREET_PEOPLE } from './characterLooks.js';
import { forgetRider, loadRider } from './realRiderParts.js';

let profile = null;
let block = null;
let pilot = null;
let streets = null;
let shops = new Map();
let cars = null;
let trains = null;
let people = [];
let rescuers = {};
let animals = {};
const ANIMALS = ['labrador', 'owczarek', 'terier', 'golab'];
export const streetDetails = () => streets;
export const shopWalls = (b) => shops.get(shopKey(b)); // ściany ze sklepami: [[która ściana, numer pierwszego lokalu]]
export const streetCarModels = () => cars; // assets/cars/rybnik.glb
export const trainModels = () => trains; // assets/trains/rybnik.glb
export const animalModel = (name) => animals[name]; // assets/animals/<nazwa>.glb
export const streetPeopleModels = () => people; // assets/people/rybnik, w kolejności STREET_PEOPLE
export const rescuerModel = (name) => rescuers[name]; // załoga straży i karetki, imiona w RESCUERS
export const districtPilot = () => pilot;
const maps = {};
export const districtProfile = () => profile;
export const hasDetailedBlock = () => Boolean(block);
export const estatePhoto = () => maps['orzepowicka4-6'];
export const districtTexture = name => maps[name];
const detailFiles = ['leaves','leaves-alpha','shrub','shrub-alpha','tree-bark','roof-normal'];

async function resource(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} (HTTP ${response.status})`);
  return response;
}

async function loadPicture(url, signal) {
  const file = await resource(url, signal);
  const image = new Image();
  image.src = URL.createObjectURL(await file.blob());
  try { await image.decode(); } finally { URL.revokeObjectURL(image.src); }
  return image;
}

async function loadMap(name, signal) {
  const suffix = detailFiles.includes(name) ? 'jpg' : 'webp';
  const image = await loadPicture(`assets/textures/${name}.${suffix}`, signal);
  const map = new THREE.Texture(image);
  if (name==='tree-bark') map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;
  maps[name] = map;
}

export async function loadDistrictGraphics(settings) {
  profile = settings;
  pilot = null;
  streets = null;
  shops = new Map();
  cars = null;
  trains = null;
  people = [];
  rescuers = {};
  animals = {};
  forgetRider();
  if (!profile?.detail) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const loadModel = url => resource(url, controller.signal)
      .then(r => r.arrayBuffer()).then(data => new GLTFLoader().parseAsync(data, ''));
    const model = loadModel('assets/buildings/orzepowicka18.glb');
    const vehicles = loadModel('assets/cars/rybnik.glb').then(file => { cars = file.scene; })
      .catch(e => console.warn('Używam prostszych samochodów.', e));
    const rescue = Promise.all([loadModel('assets/cars/rescue.glb'), ...RESCUERS.map(name => loadModel(`assets/people/rybnik/${name}.glb`))])
      .then(async ([file, ...crew]) => { // straż i karetka dołączają do aut z ruchu
        await vehicles;
        if (!cars) return;
        cars.add(...file.scene.children);
        rescuers = Object.fromEntries(RESCUERS.map((name, i) => [name, crew[i]]));
      }).catch(e => console.warn('Bez straży i karetki.', e));
    const wagons = loadModel('assets/trains/rybnik.glb').then(file => { trains = file.scene; })
      .catch(e => console.warn('Używam prostszych pociągów.', e));
    const walkers = Promise.all(STREET_PEOPLE.map(({ name }) => loadModel(`assets/people/rybnik/${name}.glb`)
      .catch(e => { console.warn('Brak przechodnia', name, e); return null; }))).then(files => { people = files; });
    const pets = Promise.all(ANIMALS.map((name) => loadModel(`assets/animals/${name}.glb`).then((file) => { animals[name] = file; })
      .catch(e => console.warn('Brak zwierzęcia', name, e))));
    const rider = loadRider(loadModel, url => loadPicture(url, controller.signal))
      .catch(e => console.warn('Używam prostszego gracza.', e));
    const textures = ['orzepowicka18','orzepowicka4-6',...detailFiles.filter(name=>profile.normals || name!=='roof-normal')];
    if (profile.normals) textures.push('sidewalk-normal', 'asphalt-normal', 'plaster-normal');
    const models = resource('assets/maps/rybnik-pilot.json',controller.signal)
      .then(r=>r.json()).then(data=>{pilot=pilotIndex(data);})
      .catch(e=>console.warn('Używam podstawowej zabudowy Rybnika.',e));
    const furniture = resource('assets/maps/rybnik-streets.json',controller.signal)
      .then(r=>r.json()).then(data=>{
        streets=data.items;
        shops=shopIndex(data.shops);
      })
      .catch(e=>console.warn('Pominięto wyposażenie ulic.',e));
    const [result] = await Promise.allSettled([model, models, furniture, vehicles, rescue, wagons, walkers, pets, rider, ...textures.map(async name => {
      try { await loadMap(name, controller.signal); }
      catch (err) { console.warn('Pominięta tekstura', name, err); }
    })]);
    if (result.status === 'rejected') throw result.reason;
    if (maps.orzepowicka18) block = result.value.scene;
  } catch (error) {
    console.warn('Używam podstawowej bryły Orzepowickiej 18.', error);
  } finally { clearTimeout(timeout); }
}

export function surface(name, color, strength, options = {}) {
  const normalMap = maps[name + '-normal'];
  const material = texturedMaterial(name, 1, 1, color, { roughness: .88, ...options });
  if (normalMap && material.map) {
    material.normalMap = normalMap;
    material.normalScale.setScalar(strength);
  }
  return material;
}

function finishBlock() {
  const photo = maps.orzepowicka18;
  photo.colorSpace = THREE.SRGBColorSpace;
  const materials = {
    Plaster: surface('plaster', 0xffffff, .45),
    Glass: photoWall(texturedMaterial('blok_okna', 1, 1, 0xffffff, { roughness: .23 })),
    Balconies: new THREE.MeshStandardMaterial({ map: photo, roughness: .78 }),
    Trim: new THREE.MeshStandardMaterial({ roughness: .59, side: THREE.DoubleSide }),
  };
  // Mnożniki w przestrzeni liniowej kompensują szarość tynku i cień loggii.
  materials.Plaster.color.setRGB(1.82, 1.94, 1.98);
  materials.Balconies.color.setScalar(1.95);
  for (const material of Object.values(materials)) {
    material.vertexColors = true;
    // UV w GLB mają początek u góry. Tylko normalna tynku jest używana przez GLB.
    if (material.map) material.map.flipY = false;
    if (material.normalMap) material.normalMap.flipY = false;
  }
  block.traverse(part => {
    if (!part.isMesh) return;
    part.material = materials[part.material.name];
    part.receiveShadow = true;
    part.castShadow = true;
    part.userData.shared = true;
  });
  block.userData.ready = true;
}

// Jedna szczegółowa wersja w promieniu wybranej jakości i stara bryła w oddali.
export function addBlock(scene, [right, left], buildNear, buildFar) {
  if (!block) return false;
  if (!block.userData.ready) finishBlock();
  const near = new THREE.Group();
  const far = new THREE.Group();
  const detail = block.clone();
  const dx = right[0] - left[0], dz = right[1] - left[1];
  detail.rotation.y = Math.atan2(-dz, dx);
  detail.position.set(left[0], 0, left[1]);
  near.add(detail);
  buildNear(near, detail);
  buildFar(far);
  const lod = new THREE.LOD();
  lod.position.set(left[0] + dx/2, 0, left[1] + dz/2);
  near.position.copy(lod.position).negate();
  far.position.copy(near.position);
  lod.addLevel(near, 0);
  lod.addLevel(far, profile.detail, .12);
  scene.add(lod);
  return true;
}
