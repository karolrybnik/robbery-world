// Klocki do dokładnych hulajnóg i crossów: jedna bryła i jeden materiał na cały pojazd, a kolory ze studia podmieniamy w shaderze.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plainMaterial } from './builders.js';

const PAINTS = ['body', 'accent', 'stem', 'seat', 'fender', 'rims']; // kolory ze studia (PAINTS w studio.js)
// Tworzywa: [kolor albo nazwa lakieru, szorstkość, metal]. glow = świeci samo.
export const STUFF = {
  rubber: [0x131314, 0.93, 0], plastic: [0x1a1b1d, 0.52, 0], matte: [0x101011, 0.98, 0], dark: [0x34373c, 0.42, 0.65],
  steel: [0x9aa0a8, 0.3, 0.8], chrome: [0xc9ced6, 0.18, 0.9], red: [0xb91c1c, 0.5, 0], green: [0x15803d, 0.5, 0],
  lamp: [0xfff1c4, 0.2, 0, 1], tail: [0xc81e1e, 0.3, 0, 0.8],
  body: ['body', 0.42, 0.3], accent: ['accent', 0.36, 0.35], stem: ['stem', 0.36, 0.35],
  seat: ['seat', 0.86, 0], fender: ['fender', 0.38, 0.05], rims: ['rims', 0.34, 0.45],
};

// Materiał jednego pojazdu i funkcja, która go maluje.
export function rideMaterial() {
  const paints = Array.from({ length: PAINTS.length + 1 }, () => new THREE.Color(0xffffff));
  const material = plainMaterial(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paints = { value: paints };
    shader.vertexShader = `attribute vec4 stuff;\nvarying vec4 vStuff;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStuff = stuff;')}`;
    shader.fragmentShader = `uniform vec3 paints[${PAINTS.length + 1}];\nvarying vec4 vStuff;\n${shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vStuff.x > 0.5) diffuseColor.rgb = paints[int(vStuff.x + 0.5)];')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vStuff.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStuff.z;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vStuff.w;')}`;
  };
  return { material, paint: (colors) => PAINTS.forEach((id, i) => paints[i + 1].set(colors[id] ?? 0xffffff)) };
}

// Zbiera części. fine = z bliska (śruby, gwinty, okrągłe rury), bez fine = z daleka.
export class Kit {
  constructor(fine) {
    this.fine = fine;
    this.parts = [];
  }

  // place = [x, y, z, rx, ry, rz]
  add(geometry, stuff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const [color, rough, metal, glow = 0] = STUFF[stuff];
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const shape = geometry.index ? geometry : geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
    shape.applyMatrix4(matrix);
    const count = shape.attributes.position.count;
    const tint = new THREE.Color(typeof color === 'string' ? 0xffffff : color);
    const id = typeof color === 'string' ? PAINTS.indexOf(color) + 1 : 0;
    const fill = (values) => new THREE.BufferAttribute(Float32Array.from({ length: count * values.length }, (_, i) => values[i % values.length]), values.length);
    for (const name of Object.keys(shape.attributes)) if (!['position', 'normal'].includes(name)) shape.deleteAttribute(name);
    shape.setAttribute('color', fill([tint.r, tint.g, tint.b]));
    shape.setAttribute('stuff', fill([id, rough, metal, glow]));
    this.parts.push(shape);
    return this;
  }

  geometry() {
    const merged = mergeGeometries(this.parts);
    this.parts = [];
    merged.userData.shared = true; // ten sam model jedzie u nas, u botów i u innych graczy
    return merged;
  }

  // Bryła obrotowa wokół osi X. points = [x, promień]. smooth = bez ostrych krawędzi (opona).
  turned(points, stuff, place = [], { smooth = false, segments = this.fine ? 28 : 12 } = {}) {
    const lines = smooth ? [points] : points.slice(1).map((p, i) => [points[i], p]);
    for (const line of lines) this.add(new THREE.LatheGeometry(line.map(([x, r]) => new THREE.Vector2(r, x)), segments).rotateZ(-Math.PI / 2), stuff, ...place);
    return this;
  }

  cylinder(top, bottom, long, sides = 18) { return new THREE.CylinderGeometry(top, bottom, long, this.fine ? sides : 8); }

  // Płyta leżąca poziomo: outline = [x, -z] widziane z góry, y = środek grubości.
  slab(outline, thick, y, stuff, edge) { return this.add(rounded(outline, thick, this.fine ? edge : 0).rotateX(-Math.PI / 2), stuff, 0, y); }

  box(size, stuff, ...place) { return this.add(new THREE.BoxGeometry(...size), stuff, ...place); }

