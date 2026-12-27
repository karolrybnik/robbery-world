// Elektrownia Rybnik i wieże bazyliki na horyzoncie: kominy w biało-czerwone pasy, chłodnie, para i czerwone lampy w nocy.
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { makeCanvas } from './builders.js';
import { city } from './cityShader.js';
import { painted } from './landmark.js';
import { isChurch } from './church.js';
import { isPlant } from './mallPlan.js';
import { toPoints } from './marokoMap.js';
import { placeFar, plantShapes, standing } from './skyline.js';
import { terrainAt } from './terrain.js';
import { TOWER, radiusAt } from './towerPlan.js';

const PUFFS = 10; // obłoków pary nad jedną chłodnią
const plants = new Map(); // budynek z mapy → jego komin albo chłodnia

// Komin albo chłodnia budynku b (undefined = zwykły dom). Bazooka burzy ten model: fellTower.js.
export const plantOf = (b) => plants.get(b);

// Beton z zaciekami. Komin ma u góry pasy. v obrazka = wysokość.
const concrete = (striped) => painted(striped ? 'komin' : 'chlodnia', 256, 512, (c, w, h, random) => {
  c.fillStyle = '#b9b6ae';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = random() < 0.6 ? '#6f6b6322' : '#e6e3dc26';
    c.fillRect(random() * w, random() * h, 1 + random() * 5, 30 + random() * 150);
  }
  for (let y = 0; y < h; y += 16) {
    c.fillStyle = '#5a575022';
    c.fillRect(0, y, w, 1.5);
  }
  if (!striped) return;
  for (let i = 0; i < 7; i++) {
    c.fillStyle = i % 2 ? '#e9e5dc' : '#b5392f';
    c.fillRect(0, i * 34, w, 34);
  }
});

function shapeOf(shape) {
  const { kind, wide, h, spire } = shape;
  if (kind === 'spire') {
    const tower = new THREE.CylinderGeometry(wide * 0.68, wide * 0.68, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0);
    return [[tower, 0x9b5140], [new THREE.ConeGeometry(wide * 0.58, spire, 8).translate(0, h + spire / 2, 0), 0x86ac98]];
  }
  if (kind === 'chimney') return [[new THREE.CylinderGeometry(radiusAt(shape, h), radiusAt(shape, 0), h, 28, Math.round(h / TOWER.block)).translate(0, h / 2, 0), concrete(true)]];
  const curve = Array.from({ length: 19 }, (_, i) => new THREE.Vector2(radiusAt(shape, (i / 18) * h), (i / 18) * h));
  return [[new THREE.LatheGeometry(curve, 48), concrete(false)]];
}

