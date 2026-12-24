// Zbiera dużo trójkątów do jednego modelu, dzięki temu gra się nie tnie. uv = miejsce na obrazku.
import * as THREE from 'three';

const UP = [0, 1, 0];
const CHUNK = 250; // metry: duży model dzielimy na kwadraty, a karta graficzna rysuje tylko te, na które patrzymy

// Dzieli trójkąty na kwadraty mapy. Zwraca grupy numerów: od którego punktu zaczyna się każdy trójkąt.
export function chunksOf(positions) {
  const chunks = new Map();
  for (let i = 0; i < positions.length / 3; i += 3) {
    const key = `${Math.floor(positions[i * 3] / CHUNK)},${Math.floor(positions[i * 3 + 2] / CHUNK)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(i);
  }
  return [...chunks.values()];
}

export function createBatch({localHeight=false}={}) {
  const heights=localHeight?[]:null;
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const color = new THREE.Color();
  return {
    point(x, y, z, normal, u, v, hex = 0xffffff) {
      positions.push(x, y + (this.base ?? 0), z);
      heights?.push(y);
      normals.push(...normal);
      uvs.push(u, v);
      color.set(hex);
      colors.push(color.r, color.g, color.b);
    },
    addTo(scene, material, { shadow = false, order = 0 } = {}) {
      material.vertexColors = true;
      for (const triangles of chunksOf(positions)) {
        // Zapis prosto do bufora GPU, bez tymczasowych tablic dla każdego
        // trójkąta każdej ściany, szyby i połaci w doładowywanym kwartale.
        const pick = (values, size) => {
          const stride = 3 * size;
          const data = new Float32Array(triangles.length * stride);
          let cursor = 0;
          for (const i of triangles) {
            const start = i * size;
            for (let n = 0; n < stride; n++) data[cursor++] = values[start + n];
          }
          return new THREE.BufferAttribute(data, size);
        };
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', pick(positions, 3));
        geometry.setAttribute('normal', pick(normals, 3));
        geometry.setAttribute('uv', pick(uvs, 2));
        if(heights)geometry.setAttribute('localHeight', pick(heights, 1));
        geometry.setAttribute('color', pick(colors, 3));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        mesh.renderOrder = order;
        scene.add(mesh);
      }
    },
  };
}

// Płaski trójkąt widoczny z góry (sam obraca się we właściwą stronę).
export function flatTriangle(batch, a, b, c, y, tile, hex) {
  const facesDown = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
  for (const [x, z] of facesDown ? [a, c, b] : [a, b, c]) batch.point(x, y, z, UP, x / tile, z / tile, hex);
}

// Dzieli dowolny kształt na trójkąty.
export function trianglesOf(ring) {
  return THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => t.map((i) => ring[i]));
}

export function flatShape(batch, ring, y, tile, hex) {
  for (const [a, b, c] of trianglesOf(ring)) flatTriangle(batch, a, b, c, y, tile, hex);
}

// Pionowa ściana od a do b, widoczna z zewnątrz (inward = od środka). y, u, v = [od, do].
export function wallPiece(batch, { a, b, y, u, v }, hex, inward = false) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const side = inward ? -1 : 1;
  const normal = [((b[1] - a[1]) / length) * side, 0, (-(b[0] - a[0]) / length) * side];
  const corners = [[a, y[0], u[1], v[0]], [b, y[0], u[0], v[0]], [b, y[1], u[0], v[1]], [a, y[1], u[1], v[1]]];
  for (const k of inward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
    const [p, height, pu, pv] = corners[k];
    batch.point(p[0], height, p[1], normal, pu, pv, hex);
  }
}

// Cienkie rzeczy widać z dwóch stron (liście, dachy). Bez tego jedna strona byłaby prawie czarna.
export function bothSidesLit(material) {
  const before = material.onBeforeCompile;
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    before(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
  };
  material.customProgramCacheKey = () => `${before}bothSidesLit`;
  return material;
}
