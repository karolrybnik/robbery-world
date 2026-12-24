import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lots, PITCH } from './estateParking.js';
import { carModel, kenneyCar } from './vehicleModel.js';
import { createBatch } from './batch.js';
import { box } from './orzepowickaGarden.js';
import { districtProfile } from './districtGraphics.js';
import { makeCanvas } from './builders.js';
import { cityPaint } from './districtCars.js';
import { streetParking } from './streetCars.js';

// W modelach Kenneya karoseria i szyby korzystają z jednej palety razem z oponami.
// Kolor instancji nakładamy tylko na lakier, zostawiając koła i klosze lamp.
function parkedPaint(original) {
  const paint = original.clone();
  paint.roughness = .4;
  paint.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      vec3 base = diffuseColor.rgb;
      if (base.b > .43 && base.g > .38 && base.r > .27) {
        float sky = clamp(normalize(vNormal).y * .6 + .4, .0, 1.);
        diffuseColor.rgb = mix(vec3(.026,.045,.055), vec3(.23,.32,.4), sky);
      } else if ((base.r > .35 && base.g > .035 && base.g < .32)
              || (base.g > base.r * 1.65 && base.g > .12)
              || (base.b > base.r * 1.65 && base.b > .25)) {
        diffuseColor.rgb = vColor.rgb;
      } else {
        diffuseColor.rgb *= .64;
      }
    `);
  };
  return paint;
}

// Osobna geometria dla każdego typu, jeden zestaw parametrów dla wszystkich jego kopii.
function parkedModels(group, cars) {
  const temp = new THREE.Object3D();
  const colors = [0xdadbd9,0x3e5164,0x262931,0x939698,0xb7afa6,0x762928,0x243650];
  const simple = streetParking(group,cars) ? [] : cars;
  for (const type of new Set(simple.map(c=>c.type))) {
    const list = cars.filter(c=>c.type === type);
    const source = kenneyCar(type, {length:list[0].len});
    if (!source) {
      // Nadal widać przeszkodę, gdy przeglądarka nie pobrała pliku samochodu.
      for (const car of list) {
        const fallback = carModel(type);
        fallback.position.set(car.u,.03,car.v);
        group.add(fallback);
      }
      continue;
    }
    source.updateMatrixWorld(true);
    const shapes = [];
    let paint;
    source.traverse(mesh=>{
      if (!mesh.isMesh) return;
      paint ??= mesh.material;
      const shape = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      shapes.push(shape.applyMatrix4(mesh.matrixWorld));
    });
    const combined = mergeGeometries(shapes);
    const instances = new THREE.InstancedMesh(combined,districtProfile()?.detail?cityPaint(paint):parkedPaint(paint),list.length);
    instances.castShadow = instances.receiveShadow = true;
    list.forEach((car,i)=>{
      temp.position.set(car.u,.028,car.v);
      temp.rotation.y = car.flipped ? Math.PI : 0;
      temp.updateMatrix();
      instances.setMatrixAt(i,temp.matrix);
      instances.setColorAt(i,new THREE.Color(colors[(i*3+type.length)%colors.length]));
    });
    group.add(instances);
  }
  // Rozproszony cień pod podwoziem, również przy wyłączonych cieniach daleko od gracza.
  const canvas = makeCanvas(128,128);
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(64,64,15,64,64,64);
  fade.addColorStop(0,'rgba(0,0,0,.76)');
  fade.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,128,128);
  const shade = new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade,cars.length);
  cars.forEach((car,i)=>{
    temp.position.set(car.u,.049,car.v);
    temp.scale.set(3.35,1,car.len*1.52);
    temp.updateMatrix();
    shadows.setMatrixAt(i,temp.matrix);
  });
  group.add(shadows);
}

function parkingSign(group, x, z, direction) {
  const tile = makeCanvas(128,128);
  const ctx = tile.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,128,128);
  ctx.fillStyle = '#104498';
  ctx.fillRect(5,5,118,118);
  ctx.font = 'bold 106px Arial';
  ctx.fillStyle = '#fff';
  ctx.fillText('P',29,103);
  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.61,.67),
    new THREE.MeshStandardMaterial({map}));
  sign.position.set(x,2.38,z);
  sign.rotation.y = direction;
  const back = sign.clone();
  back.rotation.y += Math.PI;
  group.add(sign,back);
}

// Lokalizacja przybliżona na bazie obrysu OSM i zdjęcia od strony parkingu.
function parkingDetails(group,lot,index) {
  const stone = createBatch();
  for (const [first,v,pattern] of lot.rows) {
    for(let i=0;i<=pattern.length;i++) {
      const u = first+PITCH*(i-.5);
      box(stone,u,.032,v,.094,.009,4.87,0xe5e2d3);
      if (i===pattern.length) continue;
      const back = v + 2.4*Math.sign(v);
      box(stone,u+PITCH/2,.032,back,PITCH,.008,.083,0xe5e2d3);
    }
    const sign = first-PITCH*.65;
    box(stone,sign,1.22,v,.072,2.45,.072,0x8e9193);
    parkingSign(group,sign,v,Math.PI/2);
  }
  if (index===0) {
    // Wiata na miejscu małego budynku zaznaczonego na mapie.
    const x = 53.38, z = -13.36;
    box(stone,x,3.17,z,6.9,.38,10.38,0x603e35);
    box(stone,x,1.53,z,6.48,3.03,9.78,0x9b7361);
    for(let i=0;i<3;i++) {
      const centre = z+3.06*(i-1);
      box(stone,x+3.28,1.29,centre,.1,2.42,2.81,0x443934);
      for (let k=0;k<15;k++) box(stone,x+3.35,1.32,centre-1.27+k*.18,.069,2.28,.074,0x866754);
    }
    for (const u of [4.6,29.3,56.9]) {
      box(stone,u,3.55,-9,.14,7.1,.14,0x888e8c);
      box(stone,u,7.1,-9,.15,.13,2.86,0x656969);
      for (const s of [-1,1]) {
        box(stone,u,7.08,-9+1.55*s,.41,.19,.78,0x505150);
        box(stone,u,6.98,-9+1.55*s,.35,.035,.68,0xfffaeb);
      }
    }
  }
  stone.addTo(group,new THREE.MeshStandardMaterial({roughness:.82}),{shadow:true});
}

export function buildParking(scene, map, plantTrees) {
  if (!map.parked?.length) return;
  lots.forEach((lot,index)=>{
    const group = new THREE.Group();
    group.position.set(lot.x,terrainAt(lot.x,lot.z),lot.z);
    group.rotation.y = -lot.angle;
    parkedModels(group,map.parked.filter(car=>car.lot===index));
    if (districtProfile()) {
      parkingDetails(group,lot,index);
      if (!index) plantTrees(group, [48,-9,51,-6,44,-14,11,26,21,26,28,26,37,26],undefined,true);
    }
    scene.add(group);
  });
}
