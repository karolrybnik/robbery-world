// Zdjęcia broni do sklepu i ekwipunku: każdy model 3D fotografujemy raz, z boku, na starcie gry.
import * as THREE from 'three';
import { WEAPONS } from './weaponCatalog.js';
import { buildWeaponModel } from './weaponModel.js';

const WIDTH = 200;
const HEIGHT = 100;

// Zwraca { id: adres obrazka } dla wszystkich broni, które mają model.
export function renderThumbnails() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 4, 2);
  scene.add(sun);

  const urls = {};
  for (const [id, weapon] of Object.entries(WEAPONS)) {
    if (!weapon.model) continue;
    const model = buildWeaponModel(weapon.model);
    scene.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    // Aparat z boku (lufa w prawo), trochę z góry. Kadr dopasowany do długości broni.
    const half = Math.max(size.z / 2, size.y) * 1.35;
    const camera = new THREE.OrthographicCamera(-half, half, half / 2, -half / 2, 0.1, 20);
    camera.position.set(center.x + 5, center.y + 1.2, center.z);
    camera.lookAt(center);
    renderer.render(scene, camera);
    urls[id] = renderer.domElement.toDataURL();
    scene.remove(model);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return urls;
}
