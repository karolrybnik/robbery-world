// Opuszczony Praktiker przy Żorskiej 16, żółto-niebieski, z szybami i otwartym wejściem. W środku puste regały, kasy i lampy.
// Budynek ma w danych pole closed (tools/buildRybnik.js). Miejsca drzwi, okien i regałów: praktiker.js.
import * as THREE from 'three';
import { bothSidesLit, createBatch, flatShape, wallPiece } from './batch.js';
import { makeCanvas, plainMaterial } from './builders.js';
import { edgesOf, lengthOf } from './marokoFacades.js';
import { onWall } from './orzepowicka18Model.js';
import { COUNTERS, DOOR, SHELF, SHELVES, WINDOW, shopFrame, wallParts } from './praktiker.js';
import { addPart, mergeParts } from './scooterParts.js';

const YELLOW = '#f2c40f';
const BLUE = '#1f4fa3';
const BAND = 3; // wysokość niebieskiego pasa pod dachem
const BROKEN = 6; // co która szyba jest wybita
const FONT = 'system-ui, sans-serif';
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Przezroczysty obrazek na ścianie. paint(ctx) = co na nim narysować.
function addPicture(wall, { width, height, x, y, z = 0.06, pixels }, paint) {
  const canvas = makeCanvas(pixels, Math.round((pixels * height) / width));
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const picture = addPart(wall, new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 1 }), x, y, z);
  picture.castShadow = false;
  picture.userData.own = true; // obrazek znika razem z budynkiem
}

// Litery szyldu: jedna wisi krzywo, a po jednej został tylko brudny ślad.
function paintName(ctx) {
  ctx.font = `900 190px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...'PRAKTIKER'].forEach((letter, i) => {
    ctx.save();
    ctx.translate(110 + i * 150, i === 5 ? 155 : 128);
    if (i === 5) ctx.rotate(0.38);
    ctx.fillStyle = i === 7 ? 'rgba(10, 20, 45, 0.45)' : '#ffd21f';
    ctx.fillText(letter, 0, 0);
    ctx.restore();
  });
  ctx.globalCompositeOperation = 'source-atop'; // zacieki tylko na literach
  ctx.fillStyle = 'rgba(70, 60, 45, 0.22)';
  for (let i = 0; i < 26; i++) ctx.fillRect((i * 271) % 1400, (i * 37) % 60, 5 + (i % 4) * 3, 90 + ((i * 53) % 120));
}

function paintGraffiti(ctx) {
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.font = `italic 900 150px ${FONT}`;
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#1b1b22';
  ctx.fillStyle = '#d9468f';
  ctx.strokeText('RYBNIK', 330, 170);
  ctx.fillText('RYBNIK', 330, 170);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#3aa6b9';
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) ctx.lineTo(40 + i * 10, 215 + Math.sin(i * 0.8) * 18);
  ctx.stroke();
}

// Wózek sklepowy: kosz z kratek. tipped = przewrócony na bok.
function addCart(wall, x, z, turn, tipped, looks) {
  const cart = new THREE.Group();
  for (const [w, h, d, px, py, pz] of [[0.5, 0.03, 0.8, 0, 0.5, 0], [0.5, 0.35, 0.03, 0, 0.68, 0.4], [0.5, 0.35, 0.03, 0, 0.68, -0.4],
    [0.03, 0.35, 0.8, 0.25, 0.68, 0], [0.03, 0.35, 0.8, -0.25, 0.68, 0], [0.45, 0.04, 0.7, 0, 0.16, 0], [0.56, 0.05, 0.05, 0, 1, -0.5]]) {
    addPart(cart, box(w, h, d), looks.cart, px, py, pz);
  }
  for (const [px, pz] of [[0.2, 0.3], [-0.2, 0.3], [0.2, -0.3], [-0.2, -0.3]]) addPart(cart, box(0.04, 0.45, 0.04), looks.cart, px, 0.28, pz);
  cart.position.set(x, tipped ? 0.28 : 0, z);
  cart.rotation.set(0, turn, tipped ? Math.PI / 2 : 0);
  wall.add(cart);
}

let materials = null; // wspólne, bo budynek może powstawać wiele razy
const makeLooks = () => materials ??= {
  shell: bothSidesLit(plainMaterial(0xffffff, { roughness: 0.9 })), // ściany widać też od środka
  glass: plainMaterial(0xa9d3ea, { transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }),
  blue: plainMaterial(0x1f4fa3, { roughness: 0.7 }), board: plainMaterial(0xe0a81c, { roughness: 0.8 }), white: plainMaterial(0xd9d9d4, { roughness: 0.8 }),
  carton: plainMaterial(0xa8814f, { roughness: 1 }), cart: plainMaterial(0x8b8f94, { roughness: 0.6 }), lamp: plainMaterial(0xffffff, { emissive: 0xdfe8ff, emissiveIntensity: 0.8 }),
};

// Ściana z oknami i drzwiami: żółta, niebieska przy ziemi, pod dachem i w ramach okien.
function buildWall(shell, glass, [a, b], h, door) {
  const length = lengthOf([a, b]);
  const along = (u) => [a[0] + ((b[0] - a[0]) * u) / length, a[1] + ((b[1] - a[1]) * u) / length];
  const add = (batch, from, to, y, color) => { if (to - from > 0.01) wallPiece(batch, { a: along(from), b: along(to), y, u: [0, 1], v: [0, 1] }, color); };
  wallParts(length, door).forEach(({ from, to, kind }, i) => {
    const top = { wall: 0, door: DOOR.height, window: WINDOW.high }[kind];
    if (kind === 'wall') add(shell, from, to, [0, WINDOW.low], BLUE);
    if (kind === 'wall') add(shell, from, to, [WINDOW.low, h - BAND], YELLOW);
    else add(shell, from, to, [top, h - BAND], YELLOW);
    add(shell, from, to, [h - BAND, h], BLUE);
    if (kind !== 'window') return;
    add(shell, from, to, [0, WINDOW.low], BLUE);
    const pane = (to - from) / 3;
    for (let k = 0; k < 3; k++) {
      const [left, right] = [from + pane * k, from + pane * (k + 1)];
      add(shell, left, left + 0.1, [WINDOW.low, WINDOW.high], BLUE); // rama
      add(shell, right - 0.1, right, [WINDOW.low, WINDOW.high], BLUE);
      add(shell, left + 0.1, right - 0.1, [WINDOW.high - 0.12, WINDOW.high], BLUE);
      if ((i * 3 + k) % BROKEN !== 1) add(glass, left + 0.1, right - 0.1, [WINDOW.low, WINDOW.high - 0.12], '#ffffff');
    }
  });
}

function addShelf(group, x, { u, d, l }, i, looks) {
  for (const way of [-1, 1]) for (let k = 0; k <= 3; k++) addPart(group, box(0.08, SHELF.height, 0.08), looks.blue, x(u) + way * 0.55, SHELF.height / 2, -(d + (l * k) / 3));
  for (const y of [0.15, 1.1, 2.05, 2.95]) addPart(group, box(SHELF.width, 0.06, l), looks.board, x(u), y, -(d + l / 2));
  for (let k = 0; k < 4; k++) { // na prawie pustych półkach zostało parę kartonów
    if ((i + k) % 3) addPart(group, box(0.6, 0.45, 0.7), looks.carton, x(u) + ((k % 2) - 0.5) * 0.4, [0.4, 1.35, 2.3][(i + k) % 3], -(d + 1.5 + k * 3.6), 0, (i * 3 + k) * 0.4);
  }
}

function addAisleSign(group, text, x, z) {
  addPicture(group, { width: 5, height: 1, x, y: 4.6, z, pixels: 640 }, (ctx) => {
    ctx.fillStyle = BLUE;
    ctx.fillRect(0, 0, 640, 128);
    ctx.fillStyle = '#ffd21f';
    ctx.font = `900 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(text, 320, 94, 600);
  });
}

