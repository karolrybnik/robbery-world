// Dodatki na bloku Orzepowicka 18 (układ ścian: orzepowicka18.js): dwa wejścia z daszkiem, rynna na środku i napisy z boku.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { frontEdge, edgesOf, lengthOf } from './marokoFacades.js';
import { PLATE, STAIRS_AT } from './orzepowicka18.js';
import { addPart } from './scooterParts.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Grupa na ścianie: X = wzdłuż ściany od punktu a, Y = w górę, Z = na zewnątrz.
export function onWall(scene, [a, b]) {
  const length = lengthOf([a, b]);
  const along = new THREE.Vector3((b[0] - a[0]) / length, 0, (b[1] - a[1]) / length);
  const group = new THREE.Group();
  const out = new THREE.Vector3(along.z, 0, -along.x);
  group.position.set(a[0], 0, a[1]);
  group.rotation.y = Math.atan2(out.x, out.z);
  scene.add(group);
  return { group, x: (metres) => metres * Math.sign(along.dot(new THREE.Vector3(1, 0, 0).applyEuler(group.rotation))) };
}

function buildEntrance(wall, x) {
  const dark = plainMaterial(0x3a2c22, { roughness: 0.7 });
  const glass = plainMaterial(0x26323c, { roughness: 0.15, metalness: 0.4 });
  const metal = plainMaterial(0x8b9096, { roughness: 0.4, metalness: 0.5 });
  addPart(wall, box(1.7, 2.35, 0.06), dark, x, 1.175, 0.03);
  for (const side of [-1, 1]) {
    addPart(wall, box(0.66, 1.9, 0.04), glass, x + side * 0.38, 1.2, 0.07);
    addPart(wall, box(0.03, 0.3, 0.05), metal, x + side * 0.08, 1.1, 0.11); // klamka
  }
  // Łukowaty daszek nad drzwiami.
  const roof = new THREE.CylinderGeometry(1.6, 1.6, 0.95, 20, 1, true, -0.62, 1.24);
  addPart(wall, roof, plainMaterial(0x4a3528, { roughness: 0.6, side: THREE.DoubleSide }), x, 1.1, 0.48, -Math.PI / 2);
  addPart(wall, box(0.22, 0.32, 0.05), metal, x - 1.0, 1.45, 0.03); // domofon
}

function buildName(wall, x, y, width) {
  const canvas = makeCanvas(1024, 512);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b5a2a';
  ctx.textAlign = 'center';
  ctx.font = '600 128px system-ui, sans-serif';
  ctx.fillText('ORZEPOWICKA', 512, 220, 980);
  ctx.font = '600 170px system-ui, sans-serif';
  ctx.fillText('18', 512, 420);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const plate = addPart(wall, new THREE.PlaneGeometry(width, width / 2), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9 }), x, y, 0.05);
  plate.castShadow = false;
  plate.userData.own = true;
}

export function dressOrzepowicka18(scene, building, ring) {
  const front = frontEdge(building, ring);
  const length = lengthOf(front);
  const { group, x } = onWall(scene, front);
  const inward = 0.4; // drzwi trochę bliżej rogu, żeby nie zasłaniał ich szyld STUDIO
  for (const at of [STAIRS_AT * length - inward, (1 - STAIRS_AT) * length + inward]) buildEntrance(group, x(at));
  addPart(group, box(0.14, building.h, 0.12), plainMaterial(0xe8e8e4), x(length / 2), building.h / 2, 0.06); // rynna
  addBlockAddress(scene, building, ring);
}

export function addBlockAddress(scene, building, ring) {
  const front = frontEdge(building, ring);
  const length = lengthOf(front);
  for (const edge of edgesOf(ring)) {
    const near = [edge[0] === front[1], edge[1] === front[0]]; // boki, które stykają się ze ścianą od ulicy
    if (!near.includes(true) || lengthOf(edge) > length / 2) continue;
    const side = onWall(scene, edge);
    const middle = ((PLATE.t[0] + PLATE.t[1]) / 2) * lengthOf(edge);
    buildName(side.group, side.x(near[0] ? middle : lengthOf(edge) - middle), ((PLATE.y[0] + PLATE.y[1]) / 2) * building.h, 10);
  }
}
