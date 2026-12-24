// Mapa okolicy widzianej z góry, dla odbić w szybach (districtLandscape.js), trawnika i kęp trawy.
// R = wysokość dachu lub korony nad ziemią, G = drzewo, B = teren bez trawy (trochę mniej = woda), A = wysokość samej ziemi.
// Rysuje się po kawałku, razem z kwadratami miasta, więc działa w całym Rybniku.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { districtPilot } from './districtGraphics.js';
import { facadePlan, pilotModel } from './districtPilot.js';
import { boxOf } from './grid.js';
import { toPoints } from './marokoMap.js';
import { TILE_SIZE } from './rybnikCity.js';
import { SPAN, cornerOf, encodeLand, isOpen, pixelAt } from './landscapeGrid.js';
import { terrainAt } from './terrain.js';

const PAVED = '#0000ff';
const WATER = '#0000a0'; // odbija niebo, więc w szybach też je widać
const MARGIN = 10; // metry: rzeczy zza granicy kwadratu, które na niego zachodzą

export function createLandscapeMap(city) {
  const pilot = districtPilot();
  const data = new Uint8Array(SPAN * SPAN * 4);
  const texture = new THREE.DataTexture(data, SPAN, SPAN);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  const waters = city.water.map((ring) => ({ ring, box: boxOf(ring) }));
  const paved = (city.paved ?? []).map((ring) => ({ ring, box: boxOf(ring) }));
  const canvas = makeCanvas(TILE_SIZE, TILE_SIZE);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  let fresh = []; // kwadraty narysowane, ale jeszcze niewysłane na kartę graficzną

  const path = (points) => {
    c.beginPath();
    for (const [x, z] of points) c.lineTo(x, z);
  };
  const area = (ring) => { path(toPoints(ring)); c.fill(); };

  function drawBuilding(b, extra) {
    const ring = toPoints(b.p);
    const model = pilotModel(pilot, b, extra);
    let height = b.h;
    if (model) {
      const plan = facadePlan(b, model);
      height = plan.h;
      if (model.drive) { path(model.drive); c.fill(); }
      if (model.front !== undefined) { // chodniki do drzwi
        const [[x, z], [a, d]] = [ring[model.front], ring[(model.front + 1) % ring.length]];
        const w = Math.hypot(a - x, d - z);
        const count = Math.max(1, Math.round(w / (plan.block ? 3.05 : 3.55)));
        c.lineWidth = 2.2;
        for (const [col, depth] of model.ways) {
          const [u, v] = [x + (a - x) * (col + 0.5) / count, z + (d - z) * (col + 0.5) / count];
          path([[u, v], [u + (d - z) * depth / w, v - (a - x) * depth / w]]);
          c.stroke();
        }
      }
    }
    path(ring);
    c.fillStyle = `rgb(${Math.min(255, Math.round(height * 4))},0,255)`;
    c.fill();
    c.fillStyle = PAVED;
  }

  function drawTree(x, z, h) {
    c.fillStyle = `rgb(${Math.round(h * 4)},255,0)`;
    c.beginPath();
    c.arc(x, z, Math.min(h * 0.26, 5), 0, Math.PI * 2);
    c.fill();
  }

  // around = ten kwadrat i jego sąsiedzi. extra = dokładne budynki z doczytanej paczki.
  function draw(tile, around, extra) {
    const [x0, z0] = [tile.x - TILE_SIZE / 2, tile.z - TILE_SIZE / 2];
    const box = { minX: x0 - MARGIN, maxX: x0 + TILE_SIZE + MARGIN, minZ: z0 - MARGIN, maxZ: z0 + TILE_SIZE + MARGIN };
    const near = (x, z) => x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = 'black';
    c.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    c.translate(-x0, -z0);
    c.strokeStyle = c.fillStyle = PAVED;
    c.lineCap = c.lineJoin = 'round';
    for (const road of city.find.roads.inBox(box)) {
      c.lineWidth = road.w + (road.t === 'road' ? 5 : 1);
      path(toPoints(road.p));
      c.stroke();
    }
    c.lineWidth = 7; // tory: na podsypce trawa nie rośnie
    for (const line of city.find.rails?.inBox(box) ?? []) {
      path(toPoints(line));
      c.stroke();
    }
    for (const { parkings, squares } of around) [...parkings, ...squares].forEach(area);
    const areas = (list) => {
      for (const { ring, box: b } of list) if (b.maxX > box.minX && b.minX < box.maxX && b.maxZ > box.minZ && b.minZ < box.maxZ) area(ring);
    };
    areas(paved); // stadion: na torze i murawie nie rosną kępy trawy
    c.fillStyle = WATER;
    areas(waters);
    c.fillStyle = PAVED;
    for (const b of city.find.buildings.inBox(box)) drawBuilding(b, extra);
    for (const { key, trees } of around) {
      const added = pilot.trees.get(key);
      added?.heights.forEach((h, i) => near(added.positions[i * 2], added.positions[i * 2 + 1]) && drawTree(added.positions[i * 2], added.positions[i * 2 + 1], h));
      for (let i = 0; i < trees.length; i += 2) if (near(trees[i], trees[i + 1])) drawTree(trees[i], trees[i + 1], 7);
    }
    const picture = c.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
    const line = TILE_SIZE * 4;
    for (let j = 0; j < TILE_SIZE; j++) data.set(picture.subarray(j * line, (j + 1) * line), pixelAt(x0, z0 + j));
    for (let j = 0; j < TILE_SIZE; j += 2) {
      for (let i = 0; i < TILE_SIZE; i += 2) { // teren mierzymy co 2 m, tak jak model NMT
        const land = encodeLand(terrainAt(x0 + i + 1, z0 + j + 1));
        for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) data[pixelAt(x0 + i + di, z0 + j + dj) + 3] = land;
      }
    }
    fresh.push(cornerOf(tile));
  }

  return {
    texture,
    draw,
    open: (x, z) => isOpen(data, x, z),
    // Przed rysowaniem klatki: wysyła same nowe kwadraty, a nie całe 16 MB.
    send(renderer) {
      for (const corner of fresh) {
        const from = new THREE.Vector2(corner.x, corner.y);
        renderer.copyTextureToTexture(texture, texture, new THREE.Box2(from, from.clone().addScalar(TILE_SIZE)), from);
      }
      fresh = [];
    },
  };
}