export function buildPraktiker(scene, building) {
  const { ring, front, length, door } = shopFrame(building);
  const { h } = building;
  const looks = makeLooks();
  const [shell, glass, roof] = [createBatch(), createBatch(), createBatch()];
  for (const edge of edgesOf(ring)) buildWall(shell, glass, edge, h, edge[0] === front[0] ? door : null);
  flatShape(shell, ring, 0.03, 1, '#a9a69d'); // podłoga
  flatShape(roof, ring, h - 0.02, 1, '#6f7276'); // dach, od środka sufit
  shell.addTo(scene, looks.shell, { shadow: true });
  glass.addTo(scene, looks.glass, { order: 1 });
  const top = new THREE.Group();
  roof.addTo(top, looks.shell, { shadow: true });
  for (const mesh of top.children) mesh.receiveShadow = false; // cień dachu na nim samym robiłby paski
  scene.add(top);

  const { group, x } = onWall(scene, front);
  const middle = length / 2;
  const parts = new THREE.Group(); // wszystko bez obrazków, sklejone w kilka brył
  addPart(parts, box(DOOR.width + 2, 0.35, 2.4), looks.blue, x(middle), DOOR.height + 0.3, 1.2); // daszek
  for (const side of door) addPart(parts, box(0.25, DOOR.height, 0.25), looks.blue, x(side), DOOR.height / 2, 0);
  SHELVES.forEach((shelf, i) => addShelf(parts, x, shelf, i, looks));
  for (const { u, d, l, width } of COUNTERS) {
    addPart(parts, box(width, 0.9, l), looks.blue, x(u), 0.45, -(d + l / 2));
    addPart(parts, box(width + 0.1, 0.06, l + 0.1), looks.white, x(u), 0.93, -(d + l / 2));
  }
  for (let u = 10; u < length - 5; u += 12) for (let d = 8; d < 54; d += 11) addPart(parts, box(0.3, 0.1, 3), looks.lamp, x(u), h - 0.2, -d);
  mergeParts(parts);
  group.add(parts);

  addPicture(group, { width: 24, height: 4.4, x: x(middle), y: h - 1.7, pixels: 1400 }, paintName);
  addPicture(group, { width: 4, height: 1.49, x: x(door[1] + 2.5), y: 1.9, pixels: 660 }, paintGraffiti);
  ['FARBY', 'NARZĘDZIA', 'OGRÓD', 'ŁAZIENKI'].forEach((text, i) => addAisleSign(group, text, x([9.5, 23.5, 56.5, 70.5][i]), -13));
  [[-9, 4, 0.6, false], [-7.8, 4.6, 2.1, true], [12, 7, 1.2, true], [3.5, -12, 2.8, false], [-3, -33, 0.9, true]]
    .forEach(([at, z, turn, tipped]) => addCart(group, x(middle + at), z, turn, tipped, looks));
}
