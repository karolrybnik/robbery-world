// Osiedlowe drzewa z rozgałęzionymi pniami i kępami liści z istniejącej tekstury.
// Punkty ustawienia są przybliżone. Modele służą wyłącznie do dekoracji.
import { createBatch, bothSidesLit } from './batch.js';
import { texturedMaterial } from './textures.js';
import { avenueTrees } from './districtPlants.js';

let foliage, bark;
export function estateTrees(scene, random, spots) {
  const wood = createBatch(), crowns = createBatch();
  function branch(x,y,z,dx,dy,dz,r) {
    for(let i=0;i<8;i++) {
      for (const [j,h] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]) {
        const a = Math.PI*(i+j)/4;
        const u = Math.cos(a), v = Math.sin(a);
        const width = r*(1-.53*h);
        wood.point(x+dx*h+width*u,y+dy*h,z+dz*h+width*v,[u,.1,v],(i+j)/8,h,0x645041);
      }
    }
  }
  function crown(x,y,z,r,color) {
    for (let j=0;j<3;j++) {
      const t = j*Math.PI/3+random()*.48;
      const a = Math.cos(t)*r, b = Math.sin(t)*r;
      for (const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
        const k = 2*u-1;
        crowns.point(x+k*a,y+(v-.5)*1.5*r,z+k*b,[k*a/r,.4+v,k*b/r],u,.246+.754*v,color);
      }
    }
  }
  function tree(x,z,h,color) {
    branch(x,0,z,0,h*.64,0,h*.023);
    for(let i=0;i<10;i++) {
      const angle = 2.4*i;
      const r = h*(.23-.019*i);
      const top = h*(.45+i*.046);
      const dx = Math.cos(angle)*r, dz = Math.sin(angle)*r;
      branch(x,top-.24*h,z,dx,h*.24,dz,h*.009);
      crown(x+dx,top,z+dz,h*(.18+random()*.07),color);
    }
  }
  const trees=spots ?? [
    [3.2,7.3,6.9,0x97aaa2],[27,7.2,7.4,0x788e89],[53,6.5,6.2,0xa69378],
    [46,-18.3,5,0x879a91],[32,-19.5,6.5,0x758b90],[23,-18,9,0xb58a76],[9,-17,7,0x9ea78f],
  ];
  if(avenueTrees(scene,trees)) return;
  for (const spot of trees) tree(...spot);
  foliage ??= bothSidesLit(texturedMaterial('drzewo',1,1,0xffffff,{alphaTest:.5}));
  bark ??= texturedMaterial('concrete',1,1);
  crowns.addTo(scene,foliage,{shadow:true});
  wood.addTo(scene,bark,{shadow:true});
}
