// Wyginanie miasta na karcie graficznej: burzenie po bombie (ruins.js) i boskie zmiany (godFlow.js): wysokość, kształt i kolory.
// Domów nie przebudowujemy, karta graficzna przesuwa je przy rysowaniu, więc wszystko da się od razu cofnąć.
import * as THREE from 'three';
import { hasTerrain } from './terrain.js';
import { GROUND, fillGround, groundCorner } from './cityGround.js';

const KINDS = { grass: 0, roads: 1, houses: 2, leaves: 3, water: 4 };
// Wspólne liczby dla wszystkich materiałów miasta.
export const city = {
  ruinAt: { value: new THREE.Vector4(0, 0, 0, 1) }, // środek x i z, jak daleko doszła fala, szerokość pasa, w którym domy właśnie padają
  ruinLow: { value: 0 }, // 1 = zburzone, 0 = całe
  cityTall: { value: new THREE.Vector2(1, 1) }, // ile razy wyższe: domy, drzewa
  cityShape: { value: 0 }, // numer kształtu z god.js
  cityTime: { value: 0 },
  cityGod: { value: new THREE.Vector2() }, // gdzie jest Bóg (domy mu się kłaniają)
  cityTints: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 1, 1, 0)) }, // kolor i siła: trawa, ulice, domy, drzewa
  cityGround: { value: null }, // wysokość ziemi dookoła gracza (cityGround.js), null = płaska mapa
  cityCorner: { value: new THREE.Vector2() }, // gdzie zaczyna się ta mapa
};
const tint = new THREE.Color();
export function paintCity(kind, color) {
  if (color) tint.set(color);
  city.cityTints.value[KINDS[kind]].set(tint.r, tint.g, tint.b, color ? 0.85 : 0);
}

// Co klatkę: mapa wysokości idzie za graczem, ale tylko wtedy, gdy miasto leży albo jest wygięte. W zwykłej jeździe nic nie liczymy.
let mapped = null; // gdzie stał gracz przy ostatniej mapie
export function followGround({ x, z }) {
  const { ruinLow, cityShape, cityTall, cityGround, cityCorner } = city;
  const bent = ruinLow.value > 0 || cityShape.value > 0 || cityTall.value.x !== 1 || cityTall.value.y !== 1;
  if (!bent || !hasTerrain() || (mapped && Math.hypot(x - mapped.x, z - mapped.z) < GROUND.refresh)) return;
  if (!cityGround.value) {
    cityGround.value = new THREE.DataTexture(new Uint16Array(GROUND.size ** 2), GROUND.size, GROUND.size, THREE.RedFormat, THREE.HalfFloatType);
    cityGround.value.magFilter = cityGround.value.minFilter = THREE.LinearFilter;
  }
  mapped = { x, z };
  const corner = groundCorner(mapped);
  fillGround(cityGround.value.image.data, corner, THREE.DataUtils.toHalfFloat);
  cityGround.value.needsUpdate = true;
  cityCorner.value.set(corner.x, corner.z);
}

const HEAD = `uniform vec4 ruinAt;
uniform float ruinLow;
uniform vec2 cityTall;
uniform float cityShape;
uniform float cityTime;
uniform vec2 cityGod;
uniform vec4 cityTints[4];
varying vec2 vRuin;
float cityNoise(vec2 spot) { return fract(sin(dot(floor(spot), vec2(12.9898, 78.233))) * 43758.5453); }
float cityFallen(vec2 spot) { return ruinLow * smoothstep(0.0, 1.0, (ruinAt.z - distance(spot, ruinAt.xy)) / ruinAt.w); }
`;

const GROUND_HEAD = `uniform sampler2D cityGround;
uniform vec2 cityCorner;
float groundBelow(vec2 spot) { return texture2D(cityGround, ((spot - cityCorner) / ${GROUND.step.toFixed(1)} + 0.5) / ${GROUND.size.toFixed(1)}).r; }
`;

// Trawa, ulice i woda to sama ziemia: zmieniają tylko kolor, a teren zostaje na swoim miejscu.
const isGround = (kind) => kind === KINDS.grass || kind === KINDS.roads || kind === KINDS.water;

const bend = (kind) => `#include <project_vertex>
  vec4 bent = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    bent = instanceMatrix * bent;
  #endif
  bent = modelMatrix * bent;
  vRuin = bent.xz;
  ${isGround(kind) ? '' : fall(kind)}`;

