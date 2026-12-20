// Ubranie rąk i nóg, które widać z oczu. Jeden komplet materiałów dla wszystkich hulajnóg, więc zmiana stroju działa od razu wszędzie.
import { plainMaterial } from './builders.js';
import { bareShins, sleeveOf } from './outfit.js';
import { clothOf } from './riderBody.js';

export const OWN = Object.fromEntries(['glove', 'sleeve', 'thigh', 'shin', 'shoe'].map((id) => [id, plainMaterial(0xffffff)]));

export function dressHands(outfit) {
  const cloth = clothOf(outfit);
  const wear = {
    glove: cloth.hand, sleeve: sleeveOf(outfit) === 'long' ? cloth.sleeve : cloth.skin,
    thigh: cloth.pants, shin: bareShins(outfit) ? cloth.skin : cloth.pants, shoe: cloth.shoe,
  };
  const old = new Set(Object.values(OWN).map(({ map }) => map));
  for (const [id, material] of Object.entries(OWN)) {
    material.copy(wear[id]);
    material.needsUpdate = true;
  }
  for (const map of old) map?.dispose();
}
