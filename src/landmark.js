import { terrainAt } from './terrain.js';
import * as THREE from 'three';
import {makeCanvas} from './builders.js';

export const randomSequence = seed=>()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const boxGeo=new THREE.BoxGeometry(),cylinder=new THREE.CylinderGeometry(.5,.5,1,12);
const paint=new THREE.MeshStandardMaterial({roughness:.8});
const cached=new Map();
export function painted(id,w,h,draw,options={}) {
  if(cached.has(id))return cached.get(id);
  const c=makeCanvas(w,h);
  draw(c.getContext('2d'),w,h,randomSequence(6178));
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  const mat=new THREE.MeshStandardMaterial({map,roughness:.88,side:THREE.DoubleSide,...options});
  cached.set(id,mat);
  return mat;
}
const xy=new THREE.PlaneGeometry();
xy.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(12).fill(1),3));
const xz=new THREE.PlaneGeometry().rotateX(-Math.PI/2);
const disk=new THREE.CircleGeometry(.5,64).rotateX(-Math.PI/2);
const axis=new THREE.Vector3(0,1,0);

// Elementy w lokalnym układzie obiektu. Każda kombinacja materiału i siatki
// daje jedno wywołanie rysowania niezależnie od liczby detali.
// skin = materiał elementów bez własnego (inny niż wspólny, gdy model ma się zawalić po bombie).
export function landmark(parent,x,z,turn=0,skin=paint) {
  const root=new THREE.Group(),tmp=new THREE.Object3D(),groups=new Map();
  const world=x===0&&z===0;
  root.position.set(x,world?0:terrainAt(x,z),z);root.rotation.y=-turn;
  root.userData.strong=true;
  parent.add(root);
  function put(geo,pos,size,color,rotation,mat=skin,shadow=true){
    const key=geo.uuid+mat.uuid+shadow;
    if(!groups.has(key))groups.set(key,{geo,mat,shadow,items:[]});
    tmp.position.fromArray(pos);
    if(world)tmp.position.y+=terrainAt(pos[0],pos[2]);
    tmp.scale.fromArray(size);
    if(rotation?.isQuaternion)tmp.quaternion.copy(rotation);
    else tmp.rotation.set(...(rotation??[0,0,0]));
    tmp.updateMatrix();
    groups.get(key).items.push([tmp.matrix.clone(),new THREE.Color(color)]);
  }
  function box(pos,size,color,rotation,mat,shadow){
    put(boxGeo,pos,size,color,rotation,mat,shadow);
  }
  function beam(a,b,r,color,square=false){
    const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const len=dir.length();
    if(len<.0001)return;
    put(square?boxGeo:cylinder,a.map((v,i)=>(v+b[i])/2),[2*r,len,2*r],color,
      new THREE.Quaternion().setFromUnitVectors(axis,dir.normalize()));
  }
  function floor(pos,w,d,mat,color=0xffffff,angle=0,round=false){
    put(round?disk:xz,pos,[w,1,d],color,[0,-angle,0],mat,false);
  }
  function panel(pos,w,h,mat,color=0xffffff,yaw=Math.PI,roll=0){
    put(xy,pos,[w,h,1],color,[0,yaw,roll],mat,false);
  }
  function finish(){
    for(const {geo,mat,shadow,items} of groups.values()){
      const mesh=new THREE.InstancedMesh(geo,mat,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.userData.shared=true;
      root.add(mesh);
    }
    groups.clear();
    return root;
  }
  return {root,put,box,beam,floor,panel,finish};
}
