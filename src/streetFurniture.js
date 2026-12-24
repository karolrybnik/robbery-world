import { liftGeometry } from './terrainModel.js';
import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import {parts} from './streetGeometry.js';
import {makeCanvas} from './builders.js';
import {TILE_SIZE} from './rybnikCity.js';
import {lensesOf,lightOf} from './trafficLights.js';
import {gardenModel,isGarden,shelterPoster} from './streetGarden.js';

const metal=0x9ca6aa,iron=0x39464d,red=0xb51f29,blue=0x174977;
const surfaces=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64,side:THREE.DoubleSide});
const glass=new THREE.MeshStandardMaterial({color:0x70b0bd,transparent:true,opacity:.23,roughness:.18,depthWrite:false,side:THREE.DoubleSide});
const light=new THREE.MeshStandardMaterial({color:0xfffbea,emissive:0xffe6b2,emissiveIntensity:.13});
const kit=new Map();
const plane=new THREE.PlaneGeometry(1,1);
const badge=new THREE.MeshStandardMaterial({color:0xe9e5d7,roughness:.74});
const signMaps=new Map();
// Soczewki sygnalizatorów: [grupa][czerwona, żółta, zielona]. Wszystkie skrzyżowania zmieniają światła razem.
const lenses=[0,1].map(()=>[[0x3a0f0c,0xff2413],[0x3a2a08,0xffa800],[0x0b3318,0x1fe07a]].map(([color,emissive])=>
  new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:0,roughness:.3})));

function printed(key){
  if(signMaps.has(key)) return signMaps.get(key);
  const title=key.startsWith('name:');
  const panel=makeCanvas(title?1024:256,title?100:256);
  const c=panel.getContext('2d');
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function polygon(points,col){
    c.fillStyle=col;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill();
  }
  const white='#fbfaf3',navy='#064ea1',dark='#16191f';
  if(title){
    rect(0,0,1024,100,'#153e62');rect(0,94,1024,6,'#efac22');
    c.fillStyle=white;c.font='bold 59px Arial';c.textAlign='center';
    c.fillText(key.slice(5)||'Rybnik',512,68,974);
  }else if(key==='give_way'){
    polygon([[0,15],[256,15],[128,242]],'#ca1b28');
    polygon([[32,35],[224,35],[128,203]],'#ffda38');
  }else if(key==='stop'){
    for(const [r,col] of [[137,'#cc1e27'],[130,white],[124,'#cc1e27']])
      polygon(Array.from({length:8},(_,i)=>[128+r*Math.cos((i+.5)*Math.PI/4),128+r*Math.sin((i+.5)*Math.PI/4)]),col);
    c.font='bold 83px Arial';c.textAlign='center';c.fillStyle=white;c.fillText('STOP',128,157,217);
  }else if(key==='cross'){
    rect(0,0,256,256,white);rect(4,4,248,248,navy);
    polygon([[128,14],[12,228],[244,228]],white);
    for(let i=0;i<5;i++)rect(46+i*34,201,23,11,dark);
    c.fillStyle=dark;c.beginPath();c.arc(141,90,12,0,7);c.fill();
    c.strokeStyle=dark;c.lineCap='round';
    for(const [w,path] of [[19,[[134,111],[118,146]]],[12,[[100,124],[129,112],[157,134]]],[14,[[87,187],[118,146],[146,166],[135,190]]]]){
      c.lineWidth=w;c.beginPath();for(const a of path)c.lineTo(...a);c.stroke();
    }
  }else if(key==='bus'){
    rect(0,0,256,256,white);rect(5,5,246,246,navy);rect(25,28,206,173,white);
    rect(41,81,173,68,dark);
    for(let i=0;i<5;i++)rect(48+i*33,89,27,27,white);
    for(const x of [77,174]){c.beginPath();c.arc(x,150,15,0,7);c.fillStyle=dark;c.fill();}
  }else{
    rect(0,0,256,256,white);rect(0,0,256,32,navy);
    c.font='bold 19px Arial';c.fillStyle=white;c.fillText('RYBNIK',12,22);
    for(let i=0;i<14;i++){
      rect(10,44+i*15,23,9,i%2?navy:'#c75a25');
      for(let j=0;j<14;j++)rect(40+j*15,45+i*15,10,5,(i+j)%3?'#67767b':'#b3c2c8');
    }
  }
  const map=new THREE.CanvasTexture(panel);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const mat=new THREE.MeshStandardMaterial({map,alphaTest:.5,roughness:.46});
  signMaps.set(key,mat);
  return mat;
}

