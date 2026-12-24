// Niebo i pogoda z panelu świata: pora dnia, deszcz, śnieg, burza, mgła, dyskoteka i powódź.
import * as THREE from 'three';
import { depthAt } from './lake.js';
import { floodDepth, floodLevel } from './powers.js';
import { terrainAt } from './terrain.js';
import { atmosphere, setDaytime, setRain } from './atmosphere.js';
import { insidePolygon } from './marokoMap.js';
import { DAYTIMES } from './daytime.js';
import { waterFinish } from './waterShader.js';

const AREA = { side: 44, top: 22 }; // krople są tylko w takim pudełku dookoła kamery
const LOOKS = [ // dzień, zachód słońca, noc. light = ile światła zostaje
  { sky: 0xffffff, haze: null, light: 1 },
  { sky: 0xff9a5c, haze: 0xe58a5a, light: 0.75 },
  { sky: 0x1a2450, haze: 0x0c1230, light: 0.22 },
];
const RAINY = 0.65; // w deszczu i w burzy jest ciemniej
const FIRE = new THREE.Color(0xff5a14); // niebo po bombie
const MURKY = 32; // tyle metrów widać pod wodą
const POND = { color: 0x3f7f74, shine: 0x4fa08f, far: 17 }; // w Zalewie i stawach woda jest zielona i mętna

