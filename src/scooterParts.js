// Części hulajnogi: licznik z ekranem, napis na kolumnie i dokładanie brył do modelu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCanvas, plainMaterial } from './builders.js';
import { readout } from './scooter.js';
import { DISPLAYS } from './scooterDisplays.js';

export function addPart(parent, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Skleja nieruchome części z tego samego materiału w jedną bryłę: przy 40 hulajnogach gra rysuje dużo mniej rzeczy.
export function mergeParts(parent) {
  const byMaterial = new Map();
  for (const part of parent.children.filter((child) => child.isMesh)) {
    part.updateMatrix();
    if (part.matrix.determinant() < 0) continue; // lustrzane odbicie po sklejeniu byłoby wywrócone na lewą stronę
    if (!byMaterial.has(part.material)) byMaterial.set(part.material, []);
    byMaterial.get(part.material).push(part.geometry.applyMatrix4(part.matrix));
    parent.remove(part);
  }
  for (const [material, geometries] of byMaterial) {
    const mixed = geometries.some((g) => g.index) && geometries.some((g) => !g.index); // takich sklejanie nie umie połączyć
    addPart(parent, mergeGeometries(mixed ? geometries.map((g) => (g.index ? g.toNonIndexed() : g)) : geometries), material, 0, 0, 0);
  }
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Licznik: obudowa w swoim kształcie i ekran, który rysujemy na nowo tylko wtedy, gdy coś się zmieni.
export function addDisplay(parent, { top, display }) {
  const { size: [width, height], canvas: [w, h], outline, draw } = DISPLAYS[display];
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const texture = canvasTexture(canvas);
  texture.anisotropy = 4; // ostry napis także pod kątem
  let shown = '';

  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2((x - 0.5) * width, (0.5 - y) * height)));
  addPart(parent, new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }), plainMaterial(0x1b1c1f, { roughness: 0.6 }), 0, 0, -0.012);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
  face.position.z = 0.0112;
  parent.add(face);

  return function update(scooter) {
    const { speed, trip } = readout(scooter);
    const key = `${speed}|${trip}|${scooter.mode}`;
    if (key === shown) return;
    shown = key;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, { speed, trip, dual: scooter.mode === 'dual', power: Math.min(1, speed / top) });
    texture.needsUpdate = true;
  };
}

// Biały napis: jego kolor zmienia się w materiale (material.color).
export function stemLabel(brand) {
  const canvas = makeCanvas(256, 64);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, 128, 34, 250);
  return new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), transparent: true });
}
