import * as THREE from 'three';
import { createBatch } from './batch.js';
import { estatePhoto } from './districtGraphics.js';
import { edgesOf, lengthOf } from './marokoFacades.js';
import { onWall } from './orzepowicka18Model.js';
import { box } from './orzepowickaGarden.js';
import { SIX, FOUR, photoSide, photoUV, sourceRow, sourceColumn, boundary } from './orzepowickaPhotos.js';

let photograph, trim;
function photoMaterial() {
  const map = estatePhoto();
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map, roughness: .88 });
  m.color.setScalar(2.15);
  return m;
}

// X biegnie w prawo dla osoby patrzącej na ścianę, Z w stronę obserwatora.
function buildWall(scene, edge, side, height, elevation) {
  const {group} = onWall(scene,edge);
  group.position.y+=elevation;
  const width = lengthOf(edge);
  const paper = createBatch(), metal = createBatch();
  const base = .44;
  const y = row => height-(height-base)*boundary(row);
  const count = side.columns;
  for (let col=0;col<count;col++) {
    for (let row=-1;row<11;row++) {
      const sample = sourceRow(side,col,row);
      for (const [dx,dy] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]) {
        const t = (col+dx)/count;
        const [u,v] = photoUV(side,sourceColumn(side,col,row,dx)/count,boundary(sample+dy));
        paper.point((t-1)*width,y(row+dy),0,[0,0,1],u,v);
      }
    }
  }
  box(metal,-width/2,base/2,.022,width,base,.06,0x897f74);
  box(metal,-width/2,height,.02,width+.12,.14,.23,0xa39f92);
  if (!side.end) {
    for (const f of [.008,.5,.992]) {
      box(metal,-width*f,height/2,.08,.107,height,.114,0xb1b1a6);
      for (let k=0;k<11;k++) box(metal,-width*f,y(k)-.8,.085,.131,.066,.136,0x665d54);
    }
    // Dwa wejścia, progi i daszki. Układ przyziemia na zdjęciu zasłaniają auta.
    for (const f of [.25,.75]) {
      const x = width*(f-1);
      box(metal,x,1.34,.056,2.4,2.68,.125,0x554036);
      for (const s of [-1,1]) {
        box(metal,x+s*.47,1.44,.14,.83,1.84,.09,0x33404a);
        box(metal,x+s*.09,1.17,.23,.036,.42,.056,0xe1dfd4);
        box(metal,x+s*1.14,1.37,1.21,.06,2.74,.06,0x4c3a36);
      }
      box(metal,x,2.73,.69,2.68,.135,1.42,0x563832);
      box(metal,x,.06,.76,2.59,.12,1.5,0xc3bdb3);
    }
  }
  photograph ??= photoMaterial();
  trim ??= new THREE.MeshStandardMaterial({ roughness: .8 });
  paper.addTo(group,photograph,{shadow:true});
  metal.addTo(group,trim,{shadow:true});
}

// Pozostałe ściany nadal powstają ze starego generatora.
export function estateWalls(scene, b, ring, pieces,elevation=0) {
  if ((b.osmWay !== SIX && b.osmWay !== FOUR) || !estatePhoto()) return pieces;
  for (const edge of edgesOf(ring)) {
    const side = photoSide(b.osmWay,edge);
    if (!side) continue;
    buildWall(scene,edge,side,b.h,elevation);
    const [a,c] = edge;
    const onEdge = p => Math.abs((p[0]-a[0])*(c[1]-a[1])-(p[1]-a[1])*(c[0]-a[0])) < .001;
    pieces = pieces.filter(p => !onEdge(p.a) || !onEdge(p.b));
  }
  return pieces;
}