export function createWeather(scene) {
  const sky = scene.getObjectByName('niebo');
  const daytimes = Boolean(sky?.userData.daytimes); // dokładna grafika ma prawdziwy zachód i noc (daytime.js)
  const lights = scene.children.filter((c) => c.isLight).map((light) => ({ light, full: light.intensity, color: light.color.clone() }));
  const { near, far, color: haze } = { near: scene.fog.near, far: scene.fog.far, color: scene.fog.color.clone() };
  const white = new THREE.Color(0xffffff);
  const tint = new THREE.Color();

  const DROPS = daytimes ? 2600 : 1400;
  const spots = Array.from({ length: DROPS }, () => [Math.random(), Math.random(), Math.random()]);
  const shape = (points) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * points * 3), 3));
    return geometry;
  };
  const rain = new THREE.LineSegments(shape(2), new THREE.LineBasicMaterial(daytimes ? { color: 0xb4c0cc, transparent: true, opacity: 0.3 } : { color: 0xb9d7f5, transparent: true, opacity: 0.55 }));
  const snow = new THREE.Points(shape(1), new THREE.PointsMaterial({ color: 0xffffff, size: 0.16 }));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2b7fb8, transparent: true, opacity: 0.72, roughness: 0.15, side: THREE.DoubleSide }), // widać ją też spod wody
  );
  const calm = { value: 1 }; // lawa i czekolada prawie nie odbijają nieba
  waterFinish(water.material, { calm });
  for (const thing of [rain, snow, water]) {
    thing.frustumCulled = false;
    thing.visible = false;
    scene.add(thing);
  }
  let time = 0;
  let bolt = 0; // ile jeszcze świeci błyskawica
  let untilBolt = 3;
  let touched = false; // dopóki nikt nic nie zmienił, nie ruszamy świateł

  const wrap = (v, size) => ((v % size) + size) % size;
  function fall(drops, camera, speed, length, drift, roofs) {
    const { array } = drops.geometry.attributes.position;
    const points = length ? 2 : 1;
    spots.forEach(([a, b, c], i) => {
      const x = camera.x - AREA.side / 2 + wrap(a * AREA.side - camera.x + (drift ? Math.sin(time + i) * 0.6 : 0), AREA.side);
      const z = camera.z - AREA.side / 2 + wrap(c * AREA.side - camera.z, AREA.side);
      const dry = roofs.some((ring) => insidePolygon(x, z, ring));
      const y = dry ? -900 : camera.y - AREA.top / 2 + wrap(b * AREA.top - time * speed - camera.y, AREA.top);
      array.set([x, y, z], i * points * 3);
      if (length) array.set([x, y + length, z], i * 6 + 3);
    });
    drops.geometry.attributes.position.needsUpdate = true;
  }

  return {
    // god = boskie zmiany (god.js): kolor nieba, wysokość wody i co w niej płynie.
    // heat = 0..1: jak mocno niebo płonie po bombie.
    // state = ustawienia z powers.js, here = false w torze i na rampie (tam nie ma powodzi). Zwraca true, gdy właśnie błysnęło.
    // roofs = obrysy pobliskich dachów, pod które da się wejść (Praktiker, bazylika): tam krople nie lecą.
    update(state, camera, dt, here = true, heat = 0, god = {}, roofs = []) {
      time += dt;
      atmosphere.time.value = time;
      setRain(state.weather, dt);
      const cover = daytimes ? atmosphere.overcast.value : 0; // chmury zasłaniają słońce, a cienie bledną
      const depth = here ? floodDepth(state, god) : 0;
      const flood = floodLevel(depth) + Math.sin(time * 1.2) * 0.06;
      const flooded = depth > 0 && camera.y < flood;
      const sunk = !flooded && here && depthAt(camera.x, camera.z) > 0 && camera.y < terrainAt(camera.x, camera.z); // pod wodą Zalewu, stawu albo rzeki
      const under = flooded || sunk;
      const level = sunk ? terrainAt(camera.x, camera.z) : flood;
      water.visible = depth > 0 || sunk; // taflę Zalewu widać od spodu tylko dzięki niej
      rain.visible = !under && (state.weather === 1 || state.weather === 3);
      snow.visible = !under && state.weather === 2;
      if (rain.visible) fall(rain, camera, 24, daytimes ? 0.8 : 0.5, false, roofs);
      if (snow.visible) fall(snow, camera, 2.2, 0, true, roofs);
      water.material.color.set(sunk ? POND.color : god.liquid ?? 0x2b7fb8);
      water.material.emissive.setHex(sunk ? POND.shine : 0).multiplyScalar(1 - 0.85 * atmosphere.night.value); // od spodu tafla przepuszcza światło
      water.material.opacity = god.liquid ? 0.93 : 0.72;
      calm.value = god.liquid ? 0.25 : 1;
      water.position.set(camera.x, level, camera.z);

      bolt = Math.max(0, bolt - dt);
      untilBolt -= dt;
      const struck = state.weather === 3 && untilBolt <= 0;
      if (struck) [bolt, untilBolt] = [0.18, 2.5 + Math.random() * 5];

      if (!touched && !state.sky && !state.weather && !state.fog && !state.disco && !heat && !god.sky && !under && !cover) return false;
      touched = Boolean(state.sky || state.weather || state.fog || state.disco || heat || god.sky || under || cover); // gdy wszystko wyłączone, ostatni raz ustawiamy zwykłe światło
      const day = daytimes && DAYTIMES[state.sky];
      const look = day ? { sky: 0xffffff, haze: day.haze } : LOOKS[state.sky];
      const rainy = state.weather && !day ? RAINY : 1;
      const party = state.disco && tint.setHSL((time * 0.25) % 1, 0.9, 0.55);
      if (day) setDaytime(day, Boolean(party || god.sky || bolt > 0));
      for (const { light, full, color } of lights) {
        const [left, shade] = day ? (light.isDirectionalLight ? [day.sunLight, day.sunColor] : [day.skyLight, day.skyColor]) : [look.light, null];
        light.intensity = bolt > 0 ? full * 1.6 : full * left * rainy * (1 - cover * (light.isDirectionalLight ? 0.86 : 0.12));
        light.intensity *= 1 + heat * 0.5;
        light.color.copy(party || (shade === null ? color : white.setHex(shade))).lerp(FIRE, heat * 0.6);
      }
      scene.fog.color.copy(look.haze === null ? haze : white.setHex(look.haze));
      if (day) scene.fog.color.lerp(tint.setHex(day.grey), cover);
      else if (state.weather) scene.fog.color.multiplyScalar(0.75);
      if (party) scene.fog.color.copy(party);
      if (god.sky) scene.fog.color.lerp(tint.set(god.sky), 0.95);
      scene.fog.color.lerp(FIRE, heat * 0.75);
      if (under) scene.fog.color.copy(water.material.color).multiplyScalar(0.55);
      scene.background.copy(scene.fog.color);
      [scene.fog.near, scene.fog.far] = under ? [0, sunk ? POND.far : MURKY] : state.fog ? [4, 45] : [near, far];
      if (sky) {
        sky.visible = !state.fog && !under;
        sky.material.color.setHex(bolt > 0 ? 0xffffff : look.sky).multiplyScalar(bolt > 0 ? 1 : state.weather && !day ? 0.6 : 1);
        if (party) sky.material.color.copy(party);
        if (god.sky) sky.material.color.set(god.sky);
        sky.material.color.lerp(FIRE, heat * 0.85);
      }
      return struck;
    },
  };
}
