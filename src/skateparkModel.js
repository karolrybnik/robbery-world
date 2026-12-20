// Wygląd skateparku: betonowa płyta, kolorowe rampy, metalowe rurki na krawędziach i tablica.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { createBatch, flatShape } from './batch.js';
import { addPart } from './scooterParts.js';
import { PARK, RAMPS, arcLength, fromPark, parkSpot } from './skatepark.js';

const LIFT = 0.02; // tyle nad trawą leży beton
const CELL = 0.25; // rampy składają się z kwadratów o takim boku (metry)
const CONCRETE = 0xe5e7eb;

// Beton to rozjaśniony asfalt.
function concrete(extra) {
  const material = texturedMaterial('asfalt', 1, 1, 0xffffff, extra);
  if (material.map) material.color.multiplyScalar(4);
  return material;
}

// Wszystkie rampy to jedna siatka. Płaskie miejsca pomijamy, bo tam widać płytę.
function addRamps(scene) {
  const [positions, normals, uvs, colors, index] = [[], [], [], [], []];
  const points = new Map(); // miejsce → numer punktu
  const height = (u, v) => parkSpot(u, v).height;
  const color = new THREE.Color();
  const point = (i, j) => {
    const key = `${i},${j}`;
    if (points.has(key)) return points.get(key);
    const [u, v] = [i * CELL, j * CELL];
    const spot = parkSpot(u, v);
    const { x, z } = fromPark(u, v);
    const [du, dv] = [height(u - 0.1, v) - height(u + 0.1, v), height(u, v - 0.1) - height(u, v + 0.1)];
    const [a, b] = [fromPark(du, dv), fromPark(0, 0)];
    normals.push(...new THREE.Vector3(a.x - b.x, 0.2, a.z - b.z).normalize());
    positions.push(x, spot.height + LIFT, z);
    uvs.push(x / TILE.asfalt, z / TILE.asfalt);
    const flat = Math.hypot(du, dv) < 0.004; // podest na górze jest szary
    color.set(spot.ramp && !flat ? spot.ramp.color : CONCRETE);
    colors.push(color.r, color.g, color.b);
    points.set(key, points.size);
    return points.size - 1;
  };
  for (let i = -PARK.halfU / CELL; i < PARK.halfU / CELL; i++) {
    for (let j = -PARK.halfV / CELL; j < PARK.halfV / CELL; j++) {
      const corners = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
      if (!corners.some(([a, b]) => height(a * CELL, b * CELL) > 0)) continue;
      const [a, b, c, d] = corners.map(([p, q]) => point(p, q));
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', positions, 3], ['normal', normals, 3], ['uv', uvs, 2], ['color', colors, 3]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, concrete({ vertexColors: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Metalowe rurki na krawędziach. group = cały park: X = u, Z = v.
function addPipes(group) {
  const steel = plainMaterial(0xd1d5db, { roughness: 0.3, metalness: 0.5 });
  for (const r of RAMPS) {
    const run = arcLength(r.height);
    const y = r.height + LIFT;
    if (r.type === 'bowl') {
      const ring = addPart(group, new THREE.TorusGeometry(r.half - r.height - r.deck, 0.05, 8, 64), steel, r.foot, y, r.v);
      ring.rotation.x = Math.PI / 2;
    }
    const edges = { quarter: [run * r.way], spine: [run, run + 0.4] }[r.type] ?? [];
    for (const s of edges) {
      const pipe = addPart(group, new THREE.CylinderGeometry(0.05, 0.05, 2 * (r.half - r.height / PARK.side), 8), steel, r.foot + s, y, r.v);
      pipe.rotation.x = Math.PI / 2;
    }
  }
}

function addSign(group) {
  const post = plainMaterial(0x1f2937);
  const [u, v] = [12, -PARK.halfV - 0.6]; // na brzegu od strony pumptracka
  for (const side of [-1, 1]) addPart(group, new THREE.BoxGeometry(0.12, 3.2, 0.12), post, u + side * 2.2, 1.6, v);
  const board = new THREE.MeshBasicMaterial({ map: makeSignTexture('SKATEPARK', '#111827', '#f87171') });
  for (const way of [1, -1]) { // napis czytelny z obu stron
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), board);
    sign.position.set(u, 2.8, v + way * 0.08);
    sign.rotation.y = way > 0 ? 0 : Math.PI;
    group.add(sign);
  }
}

export function buildSkatepark(scene, map) {
  const ground = createBatch();
  const ring = map.skatepark;
  flatShape(ground, [0, 2, 4, 6].map((i) => [ring[i], ring[i + 1]]), LIFT, TILE.asfalt, CONCRETE);
  ground.addTo(scene, concrete());
  addRamps(scene);
  const group = new THREE.Group();
  group.position.set(PARK.x, 0, PARK.z);
  group.rotation.y = -PARK.turn;
  addPipes(group);
  addSign(group);
  scene.add(group);
}
