import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import { drape } from './terrainModel.js';
import { createBatch, wallPiece, flatShape, bothSidesLit } from './batch.js';
import { edgesOf, frontEdge, lengthOf } from './marokoFacades.js';
import { signedArea } from './marokoMap.js';
import { gableRoof } from './marokoRoofs.js';
import { districtPilot, districtProfile, shopWalls, surface } from './districtGraphics.js';
import { createShops } from './shopFronts.js';
import { splitShops } from './shopPlan.js';
import { bushMaterial } from './districtPlants.js';
import { atlasWall } from './facadeShader.js';
import { roadFinish } from './districtGround.js';
import { pilotModel, guessModel, facadePlan, chimneySpot, doorColumns } from './districtPilot.js';
import { facadeAtlas } from './districtAtlas.js';
import { cellUV } from './facadeCells.js';
import { bandPattern, blankBelow, entrancePattern, inBand, lookOf, painterOf, sideLength, streetHouse } from './drawnFacades.js';
import { drawnCell, drawnSide, wallTools } from './drawnWalls.js';
import { texturedMaterial } from './textures.js';

const paints = [0xe3ded3,0xe8dbc4,0xd3c4b4,0xf2e5d4,0xdedbcf,0xbbc1b6,0xcac8c7,0xd6c6b8];
const accents = [0xc0ad8e,0xb87e57,0x939d93,0xe4c072,0x9caab1,0xbbb2a1];
const roofs = [0xa98175,0x856254,0x737677,0x645d58,0xb47962,0x837b77];
let materials;
function looks() {
  if (materials) return materials;
  const wall = surface('plaster',0xffffff,.34);
  const plaster = wall.map;
  wall.map = facadeAtlas();
  atlasWall(wall, plaster);
  materials = {
    wall, roof:surface('roof',0xffffff,.68),
    upper:surface('plaster',0xffffff,.35),
    trim:new THREE.MeshStandardMaterial({roughness:.69,vertexColors:true}),
    concrete:new THREE.MeshStandardMaterial({roughness:.86,color:0x958e83}),
    zinc:new THREE.MeshStandardMaterial({roughness:.51,metalness:.26,color:0x8b8881}),
    paths:roadFinish(surface('sidewalk',0xe8e5de,.67),'sidewalk'),
    shrubs:bushMaterial()??bothSidesLit(texturedMaterial('drzewo',1,1,0xffffff,{alphaTest:.47})),
  };
  materials.upper.color.setScalar(1.45);
  materials.roof.color.setScalar(2.6);
  return materials;
}

// Topologia z Blendera, z pionowym domknięciem od dolnej krawędzi dachu do okapu.
function measuredRoof(batch,upper,roof,h,color,tint) {
  const {v,t,rim} = roof;
  const vertex = i => new THREE.Vector3(v[i][0],h+v[i][2],v[i][1]);
  const normal = new THREE.Vector3();
  for(let i=0;i<t.length;i+=3) {
    const a=vertex(t[i]), b=vertex(t[i+2]), c=vertex(t[i+1]);
    THREE.Triangle.getNormal(a,b,c,normal);
    const n=normal.toArray();
    for(const p of [a,b,c]) batch.point(p.x,p.y,p.z,n,p.x/4,p.z/4,tint);
  }
  for(let i=0;i<rim.length;i+=2) {
    const a=vertex(rim[i]), b=vertex(rim[i+1]);
    const dx=b.x-a.x,dz=b.z-a.z,w=Math.hypot(dx,dz);
    if(w<.001 || Math.max(a.y,b.y)<=h) continue;
    const n=[dz/w,0,-dx/w];
    for(const [p,y] of [[a,h],[a,a.y],[b,b.y],[a,h],[b,b.y],[b,h]]) {
      upper.point(p.x,y,p.z,n,p===a?0:w/3,y/3,color);
    }
  }
}

