// Wygląd wnętrz bloków: klatka piętro po piętrze, winda, mieszkania i murek na dachu. Kształty i światło: tools/interiors.
// Światło jest wypalone w obrazku, więc wnętrze nie dokłada lamp do gry i wygląda tak samo w dzień i w nocy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCanvas } from './builders.js';
import { createBatch, wallPiece } from './batch.js';
import { homeAt, levelName, levelTitle } from './blockPlan.js';
import { PARAPET, inLift, levelOf } from './blockInside.js';
import { BOARD, buttons } from './blockLift.js';
import { edgesOf, lengthOf } from './marokoFacades.js';

const FOLDER = 'assets/interiors/';
const PATTERNS = { terrazzo: 'lastryko', parquet: 'klepka', tiles: 'plytki' };
const PAINTS = [0x8fae8c, 0xd9c48a, 0x8fa9bd, 0xc9a58c, 0xa9b7a0, 0xb9b4c9]; // farba olejna na dole ścian
const FLATS = ['prl', 'nowe', 'remont', 'biuro'];
const ROOMS = ['parter', 'pietro', 'dach', 'winda', 'skrzydlo', 'drzwi', ...FLATS];

let kit = null; // { shape, parts, look } po wczytaniu
let loading = null;
export const blockKit = () => kit;
export function loadBlockKit() {
  loading ??= load().then((ready) => { kit = ready; }).catch((error) => {
    console.warn('Nie udało się wczytać wnętrz bloków.', error);
    setTimeout(() => { loading = null; }, 20000); // spróbujemy później
  });
  return loading;
}

