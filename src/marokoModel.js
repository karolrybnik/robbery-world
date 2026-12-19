// Wygląd mapy Escooter Life (trzy dzielnice Rybnika): trawa, ulice, bloki, drzewa i szary mur. Dane z assets/maps/maroko-nowiny.json.
// Wszystko z jednego rodzaju (np. wszystkie ściany) to jeden duży model, dzięki temu gra się nie tnie.
import * as THREE from 'three';
import { addLights, sunFollower } from './world.js';
import { plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { WALL_HEIGHT, toPoints } from './marokoMap.js';
import { bothSidesLit, createBatch, flatShape, flatTriangle, wallPiece } from './batch.js';
import { edgesOf, lengthOf } from './marokoFacades.js';
import { buildBuildings } from './marokoBuildings.js';

const HAZE = 0xafd4f6; // kolor nieba przy ziemi: w nim znikają dalekie budynki

// Pas ulicy o podanej szerokości, z okrągłymi łączeniami na zakrętach.
export function addStrip(batch, points, width, y, tile) {
  const r = width / 2;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) continue;
    const nx = (-(b[1] - a[1]) / length) * r;
    const nz = ((b[0] - a[0]) / length) * r;
    const corners = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
    flatTriangle(batch, corners[0], corners[1], corners[2], y, tile);
    flatTriangle(batch, corners[0], corners[2], corners[3], y, tile);
  }
  for (const [x, z] of points) {
    const corner = (k) => [x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r];
    for (let k = 0; k < 8; k++) flatTriangle(batch, [x, z], corner(k), corner(k + 1), y, tile);
  }
}

// Przerywana linia na środku głównej ulicy: 3 m kreski, 3 m przerwy.
export function addDashes(batch, points, y) {
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) continue;
    const at = (s) => [a[0] + ((b[0] - a[0]) * s) / length, a[1] + ((b[1] - a[1]) * s) / length];
    for (let s = -(walked % 6); s < length; s += 6) {
      const [from, to] = [Math.max(0, s), Math.min(length, s + 3)];
      if (to > from) addStrip(batch, [at(from), at(to)], 0.2, y, 1);
    }
    walked += length;
  }
}

// Ziemia i ulice leżą prawie na tej samej wysokości, więc rysujemy je po kolei (order), bez migotania.
function buildGround(scene, map) {
  const layers = { grass: createBatch(), sidewalk: createBatch(), asphalt: createBatch(), lines: createBatch() };
  flatShape(layers.grass, toPoints(map.wall), 0, TILE.trawnik);
  for (const ring of map.parkings) flatShape(layers.asphalt, toPoints(ring), 0.02, TILE.asfalt);
  for (const ring of map.squares) flatShape(layers.sidewalk, toPoints(ring), 0.01, TILE.kostka); // Rynek i inne place
  for (const track of map.tracks) addStrip(layers.asphalt, toPoints(track), 2, 0.02, TILE.asfalt); // pumptrack
  for (const road of map.roads) {
    const points = toPoints(road.p);
    if (road.t !== 'service') addStrip(layers.sidewalk, points, road.w + (road.t === 'road' ? 4 : 0), 0.01, TILE.kostka);
    if (road.t !== 'path') addStrip(layers.asphalt, points, road.w, 0.02, TILE.asfalt);
    if (road.lined) addDashes(layers.lines, points, 0.03);
  }
  const extra = { depthWrite: false };
  layers.grass.addTo(scene, texturedMaterial('trawnik', 1, 1, 0xe4e8d0, extra), { order: -4 });
  layers.sidewalk.addTo(scene, texturedMaterial('kostka', 1, 1, 0xffffff, extra), { order: -3 });
  layers.asphalt.addTo(scene, texturedMaterial('asfalt', 1, 1, 0xffffff, extra), { order: -2 });
  layers.lines.addTo(scene, plainMaterial(0xffffff, extra), { order: -1 });
}

// Drzewo to trzy skrzyżowane obrazki. Jeden model narysowany setki razy, każde drzewo trochę inne.
function treeGeometry() {
  const geometry = new THREE.BufferGeometry();
  const square = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]];
  const turns = [0, 1, 2].map((k) => (k * Math.PI) / 3);
  const points = turns.flatMap((t) => square.map(([x, y]) => [x * Math.cos(t), y, x * Math.sin(t)]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0, 1, 0]), 3)); // równe światło z góry
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(turns.flatMap(() => square.flatMap(([x, y]) => [x + 0.5, y])), 2));
  return geometry;
}

// list = [x, z, x, z, ...]
export function addTrees(scene, list) {
  const spots = toPoints(list);
  const leaves = bothSidesLit(texturedMaterial('drzewo', 1, 1, 0xffffff, { alphaTest: 0.4 }));
  const trees = new THREE.InstancedMesh(treeGeometry(), leaves, spots.length);
  const tree = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    const size = 6 + ((i * 37) % 10) * 0.35; // od 6 do 9 metrów
    tree.position.set(x, -0.05, z);
    tree.rotation.y = i * 1.7;
    tree.scale.set(size, size, size);
    tree.updateMatrix();
    trees.setMatrixAt(i, tree.matrix);
  });
  trees.castShadow = true;
  scene.add(trees);
}

// Szary mur na końcu dzielnicy. Widać go tylko od środka, bo za nim nic nie ma.
function buildWall(scene, map) {
  const wall = createBatch();
  for (const [a, b] of edgesOf(toPoints(map.wall))) {
    const u = [0, Math.max(1, Math.round(lengthOf([a, b]) / TILE.mur))];
    wallPiece(wall, { a, b, y: [0, WALL_HEIGHT], u, v: [0, 1] }, 0xffffff, true);
  }
  wall.addTo(scene, texturedMaterial('mur', 1, 1, 0xffffff, { emissive: 0x2c2c2c })); // lekko świeci, żeby w cieniu też był szary
}

// Niebo z chmurami: połowa wielkiej kuli, która zawsze jest dookoła kamery.
function buildSky(scene) {
  const { map } = texturedMaterial('niebo', 1, 1);
  if (!map) return;
  map.wrapS = THREE.MirroredRepeatWrapping; // dwa razy dookoła, bez widocznego łączenia
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.onBeforeRender = (renderer, _scene, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
    sky.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sky.matrixWorld);
  };
  scene.add(sky);
}

// Buduje całą dzielnicę. Zwraca funkcję, dzięki której słońce (i cienie) idzie za graczem.
export function buildMaroko(scene, map) {
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 150, 520);
  const sun = addLights(scene);
  scene.add(new THREE.AmbientLight(0xffffff, 1.1)); // jaśniejsze cienie: żółty blok w cieniu dalej jest żółty
  buildSky(scene);
  buildGround(scene, map);
  buildBuildings(scene, map);
  addTrees(scene, map.trees);
  buildWall(scene, map);
  return sunFollower(sun);
}
