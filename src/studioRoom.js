// Wygląd studia: rozsuwane drzwi w bloku i pokój z obrotowym podestem.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { addPart } from './scooterParts.js';
import { box } from './scooterFrame.js';
import { DOOR, facingDoor } from './studio.js';

export const STAGE = 0.12; // wysokość podestu (metry)

const neonSign = (width) => new THREE.Mesh(
  new THREE.PlaneGeometry(width, width / 4),
  new THREE.MeshBasicMaterial({ map: makeSignTexture('STUDIO', '#14061f', '#ff4fd8') }),
);

// Zwraca funkcję open(0-1), która rozsuwa drzwi.
export function buildStudioDoor(scene) {
  const { width, height } = DOOR;
  const group = new THREE.Group(); // +Z = od ściany w stronę ulicy
  group.position.set(DOOR.x, 0, DOOR.z);
  group.rotation.y = facingDoor;
  const frame = plainMaterial(0x14061f, { roughness: 0.5 });
  const glass = plainMaterial(0x2a2440, { roughness: 0.2, metalness: 0.4 });
  const pink = plainMaterial(0xff4fd8, { emissive: 0xff4fd8, emissiveIntensity: 0.8 });
  addPart(group, box(width, height, 0.04), new THREE.MeshBasicMaterial({ color: 0xffe9fb }), 0, height / 2, 0.03);
  addPart(group, box(width + 0.4, 0.2, 0.3), frame, 0, height + 0.1, 0.15);
  for (const side of [-1, 1]) addPart(group, box(0.06, height, 0.2), pink, side * (width / 2 + 0.03), height / 2, 0.1);
  const panels = [-1, 1].map((side) => {
    const panel = addPart(group, box(width / 2, height, 0.05), glass, 0, height / 2, 0.08);
    addPart(panel, box(0.04, 0.5, 0.04), pink, side * -0.38, 0, 0.04);
    return { panel, side };
  });
  const sign = neonSign(3.2);
  sign.position.set(0, height + 0.7, 0.12);
  group.add(sign);
  scene.add(group);

  const open = (k) => panels.forEach(({ panel, side }) => { panel.position.x = side * (width / 4 + k * width * 0.48); });
  open(0);
  return open;
}

export function buildStudioRoom() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1426);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), plainMaterial(0x2c2638, { roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  addPart(scene, box(14, 5, 0.1), plainMaterial(0x3a3150, { roughness: 0.9 }), 0, 2.5, -2.6);
  const sign = neonSign(2.6);
  sign.position.set(0, 2.05, -2.5);
  scene.add(sign);
  for (const [x, color] of [[-2.3, 0xff4fd8], [2.3, 0x22d3ee]]) {
    addPart(scene, box(0.06, 3.4, 0.06), new THREE.MeshBasicMaterial({ color }), x, 1.7, -2.5);
  }
  addPart(scene, new THREE.CylinderGeometry(1.05, 1.1, STAGE, 48), plainMaterial(0x4a4360, { roughness: 0.4 }), 0, STAGE / 2, 0).receiveShadow = true;
  addPart(scene, new THREE.TorusGeometry(1.07, 0.02, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff4fd8 }), 0, STAGE, 0, Math.PI / 2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8878a8, 2.2));
  const lamp = new THREE.DirectionalLight(0xffffff, 2.6);
  lamp.position.set(2, 4, 3);
  lamp.castShadow = true;
  Object.assign(lamp.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  scene.add(lamp);
  return scene;
}