const parts = {};
function partGeometry(name,source) {
  if (parts[name]) return parts[name];
  const vertices=[],colors=[];
  for(const [color,coords,faces] of source) {
    const rgb = new THREE.Color(color).toArray();
    for(const f of faces) for(const i of [0,1,2,0,2,3]) {
      const [x,y,z] = coords[f[i]];
      vertices.push(-x,z,y);
      colors.push(...rgb);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return parts[name]=geo;
}

// Współdzielone siatki detali w małych grupach. Gracz wczytuje całe kwadraty
// po 250 m, ale widoczność parapetów i balkonów zmienia się częściej.
function modules(scene,index) {
  const groups = new Map();
  function add(name,x,y,z,angle,w=1,h=1,d=1) {
    if (!['trim','pipe','gutter'].includes(name) && !index.parts[name]) {
      if(name==='chairs'||name==='plants') name='balcony';
      else return;
    }
    const range = name==='trim'||name==='chimney'?300:Math.min(districtProfile().detail,name==='fence'?114:86);
    const size = range===300?100:40;
    const cx=Math.floor(x/size),cz=Math.floor(z/size),key=[cx,cz,name].join();
    if (!groups.has(key)) groups.set(key,{name,x:(cx+.5)*size,z:(cz+.5)*size,size,range,list:[]});
    const matrix = new THREE.Matrix4().makeRotationY(angle);
    matrix.scale(new THREE.Vector3(w,h,d)).setPosition(x,y+(name==='fence'?terrainAt(x,z):this.base),z);
    groups.get(key).list.push(Object.assign(matrix,{house:this.house}));
  }
  function finish() {
    const cells = [];
    for (const cell of groups.values()) {
      const {name,list} = cell;
      const metal=name==='pipe'||name==='gutter';
      const shape = metal ? (parts[name] ??= name==='pipe'?new THREE.CylinderGeometry(.056,.056,1,8):
        new THREE.CylinderGeometry(.081,.081,1,8).rotateZ(Math.PI/2)) :
        name==='trim' ? (parts.trim ??= new THREE.BoxGeometry()) : partGeometry(name,index.parts[name]);
      const mesh=new THREE.InstancedMesh(shape,metal?looks().zinc:name==='trim'?looks().concrete:looks().trim,list.length);
      mesh.name='Rybnik / '+name;
      mesh.userData.facade=true;
      mesh.castShadow=mesh.receiveShadow=true;
      list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
      mesh.userData.houses=list.map(({house})=>house); // po tym burzenie poznaje, co do kogo należy (fellCut.js)
      scene.add(mesh);
      cell.mesh=mesh;
      delete cell.list;
      cells.push(cell);
    }
    scene.userData.updateDetails = player => {
      for (const {mesh,x,z,range,size} of cells) {
        const dx = Math.max(0,Math.abs(player.x-x)-size/2);
        const dz = Math.max(0,Math.abs(player.z-z)-size/2);
        mesh.visible = dx*dx+dz*dz < range*range;
      }
    };
  }
  return {add,finish};
}

function garden(plants,model,seed) {
  for (const [i,[x,z]] of (model.shrubs??[]).entries()) {
    const detailed=!!bushMaterial();
    const height=.94+((seed+i*3)%11)*.065;
    const tint=(detailed?[0xb3db98,0xdcf1bf,0x9aca9c,0xb4db99]:[0x697958,0x829177,0x687953,0x848765])[(seed+i)%4];
    for (let k=0;k<(detailed?5:3);k++) {
      const t=k*Math.PI/(detailed?5:3)+seed;
      const u=Math.cos(t)*1.13,v=Math.sin(t)*1.13;
      for (const [s,h] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]) {
        plants.point(x+u*s,h*height*(1+.11*Math.cos(t*6))-.09,z+v*s,[s*u,.65+h,s*v],(s+1)/2,detailed?h:.28+h*.72,tint);
      }
    }
  }
}

function walls(batch,details,paths,fronts,model,b,ring,plan,color) {
  const {h,block,shed,floors,seed,family} = plan;
  const front=model.front===undefined?frontEdge(b,ring):edgesOf(ring)[model.front];
  const step = h/floors;
  const accent = b.a ?? accents[seed%accents.length];
  const shopEdges = new Map(shopWalls(b));
  const look = lookOf(b,h), blank = blankBelow(look,ring,front);
  for (const [edge,[a,c]] of edgesOf(ring).entries()) {
    const w=lengthOf([a,c]);
    if(w<.01) continue;
    const dx=(c[0]-a[0])/w, dz=(c[1]-a[1])/w;
    const at = s=>[a[0]+s*dx,a[1]+s*dz];
    const angle=Math.atan2(dz,-dx);
    const add=(name,s,y,width,height,depth)=>details.add(name,a[0]+dx*s,y,a[1]+dz*s,angle,width,height,depth);
    const entrance = a===front[0];
    const blind=w<2.1 || (block && !(look && entrance) && sideLength(ring,edge)<blank) || (shed&&!entrance);
    const count=blind?1:Math.max(1,Math.round(w/(shed?3.7:block?3.05:3.55)));
    const pitch=w/count;
    const shop=blind||shed ? undefined : shopEdges.get(edge); // numer pierwszego sklepu na tej ścianie
    const pipe=(s,y,height,radius)=>details.add('pipe',a[0]+s*dx+dz*.092,y,a[1]+s*dz-dx*.092,angle,radius,height,radius);
    let run=null; // od którego metra ciągnie się wolny parter na sklepy
    if (w>1.3) {
      if (!entrance && shop===undefined) add('trim',w/2,.165,w,.33,.083);
      add('trim',w/2,h-.055,w+.04,.115,.18);
      if (w>5) {
        pipe(.18,h*.5,h,1);
        pipe(.18,.32,.55,1.31);
        if(w>16) pipe(w-.19,h*.5,h,1);
        if(!model.roof) details.add('gutter',a[0]+w*.5*dx+dz*.105,h-.065,a[1]+w*.5*dz-dx*.105,angle,w,1,1);
      }
    }
    if(look && !entrance && !blind && shop===undefined) {
      drawnSide(look,b,{...plan,color},{batch,add,pipe},a,c,w);
      continue;
    }
    const doors=entrance ? doorColumns(model,count) : [];
    const entry=look?.attic && !blind && shop===undefined ? (look.bands?bandPattern:entrancePattern)(count,doors,pitch) : null;
    if(entry) drawnSide(look,b,{...plan,color},{batch,add,pipe},a,c,w,entry);
    const paint=look && painterOf(look,b,{...plan,color},w), wall=look && wallTools(batch,a,c,w,seed);
    for(let i=0;i<count;i++) {
      const accentBand=block && count>=6 && (i+seed)%6<2;
      const approach = model.ways?.find(([col])=>col===i);
      const door=doors.includes(i);
      const balcony=block && !entrance && count>4 && pitch>2.65 && i%3===1;
      const from=at(i*pitch),to=at((i+1)*pitch);
      const middle=(i+.5)*pitch;
      if (door && approach?.[1]>.6) {
        const path=(s,d)=>[a[0]+dx*s+dz*d,a[1]+dz*s-dx*d];
        const end=approach[1]+.06, l=middle-.84, r=middle+.84;
        flatShape(paths,[path(l,0),path(l,end),path(r,end),path(r,0)],.015,2.4);
      }
      if(entrance && !door && !shed && shop===undefined) add('trim',middle,.165,pitch,.33,.083);
      if(shop!==undefined) {
        if(!door) run??=i?i*pitch+.1:.42;
        const end=door ? i*pitch-.1 : i===count-1 ? w-.42 : 0;
        if(run!==null && end) {
          if(end-run>2.8) fronts.add([a,c],splitShops(run,end,shop+Math.round(run/5)),step,batch.base);
          run=null;
        }
      }
      for(let j=0;j<(blind||entry?1:floors);j++) {
        const y=step*j;
        const variant=Math.abs(Math.imul(73856093,i)^Math.imul(19349663,j)^seed);
        const tint=!look?(accentBand?accent:color):blind&&look.gable||door&&look.stairs||look.bands&&inBand(doors,i)?paint.second:blind?color:paint.at(middle,j);
        let id=family*10+(block?variant%10:seed%5+5*(variant%3===0?1:0));
        if(blind || (!j && !door && shop!==undefined)) id=99;
        else if(shed) id=90+seed%4;
        else if(!j && b.k==='shop') id=94+seed%4;
        else if(!j && door) {
          id=80+seed%10;
          add('canopy',middle,step*.82,Math.min(1,pitch/2.1));
          add('trim',middle,.057,Math.min(pitch,2.1),.115,1.62);
        } else if(balcony && j>0) {
          id=70+(seed+j)%10;
          add(['plants','balcony','balcony','chairs','balcony','plants','balcony'][variant%7],middle,y+.16);
        } else if (pitch>2.2) {
          const width=[96,112,88,121,99][id%5];
          add('sill',middle,y+step*.29,Math.min(pitch*.95,pitch*(width+14)/192)/1.81);
        }
        if(look && !blind && j>0 && drawnCell(look,{wall,from:i*pitch,to:(i+1)*pitch,y,step,h,column:i,floor:j,door,hex:tint,second:paint.second,id})) continue;
        wallPiece(batch,{a:from,b:to,y:[y,blind?h:y+step],...cellUV(id,i+seed%61,j+seed%53)},tint);
      }
    }
  }
}

export function pilotTile(scene,flatRoofs,tiles,gables,addGable,extra) {
  const index=districtPilot();
  if (!index) return null;
  const paper=createBatch({localHeight:true}), measured=createBatch(), upper=createBatch(), details=modules(scene,index), fronts=createShops();
  const paths=drape(createBatch()),plants=drape(createBatch());
  let used=false;
  return {
    add(b,ring,base) {
      const model=pilotModel(index,b,extra) ?? guessModel(b);
      if(!model) return false;
      used=true;
      paper.base=upper.base=measured.base=details.base=base; details.house=b.p;
      const plan=facadePlan(b,model), {h,seed}=plan;
      const street=streetHouse(b,seed), tint=street?.roof ?? roofs[seed%roofs.length], color=b.c ?? street?.wall ?? paints[seed%paints.length];
      walls(paper,details,paths,fronts,model,b,ring,plan,color);
      const shops=shopWalls(b); // przed sklepem nie ma ogródka ani płotu
      if(!shops && !b.bare) garden(plants,model,seed);
      if(model.drive) {
        const [a,c,d,e]=model.drive;
        const reach=(from,to)=>{
          const length=lengthOf([from,to]);
          return to.map((v,i)=>v+(v-from[i])*.66/length);
        };
        flatShape(paths,[a,c,reach(c,d),reach(a,e)],.017,2.1,0xe1dfd9);
      }
      for(const [x,z,nx,nz] of shops?[]:model.fence??[]) {
        const n=Math.max(1,Math.round(Math.hypot(nx-x,nz-z)/1.55));
        const dx=(nx-x)/n,dz=(nz-z)/n;
        for(let i=0;i<n;i++) details.add('fence',x+(i+.5)*dx,0,z+(i+.5)*dz,Math.atan2(dz,-dx),Math.hypot(dx,dz)/1.55);
      }
      const fallback=plan.pitched ? gableRoof(ring,signedArea(ring)) : null;
      const chimney=b.k==='house' && chimneySpot(ring,model,plan,fallback);
      if(chimney) {
        const {x,y,z}=chimney;
        const angle=Math.atan2(ring[1][1]-ring[0][1],ring[0][0]-ring[1][0]);
        details.add('chimney',x,y,z,angle);
        if(seed%3===0) details.add('aerial',x+.31*Math.cos(angle),y+.24,z-.31*Math.sin(angle),angle);
      }
      if(model.roof) {
        const tops=model.roof.v.map(p=>p[2]);
        const tar=Math.max(...tops)-Math.min(...tops)<.7; // płaski dach ma papę, a nie dachówki
        measuredRoof(tar?flatRoofs:measured,upper,model.roof,h,color,tar?0xc9c5bb:tint);
        const {v,rim}=model.roof;
        for(let i=0;i<rim.length;i+=2) {
          const [x,z,r]=v[rim[i]],[u,q,s]=v[rim[i+1]];
          const w=Math.hypot(u-x,q-z);
          if (w<1 || Math.abs(r-s)>.16) continue;
          details.add('gutter',(x+u)/2+.11*(q-z)/w,h+(r+s)/2-.056,(z+q)/2-.11*(u-x)/w,Math.atan2(q-z,x-u),w);
        }
      }
      else if(fallback) addGable(tiles,gables,fallback,ring,h,color,tint);
      else flatShape(flatRoofs,ring,h,6,0x999999);
      return true;
    },
    finish() {
      if(!used) return;
      const {wall,roof,upper:plaster}=looks();
      paper.addTo(scene,wall,{shadow:true});
      measured.addTo(scene,roof,{shadow:true});
      upper.addTo(scene,plaster,{shadow:true});
      paths.addTo(scene,looks().paths,{order:-3});
      plants.addTo(scene,looks().shrubs,{shadow:true});
      details.finish();
      fronts.finish(scene);
    },
  };
}
