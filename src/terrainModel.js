import * as THREE from 'three';
import {terrainAt,hasTerrain} from './terrain.js';
import {makeBendable} from './cityShader.js';
import {waterFinish} from './waterShader.js';
import {depthAt} from './lake.js';

const SIDE=128, EDGE=2;
// Wszystkie poziomy mają te same wierzchołki na krawędzi, co 2 m.
// Brzeg rzadszej siatki łączymy wachlarzem bez pionowych szwów.
const layouts=new Map();
function layout(step){
  if(layouts.has(step))return layouts.get(step);
  const pts=[],ids=new Map(),index=[];
  function point(x,z){
    const key=x*(SIDE+1)+z;
    if(!ids.has(key)){ids.set(key,pts.length);pts.push([x,z])}
    return ids.get(key);
  }
  for(let z=0;z<SIDE;z+=step)for(let x=0;x<SIDE;x+=step){
    const a=point(x,z),b=point(x,z+step),c=point(x+step,z+step),d=point(x+step,z);
    if(step===EDGE || (x>0&&z>0&&x+step<SIDE&&z+step<SIDE)){
      index.push(a,b,d,b,c,d);
      continue;
    }
    const mid=point(x+step/2,z+step/2);
    for(const [u,v] of [[a,b],[b,c],[c,d],[d,a]]){
      const [ax,az]=pts[u],[bx,bz]=pts[v];
      const n=(ax===bx&&(ax===0||ax===SIDE))||(az===bz&&(az===0||az===SIDE))?step/EDGE:1;
      let last=u;
      for(let j=1;j<=n;j++){
        const next=point(ax+(bx-ax)*j/n,az+(bz-az)*j/n);
        index.push(mid,last,next);last=next;
      }
    }
  }
  const data={pts,index};layouts.set(step,data);
  return data;
}

// bed = pod wodą rysujemy dno, a nie taflę. Z daleka go nie widać, więc liczymy je tylko w gęstej siatce.
function patch(x,z,step,tile,bed=false){
  const {pts,index}=layout(step);
  const geo=new THREE.BufferGeometry(),p=new Float32Array(pts.length*3),uv=new Float32Array(pts.length*2);
  for(let i=0;i<pts.length;i++){
    const u=x+pts[i][0],v=z+pts[i][1];
    p[i*3]=u;p[i*3+1]=terrainAt(u,v)-(bed?depthAt(u,v):0);p[i*3+2]=v;
    uv[i*2]=u/tile;uv[i*2+1]=v/tile;
  }
  geo.setAttribute('position',new THREE.BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

function waterAtlas(rings){
  return rings.map(r=>{
    const xs=r.filter((_,i)=>!(i%2)),zs=r.filter((_,i)=>i%2);
    const path=new Path2D();
    for(let i=0;i<r.length;i+=2)path.lineTo(r[i],r[i+1]);
    path.closePath();
    return {path,x:Math.min(...xs),z:Math.min(...zs),a:Math.max(...xs),b:Math.max(...zs)};
  });
}
function waterLayer(surface,atlas,x,z,tile){
  const shapes=atlas.filter(p=>p.a>=x && p.x<=x+SIDE && p.b>=z && p.z<=z+SIDE);
  if(!shapes.length)return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.scale(2,2);c.translate(-x,-z);c.fillStyle='#fff';
  // Połowa krycia wyznacza brzeg, a rozmyta reszta mówi, gdzie jest już głębiej.
  c.globalAlpha=.52;
  for(const s of shapes)c.fill(s.path);
  c.globalAlpha=1;c.globalCompositeOperation='lighter';c.filter='blur(7px)';
  for(const s of shapes){c.save();c.clip(s.path);c.globalAlpha=.48;c.fill(s.path);c.restore()}
  const map=new THREE.CanvasTexture(canvas);
  map.flipY=false;map.repeat.set(tile/SIDE,tile/SIDE);map.offset.set(-x/SIDE,-z/SIDE);
  const material=waterFinish(new THREE.MeshStandardMaterial({map,color:0x24505a,roughness:.5,alphaTest:.47,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,depthWrite:false}),{banks:true});
  const water=new THREE.Mesh(surface(),material);
  water.receiveShadow=true;water.renderOrder=-4;
  return water;
}

export function terrainTiles(parent,lawn,tile,rings){
  const atlas=waterAtlas(rings);
  const chunks=new Map();
  let lastX=Infinity,lastZ=Infinity;
  return ({x,z})=>{
    if(Math.hypot(x-lastX,z-lastZ)<12)return;
    lastX=x;lastZ=z;
    const keep=new Set();
    if(x>-6400)for(let i=Math.floor((x-640)/SIDE);i<=Math.floor((x+640)/SIDE);i++){
      for(let j=Math.floor((z-640)/SIDE);j<=Math.floor((z+640)/SIDE);j++){
        const u=i*SIDE,v=j*SIDE;
        const dist=Math.hypot(Math.max(0,Math.abs(x-u-SIDE/2)-SIDE/2),Math.max(0,Math.abs(z-v-SIDE/2)-SIDE/2));
        if(dist>630)continue;
        const key=i+','+j,old=chunks.get(key);
        keep.add(key);
        const step=dist<155?2:dist<470?4:8;
        if(old?.step===step)continue;
        if(old){
          old.mesh.geometry.dispose();
          old.mesh.geometry=patch(u,v,step,tile,step===EDGE);
          if(old.water){old.water.geometry.dispose();old.water.geometry=patch(u,v,step,tile)}
          old.step=step;continue;
        }
        const mesh=new THREE.Mesh(patch(u,v,step,tile,step===EDGE),lawn);
        mesh.renderOrder=-5;mesh.receiveShadow=true;
        mesh.name='NMT '+key;makeBendable(mesh);
        const water=waterLayer(()=>patch(u,v,step,tile),atlas,u,v,tile);
        if(water)parent.add(water);
        chunks.set(key,{mesh,step,water});parent.add(mesh);
      }
    }
    for(const [key,{mesh,water}] of chunks)if(!keep.has(key)){
      if(water){water.geometry.dispose();water.material.map.dispose();water.material.dispose();water.removeFromParent()}
      mesh.geometry.dispose();mesh.removeFromParent();chunks.delete(key);
    }
  };
}

// Długie pasy asfaltu i chodników dzielimy wzdłuż i w poprzek bez
// zmiany współrzędnych tekstury. Pozycje są w układzie świata.
export function drape(batch){
  if(!hasTerrain())return batch;
  return {
    addTo:batch.addTo,
    point(x,y,z,n,u,v,color){batch.point(x,y+terrainAt(x,z),z,n,u,v,color)}
  };
}

export function liftGeometry(geometry){
  const p=geometry.getAttribute('position');
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+terrainAt(p.getX(i),p.getZ(i)));
  p.needsUpdate=true;
}
