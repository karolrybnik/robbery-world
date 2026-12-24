// Zespół Szkół Wyższych. Ściany idą po wielokątach z mapy, łącznie
// z łukiem przy dziedzińcu. Wysokości i podziały połaci oszacowane ze zdjęć.
import * as THREE from 'three';
import { landmark, painted } from './landmark.js';
import { textureImage } from './textures.js';
import { createBatch, flatShape } from './batch.js';
import { toPoints } from './marokoMap.js';

// x, z, kąt względem ulicy, wysokość okapu, liczba kondygnacji, wykończenie.
// Każda połać jest opisana obrysem prostokąta, poziomem okapu i wzniosem.
const wings=[
  [1245.3,51.7,-.297,12,3,'brick',[
    [1,13.7,0,57.4,12,5],[0,18.3,0,19.5,12.25,6.6],[1,13.7,45.6,57.5,12.25,5.6]]],
  [1282.7,61,-.297,9.9,3,'ivory',[
    [0,14.4,0,36.3,9.9,5],[-1.4,15.3,4,13.6,9.97,4.6],[-1.4,15.5,23.2,32.8,9.97,4.6]]],
  [1264,141.7,-.368,9.5,3,'brick',[
    [-9.9,28.5,18.5,33.6,9.56,5.7]]],
  [1206.9,162.2,-.563,6.6,2,'brick',[[-.6,10.6,-15.7,0,6.6,4],[8,29.5,-14.2,-2,6.6,4]]],
  [1170.7,171.4,-.563,4.5,1,'arc',[]],
  [1164.4,80.6,-.58,5.3,1,'pavilion',[]],
  [1296.9,141.8,-.4,9.5,3,'pavilion',[]]
];
const stone=0xefe3cb, terra=0x9c4635;
export function brickwork(id='collegeBrick',hue=10,light=34){
  return painted(id,512,512,(c,w,h,r)=>{
    c.fillStyle='#956657';c.fillRect(0,0,w,h);
    for(let i=0;i<42;i++)for(let j=-1;j<15;j++){
      c.fillStyle='hsl('+(hue+r()*6)+' 41% '+(light+r()*10)+'%)';
      c.fillRect((j+(i%2)*.5)*w/15,i*h/42,w/15-1.6,h/42-1.54);
    }
    const img=textureImage('plaster');c.globalAlpha=.24;c.globalCompositeOperation='multiply';
    if(img)c.drawImage(img,0,0,w,h);
  });
}
function hip(batch,left,right,near,far,y,rise){
  const x=left-.39,u=right+.39,z=near-.39,v=far+.39;
  const d=Math.min(u-x,v-z)/2,high=y+rise;
  const a=[x,y,z],b=[u,y,z],c=[u,y,v],e=[x,y,v];
  const p=[x+d,high,z+d],q=[u-d,high,v-d];
  function face(A,B,C){
    const l=new THREE.Vector3(...B).sub(new THREE.Vector3(...A));
    const s=new THREE.Vector3(...C).sub(new THREE.Vector3(...A));
    const n=l.cross(s).normalize();
    if(n.lengthSq()<.5)return;
    const reverse=n.y<0;
    if(reverse)n.negate();
    for(const [a,b,c] of reverse?[B,A,C]:[A,B,C])
      batch.point(a,b,c,n.toArray(),a/3,c/3,0xe6b8a5);
  }
  face(a,b,p);face(c,e,q);
  if(u-x>v-z){face(p,b,q);face(b,c,q);face(e,a,p);face(e,p,q)}
  else{face(b,c,q);face(b,q,p);face(e,a,p);face(e,p,q)}
}
let roofMat;
export function university(parent,b,base){
  const match=wings.find(([x,z])=>b.p[0]===x && b.p[1]===z);
  if(!match)return false;
  const [x,z,turn,h,levels,kind,roofs]=match;
  const {root,box,beam,finish}=landmark(parent,x,z,turn);
  root.position.y=base;
  const local=toPoints(b.p).map(([a,d])=>[(a-x)*Math.cos(turn)+(d-z)*Math.sin(turn),(d-z)*Math.cos(turn)-(a-x)*Math.sin(turn)]);
  const outside=local.reduce((sum,[u,v],i)=>{
    const [a,d]=local[(i+1)%local.length];
    return sum+u*d-a*v;
  },0)>0?1:-1;
  const batch=createBatch(),brick=brickwork();
  flatShape(batch,local,h,4,roofs.length?0x936750:0xeee9dc);
  for(const [i,[u,v]] of local.entries()){
    const [a,d]=local[(i+1)%local.length],len=Math.hypot(a-u,d-v),ang=Math.atan2(d-v,a-u);
    const arcade=kind==='arc'&&i>=25&&i<38;
    const modern=arcade||kind==='pavilion';
    const ivory=kind==='ivory'||kind==='arc'||kind==='pavilion';
    function part(t,y,offset,w,height,depth,color,mat){
      offset*=outside;
      box([u+t*Math.cos(ang)+offset*Math.sin(ang),y,v+t*Math.sin(ang)-offset*Math.cos(ang)],
        [w,height,depth],color,[0,-ang,0],mat);
    }
    const bays=Math.max(1,Math.round(len/(modern?2.45:3.26)));
    const bay=len/bays;
    for(let k=0;k<bays;k++){
      const mid=(k+.5)*bay;
      part(mid,h/2,0,bay+.02,h,.19,ivory?stone:0xffffff,ivory?undefined:brick);
      if(bay<1.6)continue;
      if(ivory&&!modern)part(k*bay,h/2,.095,.34,h,.18,terra);
      for(let j=0;j<levels;j++){
        if(j===0 && ((len>13 && k===Math.floor(bays/2)) || (arcade && i===30))){
          part(mid,1.42,.15,2.05,2.84,.23,stone);
          part(mid,1.34,.29,1.8,2.68,.09,0x353330);
          for(const s of [-1,1])part(mid+s*.45,1.7,.35,.76,1.65,.05,0x506273);
          part(mid,2.88,.61,2.55,.14,1.42,0x62584d);
          continue;
        }
        const w=modern?bay-.22:Math.min(bay*.61,1.58),height=h/levels*(modern?.74:.55),y=(j+.54)*h/levels;
        part(mid,y,.115,w+.22,height+.24,.08,ivory?terra:0x70392c);
        part(mid,y,.162,w,height,.066,[0x48535a,0x35414b,0x5c6366][(i+j+k)%3]);
        for(const t of [-.5,0,.5])part(mid+t*w,y,.205,.064,height,.05,stone);
        for(const t of [-.5,.17,.5])part(mid,y+t*height,.204,w,.065,.05,stone);
        part(mid,y-height/2-.06,.215,w+.24,.105,.28,stone);
      }
    }
    part(len/2,.29,0,len,.58,.32,arcade?terra:0x695a50);
    part(len/2,h-.27,0,len,.35,.42,ivory?terra:0x883b30);
    part(len/2,h-.052,0,len+.16,.135,.52,stone);
  }
  for(const params of roofs)hip(batch,...params);
  if(x===1245.3){
    for(const [a,d,y] of [[9,9.5,18.85],[7.3,51.6,17.85]]){
      box([a,y,d],[1.24,1.2,1.22],0x878b8c);
      hip(batch,a-.5,a+.5,d-.5,d+.5,y+.6,1.24);
      beam([a,y+1.6,d],[a,y+2.42,d],.037,0x675342);
    }
    for(let j=0;j<7;j++){
      box([17.6,12.08,21.5+3.46*j],[6.5,.14,3.34],0x7d8956);
      box([21.24,6,21.5+3.46*j],[.5,12,.54],terra);
    }
  }
  if(kind==='arc'){
    const yard=[[16.8,-.4],[17.6,-9.1],...local.slice(25,35).reverse(),[35,-20],[44,-20],[44,-13],[28,-13],[23,-7],[23,-.4]];
    flatShape(batch,yard,.039,4,0x94918a);
  }
  if(kind==='arc')for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    box([9+14*i,5.18,-39+6.6*j],[9,1.38,3.08],0xd4d3c7);
    box([9+14*i,5.9,-39+6.6*j],[9.2,.15,3.27],0xfdfcf2);
  }
  roofMat??=painted('campusTiles',512,512,(c,w,h)=>{
    const img=textureImage('dachowka');c.fillStyle='#af6151';c.fillRect(0,0,w,h);
    if(img)c.drawImage(img,0,0,w,h);
  });
  roofMat.map.wrapS=roofMat.map.wrapT=THREE.RepeatWrapping;
  batch.addTo(root,roofs.length?roofMat:flatMat(),{shadow:true});
  finish();return true;
}
let flat;
function flatMat(){return flat??=new THREE.MeshStandardMaterial({roughness:.92})}