function model(kind){
  if(kit.has(kind))return kit.get(kind);
  const g=parts(),layers=[];
  const pole=(x,z,h)=>g.rod([x,.02,z],[x,h,z],.041,metal,0,10);
  const seat=(x,z,width,up=-.05)=>{ // up = o ile wyżej: siedzisko jest 45 cm nad ziemią albo nad podłogą wiaty
    for(const s of [-1,1]){
      g.box([x+s*width*.39,.246+up,z],[.074,.44,.41],iron);
      g.box([x+s*width*.39,.66+up,z+.215],[.055,.56,.05],iron,0,[.13,0,0]);
    }
    for(let i=0;i<5;i++)g.box([x,.479+up,z-.194+i*.097],[width,.048,.083],i%2?0xa16842:0x945737);
    for(let i=0;i<3;i++)g.box([x,.625+up+i*.122,z+.181+i*.016],[width,.103,.042],0xa0643a);
  };
  const display=(key,x,y,z,w,h,angle)=>layers.push({geo:plane,key,at:[x,y,z],size:[w,h,1],angle});
  if(kind==='lamp'){
    g.rod([0,0,0],[0,7.44,0],.118,metal,0,10,.052);
    g.rod([0,0,0],[0,.69,0],.151,iron);
    g.rod([0,7.33,0],[0,7.91,-1.69],.048,metal);
    g.rod([0,7.91,-1.69],[0,7.98,-2.36],.048,metal);
    g.box([0,7.98,-2.48],[.394,.138,.93],iron);
    layers.push({geo:new THREE.BoxGeometry(.337,.055,.715).translate(0,7.89,-2.54),mat:light});
  }else if(kind==='bench')seat(0,0,1.81);
  else if(kind==='waste_basket'){
    g.rod([0,.045,0],[0,.75,0],.219,iron,0,14,.249);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;
      g.box([.232*Math.sin(a),.412,.232*Math.cos(a)],[.085,.628,.034],0x835639,0,[0,a,0]);
    }
    g.rod([0,.77,0],[0,.788,0],.195,0x191d20);
    g.rod([0,.062,0],[0,.102,0],.242,iron);
  }else if(kind==='shelter'){
    g.box([0,.061,0],[4.67,.094,2.24],0xa9a59e);
    for(const x of [-2.08,-.72,.72,2.08])g.box([x,1.31,.86],[.083,2.54,.088],blue);
    for(const x of [-2.08,2.08])g.box([x,1.31,-.75],[.091,2.54,.084],blue);
    for(const y of [.29,1.16,2.23]){
      g.box([0,y,.855],[4.21,.04,.05],blue);
      for(const x of [-2.08,2.08])g.box([x,y,.04],[.053,.04,1.62],blue);
    }
    g.box([0,2.51,0],[4.64,.148,2.03],blue);
    g.box([0,2.598,0],[4.56,.04,1.97],0x889899);
    g.box([0,2.327,-.966],[4.32,.37,.075],blue);
    display('name',0,2.327,-1.01,4.23,.352,Math.PI);
    seat(.47,.473,2.36,.06);
    g.box([-1.38,1.45,.76],[.8,1.21,.07],iron);
    display('table',-1.38,1.45,.71,.727,1.151,Math.PI);
    g.box([2.08,1.33,.04],[.07,1.72,1.2],iron); // reklama w bocznej szybie
    [[2.12,2],[2.04,0]].forEach(([x,n],i)=>layers.push({geo:plane,mat:shelterPoster(n),at:[x,1.33,.04],size:[1.08,1.6,1],angle:(i?-1:1)*Math.PI/2}));
    const panes=parts();
    panes.box([0,1.264,.86],[4.13,2.04,.018],0xffffff);
    for(const x of [-2.08,2.08])panes.box([x,1.264,.04],[.012,2.04,1.58],0xffffff);
    layers.push({geo:panes.finish(),mat:glass});
    pole(-2.01,-.72,3.39);
    display('bus',-2.069,3.104,-.72,.58,.67,-Math.PI/2);
    display('bus',-1.951,3.104,-.72,.58,.67,Math.PI/2);
  }else if(kind.startsWith('signal')){
    pole(0,0,3.64);
    g.box([-.075,3.1,0],[.03,1.16,.5],0x15191c); // ciemna tablica, żeby światło było widać pod słońce
    g.box([-.14,3.1,0],[.17,1,.31],0x20262a);
    lenses[kind.at(-1)].forEach((mat,i)=>{
      const y=3.41-i*.31;
      layers.push({geo:new THREE.CircleGeometry(.108,20).rotateY(-Math.PI/2).translate(-.229,y,0),mat});
      g.box([-.3,y+.118,0],[.17,.016,.24],0x20262a);
      for(const s of [-1,1])g.box([-.28,y+.06,s*.115],[.13,.11,.012],0x20262a);
    });
    g.box([-.06,1.22,0],[.09,.19,.12],0xe0b62c); // przycisk dla pieszych
  }else if(kind==='stopPost'){
    pole(0,0,3.11);
    for(const s of [-1,1])display('bus',s*.051,2.763,0,.62,.75,s*Math.PI/2);
    g.box([0,1.51,0],[.52,.766,.091],blue);
    display('table',0,1.51,-.052,.475,.72,Math.PI);
  }else if(!gardenModel(kind,{g,layers})){
    pole(0,0,2.78);
    for(const y of [2.28,2.62])g.box([0,y,0],[.09,.053,.31],metal);
    display(kind,-.065,2.481,0,.81,.81,-Math.PI/2);
    if(kind==='cross')g.box([-.045,2.481,0],[.02,.804,.804],metal);
    else {
      const n=kind==='stop'?8:3;
      const back=new THREE.CircleGeometry(n===8?.423:.445,n,n===8?Math.PI/8:-Math.PI/2);
      back.rotateY(Math.PI/2);back.translate(-.057,2.481,0);
      layers.push({geo:back,mat:new THREE.MeshStandardMaterial({color:metal})});
    }
  }
  layers.unshift({geo:g.finish(),mat:surfaces});
  kit.set(kind,layers);
  return layers;
}

