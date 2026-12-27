// Buduje tylko te kwadraty miasta, które są blisko gracza, a dalekie usuwa. Dzięki temu gra uniesie cały Rybnik.
import * as THREE from 'three';
import { TILE_SIZE, splitCity, tileKey, wholeCity } from './rybnikCity.js';
import { makeBendable } from './cityShader.js';
import { buildBuildings } from './marokoBuildings.js';
import { districtPilot, districtProfile, streetDetails } from './districtGraphics.js';
import { pilotModel } from './districtPilot.js';
import { toPoints } from './marokoMap.js';
import { buildRoadside } from './roadsideModel.js';
import { addFurniture, streetIndex } from './streetFurniture.js';
import { addLocalTrees } from './districtPlants.js';
import { buildCampus } from './campusModel.js';
import { buildPassage } from './orzepowickaPassageModel.js';
import { buildStadium } from './stadiumModel.js';
import { districtStream } from './districtStream.js';
import { addDoors } from './blockDoors.js';
import { eraseHouse } from './fellCut.js';
import { ringsNear } from './fellPlan.js';

const NEAR = 600; // metry: tak daleko widać (dalej wszystko znika we mgle)
const FAR = 900; // dalsze kwadraty usuwamy
const STREET = 110; // tak blisko dokładamy krawężniki, studzienki i chwasty (roadsideModel.js)
const NOW = 200; // tak bliskie budujemy od razu wszystkie (start gry, teleport), resztę po jednym na klatkę

// Kwadraty, które teraz stoją: { houses (grupa domów), extra (dokładne modele), rebuild() }. Korzysta z nich burzenie (fellFlow.js).
const standing = new Map();
export const cityTile = (b) => standing.get(tileKey(b.p[0], b.p[1]));

// Ile metrów od gracza do najbliższego brzegu kwadratu.
function gap(tile, { x, z }) {
  const far = (a, b) => Math.max(0, Math.abs(a - b) - TILE_SIZE / 2);
  return Math.hypot(far(tile.x, x), far(tile.z, z));
}

function remove(group) {
  group.removeFromParent();
  group.traverse((thing) => {
    if (thing.isInstancedMesh) thing.dispose(); // drzewa mają wspólny kształt, zostaje
    else if (!thing.userData.shared) thing.geometry?.dispose();
    if (thing.userData.own) { // szyld ma własny obrazek
      thing.material.map.dispose();
      thing.material.dispose();
    }
  });
}

// buildStreets(scene, kawałek) i plantTrees(scene, drzewa) są w marokoModel.js. landscape = mapa okolicy (landscapeMap.js) albo null.
export function createCityModel(scene, map, { buildStreets, plantTrees, landscape }) {
  const furniture=streetIndex(streetDetails());
  const byKey = splitCity(map,[...furniture.keys(),...(landscape?wholeCity(map):[])]);
  const tiles = [...byKey.values()];
  const built = new Map(); // kwadrat → jego model
  const regions=districtPilot()?.regions;
  const stream=regions && districtStream(regions);

  function prepare(group){
    group.traverse(thing=>{thing.matrixAutoUpdate=false;thing.updateMatrix()});
    makeBendable(group);
  }

  // Kwadrat i jego sąsiedzi, bo drzewa i place zachodzą przez granicę.
  function around({key}){
    const [x,z]=key.split(',').map(Number);
    return [-1,0,1].flatMap(i=>[-1,0,1].map(j=>byKey.get(`${x+i},${z+j}`))).filter(Boolean);
  }

  // Przy doładowaniu paczki zmienia się tylko zabudowa, bez ponownego
  // tworzenia ulic, drzew czy parku. Podmiana odbywa się w jednej klatce.
  function buildings(tile,group,extra){
    const houses=new THREE.Group();
    buildBuildings(houses,tile,true,extra);
    addDoors(houses,tile,extra,prepare);
    for(const b of tile.buildings)if(b.cut)eraseHouse(houses,b,ringsNear(map,b)); // zburzone leżą osobno
    landscape?.draw(tile,around(tile),extra);
    prepare(houses);
    if(group.userData.houses)remove(group.userData.houses);
    group.add(houses);
    group.userData.houses=houses;
    group.userData.loaded=!!extra;
    standing.set(tile.key,{houses,extra,rebuild:()=>buildings(tile,group,stream?.at(tile.key))});
    clearRoadside(group); // przy dokładnych domach są podjazdy, więc krawężniki trzeba obniżyć
  }

  function clearRoadside({userData}){
    if(userData.roadside)remove(userData.roadside);
    userData.roadside=null;
  }

  function addRoadside(tile,group){
    const reach=TILE_SIZE/2+15;
    const box={minX:tile.x-reach,maxX:tile.x+reach,minZ:tile.z-reach,maxZ:tile.z+reach};
    const extra=stream?.at(tile.key);
    const drives=map.find.buildings.inBox(box).map(b=>pilotModel(districtPilot(),b,extra)?.drive).filter(Boolean);
    const holes=around(tile).flatMap(({parkings})=>parkings.map(toPoints));
    const side=buildRoadside(map.find.roads.inBox(box),tile,{holes,drives});
    prepare(side);
    group.add(side);
    group.userData.roadside=side;
  }

  function build(tile) {
    const group = new THREE.Group();
    buildStreets(group, tile);
    if(tile.key==='-1,-1') buildPassage(group);
    if(tile.key==='4,-1') buildCampus(group);
    if(tile.key==='7,-5') buildStadium(group);
    addFurniture(group,furniture.get(tile.key));
    const added = districtPilot()?.trees.get(tile.key);
    if (added || (districtProfile()?.detail && tile.trees.length)) {
      const positions=(added?.positions ?? []).concat(tile.trees);
      const heights=(added?.heights ?? []).concat(Array.from({length:tile.trees.length/2},(_,i)=>6+((i*37)%10)*.35));
      const far=plantTrees(group,positions,heights);
      addLocalTrees(group,far,positions,heights);
    } else if(tile.trees.length) plantTrees(group,tile.trees);
    prepare(group);
    buildings(tile,group,stream?.at(tile.key));
    scene.add(group);
    built.set(tile, group);
  }

  return {
    get count() { return built.size; },
    // Co klatkę: player = { x, z }.
    update(player) {
      stream?.update(player);
      const missing = tiles.filter((tile) => !built.has(tile) && gap(tile, player) < NEAR).sort((a, b) => gap(a, player) - gap(b, player));
      let next=null, nearest=NEAR, bare=null, close=STREET;
      for (const [tile, group] of built) {
        const distance=gap(tile,player);
        if(distance>FAR){
          remove(group);
          built.delete(tile);
          standing.delete(tile.key);
        }else if(distance<nearest && !group.userData.loaded && stream?.at(tile.key)){
          next=tile;nearest=distance;
        }
        if(distance>STREET+60)clearRoadside(group);
        else if(distance<close && !group.userData.roadside){bare=tile;close=distance}
      }
      if(bare && bare!==next && districtProfile()?.detail)addRoadside(bare,built.get(bare));
      if(next && (!missing.length || (gap(missing[0],player)>=NOW && nearest<gap(missing[0],player))))
        buildings(next,built.get(next),stream.at(next.key));
      else missing.filter((tile,i)=>i===0 || gap(tile,player)<NOW).forEach(build);
      for (const {userData} of built.values()) {
        userData.houses.userData.updateDetails?.(player);
        userData.updateTrees?.(player);
      }
    },
  };
}
