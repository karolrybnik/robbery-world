// Profile drzew z GUGiK dostarczają położenie i wysokość. Kształt pnia, gałęzie
// i kolor liści wybieramy deterministycznie, żeby nie zmieniały się po powrocie.
import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { bothSidesLit } from './batch.js';
import { districtProfile, districtTexture } from './districtGraphics.js';
import { grass } from './grassModel.js';
import { makeBendable } from './cityShader.js';

const rng = seed => () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
const TAU=Math.PI*2;
const V=THREE.Vector3;
let assets;

// Mapa barwy i maska CC0 są oddzielne. Ten sam kanał alfa służy do rzucania cieni.
function source(name) {
  const img=districtTexture(name)?.image, mask=districtTexture(name+'-alpha')?.image;
  if (!img || !mask) return null;
  const canvas=makeCanvas(img.width,img.height);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(mask,0,0);
  const opacity=ctx.getImageData(0,0,img.width,img.height).data;
  ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,img.width,img.height);
  for(let i=0;i<opacity.length;i+=4) pixels.data[i+3]=opacity[i];
  ctx.putImageData(pixels,0,0);
  return canvas;
}

function cutout(canvas) {
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return bothSidesLit(new THREE.MeshStandardMaterial({map,alphaTest:.39,roughness:.92,vertexColors:true}));
}

// Składamy pędy z próbek liści. Jeden materiał na całą koronę, bez osobnej siatki dla każdego liścia.
function sprig(image,shrub=false) {
  const canvas=makeCanvas(512,512),ctx=canvas.getContext('2d'),rand=rng(shrub?418:512);
  const cuts=shrub?[[65,213,37,67],[110,203,37,79],[176,113,36,68]]:
    [[16,172,54,39],[15,209,55,43],[78,229,56,30]];
  ctx.translate(256,510);
  function stem(length,depth) {
    ctx.strokeStyle=depth?'#584528':'#645630';
    ctx.lineWidth=depth*1.6+1;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-length);ctx.stroke();
    const count=depth?7:9;
    for(let i=0;i<count;i++) {
      const t=(i+1)/count;
      ctx.save();
      ctx.translate(0,-length*t);
      ctx.rotate((i%2?1:-1)*(.51+rand()*.65)*(1.14-.54*t));
      if(depth) stem(length*(.48-.24*t),depth-1);
      else {
        const [x,y,w,h]=cuts[Math.floor(rand()*cuts.length)];
        const size=shrub?45+rand()*22:22+rand()*23;
        if(!shrub) ctx.rotate(Math.PI/2);
        ctx.drawImage(image,x*1024/300,y*1024/300,w*1024/300,h*1024/300,
          shrub?-size*.33:-size*.28,shrub?-size:-size*.36,shrub?size*.66:size,shrub?size:size*.72);
      }
      ctx.restore();
    }
  }
  for(const angle of [-.61,.64,0]) {
    ctx.save();ctx.rotate(angle);
    stem(angle?301:382,2);ctx.restore();
  }
  return cutout(canvas);
}