// Zestawy znaków i mebli ładowane z tym samym kwadratem co nawierzchnia.
export function streetIndex(data) {
  const tiles=new Map();
  for(const [kind,rows] of Object.entries(data??{})) for(const row of rows){
    const key=Math.floor(row[0]/TILE_SIZE)+','+Math.floor(row[1]/TILE_SIZE);
    if(!tiles.has(key))tiles.set(key,{});
    const group=tiles.get(key);
    (group[kind==='extraLamp'?'lamp':kind==='signal'||isGarden(kind)?kind+row[3]:kind]??=[]).push(row);
  }
  return tiles;
}

export function addFurniture(group,items) {
  if(!items)return;
  const root=new THREE.Matrix4(),local=new THREE.Object3D(),transform=new THREE.Matrix4();
  function add(geo,mat,rows,layer={},shadow=true){
    const mesh=new THREE.InstancedMesh(geo,mat,rows.length);
    mesh.castShadow=shadow;mesh.receiveShadow=true;
    mesh.userData.shared=true;
    mesh.userData.strong=true;
    local.position.fromArray(layer.at??[0,0,0]);
    local.rotation.y=layer.angle??0;
    local.scale.fromArray(layer.size??[1,1,1]);local.updateMatrix();
    rows.forEach(([x,z,a],i)=>{
      root.makeRotationY(-a).setPosition(x,terrainAt(x,z),z);
      mesh.setMatrixAt(i,transform.multiplyMatrices(root,local.matrix));
    });
    group.add(mesh);
  }
  for(const [kind,rows] of Object.entries(items)){
    if(kind==='zebra'){
      const stripes=parts();
      for(const [x,z,a,w] of rows){
        const c=Math.cos(a),s=Math.sin(a),n=Math.max(2,Math.floor(w));
        for(let i=0;i<n;i++){
          const side=(i-(n-1)/2)*(w-.32)/n;
          stripes.box([x-s*side,.043,z+c*side],[3.92,.005,.48],i%3===0?0xcfcfc6:0xd9d8cd,0,[0,-a,0]);
        }
      }
      const mesh=new THREE.Mesh(stripes.finish(),surfaces);
      liftGeometry(mesh.geometry);
      mesh.renderOrder=-1;mesh.receiveShadow=true;group.add(mesh);
      continue;
    }
    for(const layer of model(kind)){
      if(layer.key==='name'){
        for(const row of rows)add(plane,printed('name:'+row[3]),[row],layer,false);
      }else add(layer.geo,layer.mat??printed(layer.key),rows,layer,!layer.key && layer.mat===surfaces);
    }
  }
}
// sky = pora dnia: 0 dzień, 1 zachód (latarnie już się palą), 2 noc. clock = sekundy gry dla sygnalizacji.
// Plamy światła na ziemi rysuje nightLights.js.
export function streetLights(sky,clock){
  light.emissiveIntensity=[.13,2.2,3.5][sky];
  lenses.forEach((group,i)=>lensesOf(lightOf(i,clock)).forEach((on,k)=>{group[k].emissiveIntensity=on?2.6:0;}));
}
