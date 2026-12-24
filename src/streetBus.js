// Autobus miejski z pliku assets/cars/rybnik.glb (tools/cars/bus.py): nadwozie jak auto, do tego drzwi, które się otwierają, i świecące tablice.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { streetCarModels } from './districtGraphics.js';
import { streetCar } from './streetCars.js';

const AMBER = '#ffb52e';

// Tablica diodowa: numer linii i dokąd jedzie.
function display(words, wide, high) {
  const panel = makeCanvas(Math.round(wide * 340), Math.round(high * 340));
  const c = panel.getContext('2d');
  c.fillStyle = '#060606';
  c.fillRect(0, 0, panel.width, panel.height);
  c.fillStyle = AMBER;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.font = `bold ${Math.round(panel.height * 0.74)}px "Arial Narrow", Arial`;
  c.fillText(words, panel.width / 2, panel.height * 0.54, panel.width * 0.95);
  c.fillStyle = 'rgba(0,0,0,.42)'; // przerwy między diodami
  for (let x = 0; x < panel.width; x += 4) c.fillRect(x, 0, 1, panel.height);
  for (let y = 0; y < panel.height; y += 4) c.fillRect(0, y, panel.width, 1);
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high, 8, 1), new THREE.MeshBasicMaterial({ map }));
}

// line = { no, to }. null = nie ma modelu (niska grafika).
export function streetBus({ no, to }) {
  const group = streetCar('bus');
  if (!group) return null;
  const { doors, sill } = streetCarModels().getObjectByName('bus').userData;
  const [near, far] = group.getObjectByProperty('isLOD', true).levels.map(({ object }) => object);

  const front = display(`${no}  ${to}`, 1.5, 0.3);
  const { position } = front.geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, -0.1 * (position.getX(i) / 0.915) ** 2); // przednia szyba jest wypukła
  front.position.set(0, 2.68, -5.845);
  front.rotation.y = Math.PI;
  const side = display(`${no}  ${to}`, 1.1, 0.2);
  side.position.set(1.262, 2.24, -3.3);
  side.rotation.set(0, Math.PI / 2, 0);
  const back = display(String(no), 0.62, 0.28);
  back.position.set(0, 2.62, 5.965);
  near.add(front, side, back);
  far.add(front.clone());

  const leaf = streetCarModels().getObjectByName('bus-door').geometry;
  const { material } = near.getObjectByName('wheel');
  const leaves = [];
  for (let i = 0; i < doors.length; i += 2) {
    const [from, till] = [doors[i], doors[i + 1]];
    for (const way of [-1, 1]) {
      const door = new THREE.Mesh(leaf, material);
      door.castShadow = true;
      door.userData = { z: -((from + till) / 2 + (way * (till - from)) / 4), way, wide: (till - from) / 2 };
      door.rotation.z = 0.013;
      near.add(door);
      leaves.push(door);
    }
  }
  // open: 0 = zamknięte, 1 = otwarte. Skrzydła najpierw odsuwają się od boku, a potem jadą w bok.
  group.userData.openDoors = (open) => {
    const [out, along] = [Math.min(1, open * 3), Math.max(0, open * 1.35 - 0.35)];
    for (const door of leaves) {
      const { z, way, wide } = door.userData;
      door.position.set(1.262 + out * 0.075, sill + 0.005, z - way * wide * along);
    }
  };
  group.userData.openDoors(0);
  return group;
}