// h = wysokość nad ziemią w tym miejscu, a nie nad poziomem startu.
const fall = (kind) => `float tall = ${kind === KINDS.leaves ? 'cityTall.y' : 'cityTall.x'};
  vec2 spot = bent.xz;
  float ground = ruinLow > 0.0 || cityShape > 0.0 || tall != 1.0 ? groundBelow(spot) : bent.y;
  if (bent.y - ground > 0.2) {
    float h = (bent.y - ground) * tall;
    if (cityShape == 1.0) bent.x += sin(cityTime * 1.5 + spot.x * 0.02) * h * 0.18;
    if (cityShape == 2.0) h *= 1.0 + 0.45 * sin(cityTime * 2.0 - length(spot - cityGod) * 0.04);
    if (cityShape == 3.0) bent.xz += vec2(sin(h * 0.15 + cityTime), cos(h * 0.15 + cityTime)) * h * 0.14;
    if (cityShape == 4.0) bent.xz += vec2(0.35, 0.15) * h;
    if (cityShape == 5.0) h *= 1.0 + 2.0 * abs(sin(cityTime * 1.2 + floor(spot.x / 40.0)));
    if (cityShape == 6.0) h *= 1.0 + 0.5 * sin(cityTime * 5.0);
    if (cityShape == 7.0) bent.xz += vec2(sin(cityTime * 45.0 + spot.y), cos(cityTime * 39.0 + spot.x)) * 0.35;
    if (cityShape == 8.0) bent.xz += normalize(cityGod - spot + 0.001) * h * (0.35 + 0.35 * sin(cityTime * 1.6));
    float fallen = cityFallen(spot);
    bent.xz += normalize(spot - ruinAt.xy + 0.001) * h * (fallen * 0.3 + sin(fallen * 3.1416) * 0.5);
    bent.y = ground + h * mix(1.0, 0.04 + 0.14 * cityNoise(spot / 3.0), fallen);
    mvPosition = viewMatrix * bent;
    gl_Position = projectionMatrix * mvPosition;
  }`;

const color = (kind) => `#include <opaque_fragment>
  ${kind === KINDS.water ? '' : `vec4 dye = cityTints[${kind}];
  gl_FragColor.rgb = mix(gl_FragColor.rgb, min(vec3(1.0), dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) * 2.2) * dye.rgb, dye.a);`}
  float burnt = cityFallen(vRuin);
  float ash = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, ash * vec3(0.46, 0.36, 0.3), burnt * 0.88); // spalone na szarobrązowo
  float spark = cityNoise(vRuin * 1.6);
  float ember = step(0.93, spark) * smoothstep(0.22, 0.02, length(fract(vRuin * 1.6) - 0.5) * (1.6 - spark * 0.6));
  gl_FragColor.rgb += vec3(1.0, 0.28, 0.04) * burnt * ember; // okrągły żar`;

const done = new WeakSet(); // materiały są wspólne, każdy zmieniamy raz
function bendMaterial(material, kind) {
  if (done.has(material)) return material;
  done.add(material);
  const before = material.onBeforeCompile;
  const key = `${material.customProgramCacheKey()}city${kind}`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, city);
    shader.vertexShader = HEAD + (isGround(kind) ? '' : GROUND_HEAD) + shader.vertexShader.replace('#include <project_vertex>', bend(kind));
    shader.fragmentShader = HEAD + shader.fragmentShader.replace('#include <opaque_fragment>', color(kind));
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// Cień też musi się wygiąć. Drzewa mają dziurawy obrazek, więc osobny materiał cienia.
const shadows = new Map();
function shadowOf({ map, alphaTest }, kind) {
  const picture = alphaTest ? map : null;
  const key = picture ?? kind;
  if (!shadows.has(key)) {
    shadows.set(key, bendMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: picture, alphaTest: picture ? alphaTest : 0 }), kind));
  }
  return shadows.get(key);
}

// Trawa, woda i ulice leżą na ziemi i mają kolejność rysowania od -5 do -1 (marokoModel.js).
function kindOf({ isInstancedMesh, renderOrder, userData }) {
  if (userData?.facade) return KINDS.houses;
  if (isInstancedMesh) return KINDS.leaves;
  if (renderOrder === -5) return KINDS.grass;
  if (renderOrder === -4) return KINDS.water;
  return renderOrder < 0 ? KINDS.roads : KINDS.houses;
}

// Od teraz wszystko w grupie da się wygiąć i zburzyć (oprócz rzeczy z userData.strong, np. pancernej ciężarówki).
export function makeBendable(thing) {
  if (thing.userData.strong) return;
  if (thing.isMesh) {
    const kind = kindOf(thing);
    const materials = [thing.material].flat();
    for (const material of materials) bendMaterial(material, kind);
    if (thing.castShadow) thing.customDepthMaterial = shadowOf(materials[0], kind);
  }
  thing.children.forEach(makeBendable);
}
