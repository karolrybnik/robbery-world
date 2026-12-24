// Modele broni 3D z klocków. Każda broń ma w katalogu opis (model), z którego tu powstaje model.
// Broń jest skierowana lufą w stronę -Z, a rękojeść jest w punkcie (0, 0, 0), czyli w dłoni.
import * as THREE from 'three';

const materials = new Map();
function mat(color) {
  if (!materials.has(color)) {
    const shiny = color === 0xd4af37 || color === 0xc0c4c8;
    materials.set(color, new THREE.MeshStandardMaterial({ color, metalness: shiny ? 0.8 : 0.3, roughness: shiny ? 0.3 : 0.6 }));
  }
  return materials.get(color);
}

function box(parent, [w, h, d], color, [x, y, z], rotX = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.rotation.x = rotX;
  parent.add(mesh);
  return mesh;
}

// Walec leżący wzdłuż osi Z (lufa, luneta) albo X (bęben magazynka).
function cylinder(parent, radius, length, color, [x, y, z], axis = 'z') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 14), mat(color));
  mesh.position.set(x, y, z);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  parent.add(mesh);
  return mesh;
}

const STEEL = 0x2a2d31;
const BLACK = 0x111111;

function addMagazine(g, m, len, y) {
  const z = len < 0.25 ? 0 : -len * 0.45; // krótkie bronie mają magazynek w rękojeści
  switch (m.mag) {
    case 'short': box(g, [0.04, 0.12, 0.07], BLACK, [0, y - 0.09, z]); break;
    case 'long': box(g, [0.04, 0.24, 0.06], BLACK, [0, y - 0.14, z]); break;
    case 'curved': box(g, [0.04, 0.22, 0.07], BLACK, [0, y - 0.12, z - 0.02], 0.35); break;
    case 'drum': cylinder(g, 0.075, 0.06, BLACK, [0, y - 0.1, z], 'x'); break;
    case 'box': box(g, [0.09, 0.13, 0.13], m.accent ?? STEEL, [0, y - 0.1, z]); break;
    default:
  }
}

function addStock(g, m, y) {
  const back = 0.06;
  if (m.stock === 'short') box(g, [0.02, 0.06, 0.22], STEEL, [0, y - 0.01, back + 0.11]);
  if (m.stock === 'long') box(g, [0.05, 0.1, 0.26], m.color, [0, y - 0.02, back + 0.13]);
  if (m.stock === 'wood') box(g, [0.05, 0.11, 0.3], m.accent ?? 0x7b4a26, [0, y - 0.03, back + 0.15]);
}

function buildGun(m) {
  const g = new THREE.Group();
  const [len, h] = m.body;
  const y = 0.1; // wysokość środka korpusu nad dłonią
  const front = -len + 0.06;
  box(g, [0.06, h, len], m.color, [0, y, front / 2 + 0.03]); // korpus
  box(g, [0.05, 0.14, 0.065], m.accent ?? m.color, [0, 0.02, 0], -0.25); // rękojeść
  if (m.cylinder) cylinder(g, 0.04, 0.07, m.color, [0, y - 0.005, front + 0.03]); // bęben rewolweru

  const barrelY = y + h * 0.15;
  const tip = front - m.barrel;
  if (m.barrels) {
    for (let k = 0; k < m.barrels; k++) {
      const a = (k / m.barrels) * Math.PI * 2;
      cylinder(g, 0.012, m.barrel, m.accent ?? STEEL, [Math.cos(a) * 0.04, barrelY + Math.sin(a) * 0.04, front - m.barrel / 2]);
    }
    cylinder(g, 0.06, 0.04, STEEL, [0, barrelY, tip + 0.06]); // obręcz trzymająca lufy
  } else if (m.double) {
    for (const x of [-0.017, 0.017]) cylinder(g, 0.016, m.barrel, STEEL, [x, barrelY, front - m.barrel / 2]);
  } else {
    cylinder(g, 0.014, m.barrel, STEEL, [0, barrelY, front - m.barrel / 2]);
  }

  let muzzle = tip;
  if (m.suppressor) {
    cylinder(g, 0.024, m.suppressor, BLACK, [0, barrelY, tip - m.suppressor / 2]);
    muzzle -= m.suppressor;
  }
  if (m.brake) box(g, [0.05, 0.04, 0.06], STEEL, [0, barrelY, tip - 0.03]);
  if (m.handguard) box(g, [0.065, h * 0.8, m.handguard], m.accent ?? m.color, [0, y, front - m.handguard / 2]);
  if (m.mag === 'tube') cylinder(g, 0.013, m.barrel * 0.85, STEEL, [0, barrelY - 0.035, front - m.barrel * 0.42]);
  if (m.pump) box(g, [0.05, 0.05, 0.13], m.accent ?? BLACK, [0, barrelY - 0.035, front - 0.12]);
  if (m.scope) {
    cylinder(g, 0.022, m.scope, BLACK, [0, y + h / 2 + 0.04, front / 2 + 0.03]);
    box(g, [0.02, 0.03, 0.02], BLACK, [0, y + h / 2 + 0.015, front / 2 + 0.03]);
  }
  if (m.bipod) {
    for (const x of [-0.04, 0.04]) box(g, [0.012, 0.16, 0.012], BLACK, [x, barrelY - 0.09, tip + 0.08], 0.3);
  }
  addMagazine(g, m, len, y);
  addStock(g, m, y);
  g.userData.muzzle = new THREE.Vector3(0, barrelY, muzzle - 0.01);
  return g;
}

