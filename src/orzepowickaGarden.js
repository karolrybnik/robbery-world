// Odtworzone dojścia i nasadzenia. Współrzędne w metrach, od lewego końca bloku.
import * as THREE from 'three';
import { createBatch, flatShape } from './batch.js';
import { surface, districtProfile } from './districtGraphics.js';
import { DOOR } from './studio.js';
import { HALL_DOOR } from './hall18.js';
import { estateTrees } from './estateTrees.js';

let paving, concrete, leaves;
const cube = new THREE.BoxGeometry().toNonIndexed();
const up = [0, 1, 0];
export function box(batch, x, y, z, w, h, d, color) {
  const { position: p, normal: n } = cube.attributes;
  for (let i = 0; i < p.count; i++) {
    const a = x + w*p.getX(i), b = y + h*p.getY(i), c = z + d*p.getZ(i);
    batch.point(a,b,c, [n.getX(i),n.getY(i),n.getZ(i)], n.getX(i) ? c/2 : a/2, n.getY(i) ? c/2 : b/2, color);
  }
}

export function addGarden(detail) {
  const paths = createBatch(), stone = createBatch(), plants = createBatch();
  const axis = new THREE.Vector3(1,0,0).applyQuaternion(detail.quaternion);
  const localX = door => (door.x-detail.position.x)*axis.x + (door.z-detail.position.z)*axis.z;
  const doors = [localX(DOOR),localX(HALL_DOOR)];
  let seed = 1808;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  for (const x of doors) {
    // Oś chodnika w mapie nie jest równoległa do ściany.
    const end = 11.74 - .068*x;
    const w = 1.28;
    flatShape(paths, [[x-w,0],[x+w,0],[x+w,end],[x-w,end]], .035, 1.75, 0xfffdf7);
    for (const side of [-1,1]) {
      const n = Math.ceil(end-1);
      for (let i = 0; i < n; i++) {
        const len = (end-1)/n;
        box(stone,x+side*(w+.07),.035,len*(i+.5),.14,.085,len-.009,0xccc8bb);
      }
    }
    box(stone,x,.061,.41,2.4,.065,.82,0xb7b4aa);
    box(stone,x,.105,.35,1.46,.026,.55,0x484644);
    for (let i=-16;i<=16;i++) box(stone,x+i*.043,.122,.35,.018,.009,.53,0x222425);
  }
  // Żywopłot przy ścianie. Kępki z osobnymi gałązkami, jedna siatka na całą rabatę.
  const detailed = districtProfile().normals;
  function bush(x,z,r,h) {
    const count = detailed ? 630 : 180;
    const base = random();
    for (let k=0;k<count;k++) {
      const angle = random()*Math.PI*2;
      const size = Math.sqrt(random());
      const dx = Math.cos(angle)*size, dz = Math.sin(angle)*size;
      const a = x+r*dx, b = z+r*dz;
      const y = h*(.76+random()*.29)*Math.sqrt(1-size*size);
      const n = [dx, Math.sqrt(1-size*size), dz];
      const width = (.032+random()*.047)*(detailed ? 1 : 1.6);
      const light = .115+.21*y/h+random()*.088;
      const color = new THREE.Color().setHSL(.19+.067*base+.026*random(),.36+.23*random(),light,THREE.SRGBColorSpace);
      const orientation = angle+random()*2;
      const u = Math.sin(orientation)*width, v = -Math.cos(orientation)*width;
      plants.point(a+u,y,b+v,n,0,0,color);
      plants.point(a-u,y,b-v,n,0,0,color);
      plants.point(a+dx*.08,y+width*(random()*2-.5),b+dz*.08,n,0,0,color);
    }
  }
  for (let i=0;i<88;i++) {
    const x = .6 + .655*i;
    if (doors.some(door=>Math.abs(x-door)<2.06)) continue;
    bush(x,.64,.41+random()*.18,.36+random()*.47);
  }
  for (const x of [1.8, 8.4, 25.7, 37, 51, 56.3]) {
    for (let i=0;i<4;i++) bush(x+.47*i, 6.4+.3*random(), .48,.58+.65*random());
  }
  // Latarnie na skraju trawnika i obrzeże wzdłuż chodnika.
  for (const x of [9.25,37.7]) {
    const z = 10.1-.068*x;
    box(stone,x,.36,z,.24,.72,.24,0x736e65);
    box(stone,x,3.55,z,.123,6.8,.123,0xb9c0c5);
    box(stone,x,6.96,z+.68,.094,.088,1.48,0xb6b8bf);
    box(stone,x,6.97,z+1.6,.41,.13,.86,0x848786);
    box(stone,x,6.89,z+1.6,.33,.06,.71,0xfffcf4);
  }
  for (let i=0;i<58;i++) {
    const x = i+.5;
    if (doors.some(door=>Math.abs(x-door)<2)) continue;
    box(stone,x,.035,10.72-.068*x,.99,.085,.134,0xccc8bb);
  }
  estateTrees(detail,random);
  // Niższa trawa między rzędami pojazdów.
  for (let i=0;i<(detailed ? 10500 : 2600);i++) {
    const x = random()*58, z = random()*(10.65-.068*x);
    if (doors.some(door=>Math.abs(x-door)<1.36)) continue;
    const h = .035+.095*random(), a = random()*.06;
    const color = random()>.5 ? 0x7d8a46 : 0x667935;
    plants.point(x-.015,0,z,up,0,0,0x3f4b24);
    plants.point(x+.015,0,z+.02,up,0,0,0x3f4b24);
    plants.point(x+a,h,z+.02,up,0,0,color);
  }
  paving ??= surface('sidewalk',0xffffff,.88);
  concrete ??= surface('concrete',0xffffff,0);
  leaves ??= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .92 });
  paths.addTo(detail,paving);
  stone.addTo(detail,concrete,{ shadow:true });
  plants.addTo(detail,leaves,{ shadow:true });
}
