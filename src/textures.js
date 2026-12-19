// Ładuje tekstury z assets/textures i robi z nich materiały. Ładujemy je raz, przed budową świata.
import * as THREE from 'three';
import { TEXTURE_NAMES, textureFile, tileRepeat } from './surfaces.js';

const textures = {};

// onFile = wywoływane po każdym pliku (do paska wczytywania).
export async function loadTextures(onFile) {
  const loader = new THREE.TextureLoader();
  await Promise.all(TEXTURE_NAMES.map(async (name) => {
    try {
      const texture = await loader.loadAsync(`assets/textures/${textureFile(name)}`);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8; // ostrzejsze pod kątem (np. ulica w oddali)
      textures[name] = texture;
    } catch {
      console.warn(`Brak tekstury ${name}, będzie zwykły kolor.`);
    }
    onFile?.();
  }));
}

// Obrazek tekstury (np. do rysowania na nim okien). null, jeśli się nie załadował.
export function textureImage(name) {
  return textures[name]?.image ?? null;
}

// Materiał z teksturą na powierzchni w x h metrów. Kolor zabarwia teksturę.
// Kopie tekstury dzielą ten sam obrazek, więc nie zajmują więcej pamięci.
export function texturedMaterial(name, w, h, color = 0xffffff, extra = {}) {
  if (!textures[name]) return new THREE.MeshStandardMaterial({ color, ...extra });
  const map = textures[name].clone();
  map.repeat.set(...tileRepeat(name, w, h));
  return new THREE.MeshStandardMaterial({ color, map, ...extra });
}