async function load() {
  const [file, shape] = await Promise.all([
    new GLTFLoader().loadAsync(`${FOLDER}blok.glb`),
    fetch(`${FOLDER}blok.json`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
  ]);
  const pictures = new THREE.TextureLoader();
  const patterns = Object.fromEntries(await Promise.all(Object.entries(PATTERNS).map(async ([name, picture]) => {
    const map = await pictures.loadAsync(`${FOLDER}${picture}.webp`);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return [name, map];
  })));
  const lights = Object.fromEntries(await Promise.all(ROOMS.map(async (name) => {
    const map = await pictures.loadAsync(`${FOLDER}${name}.webp`);
    map.flipY = false;
    map.channel = 1;
    map.colorSpace = THREE.SRGBColorSpace;
    return [name, map];
  })));
  const materials = new Map();
  function materialOf(name, room) {
    const key = `${name} ${room}`;
    if (materials.has(key)) return materials.get(key);
    let material;
    if (name === 'glass') material = new THREE.MeshBasicMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
    else if (name === 'lamp') material = new THREE.MeshBasicMaterial({ vertexColors: true });
    else material = new THREE.MeshBasicMaterial({ vertexColors: true, map: patterns[name] ?? null, lightMap: lights[room], lightMapIntensity: Math.PI });
    material.name = name;
    // Podłoga i ściana klatki zachodzą kilka centymetrów na mieszkanie. Wygrywa mieszkanie, więc nic nie miga.
    if (FLATS.includes(room)) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    materials.set(key, material);
    return material;
  }
  const parts = {}; // nazwa modułu → [{ geometry, material }]
  for (const node of [...file.scene.children]) {
    const meshes = [];
    node.traverse((thing) => { if (thing.isMesh) meshes.push(thing); });
    parts[node.name] = meshes.map(({ geometry: shape3d, material }) => {
      const name = material.name.split('.')[0];
      const geometry = ROOMS.includes(node.name) ? shape3d : shape3d.toNonIndexed();
      if (geometry !== shape3d) geometry.computeVertexNormals(); // to oświetla słońce, więc musi wiedzieć, w którą stronę patrzy
      return { geometry, name, material: ROOMS.includes(node.name) ? materialOf(name, node.name) : null };
    });
  }
  return { shape, parts, materials };
}

function picture(width, height, draw) {
  const canvas = makeCanvas(width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const paint = () => { draw(canvas.getContext('2d'), width, height); map.needsUpdate = true; };
  paint();
  return { map, paint };
}

// Wnętrze jednej klatki. Zwraca { update(visit, look), remove() }.
export function showBlock(scene, visit) {
  const { e, shape, rise } = visit;
  const paint = PAINTS[e.seed % PAINTS.length];
  const root = new THREE.Group();
  root.position.set(e.x, e.y, e.z);
  root.rotation.y = e.turn;
  scene.add(root);
  const own = []; // to, co trzeba potem zwolnić
  const painted = new Map(); // farba tego bloku

  function part(name, parent) {
    const group = new THREE.Group();
    for (const { geometry, material, name: look } of kit.parts[name]) {
      let used = material;
      if (look === 'paint') {
        if (!painted.has(material)) painted.set(material, Object.assign(material.clone(), { color: new THREE.Color(paint) }));
        used = painted.get(material);
      }
      const mesh = new THREE.Mesh(geometry, used);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    group.scale.set(e.wide * e.side, e.tall, 1);
    parent.add(group);
    return group;
  }
  function plate(width, height, map, x, y, z) { // napis: nie może być odbity w lustrze
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true }));
    mesh.position.set(x * e.side * e.wide, y, z);
    own.push(mesh.geometry, mesh.material);
    return mesh;
  }

  const levels = new Map(); // poziom → { group, leaves, door }
  function build(level) {
    const group = new THREE.Group();
    group.position.y = level * rise;
    part(level === 0 ? 'parter' : level === e.last ? 'dach' : 'pietro', group);
    const home = homeAt(e, level);
    if (home) part(home, group);
    const leaves = [0, 1].map(() => part('skrzydlo', group));
    let door = null;
    if (!(level === e.last && e.roof)) {
      door = part('drzwi', group);
      door.position.set(shape.door.x * e.side * e.wide, 0, -(shape.door.y - shape.door.wide / 2));
    }
    const { map } = picture(256, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#26323c';
      ctx.textAlign = 'center';
      ctx.font = 'bold 82px Arial';
      ctx.fillText(levelName(e, level) === 'D' ? '▲' : levelName(e, level), w / 2, 76);
      ctx.font = 'bold 25px Arial';
      ctx.fillText(levelTitle(e, level), w / 2, 114);
    });
    own.push(map);
    group.add(plate(0.66, 0.33, map, -1.02, 1.75, -shape.lift.front + 0.012));
    root.add(group);
    return { group, leaves, door };
  }

  const cabin = new THREE.Group();
  part('winda', cabin);
  const list = buttons(e.last);
  let shown = '';
  let state = { goal: null, hover: null, level: 0 };
  const board = picture(384, Math.round((384 * BOARD.h) / BOARD.w), (ctx, w, h) => {
    const k = w / BOARD.w;
    ctx.fillStyle = '#4b5157';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#120b08';
    ctx.fillRect(w * 0.14, k * 0.03, w * 0.72, k * 0.115);
    ctx.fillStyle = '#ff7b2e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${k * 0.09}px Consolas, monospace`;
    ctx.fillText(state.arrow + levelName(e, state.level), w / 2, k * 0.092);
    for (const b of list) {
      const [x, y, r] = [b.x * k, h - b.y * k, (b.size * k) / 2];
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
      ctx.fillStyle = b.level === state.goal ? '#ffb45e' : b.level === state.hover ? '#ffffff' : '#cdd3d8';
      ctx.fill();
      ctx.lineWidth = r * 0.12;
      ctx.strokeStyle = '#23282c';
      ctx.stroke();
      ctx.fillStyle = '#1b1f23';
      ctx.font = `bold ${r * 0.92}px Arial`;
      ctx.fillText(levelName(e, b.level), x, y + r * 0.05);
    }
  });
  own.push(board.map);
  cabin.add(plate(BOARD.w, BOARD.h, board.map, BOARD.x, BOARD.y + BOARD.h / 2, -(shape.lift.y[1] - 0.03)));
  root.add(cabin);
  if (e.roof) root.add(parapet(visit, own));

  return {
    // hover = guzik, na który patrzy gracz.
    update(now, hover) {
      const level = levelOf(now);
      for (let l = Math.max(0, level - 2); l <= Math.min(e.last, level + 2); l++) if (!levels.has(l)) levels.set(l, build(l));
      for (const [l, { group, leaves, door }] of levels) {
        group.visible = Math.abs(l - level) <= 2;
        const open = now.lift.goal === null || now.lift.open > 0 ? (now.lift.level === l && Math.abs(now.lift.y - l * rise) < 0.05 ? now.lift.open : 0) : 0;
        leaves[0].position.x = open * shape.lift.open * 0.98 * e.side * e.wide;
        leaves[1].position.x = -shape.lift.open * (1 + open * 0.98) * e.side * e.wide;
        if (door) door.rotation.y = -e.side * (now.doors.get(l) ?? 0) * 1.75;
      }
      cabin.position.y = now.lift.y;
      cabin.visible = inLift(now) || now.lift.open > 0 || Math.abs(now.lift.y - now.me.y) < 5;
      state = { goal: now.lift.goal, hover, level: now.lift.level, arrow: now.lift.goal === null ? '' : now.lift.goal * rise > now.lift.y ? '↑' : '↓' };
      const key = JSON.stringify(state);
      if (key !== shown) board.paint();
      shown = key;
    },
    remove() {
      root.removeFromParent();
      for (const thing of own) thing.dispose();
      for (const material of painted.values()) material.dispose();
    },
  };
}

// Murek dookoła dachu: widać go, gdy ktoś jest w tym bloku.
let concrete = null;
function parapet({ e, ring, rise }, own) {
  const batch = createBatch();
  const [low, high] = [e.last * rise + e.y - 0.05, e.last * rise + e.y + PARAPET.height];
  for (const [a, b] of edgesOf(ring)) {
    const long = lengthOf([a, b]);
    if (long < 0.05) continue;
    const inward = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long].map((v) => v * PARAPET.thick);
    const [c, d] = [[a[0] + inward[0], a[1] + inward[1]], [b[0] + inward[0], b[1] + inward[1]]];
    wallPiece(batch, { a, b, y: [low, high], u: [0, 1], v: [0, 1] }, 0xb4afa4);
    wallPiece(batch, { a: d, b: c, y: [low, high], u: [0, 1], v: [0, 1] }, 0xa9a499);
    for (const [x, z] of [a, d, b, a, c, d]) batch.point(x, high, z, [0, 1, 0], 0, 0, 0x74787a);
  }
  concrete ??= new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
  const group = new THREE.Group();
  batch.addTo(group, concrete, { shadow: true });
  group.traverse((thing) => { if (thing.geometry) own.push(thing.geometry); });
  group.position.set(-e.x, -e.y, -e.z); // batch liczy w świecie
  const turned = new THREE.Group();
  turned.rotation.y = -e.turn;
  turned.add(group);
  return turned;
}
