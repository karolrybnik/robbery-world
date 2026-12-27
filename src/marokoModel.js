// Wygląd mapy Escooter Life (cały Rybnik): trawa, woda, ulice, bloki, drzewa i szary mur. Dane z assets/maps.
// Wszystko z jednego rodzaju (np. wszystkie ściany) to jeden duży model, dzięki temu gra się nie tnie.
import * as THREE from 'three';
import { addLights, sunFollower } from './world.js';
import { plainMaterial } from './builders.js';
import { followGround, makeBendable } from './cityShader.js';
import { texturedMaterial } from './textures.js';
import { districtProfile, streetDetails, surface } from './districtGraphics.js';
import { TILE } from './surfaces.js';
import { WALL_HEIGHT, toPoints } from './marokoMap.js';
import { bothSidesLit, createBatch, flatShape, flatTriangle, trianglesOf, wallPiece } from './batch.js';
import { edgesOf, lengthOf } from './marokoFacades.js';
import { createCityModel } from './rybnikModel.js';
import { buildPumptrack } from './pumptrackModel.js';
import { buildSkatepark } from './skateparkModel.js';
import { buildRailway } from './railwayModel.js';
import { clearTracks } from './railway.js';
import { buildParking } from './estateParkingModel.js';
import { estateRoads } from './estateRoads.js';
import { prepareLandscape, shadeLawn } from './districtLandscape.js';
import { lawnPatches } from './grassModel.js';
import { daylight, daylightSky } from './districtLight.js';
import { roadUV, roadFinish } from './districtGround.js';
import { wetStreet } from './wetStreet.js';
import { YARDS } from './orzepowickaPassage.js';
import { followLamps, placeLamps } from './nightLights.js';
import { buildSkyline } from './powerPlant.js';
import { terrainAt,hasTerrain } from './terrain.js';
import { terrainTiles,drape } from './terrainModel.js';

const PAVING = 1.4; // tyle metrów ma obrazek drobnej kostki
const HAZE = 0xafd4f6; // kolor nieba przy ziemi: w nim znikają dalekie budynki

// Pas ulicy o podanej szerokości, z okrągłymi łączeniami na zakrętach.
// piece = najwyżej tyle metrów ma kawałek na pochyłym terenie: im mniejszy, tym dokładniej leży na ziemi.
export function addStrip(batch, points, width, y, tile, asphalt=false, piece=3) {
  const r = width / 2;
  for (const [i,a] of points.entries()) {
    const [x,z]=a;
    const join=asphalt ? roadUV(batch,a,points[i+1]??points[i-1]??a,r) : batch;
    const corner = (k) => [x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r];
    for (let k = 0; k < 8; k++) flatTriangle(join, a, corner(k), corner(k + 1), y, tile);
  }
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) continue;
    const nx = (-(b[1] - a[1]) / length) * r;
    const nz = ((b[0] - a[0]) / length) * r;
    const strip=asphalt ? roadUV(batch,a,b,r) : batch;
    const along=hasTerrain()?Math.ceil(length/piece):1,across=hasTerrain()?Math.ceil(width/piece):1;
    const at=(s,t)=>[a[0]+(b[0]-a[0])*s/along+nx*(1-2*t/across),a[1]+(b[1]-a[1])*s/along+nz*(1-2*t/across)];
    for(let s=0;s<along;s++)for(let t=0;t<across;t++){
      const p=at(s,t),q=at(s+1,t),u=at(s+1,t+1),v=at(s,t+1);
      flatTriangle(strip,p,q,u,y,tile);
      flatTriangle(strip,p,u,v,y,tile);
    }
  }
}

// Przerywana linia na środku głównej ulicy: 3 m kreski, 3 m przerwy.
export function addDashes(batch, points, y) {
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) continue;
    const at = (s) => [a[0] + ((b[0] - a[0]) * s) / length, a[1] + ((b[1] - a[1]) * s) / length];
    for (let s = -(walked % 6); s < length; s += 6) {
      const [from, to] = [Math.max(0, s), Math.min(length, s + 3)];
      if (to > from) addStrip(batch, [at(from), at(to)], 0.2, y, 1);
    }
    walked += length;
  }
}

// Ziemia i ulice leżą prawie na tej samej wysokości, więc rysujemy je po kolei (order), bez migotania.
const ground = { depthWrite: false };
let looks = null; // wspólne dla wszystkich kwadratów miasta
function streetLooks() {
  if(looks) return looks;
  const profile=districtProfile();
  looks={
    paving: profile ? surface('sidewalk', 0xffffff, .82, ground) : texturedMaterial('kostka', 1, 1, 0xffffff, ground),
    sidewalk: profile ? surface('sidewalk', 0xfffefa, .82, ground) : texturedMaterial('kostka', 1, 1, 0xffffff, ground),
    asphalt: profile ? surface('asphalt', 0xe7ebed, .54, ground) : texturedMaterial('asfalt', 1, 1, 0xffffff, ground),
    lines: plainMaterial(0xffffff, ground),
  };
  if(profile) looks.paving.color.setScalar(1.75); // nowa kostka jest jaśniejsza niż stare chodniki
  if(profile?.detail) for(const [kind,material] of Object.entries(looks)) wetStreet(roadFinish(material,kind),kind);
  return looks;
}