  // Klocek ze ściętymi krawędziami.
  block([w, h, d], stuff, ...place) {
    if (!this.fine) return this.box([w, h, d], stuff, ...place);
    const c = Math.min(w, h, d) * 0.22;
    return this.add(rounded([[-w / 2 + c, -h / 2 + c], [w / 2 - c, -h / 2 + c], [w / 2 - c, h / 2 - c], [-w / 2 + c, h / 2 - c]], d, c), stuff, ...place);
  }

  // Płyta wycięta z kształtu widzianego z boku ([z, y]), x = środek, width = grubość.
  plate(points, width, stuff, x = 0, edge = 0.004) {
    return this.add(rounded(points, width, this.fine ? edge : 0).rotateY(-Math.PI / 2), stuff, x);
  }

  // Płyta zwrócona do przodu: outline = [x, y] widziane od strony kierowcy.
  panel(outline, thick, stuff, ...place) { return this.add(rounded(outline, thick, this.fine ? 0.004 : 0), stuff, ...place); }

  // Rura przez punkty [x, y, z].
  hose(points, r, stuff, sides = 6) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.3);
    return this.add(new THREE.TubeGeometry(path, points.length === 2 ? 1 : (points.length - 1) * (this.fine ? 6 : 2), r, this.fine ? sides : 4), stuff);
  }

  // Prosta rura od a do b.
  rod(a, b, r, stuff, sides = 14) {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const way = to.clone().sub(from);
    const shape = new THREE.CylinderGeometry(r, r, way.length(), this.fine ? sides : 6);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
    return this.add(shape, stuff, ...from.lerp(to, 0.5).toArray());
  }

  // Amortyzator: tłoczysko i sprężyna między a i b.
  shock(a, b, r, stuff, turns = 7) {
    this.rod(a, b, r * 0.45, 'steel', 8);
    if (!this.fine) return this.rod(a, b, r * 0.9, stuff);
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    const length = from.distanceTo(to);
    const coil = Array.from({ length: turns * 9 + 1 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * r, length * (0.1 + (0.8 * i) / (turns * 9)), Math.sin(angle) * r).applyQuaternion(turn).add(from);
    });
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), turns * 10, r * 0.2, 5), stuff);
    for (const k of [0.08, 0.92]) this.rod(from.clone().lerp(to, k - 0.03).toArray(), from.clone().lerp(to, k).toArray(), r * 1.15, 'dark');
    return this;
  }

  // Powłoka z rzędów punktów [x, y, z]: błotniki i siedzenie.
  skin(rows, stuff) {
    const wide = rows[0].length;
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows.flat(2)), 3));
    const index = [];
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < wide - 1; j++) {
        const a = i * wide + j;
        index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      }
    }
    shape.setIndex(index);
    shape.computeVertexNormals();
    return this.add(shape, stuff);
  }

  bolts(count, r, x, size = 0.0045, stuff = 'steel', place = []) {
    if (!this.fine) return this;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const [px = 0, py = 0, pz = 0] = place;
      this.add(new THREE.CylinderGeometry(size, size, 0.005, 6), stuff, px + x, py + Math.cos(a) * r, pz + Math.sin(a) * r, 0, 0, Math.PI / 2);
    }
    return this;
  }
}

// Płaski kształt o grubości width ze ściętym brzegiem edge, wyśrodkowany.
function rounded(points, width, edge) {
  const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  const depth = width - edge * 2;
  const solid = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: edge > 0, bevelSize: edge, bevelThickness: edge, bevelSegments: 2 });
  return solid.translate(0, 0, -depth / 2);
}

// Kółko z dziurami albo zębami, płasko w osi X (tarcza hamulca, zębatka).
export function disc(radius, inner, thick, { holes = 0, hole = 0.004, teeth = 0, segments = 32 } = {}) {
  const shape = new THREE.Shape();
  const steps = teeth ? teeth * 4 : segments;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = teeth && i % 4 < 2 ? radius * 0.93 : radius;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const cut = (x, y, r, n) => {
    const path = new THREE.Path();
    for (let i = 0; i <= n; i++) path[i ? 'lineTo' : 'moveTo'](x + Math.cos((-i / n) * Math.PI * 2) * r, y + Math.sin((-i / n) * Math.PI * 2) * r);
    shape.holes.push(path);
  };
  cut(0, 0, inner, 20);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    const r = inner + (radius - inner) * (i % 2 ? 0.35 : 0.68);
    cut(Math.cos(a) * r, Math.sin(a) * r, hole, 6);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2);
}
