// Buduje tylko te kwadraty miasta, które są blisko gracza, a dalekie usuwa. Dzięki temu gra uniesie cały Rybnik.
import * as THREE from 'three';
import { TILE_SIZE, splitCity } from './rybnikCity.js';
import { makeBendable } from './cityShader.js';
import { buildBuildings } from './marokoBuildings.js';

const NEAR = 600; // metry: tak daleko widać (dalej wszystko znika we mgle)
const FAR = 900; // dalsze kwadraty usuwamy
const NOW = 200; // tak bliskie budujemy od razu wszystkie (start gry, teleport), resztę po jednym na klatkę

// Ile metrów od gracza do najbliższego brzegu kwadratu.
function gap(tile, { x, z }) {
  const far = (a, b) => Math.max(0, Math.abs(a - b) - TILE_SIZE / 2);
  return Math.hypot(far(tile.x, x), far(tile.z, z));
}

function remove(group) {
  group.removeFromParent();
  group.traverse((thing) => {
    if (thing.isInstancedMesh) thing.dispose(); // drzewa mają wspólny kształt, zostaje
    else thing.geometry?.dispose();
    if (thing.userData.own) { // szyld ma własny obrazek
      thing.material.map.dispose();
      thing.material.dispose();
    }
  });
}

// buildStreets(scene, kawałek) i plantTrees(scene, drzewa) są w marokoModel.js.
export function createCityModel(scene, map, { buildStreets, plantTrees }) {
  const tiles = [...splitCity(map).values()];
  const built = new Map(); // kwadrat → jego model

  function build(tile) {
    const group = new THREE.Group();
    buildStreets(group, tile);
    buildBuildings(group, tile);
    if (tile.trees.length) plantTrees(group, tile.trees);
    group.traverse((thing) => { thing.matrixAutoUpdate = false; thing.updateMatrix(); }); // miasto się nie rusza
    makeBendable(group); // mocna bomba burzy domy, a Bóg je wygina
    scene.add(group);
    built.set(tile, group);
  }

  return {
    get count() { return built.size; },
    // Co klatkę: player = { x, z }.
    update(player) {
      const missing = tiles.filter((tile) => !built.has(tile) && gap(tile, player) < NEAR).sort((a, b) => gap(a, player) - gap(b, player));
      missing.filter((tile, i) => i === 0 || gap(tile, player) < NOW).forEach(build);
      for (const [tile, group] of built) {
        if (gap(tile, player) <= FAR) continue;
        remove(group);
        built.delete(tile);
      }
    },
  };
}