function meshData() {
  const coords=[],normals=[],uv=[],colors=[],indices=[];
  return {
    point(p,n,u,v,tint) {
      coords.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
      uv.push(u,v);colors.push(tint,tint,tint);
    },
    quad() {
      const i=coords.length/3-4;
      indices.push(i,i+1,i+2,i,i+2,i+3);
    },
    finish() {
      const g=new THREE.BufferGeometry();
      for (const [name,data,size] of [['position',coords,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
        g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
      g.setIndex(indices);
      return g;
    }
  };
}

function treeShape(type) {
  const rand=rng(4137+type), wood=meshData(), leaves=meshData();
  const up=new V(0,1,0);
  function branch(a,b,base,tip,n) {
    const dir=b.clone().sub(a).normalize();
    const side=dir.clone().cross(Math.abs(dir.y)>.9?new V(1,0,0):up).normalize();
    const second=dir.clone().cross(side);
    for(let i=0;i<n;i++) {
      for(const [j,end] of [[i,0],[i+1,0],[i+1,1],[i,1]]) {
        const t=TAU*j/n;
        const normal=side.clone().multiplyScalar(Math.cos(t)).addScaledVector(second,Math.sin(t));
        const p=(end?b:a).clone().addScaledVector(normal,end?tip:base);
        wood.point(p,normal,j/n,p.y*5,.44+.54*Math.min(1,p.y*4));
      }
      wood.quad();
    }
  }
  function tuft(origin,direction,size,light) {
    for(let i=0;i<3;i++) {
      const across=new V().crossVectors(direction,up).normalize()
        .applyAxisAngle(direction,i*1.047+rand()*.35);
      for(const [s,t] of [[-1,0],[1,0],[1,1],[-1,1]]) {
        const p=origin.clone().addScaledVector(across,s*size*.61).addScaledVector(direction,t*size);
        const n=new V(p.x*3,.42+t*.55,p.z*3).addScaledVector(across,s*.44).normalize();
        leaves.point(p,n,s*.5+.5,t,light*(.5+.7*t));
      }
      leaves.quad();
    }
  }
  const low=type===1?.37:.25;
  let previous=new V(0,-.015,0);
  for(let j=0;j<6;j++) {
    const next=new V(.013*Math.sin(j+type),.155*(j+1),.012*Math.cos(j+type));
    branch(previous,next,.022-j*.0033,.0187-j*.0033,8);
    previous=next;
  }
  for(let j=0;j<22;j++) {
    const f=j/22,angle=j*2.399+rand()*.24;
    const spread=(type===2?.21:.32)*Math.sin(.78+f*2.23)*(.65+rand()*.58);
    const origin=new V(0,low+f*(.81-low),0);
    const radial=new V(Math.cos(angle),0,Math.sin(angle));
    const elbow=origin.clone().addScaledVector(radial,spread*.53).addScaledVector(up,.058);
    branch(origin,elbow,.012-f*.008,.006-f*.003,5);
    for(let k=-1;k<=1;k++) {
      const dir=radial.clone().applyAxisAngle(up,k*.68);
      dir.y=.25+rand()*.57+f*.4;dir.normalize();
      const tip=elbow.clone().addScaledVector(dir,spread*(.3+rand()*.33));
      branch(elbow,tip,.005,.0015,4);
      tuft(tip,dir,.155+rand()*.11,.72+rand()*.61+f*.29);
      tuft(elbow,dir,.17+rand()*.08,.55+rand()*.54);
    }
  }
  const crown=leaves.finish(),trunk=wood.finish();
  crown.computeBoundingBox();
  const scale=1/crown.boundingBox.max.y;
  for(const g of [trunk,crown]) g.scale(scale,scale,scale);
  return {trunk,crown};
}

function vegetation() {
  if (assets) return assets;
  const leaves=source('leaves'),bark=districtTexture('tree-bark');
  const shrub=source('shrub');
  if(!leaves||!bark) return null;
  const shade=makeCanvas(128,128),ctx=shade.getContext('2d');
  const grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(17,21,11,.62)');grad.addColorStop(.34,'rgba(26,30,18,.34)');
  grad.addColorStop(1,'rgba(27,30,15,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  assets={
    wood:new THREE.MeshStandardMaterial({map:bark,vertexColors:true,roughness:.93}),
    crown:sprig(leaves),trees:[0,1,2].map(treeShape),
    shrub:shrub?sprig(shrub,true):null,
    shadow:new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false}),
    ground:new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  };
  return assets;
}

export const bushMaterial=()=>vegetation()?.shrub;

// Stałe nasadzenia przy blokach i wzdłuż Orzepowickiej, w układzie lokalnym grupy.
export function avenueTrees(group,spots) {
  const stock=districtProfile()?.detail && vegetation();
  if(!stock) return false;
  const model=new THREE.Object3D();
  stock.trees.forEach(({trunk,crown},type)=>{
    const list=spots.filter((_,i)=>i%3===type);
    if(!list.length) return;
    const wood=new THREE.InstancedMesh(trunk,stock.wood,list.length);
    const leaves=new THREE.InstancedMesh(crown,stock.crown,list.length);
    list.forEach(([x,z,h,tint],i)=>{
      const rand=rng(Math.round(1241*x+7321*z));
      model.position.set(x,group.userData.worldTrees?terrainAt(x,z):0,z);
      model.rotation.y=rand()*TAU;
      model.scale.set(h*(.8+rand()*.32),h,h*(.88+rand()*.28));
      model.updateMatrix();
      wood.setMatrixAt(i,model.matrix);
      leaves.setMatrixAt(i,model.matrix);
      leaves.setColorAt(i,new THREE.Color(tint).multiplyScalar(3.2));
    });
    for(const mesh of [wood,leaves]) {
      mesh.castShadow=mesh.receiveShadow=mesh.userData.shared=true;
      makeBendable(mesh); // drzewa padają także przy budynkach, które wytrzymują bombę
      group.add(mesh);
    }
  });
  return true;
}

// Przepakowanie macierzy dopiero po zmianie dystansu. Pnie i korony mają po jednym
// wywołaniu rysowania na gatunek i kwadrat, niezależnie od liczby drzew.
export function addLocalTrees(group,far,positions,heights) {
  if(!far || !heights.length) return;
  const stock=vegetation();
  if(!stock) return;
  const {detail}=districtProfile();
  const distance=detail>160?90:detail>80?63:39;
  const count=heights.length;
  const make=(shape,material,size,shadow=true)=>{
    const mesh=new THREE.InstancedMesh(shape,material,size);
    mesh.castShadow=shadow;
    mesh.receiveShadow=shadow;
    group.add(mesh);
    return mesh;
  };
  const sets=stock.trees.map(({trunk,crown})=>[
    make(trunk,stock.wood,count), make(crown,stock.crown,count)
  ]);
  const tufts=make(grass().weed,grass().material,count*3,false);
  const shade=make(stock.ground,stock.shadow,count,false);
  const tree=new THREE.Object3D();
  const spots=heights.map((height,i)=>{
    const x=positions[2*i],z=positions[2*i+1],type=(i+Math.abs(Math.floor(z)))%3;
    const color=new THREE.Color();
    far.getColorAt(i,color);
    const matrix=new THREE.Matrix4();
    far.getMatrixAt(i,matrix);
    tree.position.set(x,terrainAt(x,z)+.026,z);
    tree.scale.set(height*.53,1,height*.53);
    tree.updateMatrix();
    shade.setMatrixAt(i,tree.matrix);
    tree.rotation.y=i*1.93;
    tree.position.y=terrainAt(x,z);
    const w=Math.min(18,height*(.91+i%7*.042));
    tree.scale.set(w,height,w);
    tree.updateMatrix();
    const tint=new THREE.Color([0xbfe2a8,0xe7d58c,0xc0dfd1,0xebe2b7,0xb1cd97][i%5]);
    tint.multiplyScalar(1.83);
    return {x,z,type,matrix,color,tint,near:tree.matrix.clone(),close:false};
  });
  let px=Infinity,pz=Infinity;
  for(const mesh of sets.flat().concat(tufts)) {mesh.count=0;mesh.visible=false;}
  group.userData.updateTrees=player=>{
    if(Math.hypot(player.x-px,player.z-pz)<3) return;
    px=player.x;pz=player.z;
    let changed=false;
    for (const spot of spots) {
      const close=Math.hypot(spot.x-px,spot.z-pz)<distance+(spot.close?9:0);
      if(close!==spot.close) changed=true;
      spot.close=close;
    }
    if(!changed) return;
    const all=[far,...sets.flat(),tufts];
    for(const mesh of all) mesh.count=0;
    for(const spot of spots) {
      if(!spot.close) {
        far.setMatrixAt(far.count,spot.matrix);
        far.setColorAt(far.count++,spot.color);
        continue;
      }
      const [trunk,crown]=sets[spot.type];
      trunk.setMatrixAt(trunk.count++,spot.near);
      crown.setMatrixAt(crown.count,spot.near);
      crown.setColorAt(crown.count++,spot.tint);
      for(let j=0;j<3;j++) {
        const t=j*2.094+spot.x;
        tree.position.set(spot.x+Math.sin(t)*.5,terrainAt(spot.x,spot.z),spot.z+Math.cos(t)*.5);
        tree.scale.set(.5,1.5,.5);tree.rotation.y=t;tree.updateMatrix();
        tufts.setMatrixAt(tufts.count++,tree.matrix);
      }
    }
    for(const mesh of all) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  };
}
