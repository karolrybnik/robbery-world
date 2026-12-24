// Materiały dokładnego gracza: kolory i wzory z szafy (outfit.js) na prawdziwych fałdach i szwach z obrazków.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { sleeveOf } from './outfit.js';
import { canvasMap, patternCanvas, printMaterial } from './riderCloth.js';
import { stickerMaterial } from './stickers.js';
import { riderParts } from './realRiderParts.js';

const [LIGHT, SKIN, HAIR] = [1.5, 0.6, 0.39]; // jasność zwykłego miejsca na obrazkach (tools/rider/cloth_maps.py)
const eyes = new Map(); // kolor → pomalowane oczy

// Obrazek detail: R = szwy i cienie fałd, G = gdzie jest drugi kolor (second).
function dyed(color, name, { second = color, pattern = 'plain', other = color, roughness = 0.88, strength = 1 } = {}) {
  const { maps } = riderParts();
  const material = plainMaterial(pattern === 'plain' ? color : 0xffffff, { roughness, side: THREE.DoubleSide, normalMap: maps[`${name}-normal`], aoMap: maps[name], aoMapIntensity: 0 });
  material.normalScale.setScalar(strength);
  if (pattern !== 'plain') {
    material.map = canvasMap(patternCanvas(pattern, color, other));
    material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
    material.map.channel = 1;
  }
  material.userData.second = new THREE.Color(second);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.second = { value: material.userData.second };
    shader.fragmentShader = `uniform vec3 second;\n${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 seams = texture2D(aoMap, vAoMapUv).rg;
      diffuseColor.rgb = mix(diffuseColor.rgb, second, seams.g) * seams.r * ${LIGHT.toFixed(1)};`)}`;
  };
  return material;
}

// Tęczówka w wybranym kolorze, białko i żyłki zostają.
function eyeMap(color) {
  if (!eyes.has(color)) {
    const { image } = riderParts().maps.eyes;
    const size = image.width;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    for (const [mode, alpha] of [['color', 1], ['overlay', 0.35]]) {
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = alpha;
      for (const at of [0.294, 0.705]) {
        ctx.beginPath();
        ctx.arc(at * size, (1 - at) * size, 0.108 * size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const map = canvasMap(canvas);
    map.flipY = false;
    map.userData.shared = true;
    eyes.set(color, map);
  }
  return eyes.get(color);
}

const tinted = (color, base, extra) => {
  const material = plainMaterial(color, extra);
  material.color.multiplyScalar(1 / base);
  return material;
};

// Materiał dla każdej części: rola z Blendera → jak wygląda przy tym stroju. from = 'cloth-tee' albo 'cloth-long'.
export function riderMaterials(o) {
  const { maps } = riderParts();
  const top = ['tshirt', 'tank'].includes(o.top) ? 'cloth-tee' : 'cloth-long';
  const striped = ['tshirt', 'longsleeve', 'tank'].includes(o.top); // lamówki w drugim kolorze
  const puffy = o.top === 'puffer' ? { roughness: 0.42, strength: 0.7 } : {};
  const upper = { second: striped ? o.top2 : undefined, pattern: o.topPattern, other: o.top2, ...puffy };
  const hair = (name) => tinted(o.hairColor, HAIR, { map: maps[`hair-${name}`], alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.62 });
  const made = new Map();
  const recipes = {
    skin: () => tinted(o.skin, SKIN, { map: maps.skin, roughness: 0.58 }),
    eyes: () => plainMaterial(0xffffff, { map: eyeMap(o.eyes), roughness: 0.12 }),
    brows: () => plainMaterial(new THREE.Color(o.hairColor).multiplyScalar(0.45), { map: maps.brows, alphaTest: 0.3, roughness: 0.9 }),
    stubble: () => tinted(o.hairColor, 0.2, { map: maps.stubble, roughness: 0.95 }),
    cloth: (legs) => (legs ? dyed(o.pants1, 'cloth-long', { pattern: o.pantsPattern, other: o.pants2, strength: 1.1 }) : dyed(o.top1, top, upper)),
    sleeve: () => (o.top === 'varsity' ? dyed(o.top2, top) : dyed(o.top1, top, upper)),
    trim: (legs) => dyed(legs ? o.pants2 : o.top2, 'cloth-long', { strength: 0.6 }),
    print: () => printMaterial(o),
    badge: () => stickerMaterial(o.badge).clone(), // w widoku z oczu gasimy tylko swoją naklejkę
    glove: () => plainMaterial(o.glove, { roughness: 0.75 }),
    guard: () => plainMaterial(o.glove2, { roughness: 0.4 }),
    shoe: () => dyed(o.shoe, 'shoes', { second: o.shoe2, roughness: o.shoes === 'boots' ? 0.4 : 0.6 }),
    strap: () => plainMaterial(o.shoe2, { roughness: 0.45, side: THREE.DoubleSide }),
    sole: () => plainMaterial(o.sole, { roughness: 0.82, side: THREE.DoubleSide }),
    sock: () => plainMaterial(0xe9edf1, { roughness: 0.95, side: THREE.DoubleSide }),
    'hair-short': () => hair('short'), 'hair-curly': () => hair('curly'), 'hair-long': () => hair('long'), 'hair-tail': () => hair('tail'),
  };
  return (role, legs = false) => {
    const key = `${role} ${legs}`;
    if (!made.has(key)) made.set(key, recipes[role](legs));
    return made.get(key);
  };
}

const HATS = ['cap', 'capback', 'beanie', 'jet', 'bmx'];
// Które siatki zakłada ten strój.
export function riderPieces(o, closed) {
  const covered = closed || HATS.includes(o.head);
  const flat = o.hair === 'mohawk' || (covered && !['long', 'tail'].includes(o.hair)); // pod czapką fryzura jest przyklepana
  const names = [o.top, `${o.top}-print`, o.bottom, o.shoes, o.gloves === 'yes' ? 'gloves' : 'hands', 'face'];
  if (o.badge) names.push(`${o.top}-badge`);
  if (sleeveOf(o) !== 'long') names.push('arms');
  if (o.bottom === 'shorts') names.push('shins');
  if (['low', 'high'].includes(o.shoes)) names.push('sock');
  if (closed) return names;
  names.push('eyes', 'brows');
  if (o.hair !== 'none') names.push(flat ? 'hair-buzz' : `hair-${o.hair}`);
  if (o.mask === 'beard') names.push('beard');
  return names;
}