function buildGround(scene, map) {
  const lawn = districtProfile() ? texturedMaterial('grass', 1, 1, 0x94c589, ground) : texturedMaterial('trawnik', 1, 1, 0xe4e8d0, ground);
  if(districtProfile()?.detail) {
    lawn.depthWrite = true;
    lawn.polygonOffset = true;
    lawn.polygonOffsetUnits = 2;
    shadeLawn(lawn);
  }
  if(hasTerrain()){
    lawn.depthWrite=true;
    lawn.polygonOffset=true;lawn.polygonOffsetUnits=3;
    return terrainTiles(scene,lawn,TILE.trawnik,map.water);
  }
  const [grass, water] = [createBatch(), createBatch()];
  flatShape(grass,toPoints(map.wall),0,TILE.trawnik);
  for(const ring of map.water)flatShape(water,toPoints(ring),.005,1);
  grass.addTo(scene, lawn, { order: -5 });
  water.addTo(scene, plainMaterial(0x3b82b8, { ...ground, roughness: 0.2 }), { order: -4 });
}

// Długie trójkąty parkingów i placów dzielimy wzdłuż osi świata.
// Próbkowanie wyłącznie na obwodzie może unieść cały plac nad doliną.
function plaza(batch,ring,y,tile,piece=4){
  if(!hasTerrain())return flatShape(batch,ring,y,tile);
  function divide(poly){
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
    const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs);
    if(Math.max(w,h)<=piece){
      for(let i=2;i<poly.length;i++)flatTriangle(batch,poly[0],poly[i-1],poly[i],y,tile);
      return;
    }
    const axis=w>h?0:1;
    const cut=axis===0?Math.min(...xs)+w/2:Math.min(...zs)+h/2;
    const left=[],right=[];
    let a=poly.at(-1);
    for(const b of poly){
      if((a[axis]-cut)*(b[axis]-cut)<0){
        const t=(cut-a[axis])/(b[axis]-a[axis]);
        const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        left.push(p);right.push(p);
      }
      if(b[axis]<=cut)left.push(b);
      if(b[axis]>=cut)right.push(b);
      a=b;
    }
    divide(left);divide(right);
  }
  for(const tri of trianglesOf(ring))divide(tri);
}

// Ulice w jednym kwadracie miasta.
function buildStreets(scene, map) {
  const layers = { paving: drape(createBatch()), sidewalk: drape(createBatch()), asphalt: drape(createBatch()), lines: drape(createBatch()) };
  const detailed=!!districtProfile()?.detail;
  const parking=detailed ? roadUV(layers.asphalt) : layers.asphalt;
  for (const ring of map.parkings) plaza(parking, toPoints(ring), 0.02, TILE.asfalt);
  for (const ring of map.squares) { // Rynek i inne place
    if (YARDS.includes(ring)) plaza(layers.paving, toPoints(ring), 0.03, PAVING, 1);
    else plaza(layers.sidewalk, toPoints(ring), 0.01, TILE.kostka);
  }
  for (const road of map.roads) {
    const points = toPoints(road.p);
    if (road.t !== 'service') addStrip(layers.sidewalk, points, road.w + (road.t === 'road' ? 4 : 0), 0.01, TILE.kostka);
    if (road.paved) addStrip(layers.paving, points, road.w, 0.03, PAVING, false, 1); // jezdnia z kostki
    else if (road.t !== 'path') addStrip(layers.asphalt, points, road.w, 0.02, TILE.asfalt, detailed);
    if (road.lined) addDashes(layers.lines, points, 0.03);
  }
  const look = streetLooks();
  layers.sidewalk.addTo(scene, look.sidewalk, { order: -3 });
  layers.paving.addTo(scene, look.paving, { order: -3 });
  layers.asphalt.addTo(scene, look.asphalt, { order: -2 });
  layers.lines.addTo(scene, look.lines, { order: -1 });
}

// Drzewo to trzy skrzyżowane obrazki. Jeden model narysowany setki razy, każde drzewo trochę inne.
function treeGeometry() {
  const geometry = new THREE.BufferGeometry();
  const square = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]];
  const turns = [0, 1, 2].map((k) => (k * Math.PI) / 3);
  const points = turns.flatMap((t) => square.map(([x, y]) => [x * Math.cos(t), y, x * Math.sin(t)]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0, 1, 0]), 3)); // równe światło z góry
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(turns.flatMap(() => square.flatMap(([x, y]) => [x + 0.5, y])), 2));
  return geometry;
}

