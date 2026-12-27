// Wycina trafiony dom z kwadratu miasta i składa go od nowa z osobnych kawałków, które mogą spaść (fellShader.js).
import * as THREE from 'three';
import { insidePolygon, toPoints } from './marokoMap.js';
import { FELL, chance, createNiches, fallOf, innards, toRing } from './fellPlan.js';
import { addTriangle, countOf, createSoup, middleOf, pour, refine, triangleAt } from './soup.js';

const HERE = new THREE.Matrix4();
const JUT = 1.8; // tyle metrów od ściany mogą wystawać balkony, okap i szyld
const CONCRETE = { slab: [0x9d978c, 0x8f8a80, 0xa9a297], bit: [0x8f8a80, 0x9a5b43, 0x7b7770, 0xb0a899], rod: [0x5a3b28] };

// Czy to miejsce ściany należy do tego domu, a nie do sąsiada. others = kontury sąsiadów.
function owner(ring, others, box) {
  return (x, z, nx, nz) => {
    if (x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ) return false;
    const [px, pz] = [x - nx * 0.3, z - nz * 0.3]; // krok w głąb domu
    if (insidePolygon(px, pz, ring)) return true;
    if (others.some((other) => insidePolygon(px, pz, other))) return false;
    const mine = toRing(x, z, ring);
    return mine < JUT && !others.some((other) => toRing(x, z, other) < mine);
  };
}

// Osobny model (szyld, stacja, napis na bloku) pamięta, z którego jest domu: marokoBuildings.js. undefined = trzeba zgadnąć po miejscu.
const houseOf = (object) => object && (object.userData.house ?? houseOf(object.parent));

// Wszystkie trójkąty jednego budynku z grupy domów: copyHouse przepisuje je do [{ mesh, soup }], a eraseHouse kasuje w mieście.
export const copyHouse = (houses, b, others) => visitHouse(houses, b, others, true);
export const eraseHouse = (houses, b, others) => visitHouse(houses, b, others, false);

function visitHouse(houses, { p }, others, keep) {
  const ring = toPoints(p);
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const [x, z] of ring) {
    box.minX = Math.min(box.minX, x - JUT); box.maxX = Math.max(box.maxX, x + JUT);
    box.minZ = Math.min(box.minZ, z - JUT); box.maxZ = Math.max(box.maxZ, z + JUT);
  }
  const mine = owner(ring, others, box);
  const middle = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, far: Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2 };
  const taken = [];
  const [point, normal, matrix, turn] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Matrix3()];

  // Przepisuje trójkąt numer t z siatki przestawionej przez matrix. dye = własny kolor tej kopii albo null.
  function copy(soup, geometry, t, dye = null) {
    const corners = [0, 1, 2].map((k) => {
      const i = geometry.index ? geometry.index.getX(t * 3 + k) : t * 3 + k;
      return Object.fromEntries(Object.entries(soup.sizes).map(([name, size]) => {
        const from = geometry.attributes[name];
        if (dye && name === 'color') return [name, dye.map((v, n) => v * (from?.getComponent(i, n) ?? 1))];
        if (name === 'position') return [name, point.fromBufferAttribute(from, i).applyMatrix4(matrix).toArray()];
        if (name === 'normal') return [name, normal.fromBufferAttribute(from, i).applyMatrix3(turn).normalize().toArray()];
        return [name, Array.from({ length: size }, (_, n) => from.getComponent(i, n))];
      }));
    });
    addTriangle(soup, corners);
  }
  const soupFor = ({ geometry: { attributes }, instanceColor }) => createSoup({ ...Object.fromEntries(Object.entries(attributes).map(([name, { itemSize }]) => [name, itemSize])), ...(instanceColor ? { color: 3 } : {}) });

  houses.traverse((mesh) => {
    if (!mesh.isMesh || mesh.renderOrder < 0 || /fence/.test(mesh.name)) return;
    const house = houseOf(mesh);
    if (house && house !== p) return;
    const here = house ? (x, z) => toRing(x, z, ring) < JUT : mine;
    const { geometry } = mesh;
    const total = (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    const soup = keep ? soupFor(mesh) : null;
    mesh.updateWorldMatrix(true, false);
    const placed = !mesh.matrixWorld.equals(HERE); // stoi w osobnej, przestawionej grupie (landmark.js)
    if (mesh.isInstancedMesh) {
      let changed = false;
      const all = mesh.instanceMatrix.array;
      const { houses: owners } = mesh.userData; // rury, parapety i balkony wiedzą, z którego są domu (districtModel.js)
      for (let i = 0; i < mesh.count; i++) {
        if (owners ? owners[i] !== p : !placed && (Math.abs(all[i * 16 + 12] - middle.x) > middle.far || Math.abs(all[i * 16 + 14] - middle.z) > middle.far)) continue;
        mesh.getMatrixAt(i, matrix);
        matrix.premultiply(mesh.matrixWorld);
        const [x, , z] = matrix.elements.slice(12);
        if (!owners && !here(x, z, 0, 0)) continue;
        if (keep) {
          turn.getNormalMatrix(matrix);
          const dye = mesh.instanceColor ? [0, 1, 2].map((n) => mesh.instanceColor.getComponent(i, n)) : null;
          for (let t = 0; t < total; t++) copy(soup, geometry, t, dye);
        }
        if (keep) continue;
        mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
        changed = true;
      }
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    } else {
      const { position, normal: normals } = geometry.attributes;
      matrix.copy(mesh.matrixWorld);
      turn.getNormalMatrix(matrix);
      const own = !placed && !geometry.index;
      const array = position.array;
      const whole = [];
      for (let t = 0; t < total; t++) {
        if (own) { // szybko: od razu widać, że to daleko
          const i = t * 9;
          if (array[i] < box.minX || array[i] > box.maxX || array[i + 2] < box.minZ || array[i + 2] > box.maxZ) continue;
          const [x, z] = [(array[i] + array[i + 3] + array[i + 6]) / 3, (array[i + 2] + array[i + 5] + array[i + 8]) / 3];
          if ((array[i] === 0 && array[i + 3] === 0 && array[i + 1] === 0) || !here(x, z, normals.array[i], normals.array[i + 2])) continue;
          if (keep) copy(soup, geometry, t);
          else {
            array.fill(0, i, i + 9);
            position.needsUpdate = true;
          }
        } else whole.push(t);
      }
      if (whole.length) { // szyld albo osobny model: cały albo wcale
        const { x, z } = new THREE.Vector3().setFromMatrixPosition(matrix);
        if (!mesh.visible || !here(x, z, 0, 0)) return;
        if (keep) for (const t of whole) copy(soup, geometry, t);
        else mesh.visible = false;
      }
    }
    if (!keep || !countOf(soup)) return;
    const same = taken.find((part) => part.mesh.material === mesh.material && Object.keys(part.soup.sizes).join() === Object.keys(soup.sizes).join());
    if (same) pour(soup, same.soup); // jeden materiał = jedno rysowanie
    else taken.push({ mesh, soup });
  });
  return taken;
}

