// Dodatki ze studia: naklejki, LED-y i skrzynka VESC. Pasują na każdą hulajnogę, bo miejsca liczymy z jej wymiarów (look).
// E-cross ma swoje miejsca w ecrossExtras.js.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { WHEEL_Z } from './scooterTricks.js';
import { addPart, stemLabel } from './scooterParts.js';
import { stickerMaterial } from './stickers.js';
import { ecrossLeds, ecrossStickers } from './ecrossExtras.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const COLUMN_Z = 0.05; // środek kolumny kierownicy

// Miękka plama światła na ziemi pod podestem.
let glowMap = null;
function groundGlow() {
  if (glowMap) return glowMap;
  const canvas = makeCanvas(64, 64);
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  light.addColorStop(0, '#ffffff');
  light.addColorStop(1, '#000000');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
  glowMap = new THREE.CanvasTexture(canvas);
  return glowMap;
}

// Każde miejsce naklejki to kilka płaskich obrazków, które pokazują to samo.
function addStickers(group, front, { ecross, look }) {
  const blank = new THREE.MeshBasicMaterial();
  const on = (parent, geometry, ...place) => {
    const mesh = addPart(parent, geometry, blank, ...place);
    mesh.castShadow = false;
    mesh.visible = false;
    return mesh;
  };
  if (ecross) return ecrossStickers(group, front, look, on);
  const side = look.slim ? 0.055 : 0.08;
  const top = Math.min(0.16, look.deck - 0.05);
  const size = 0.08;
  const radius = look.column + 0.002;
  const arc = Math.min(2.6, size / radius);
  const stem = look.twin // dwie rury: naklejka między nimi, jedna rura: naklejka owinięta dookoła
    ? on(front, new THREE.PlaneGeometry(0.15, 0.15), 0, 0.72, -0.004, 0, Math.PI)
    : on(front, new THREE.CylinderGeometry(radius, radius, arc * radius, 12, 1, true, Math.PI - arc / 2, arc), 0, 1.04, COLUMN_Z);
  const sides = [-1, 1].flatMap((x) => [-0.2, 0, 0.2].map((z) => (
    on(group, new THREE.PlaneGeometry(side, side), x * (look.deck / 2 + 0.011), look.slim ? 0.2 : 0.185, z, 0, (x * Math.PI) / 2))));
  return {
    stickStem: [stem],
    stickSide: sides,
    stickTop: [on(group, new THREE.PlaneGeometry(top, top), 0, 0.2395, -0.07, -Math.PI / 2)],
  };
}

function addLeds(group, front, { ecross, look }, barHeight) {
  const place = () => ({ material: new THREE.MeshBasicMaterial(), parts: [] });
  const leds = { ledDeck: place(), ledStem: place(), ledWheels: place(), ledBars: place() };
  const on = (id, parent, geometry, ...at) => {
    const mesh = addPart(parent, geometry, leds[id].material, ...at);
    mesh.castShadow = false;
    leds[id].parts.push(mesh);
    return mesh;
  };
  const glow = on('ledDeck', group, new THREE.PlaneGeometry(0.9, 1.4), 0, 0.036, 0, -Math.PI / 2);
  glow.material = new THREE.MeshBasicMaterial({ map: groundGlow(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  leds.ledDeck.glow = glow.material;
  if (ecross) {
    ecrossLeds(group, front, look, on);
    return leds;
  }
  for (const x of [-1, 1]) on('ledDeck', group, box(0.008, 0.014, 0.6), x * (look.deck / 2 + 0.005), 0.16, 0.02);

  const edge = look.column + 0.003;
  for (const x of look.twin ? [-0.1, 0.1] : [0]) {
    const z = look.twin ? 0.035 : COLUMN_Z;
    on('ledStem', front, box(0.01, 0.5, 0.006), x, 0.78, z + edge);
    on('ledStem', front, box(0.01, 0.38, 0.006), x, 0.78, z - edge);
  }
  for (const [parent, z] of [[front, 0], [group, WHEEL_Z]]) {
    for (const x of [-1, 1]) on('ledWheels', parent, new THREE.TorusGeometry(look.wheel * 0.7, 0.007, 6, 28), x * (look.tire / 2 + 0.003), look.wheel, z, 0, Math.PI / 2);
  }
  for (const x of [-1, 1]) on('ledBars', front, box(0.1, 0.01, 0.01), x * 0.08, barHeight + 0.012, COLUMN_Z + 0.014);
  return leds;
}

// Skrzynka sterownika VESC: na podeście, przed tylną nogą, a na e-crossie za siedzeniem.
function addVesc(group, { ecross, look }) {
  const vesc = new THREE.Group();
  if (ecross) vesc.position.set(0, look.seatY + 0.035, 0.42);
  else vesc.position.set(0, 0.238, 0.2);
  group.add(vesc);
  const blue = plainMaterial(0x1d4ed8, { metalness: 0.4, roughness: 0.4 });
  addPart(vesc, box(0.1, 0.03, 0.13), blue, 0, 0.015, 0);
  for (const x of [-0.04, -0.02, 0.02, 0.04]) addPart(vesc, box(0.006, 0.012, 0.12), blue, x, 0.036, 0); // żeberka chłodzące
  addPart(vesc, new THREE.PlaneGeometry(0.09, 0.0225), stemLabel('VESC'), 0, 0.044, 0, -Math.PI / 2);
  return vesc;
}

// Zwraca funkcję, która zakłada dodatki. setup = factorySetup ze studio.js (null = nic w tym miejscu).
export function addExtras(group, front, type, barHeight) {
  const stickers = addStickers(group, front, type);
  const leds = addLeds(group, front, type, barHeight);
  const vesc = addVesc(group, type);

  return function dress(setup) {
    for (const [id, parts] of Object.entries(stickers)) {
      for (const part of parts) {
        part.visible = setup[id] !== null;
        if (part.visible) part.material = stickerMaterial(setup[id]);
      }
    }
    for (const [id, { material, parts, glow }] of Object.entries(leds)) {
      for (const part of parts) part.visible = setup[id] !== null;
      if (setup[id] === null) continue;
      material.color.set(setup[id]);
      glow?.color.set(setup[id]);
    }
    vesc.visible = setup.vesc;
  };
}