let tree3d = null; // kształt i liście, wspólne dla wszystkich drzew
// list = [x, z, x, z, ...]
export function addTrees(scene, list, heights, local=false) {
  const spots = toPoints(list);
  tree3d ??= [treeGeometry(), bothSidesLit(texturedMaterial('drzewo', 1, 1, 0xffffff, { alphaTest: 0.4 }))];
  const trees = new THREE.InstancedMesh(...tree3d, spots.length);
  const tree = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    const size = heights?.[i] ?? 6 + ((i * 37) % 10) * 0.35;
    const width = heights ? Math.min(size*(.6+(i%5)*.064),12.8) : size;
    tree.position.set(x, (local?0:terrainAt(x,z))-.05, z);
    tree.rotation.y = i * 1.7;
    tree.scale.set(width, size, width);
    tree.updateMatrix();
    trees.setMatrixAt(i, tree.matrix);
    if (heights) trees.setColorAt(i, new THREE.Color([0x82928b,0x72857a,0xa9a48d,0x798561,0x94a296][i%5]));
    else if (districtProfile()) trees.setColorAt(i, new THREE.Color([0x96a6a4,0x788e89,0xb4a999][i%3]));
  });
  trees.castShadow = true;
  scene.add(trees);
  return trees;
}

// Szary mur na końcu dzielnicy. Widać go tylko od środka, bo za nim nic nie ma.
function buildWall(scene, map) {
  const wall = drape(createBatch());
  for (const [a, b] of edgesOf(toPoints(map.wall))) {
    const length=lengthOf([a,b]);
    const n=hasTerrain()?Math.max(1,Math.ceil(length/4)):1;
    const repeat=Math.max(1,Math.round(length/TILE.mur))/n;
    const at=i=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];
    for(let i=0;i<n;i++)wallPiece(wall,{a:at(i),b:at(i+1),y:[-.3,WALL_HEIGHT],u:[0,repeat],v:[0,1]},0xffffff,true);
  }
  wall.addTo(scene, texturedMaterial('mur', 1, 1, 0xffffff, { emissive: 0x2c2c2c })); // lekko świeci, żeby w cieniu też był szary
}

// Niebo z chmurami: połowa wielkiej kuli, która zawsze jest dookoła kamery.
function buildSky(scene) {
  const { map } = texturedMaterial('niebo', 1, 1);
  if (!map) return;
  map.wrapS = THREE.MirroredRepeatWrapping; // dwa razy dookoła, bez widocznego łączenia
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.name = 'niebo'; // po nazwie znajduje je pogoda (weather.js)
  if(districtProfile()?.detail) daylightSky(sky,scene);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.onBeforeRender = (renderer, _scene, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
    sky.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sky.matrixWorld);
  };
  scene.add(sky);
}

// Buduje miasto. Zwraca funkcję na każdą klatkę: słońce (i cienie) idzie za graczem, a dookoła niego dobudowują się ulice i domy.
export function buildMaroko(scene, map) {
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 150, 520);
  const sun = addLights(scene);
  const profile = districtProfile();
  let followSun = sunFollower(sun, profile ? { x: -47, y: 54, z: 39 } : undefined);
  if (profile?.detail) followSun = daylight(scene,sun,profile);
  else if (profile) {
    sun.color.setHex(0xffefd7);
    sun.intensity = 3.05;
    sun.shadow.mapSize.setScalar(profile.shadow);
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .035;
    sun.shadow.bias = -.00012;
    const skyLight = scene.children.find(c => c.isHemisphereLight);
    skyLight.intensity = 1.85;
    skyLight.groundColor.setHex(0xa89984);
    scene.add(new THREE.AmbientLight(0xfffaff, .37));
    scene.fog.color.setHex(0xc8d7e1);
    scene.background.copy(scene.fog.color);
  } else scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  buildSky(scene);
  const landscape=prepareLandscape(map);
  const updateLawn=landscape && lawnPatches(scene,landscape.open);
  const skyline=profile?.detail && buildSkyline(scene,map);
  if(landscape || skyline) scene.onBeforeRender=(renderer,_scene,camera)=>{landscape?.send(renderer);skyline?.(camera);};
  const meadow = new THREE.Group();
  const updateTerrain=buildGround(meadow, map);
  makeBendable(meadow); // po mocnej bombie trawa jest spalona
  scene.add(meadow);
  buildPumptrack(scene);
  const park=new THREE.Group();
  park.position.y=terrainAt(map.skatepark[0],map.skatepark[1]);
  buildSkatepark(park, map);
  scene.add(park);
  const followRails = buildRailway(scene, map);
  buildWall(scene, map);
  buildParking(scene, map, addTrees);
  if (profile?.detail) estateRoads(scene,map);
  placeLamps(clearTracks(streetDetails()));
  const city = createCityModel(scene, map, { buildStreets, plantTrees: addTrees, landscape });
  return (player) => {
    updateTerrain?.(player);
    followRails?.(player);
    followGround(player);
    followLamps(player);
    followSun({...player,ground:terrainAt(player.x,player.z)});
    city.update(player);
    updateLawn?.(player); // po mieście: kępy rosną dopiero tam, gdzie znamy okolicę
  };
}