const cube = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const color = new THREE.Color();

// Każdy trójkąt pamięta, z jakim kawałkiem spada: pivot = środek kawałka, shift i spin z fallOf. Dziury (punch) tego nie zmieniają.
export const FALL = { pivot: 3, shift: 4, spin: 3 };
// plan.fall = własny sposób spadania (komin przewraca się w całości).
export const fallsOf = (plan) => {
  const ready = new Map();
  return (block) => {
    if (!ready.has(block)) ready.set(block, { pivot: [block.at[0], plan.base + block.at[1], block.at[2]], ...(plan.fall ?? fallOf)(block.at, block.wall, plan) });
    return ready.get(block);
  };
};

// Beton w środku domu: grubość ścian, stropy i gruz. tint = kolor muru.
export function concreteOf(list, base, tint, fallFor) {
  const soup = createSoup({ position: 3, normal: 3, uv: 2, color: 3, ...FALL });
  const { data } = soup;
  const { position, normal } = cube.attributes;
  for (const block of list) {
    const { at, size, turn, tone } = block;
    const pick = CONCRETE[tone];
    color.set(pick ? pick[Math.floor(chance(...at) * pick.length)] : tint).multiplyScalar(0.9 + 0.2 * chance(...at, 3));
    const fall = fallFor(block);
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    for (let i = 0; i < 36; i++) {
      const [x, y, z] = [position.getX(i) * size[0], position.getY(i) * size[1], position.getZ(i) * size[2]];
      const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
      data.position.push(at[0] + x * cos + z * sin, base + at[1] + y, at[2] - x * sin + z * cos);
      data.normal.push(nx * cos + nz * sin, ny, -nx * sin + nz * cos);
      data.uv.push((Math.abs(nx) > 0.5 ? z : x) / 3 + at[0], (Math.abs(ny) > 0.5 ? z : y) / 3 + at[1]);
      data.color.push(color.r, color.g, color.b);
      for (const name of Object.keys(FALL)) data[name].push(...fall[name]);
    }
  }
  return soup;
}

// Dzieli zupę na drobne trójkąty i mówi każdemu, z czym spada. fallAt(x, y, z, trójkąt) = wynik fallsOf, limitOf i keep jak w refine.
export function loosen(soup, limitOf, fallAt, keep) {
  const loose = refine(soup, limitOf, keep);
  const full = createSoup({ ...soup.sizes, ...FALL });
  for (let t = 0; t < countOf(loose); t++) {
    const corners = triangleAt(loose, t);
    const fall = fallAt(...middleOf(corners), corners);
    addTriangle(full, corners.map((corner) => ({ ...corner, ...fall })));
  }
  return full;
}

// Cały dom z kawałków, po jednym materiale: { mesh (skąd materiał) | null = beton, soup }. taken = wynik copyHouse.
// To generator, bo liczy się po trochu, kiedy rakieta jeszcze leci.
export function* houseBody(taken, plan, tint) {
  const niches = createNiches(plan.ring, plan.h);
  for (const { soup: { data: { position, normal } } } of taken) {
    for (let t = 0; t < position.length; t += 9) niches.face(position, t, plan.base, normal[t], normal[t + 2]);
  }
  const { list, blockAt } = innards(plan.ring, plan.h, niches.deep);
  const fallFor = fallsOf(plan);
  yield { mesh: null, soup: concreteOf(list, plan.base, tint, fallFor) };
  for (const { mesh, soup } of taken) {
    const isTop = (corners) => corners[0].normal[1] > 0.5;
    yield { mesh, soup: loosen(soup, (corners) => (/^Rybnik/.test(mesh.name) ? 6 : isTop(corners) ? 2.4 : FELL.block * 1.25), (x, y, z, corners) => fallFor(blockAt(x, y - plan.base, z, isTop(corners)))) };
  }
}

export function geometryOf({ sizes, data }) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(sizes)) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(data[name]), size));
  return geometry;
}
