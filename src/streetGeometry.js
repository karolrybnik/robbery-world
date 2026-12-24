import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Jeden zestaw trójkątów na cały model. Kolor jest zapisany w wierzchołkach.
// Kanał UV.x rozróżnia lakier, szkło, chrom i lampy samochodu.
export function parts() {
  const list=[];
  const place=(geometry,pos,color,layer=0)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.translate(...pos);
    const n=g.attributes.position.count;
    const c=new THREE.Color(color),rgb=new Float32Array(3*n),uv=new Float32Array(2*n);
    for(let i=0;i<n;i++) { c.toArray(rgb,3*i);uv[2*i]=layer; }
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    list.push(g);
  };
  function box(pos,size,color,layer=0,rot=[0,0,0]) {
    const g=new THREE.BoxGeometry(...size);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    place(g,pos,color,layer);
  }
  function rod(a,b,r,color,layer=0,sides=8,tip=r) {
    const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const g=new THREE.CylinderGeometry(tip,r,dir.length(),sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    place(g,a.map((v,i)=>(v+b[i])/2),color,layer);
  }
  function quad(a,b,c,d,color,layer=0) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.computeVertexNormals();
    place(g,[0,0,0],color,layer);
  }
  return {place,box,rod,quad,finish:()=>mergeGeometries(list)};
}