// Zamiast mgły sceny własna mgiełka: rzecz stoi bliżej, niż jest naprawdę. Przy ziemi gęstsza, żeby dół nie wisiał w powietrzu.
function hazy(look, haze, tall) {
  const material = look.isMaterial ? look.clone() : new THREE.MeshStandardMaterial({ color: look, roughness: 0.9 });
  material.fog = false;
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { haze: haze.amount, hazeColor: haze.color, hazeTall: { value: tall } });
    shader.vertexShader = `varying float high; uniform float hazeTall;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n high=position.y/hazeTall;`)}`;
    shader.fragmentShader = `varying float high; uniform float haze; uniform vec3 hazeColor;\n${shader.fragmentShader.replace('#include <opaque_fragment>',
      '#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor,haze+(1.-haze)*smoothstep(.15,.6,haze)*smoothstep(.3,.0,high));')}`;
  };
  material.customProgramCacheKey = () => 'rybnik-haze';
  return material;
}

function puffTexture() {
  const tile = makeCanvas(128, 128);
  const c = tile.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [64 + Math.sin(i * 2.4) * (i % 7) * 5, 64 + Math.cos(i * 2.4) * (i % 6) * 5, 14 + (i % 5) * 4];
    const glow = c.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255,255,255,.17)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(tile);
}

// Zwraca funkcję na każdą klatkę: update(kamera).
export function buildSkyline(scene, map) {
  const rings = map.buildings.filter(isPlant).map((b) => {
    const ring = toPoints(b.p);
    const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]));
    return { b, x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, wide: Math.max(...xs) - Math.min(...xs) };
  });
  const spires = map.buildings.filter(isChurch).flatMap((b) => (b.t ?? []).map((t) => ({ kind: 'spire', x: t.at[0], z: t.at[1], wide: t.size, h: t.h, spire: t.spire })));
  const puff = puffTexture();
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff2a1c, fog: false });
  const bulb = new THREE.SphereGeometry(1, 8, 6);
  const things = [...plantShapes(rings), ...spires].map((shape) => {
    const haze = { amount: { value: 0 }, color: { value: scene.fog.color } };
    const group = new THREE.Group();
    const top = shape.h + (shape.spire ?? 0);
    for (const [geometry, look] of shapeOf(shape)) group.add(new THREE.Mesh(geometry, hazy(look, haze, top)));
    const shell = group.children[0];
    const lining = shape.b && hazy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), haze, top); // beton w środku, widać go w dziurze i w gruzie
    const lamps = new THREE.Group();
    if (shape.kind === 'chimney') {
      for (const y of [0.52, 0.76, 0.995]) {
        for (const side of [0, 1, 2, 3]) {
          const light = new THREE.Mesh(bulb, lamp);
          const r = radiusAt(shape, shape.h * y) + shape.wide * 0.01;
          light.position.set(Math.sin((side * Math.PI) / 2) * r, shape.h * y, Math.cos((side * Math.PI) / 2) * r);
          lamps.add(light);
        }
      }
      group.add(lamps);
    }
    const steam = shape.kind !== 'cooling' ? [] : Array.from({ length: PUFFS }, () => {
      const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false }));
      group.add(cloud);
      return cloud;
    });
    group.traverse((part) => { part.frustumCulled = false; });
    scene.add(group);
    // working: 1 = działa, 0 = zburzona, para właśnie się rozwiała.
    return { shape, group, shell, lining, working: 1, haze, lamps, steam, spot: { x: shape.x, y: terrainAt(shape.x, shape.z), z: shape.z } };
  });
  plants.clear();
  for (const thing of things) if (thing.shape.b) plants.set(thing.shape.b, thing);
  const white = new THREE.Color();

  return ({ position: eye }) => {
    const { time, glow, lamps: night } = atmosphere;
    const foggy = scene.fog.far < 100; // gęsta mgła albo pod wodą: niczego nie widać
    for (const { shape, group, haze, lamps, steam, spot, working } of things) {
      const { x, y, z, scale, haze: amount } = placeFar(spot, eye);
      group.visible = !foggy && (shape.kind !== 'spire' || scale < 1); // z bliska stoi prawdziwa bazylika
      if (!group.visible) continue;
      group.position.set(x, y, z);
      const left = standing(spot, city.ruinAt.value, city.ruinLow.value);
      group.scale.set(scale, scale * left, scale);
      haze.amount.value = amount;
      lamps.visible = left > 0.9 && working === 1 && night.value > 0.2 && Math.sin(time.value * 2.6) > -0.3;
      if (lamps.visible) { // z daleka lampa nie może być mniejsza od piksela
        const size = Math.max(1.4, Math.hypot(spot.x - eye.x, spot.z - eye.z) * 0.0024);
        for (const light of lamps.children) light.scale.setScalar(size);
      }
      steam.forEach((cloud, i) => {
        cloud.visible = left > 0.9 && working > 0;
        const age = (time.value / 26 + i / PUFFS) % 1;
        const size = shape.wide * (0.55 + age * 1.5);
        cloud.position.set(age ** 1.3 * 190 + Math.sin(i * 5 + time.value * 0.1) * 6, shape.h - 6 + age ** 0.8 * 170, age * 60);
        cloud.scale.set(size, size * 0.86, 1);
        cloud.material.rotation = i * 1.9 + time.value * 0.03;
        cloud.material.opacity = Math.min(1, age * 9) * (1 - age) ** 1.2 * (1 - amount * 0.55) * working;
        cloud.material.color.copy(white.setRGB(1, 1, 1).multiply(glow.value)).lerp(scene.fog.color, amount * 0.6);
      });
      group.updateMatrixWorld(true);
    }
  };
}