// Rura na ramieniu z rakietą w środku.
function buildLauncher(m) {
  const g = new THREE.Group();
  const y = 0.13;
  cylinder(g, 0.042, 0.95, m.color, [0, y, -0.25]);
  for (const z of [-0.7, 0.2]) cylinder(g, 0.052, 0.06, m.accent, [0, y, z]); // obręcze na końcach
  cylinder(g, 0.03, 0.12, 0x6b6f3a, [0, y, -0.76]); // czubek rakiety
  box(g, [0.045, 0.14, 0.055], m.accent, [0, 0.02, 0], -0.2); // rękojeść
  box(g, [0.04, 0.11, 0.045], m.accent, [0, 0.03, -0.3]);
  box(g, [0.03, 0.05, 0.12], m.accent, [-0.065, y + 0.05, -0.2]); // celownik
  cylinder(g, 0.053, 0.16, 0x2b2b2b, [0, y, 0.02]); // osłona przy ramieniu
  g.userData.muzzle = new THREE.Vector3(0, y, -0.86);
  return g;
}

function buildMelee(m) {
  const g = new THREE.Group();
  const c = m.color;
  const a = m.accent;
  switch (m.melee) {
    case 'knife':
      box(g, [0.04, 0.05, 0.14], a, [0, 0.02, -0.08]);
      box(g, [0.015, 0.05, 0.3], c, [0, 0.02, -0.3]);
      break;
    case 'pan':
      box(g, [0.03, 0.03, 0.3], a, [0, 0.02, -0.15]);
      cylinder(g, 0.15, 0.035, c, [0, 0.02, -0.44], 'y');
      break;
    case 'bat': {
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.85, 12), mat(c));
      bat.rotation.x = -Math.PI / 2;
      bat.position.set(0, 0.02, -0.36);
      g.add(bat);
      cylinder(g, 0.024, 0.14, a, [0, 0.02, 0]); // owijka na rączce
      break;
    }
    case 'crowbar':
      box(g, [0.025, 0.025, 0.65], c, [0, 0.02, -0.28]);
      box(g, [0.025, 0.09, 0.025], c, [0, 0.06, -0.6], 0.5); // hak
      break;
    case 'machete':
      box(g, [0.04, 0.05, 0.13], a, [0, 0.02, -0.06]);
      box(g, [0.012, 0.08, 0.45], c, [0, 0.035, -0.35]);
      break;
    case 'axe':
      box(g, [0.035, 0.035, 0.62], a, [0, 0.02, -0.26]);
      box(g, [0.022, 0.16, 0.11], c, [0, 0.06, -0.53]);
      break;
    case 'katana':
      box(g, [0.035, 0.035, 0.22], BLACK, [0, 0.02, -0.05]);
      box(g, [0.09, 0.09, 0.015], a, [0, 0.02, -0.17]);
      box(g, [0.01, 0.035, 0.75], c, [0, 0.025, -0.55]);
      break;
    default:
  }
  g.userData.muzzle = new THREE.Vector3(0, 0.02, -0.3);
  return g;
}

// Model broni z opisu z katalogu.
export function buildWeaponModel(model) {
  if (model.launcher) return buildLauncher(model);
  return model.melee ? buildMelee(model) : buildGun(model);
}
