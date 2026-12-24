// Świat gry: niebo, słońce i miasto.
import * as THREE from 'three';
import { buildCity } from './city.js';
import { CITY_HALF } from './layout.js';
import { addProps } from './props.js';
import { buildVilla } from './villaModel.js';
import { BOOKCASE, bedSpawn } from './villa.js';
import { createSecretDoor } from './secretDoor.js';
import { buildFarLand } from './farLand.js';

const SUN_OFFSET = { x: 40, y: 60, z: 25 }; // skąd świeci słońce (względem gracza)

// Dzień i noc (komendy "noc" i "dzien" w sandboxie): kolor nieba i siła światła.
const SKY = { day: { color: 0x87ceeb, sky: 1.2, sun: 2 }, night: { color: 0x0b1026, sky: 0.25, sun: 0.15 } };

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xdff3ff, 0x4a4030, SKY.day.sky));

  const sun = new THREE.DirectionalLight(0xffffff, SKY.day.sun);
  sun.position.set(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const area = CITY_HALF + 5;
  sun.shadow.camera.left = -area;
  sun.shadow.camera.right = area;
  sun.shadow.camera.top = area;
  sun.shadow.camera.bottom = -area;
  sun.shadow.camera.far = 200;
  scene.add(sun, sun.target);
  return sun;
}

// Słońce "idzie" za graczem, żeby cienie były też daleko od środka miasta (np. w Fortunie).
export function sunFollower(sun, offset = SUN_OFFSET) {
  return (p) => {
    sun.position.set(p.x + offset.x, offset.y+(p.ground??0), p.z + offset.z);
    sun.target.position.set(p.x,p.ground??0,p.z);
  };
}

function dayNight(scene, sun) {
  const hemisphere = scene.children.find((c) => c.isHemisphereLight);
  return (night) => {
    const look = night ? SKY.night : SKY.day;
    scene.background.setHex(look.color);
    scene.fog.color.setHex(look.color);
    hemisphere.intensity = look.sky;
    sun.intensity = look.sun;
  };
}

export function buildWorld(scene) {
  scene.background = new THREE.Color(SKY.day.color);
  scene.fog = new THREE.Fog(SKY.day.color, 60, 180);
  const sun = addLights(scene);

  const solids = [];
  buildCity(scene, solids);
  addProps(scene, solids);
  buildFarLand(scene, solids); // granica, autostrada i Fortuna z kasynem
  const { bookcase } = buildVilla(scene, solids);
  const secretDoor = createSecretDoor(BOOKCASE.closed, BOOKCASE.open);
  solids.push(secretDoor.solid);

  // Start w łóżku w willi, twarzą do drzwi sypialni (na północ).
  return { solids, spawn: bedSpawn(), secretDoor, bookcase, followSun: sunFollower(sun), setNight: dayNight(scene, sun) };
}
