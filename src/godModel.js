// Wygląd rzeczy Boga: chmura pod nogami, deszcz rzeczy, olbrzymy, pioruny i ludzie albo auta zamienione w obrazki.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { toss } from './knock.js';
import { groundAt } from './pumptrack.js';

const DROPS = 420;
const RAIN = { side: 130, top: 80, speed: 14 }; // rzeczy spadają w takim pudełku dookoła kamery
const STATUES = 14; // tyle olbrzymów naraz, potem znika najstarszy
const STATUE = 42; // ich wysokość w metrach
const BOLTS = 24;
const TURN = 2.4; // kąt, który ładnie rozrzuca chmurki

const pictures = new Map(); // emoji → obrazek, każdy robimy raz
function picture(icon) {
  if (!pictures.has(icon)) {
    const canvas = makeCanvas(128, 128);
    const ctx = canvas.getContext('2d');
    ctx.font = '100px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 64, 70);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    pictures.set(icon, map);
  }
  return pictures.get(icon);
}

// Czysta, miękka, biała chmurka.
function softCloud() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  for (const [x, y, r] of [[64, 70, 56], [40, 76, 38], [88, 76, 38], [58, 50, 40], [80, 56, 34]]) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createGodModel(scene) {
  const add = (thing) => {
    thing.visible = false;
    thing.frustumCulled = false;
    scene.add(thing);
    return thing;
  };
  const cloud = add(new THREE.Group()); // puszysty pierścień: w środku jest dziura, żeby było widać ziemię
  const fluff = new THREE.SpriteMaterial({ map: softCloud(), transparent: true, opacity: 0.8, depthWrite: false, fog: false });
  for (let i = 0; i < 58; i++) {
    const near = i < 34;
    const puff = new THREE.Sprite(fluff);
    const far = near ? 10 + (i % 9) * 1.4 : 45 + ((i * 37) % 200);
    puff.position.set(Math.cos(i * TURN) * far, near ? -7 - (i % 4) : -30 + (i % 5) * 11, Math.sin(i * TURN) * far);
    puff.scale.setScalar(near ? 6 + (i % 5) * 1.3 : 26 + (i % 6) * 6);
    cloud.add(puff);
  }

  const spots = Array.from({ length: DROPS }, () => [Math.random(), Math.random(), Math.random()]);
  const places = new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3);
  const rain = add(new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 3, alphaTest: 0.35, fog: false })));
  rain.geometry.setAttribute('position', places);
  let time = 0;

  const statues = [];
  const white = () => new THREE.MeshBasicMaterial({ color: 0xe8f4ff, side: THREE.DoubleSide, fog: false, transparent: true });
  const bolts = Array.from({ length: BOLTS }, () => ({ left: 0, line: add(new THREE.Mesh(new THREE.BufferGeometry(), white())) }));
  let nextBolt = 0;

  const crowds = { people: [], cars: [] };
  // Obrazki zamiast ludzi albo aut. list = kto i gdzie, size = wysokość w metrach.
  function drawCrowd(kind, icon, list, size) {
    const crowd = crowds[kind];
    while (icon && crowd.length < list.length) crowd.push(add(new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: 0.3 }))));
    crowd.forEach((sprite, i) => {
      const one = list[i];
      sprite.visible = Boolean(icon && one);
      if (!sprite.visible) return;
      if (sprite.material.map !== picture(icon)) {
        sprite.material.map = picture(icon);
        sprite.material.needsUpdate = true;
      }
      const { y, roll } = toss(one);
      sprite.position.set(one.x, groundAt(one.x, one.z) + y + size * (one.down ? 0.3 : 0.5), one.z);
      sprite.material.rotation = one.down ? roll || Math.PI / 2 : 0;
      sprite.scale.setScalar(size);
    });
  }

  function drawRain(icon, camera) {
    rain.visible = Boolean(icon);
    if (!icon) return;
    if (rain.material.map !== picture(icon)) {
      rain.material.map = picture(icon);
      rain.material.needsUpdate = true;
    }
    const wrap = (v, size) => ((v % size) + size) % size;
    const floor = Math.max(groundAt(camera.x, camera.z), camera.y - RAIN.top / 2);
    spots.forEach(([a, b, c], i) => places.setXYZ(
      i,
      camera.x - RAIN.side / 2 + wrap(a * RAIN.side - camera.x, RAIN.side),
      floor + wrap(b * RAIN.top - time * RAIN.speed - floor, RAIN.top),
      camera.z - RAIN.side / 2 + wrap(c * RAIN.side - camera.z, RAIN.side),
    ));
    places.needsUpdate = true;
  }

  return {
    statue(icon, { x, z }) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(icon), alphaTest: 0.3, fog: false }));
      sprite.scale.setScalar(STATUE);
      sprite.position.set(x, groundAt(x, z) + STATUE * 0.46, z);
      scene.add(sprite);
      statues.push(sprite);
      if (statues.length > STATUES) scene.remove(statues.shift());
    },
    clearStatues() { scene.remove(...statues.splice(0)); },

    // Piorun z nieba: zygzak z wąskich trójkątów.
    bolt({ x, z }) {
      const bolt = bolts[nextBolt];
      nextBolt = (nextBolt + 1) % BOLTS;
      const ground = groundAt(x, z);
      const points = Array.from({ length: 14 }, (_, i) => {
        const wild = Math.min(i, 5) * 3;
        return [x + (Math.random() - 0.5) * wild, ground + i * 25, z + (Math.random() - 0.5) * wild];
      });
      const flat = [];
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        for (const [dx, dz] of [[0.6, 0], [0, 0.6]]) flat.push(a[0] - dx, a[1], a[2] - dz, a[0] + dx, a[1], a[2] + dz, ...b);
        flat.push(...a, b[0] - 0.5, b[1], b[2], b[0] + 0.5, b[1], b[2]);
      }
      bolt.line.geometry.dispose();
      bolt.line.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
      bolt.left = 0.5;
    },

    // state = ustawienia z god.js, up = czy jesteśmy teraz w chmurach.
    update(state, life, player, camera, up, dt) {
      time += dt;
      cloud.visible = up;
      fluff.color.set(state.cloud);
      cloud.position.set(player.x, groundAt(player.x, player.z) + player.y, player.z);
      drawRain(state.rain, camera);
      for (const bolt of bolts) {
        bolt.left -= dt;
        bolt.line.visible = bolt.left > 0;
        bolt.line.material.opacity = Math.max(0, bolt.left * 2);
      }
      drawCrowd('people', state.people, life.walkers, 2 * state.peopleSize);
      drawCrowd('cars', state.cars, life.cars.filter((car) => !car.police), 3 * state.carSize);
    },
  };
}
