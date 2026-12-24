// Pliki dokładnego gracza: assets/people/rider (Blender, tools/buildRider.py). Szkielet i każda rzecz z szafy jako osobna siatka.
import * as THREE from 'three';

const PICTURES = ['skin', 'eyes', 'brows', 'stubble', 'shoes', 'shoes-normal', 'cloth-long', 'cloth-long-normal', 'cloth-tee', 'cloth-tee-normal', 'hair-short', 'hair-curly', 'hair-long', 'hair-tail'];
const COLORED = /^(skin|eyes|stubble|hair)/; // te obrazki to kolory, reszta to dane dla materiału

let parts = null;
export const riderParts = () => parts; // null = prostsza grafika, gracz z brył (riderBody.js)
export const forgetRider = () => { parts = null; };

// Obrazki rysowane na canvasie zaczynają się od góry, a UV w GLB od dołu.
function flip(geometry, name) {
  const uv = geometry.attributes[name];
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
}

function texture(image, name) {
  const map = new THREE.Texture(image);
  map.flipY = false;
  if (COLORED.test(name)) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  map.userData.shared = true;
  return map;
}

export async function loadRider(loadModel, loadPicture) {
  const folder = 'assets/people/rider/';
  const [file, ...images] = await Promise.all([loadModel(`${folder}rider.glb`), ...PICTURES.map((name) => loadPicture(`${folder}${name}.webp`))]);
  file.scene.updateMatrixWorld(true);
  const meshes = new Map(); // nazwa rzeczy → [{ geometry, role }], role = nazwa materiału z Blendera
  let skeleton = null;
  file.scene.traverse((part) => {
    if (!part.isSkinnedMesh) return;
    skeleton ??= part.skeleton;
    const name = part.parent.isGroup ? part.parent.name : part.name;
    const role = part.material.name;
    part.geometry.userData.shared = true;
    if (part.geometry.attributes.uv1) flip(part.geometry, 'uv1');
    if (role === 'print' || role === 'badge') flip(part.geometry, 'uv');
    if (!meshes.has(name)) meshes.set(name, []);
    meshes.get(name).push({ geometry: part.geometry, role });
  });
  const spot = (name) => file.scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const grip = spot('grip');
  parts = {
    meshes, skeleton,
    maps: Object.fromEntries(PICTURES.map((name, i) => [name, texture(images[i], name)])),
    grip, across: spot('across').sub(grip).normalize(),
  };
}
