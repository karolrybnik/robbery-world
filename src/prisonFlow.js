// Więzienie w grze: mur, budynek z celą, krata (drzwi z krat odsuwają się po karze), łóżko i kibel.
// Poddanie się (trzymane G) i liczenie kary są w prison.js.
import * as THREE from 'three';
import { addBox, addRoom, plainMaterial, makeSignTexture } from './builders.js';
import {
  PRISON, CELL_HOUSE, CELL, CELL_SPOT, CELL_YAW, BARS_LZ, yardParts, barsParts, cellDoorBox,
  createCellDoor, setCellDoor, createSurrender, updateSurrender, lockUp, updateJail, SURRENDER,
} from './prison.js';
import { insideAt, toSolid } from './rooms.js';

const ROD_GAP = 0.25; // co tyle metrów stoi pręt kraty
const SLIDE_TIME = 1; // tyle sekund odsuwają się drzwi z krat

// Pionowe pręty w miejscu klocka (krata). Zwraca grupę (można ją przesuwać).
function bars(scene, box, metal) {
  const group = new THREE.Group();
  for (let x = -box.w / 2 + ROD_GAP / 2; x < box.w / 2; x += ROD_GAP) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, box.h, 6), metal);
    rod.position.set(x, box.h / 2, 0);
    group.add(rod);
  }
  for (const y of [0.05, box.h * 0.5, box.h - 0.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(box.w, 0.06, 0.06), metal);
    rail.position.set(0, y, 0);
    group.add(rail);
  }
  group.position.set(box.x, box.y, box.z);
  scene.add(group);
  return group;
}

// Łóżko pod jedną ścianą celi, kibel pod drugą.
function furniture(scene, solids) {
  const side = CELL_HOUSE.w / 2 - 1.3;
  const back = -(CELL_HOUSE.d / 2) + 0.9;
  const bed = insideAt(CELL_HOUSE, -side, back);
  addBox(scene, solids, { x: bed.x, y: 0, z: bed.z, w: 2, h: 0.5, d: 0.9 }, plainMaterial(0x4b5563));
  addBox(scene, null, { x: bed.x, y: 0.5, z: bed.z, w: 1.9, h: 0.12, d: 0.8 }, plainMaterial(0xe5e7eb));
  const toilet = insideAt(CELL_HOUSE, side, back);
  addBox(scene, solids, { x: toilet.x, y: 0, z: toilet.z, w: 0.5, h: 0.45, d: 0.6 }, plainMaterial(0xf3f4f6));
}

// Belka nad bramą z napisem, widać ją z autostrady.
function gateSign(scene) {
  const front = PRISON.z + PRISON.d / 2;
  addBox(scene, null, { x: PRISON.x, y: PRISON.wallHeight, z: front, w: PRISON.gate + 1.2, h: 0.4, d: 0.6 }, plainMaterial(0x374151));
  const sign = new THREE.MeshBasicMaterial({ map: makeSignTexture(CELL_HOUSE.sign, CELL_HOUSE.signBg, CELL_HOUSE.signFg) });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), sign);
  mesh.position.set(PRISON.x, PRISON.wallHeight + 1.4, front + 0.35);
  scene.add(mesh);
}

// hud = komunikaty na ekranie.
export function createPrisonFlow(scene, solids, { hud }) {
  const wall = plainMaterial(0x9ca3af);
  for (const part of yardParts()) addBox(scene, solids, part, wall);
  addRoom(scene, solids, CELL_HOUSE);
  gateSign(scene);
  const metal = plainMaterial(0x374151, { metalness: 0.7, roughness: 0.4 });
  for (const part of barsParts()) {
    solids.push(toSolid(part));
    bars(scene, part, metal);
  }
  furniture(scene, solids);

  const door = createCellDoor();
  solids.push(door.solid);
  const doorBox = cellDoorBox();
  const doorBars = bars(scene, doorBox, metal);
  let slide = 1; // 0 = drzwi zamknięte, 1 = odsunięte
  let surrender = createSurrender();
  let jail = { left: 0 };

  return {
    spot: CELL_SPOT,
    yaw: CELL_YAW,

    // Trzymane G, gdy szuka nas policja. Zwraca true, gdy właśnie się poddaliśmy.
    trySurrender(holding, wantedLevel, dt) {
      const next = updateSurrender(surrender, holding, wantedLevel, dt);
      surrender = next.state;
      return next.surrendered;
    },

    // Do celi: zamyka kratę i liczy karę.
    lockUp(stars) {
      jail = lockUp(stars);
      setCellDoor(door, false);
      slide = 0;
    },

    // Podpowiedź: ile kary zostało albo jak długo jeszcze trzymać G.
    status() {
      if (jail.left > 0) return `Więzienie: jeszcze ${Math.ceil(jail.left)} s`;
      if (surrender.held > 0) return `Poddajesz się... ${Math.round((surrender.held / SURRENDER.hold) * 100)}%`;
      return '';
    },

    update(dt) {
      const next = updateJail(jail, dt);
      jail = next.jail;
      if (next.released) {
        setCellDoor(door, true);
        hud.message('Odsiedziałeś karę! Krata otwarta, możesz wyjść.', 3);
      }
      slide = door.open ? Math.min(1, slide + dt / SLIDE_TIME) : 0;
      // Drzwi z krat chowają się w bok, za kratę obok.
      doorBars.position.x = doorBox.x + slide * CELL.door;
      doorBars.position.z = insideAt(CELL_HOUSE, 0, BARS_LZ - 0.12 * slide).z;
    },
  };
}
