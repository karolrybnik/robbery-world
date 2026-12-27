// Wygląd budynków na mapie Maroko-Nowiny: ściany w kolorze prawdziwego bloku, dachy i szyldy.
import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import { makeSignTexture } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { signedArea, toPoints } from './marokoMap.js';
import { bothSidesLit, createBatch, flatShape, trianglesOf, wallPiece } from './batch.js';
import { PHOTOS, edgesOf, facadePieces, frontEdge, lengthOf } from './marokoFacades.js';
import { addBlockAddress, dressOrzepowicka18 } from './orzepowicka18Model.js';
import { addBlock, districtProfile, shopWalls } from './districtGraphics.js';
import { groundLevel } from './shopPlan.js';
import { addGarden } from './orzepowickaGarden.js';
import { estateWalls } from './estateFacades.js';
import { pilotTile } from './districtModel.js';
import { buildPraktiker } from './praktikerModel.js';
import { university } from './university.js';
import { buildTruck } from './truckModel.js';
import { photoWall } from './facadeShader.js';
import { cityPlace } from './cityPlaces.js';
import { dressBlock } from './orzepowickaHouses.js';
import { gableRoof, splitAtRidge, wallsUnderRoof, widen } from './marokoRoofs.js';

// Gdy nie wiemy, jaki kolor ma budynek naprawdę, dostaje jeden z tych.
const BLOCK_COLORS = ['#e8dcc0', '#d9c3ae', '#cdd6c8', '#e6d2a4', '#cfd3d8'];
const HOUSE_COLORS = ['#f0ebdf', '#ecd9a8', '#e0cdb0', '#e9e2d2', '#d8d3c8', '#efd98f', '#dcbfa6', '#cfd8c6'];
const ROOF_TINTS = ['#ffffff', '#e0b8a8', '#b98f84', '#8d7068', '#f2d3c2']; // dachówki jaśniejsze i ciemniejsze
const SIGN_COLORS = ['#1d3557', '#ffffff'];
const EAVES = 0.45; // o tyle metrów dach wystaje za ścianę

// Materiały są wspólne dla wszystkich kwadratów miasta, więc robimy każdy tylko raz.
const looks = {};
const once = (name, make) => (looks[name] ??= make());

// Na obrazkach ścian tynk jest jaskrawozielony. Karta graficzna zamienia tę zieleń na kolor budynku,
// a okna, drzwi i balkony zostawia takie, jakie są.
function paintedMaterial(name) {
  const material = texturedMaterial(name, 1, 1);
  if (!material.map) return material;
  if (districtProfile()?.detail) return photoWall(material);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      float paint = max(0.0, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
      diffuseColor.g -= paint;
      diffuseColor.rgb += paint * vColor;`);
  };
  return material;
}

// Szyld na ścianie od strony wejścia.
function addSign(scene, building, ring, base) {
  const { h, sign: text } = building;
  const edge = frontEdge(building, ring);
  const [a, b] = edge;
  const length = lengthOf(edge);
  const width = Math.min(8, length - 0.5);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(text, ...SIGN_COLORS) }),
  );
  const normal = { x: (b[1] - a[1]) / length, z: -(b[0] - a[0]) / length };
  sign.position.set((a[0] + b[0]) / 2 + normal.x * 0.1, base+Math.min(h - 1.1, 4.9), (a[1] + b[1]) / 2 + normal.z * 0.1);
  sign.rotation.y = Math.atan2(normal.x, normal.z);
  sign.userData.own = true; // ma własny obrazek, który znika razem z nim
  scene.add(sign);
}

// Dwie połacie dachówek, a pod nimi ściana dociągnięta aż do dachu.
function addGable(tiles, walls, roof, ring, h, wallColor, tint) {
  const { dir, side, half, rise } = roof;
  const steep = Math.hypot(rise, half);
  for (const triangle of trianglesOf(widen(ring, EAVES))) {
    for (const { way, points } of splitAtRidge(roof, triangle)) {
      const normal = [(side[0] * way * rise) / steep, half / steep, (side[1] * way * rise) / steep];
      for (let k = 2; k < points.length; k++) {
        for (const p of [points[0], points[k - 1], points[k]]) {
          const up = ((half - Math.abs(roof.across(p))) * steep) / half; // ile metrów dachówek od ściany w górę
          tiles.point(p[0], h + roof.heightAt(p), p[1], normal, roof.along(p) / TILE.dachowka, up / TILE.dachowka, tint);
        }
      }
    }
  }
  for (const { a, b, tops } of wallsUnderRoof(roof, ring)) {
    const length = lengthOf([a, b]);
    const normal = [(b[1] - a[1]) / length, 0, -(b[0] - a[0]) / length];
    const corners = [[a, h], [b, h], [b, h + tops[1]], [a, h + tops[0]]];
    for (const k of [0, 2, 1, 0, 3, 2]) walls.point(corners[k][0][0], corners[k][1], corners[k][0][1], normal, 0.5, 0.5, wallColor);
  }
}

// Wieża kościoła albo ratusza: cztery ściany i spiczasty daszek.
function addTower(batch, { at: [x, z], size, h, spire, roof }, wallColor) {
  const r = size / 2;
  for (const edge of edgesOf([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]])) {
    const [a, b] = edge;
    wallPiece(batch, { a, b, y: [0, h], u: [0.5, 0.5], v: [0.5, 0.5] }, wallColor);
    const normal = [(b[1] - a[1]) / size, 0.2, -(b[0] - a[0]) / size];
    for (const [px, py, pz] of [[b[0], h, b[1]], [a[0], h, a[1]], [x, h + spire, z]]) batch.point(px, py, pz, normal, 0.5, 0.5, roof);
  }
}

export function buildBuildings(scene, map, allowDetail = true, extra = null) {
  const facades = {}; // osobny model na każdy obrazek ściany
  let base=0;
  const foundations=createBatch();
  const batchFor=name=>{
    const batch=facades[name]??=createBatch();
    batch.base=base;
    return batch;
  };
  const gables = createBatch();
  const tiles = createBatch();
  const flatRoofs = createBatch(); // czarna papa
  const greenRoofs = createBatch(); // dach z roślinami (żłobek)
  const pilot = allowDetail && pilotTile(scene,flatRoofs,tiles,gables,addGable,extra);
  const raise = (b, k) => {
    const ring=toPoints(b.p);
    const levels=ring.map(([x,z])=>terrainAt(x,z));
    base=groundLevel(ring,allowDetail?shopWalls(b):undefined,terrainAt,b.lift);
    const floor=Math.min(...levels);
    if(!b.closed&&!b.truck && (floor<base || base!==0)){
      for(const [a,c] of edgesOf(ring)){
        const len=lengthOf([a,c]);
        if(len<.01)continue;
        let low=floor;
        for(let i=2;i<len;i+=2)low=Math.min(low,terrainAt(a[0]+(c[0]-a[0])*i/len,a[1]+(c[1]-a[1])*i/len));
        wallPiece(foundations,{a,b:c,y:[low-.65,base],u:[0,len/3],v:[0,1]},b.plinth??0x887f73);
      }
    }
    for(const batch of [gables,tiles,flatRoofs,greenRoofs])batch.base=base;
    if (allowDetail && university(scene,b,base)) return;
    if (allowDetail && (b.place || districtProfile()?.detail) && cityPlace(scene,b,ring,base,pilot)) return;
    if (b.closed) { // Praktiker ma własne ściany, bo da się do niego wejść
      buildPraktiker(scene, b);
      return;
    }
    if (b.truck) { // tajna ciężarówka zamiast szarego klocka
      buildTruck(scene);
      return;
    }
    const i = b.i ?? k;
    if (pilot && pilot.add(b,ring,base)) {
      if (b.sign) addSign(scene, b, ring, base);
      if (b.dress) dressBlock(scene, b, base);
      return;
    }
    if (allowDetail && b.design === 'orzepowicka18' && addBlock(scene, frontEdge(b, ring),
      (near, detail) => { addBlockAddress(near, b, ring); addGarden(detail); },
      far => buildBuildings(far, { buildings: [b] }, false))) return;
    const palette = b.k === 'house' ? HOUSE_COLORS : BLOCK_COLORS;
    const color = b.c ?? palette[(i * 7) % palette.length];
    for (const part of estateWalls(scene, b, ring, facadePieces(b,ring),base)) wallPiece(batchFor(part.name), part, part.color ?? (part.accent ? b.a : color));
    const shape = PHOTOS[b.photo]?.roof;
    const roof = b.k === 'house' && shape !== 'flat' && gableRoof(ring, signedArea(ring), shape === 'front' ? b.f : null);
    if (roof) addGable(tiles, gables, roof, ring, b.h, color, ROOF_TINTS[(i * 3) % ROOF_TINTS.length]);
    else if (b.k === 'stripes') flatShape(greenRoofs, ring, b.h, TILE.trawnik);
    else flatShape(flatRoofs, ring, b.h, TILE.asfalt);
    for (const tower of b.t ?? []) addTower(gables, tower, color);
    if (b.sign) addSign(scene, b, ring,base);
    if (b.design) dressOrzepowicka18(scene, b, ring);
  };
  map.buildings.forEach((b, k) => {
    const first = scene.children.length;
    raise(b, k);
    for (const model of scene.children.slice(first)) model.userData.house = b.p; // po tym burzenie poznaje, co do kogo należy (fellCut.js)
  });
  if(pilot) pilot.finish();
  foundations.addTo(scene,once('foundation',()=>texturedMaterial('concrete',1,1)),{shadow:true});
  for (const [name, batch] of Object.entries(facades)) batch.addTo(scene, once(name, () => (name === 'rynek' ? texturedMaterial(name, 1, 1) : paintedMaterial(name))), { shadow: true });
  gables.addTo(scene, once('gables', () => bothSidesLit(paintedMaterial('blok_okna'))), { shadow: true });
  tiles.addTo(scene, once('tiles', () => bothSidesLit(texturedMaterial('dachowka', 1, 1))), { shadow: true });
  greenRoofs.addTo(scene, once('greenRoofs', () => texturedMaterial('trawnik', 1, 1, 0xd8c79a)), { shadow: true });
  flatRoofs.addTo(scene, once('flatRoofs', () => texturedMaterial('asfalt', 1, 1)), { shadow: true });
}
