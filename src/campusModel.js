import * as THREE from 'three';
import { landmark, painted, randomSequence } from './landmark.js';
import { avenueTrees } from './districtPlants.js';
import { textureImage } from './textures.js';
import { court, bridge, fence, rails } from './campus.js';

const red=0x9d4240, steel=0x545e5d, pale=0xddd8c8, tau=Math.PI*2;
const hoop=new THREE.TorusGeometry(.23,.021,6,24).rotateX(Math.PI/2);
const orb=new THREE.SphereGeometry(.5,10,7);
function ring(beam,x,y,z,r,thick,color,n=32){
  const at=i=>[x+r*Math.sin(tau*i/n),y,z+r*Math.cos(tau*i/n)];
  for(let i=0;i<n;i++)beam(at(i),at(i+1),thick,color);
}
function grit(c,w,h,r){
  c.fillStyle='#cac3ab';c.fillRect(0,0,w,h);
  const img=textureImage('asphalt');
  if(img){c.globalAlpha=.38;c.drawImage(img,0,0,w,h);c.globalAlpha=1}
  for(let i=0;i<27000;i++){
    c.fillStyle=i%2?'#ffffff19':'#15110a25';c.fillRect(w*r(),h*r(),2,2);
  }
}
function sports(parent){
  const {box,beam,put,panel,floor,finish}=landmark(parent,...court);
  const surface=painted('epdm',1536,2048,(c,w,h,r)=>{
    grit(c,w,h,r);
    c.fillStyle='#96354cba';c.fillRect(0,0,w,h);
    c.scale(w/30,h/44);c.translate(15,22);
    const arc=(x,z,r,a=0,b=tau)=>{c.beginPath();c.arc(x,z,r,a,b);c.stroke()};
    c.strokeStyle='#efdcc8';c.lineWidth=.09;
    c.strokeRect(-12.4,-20,24.8,40);c.strokeRect(-12.4,-20,24.8,20);
    arc(0,0,3.2);
    for(let i=0;i<2;i++){
      c.strokeRect(-3,-20,6,5.6);arc(0,-14.4,2);
      arc(0,-18.45,7.3,-.2,Math.PI+.2);
      c.save();c.lineWidth=.069;c.strokeStyle='#e2b279';
      for(const x of [-7,7]){
        c.strokeRect(x-2.45,-20,4.9,5.8);arc(x,-14.2,1.8);
        arc(x,-18.5,5.3,-.26,Math.PI+.26);
      }
      c.strokeRect(-12.3,-10,24.6,10);c.restore();
      c.rotate(Math.PI);
    }
  });
  floor([0,.05,0],30,44,surface);
  const paving=painted('parkPaving',512,512,(c,w,h,r)=>{
    grit(c,w,h,r);
    const img=textureImage('sidewalk');if(img)c.drawImage(img,0,0,w,h);
  });
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    const x=-12.5+i*5,z=-24-j*4;
    if(x>0 && j===3)continue;
    floor([x,.024,z],5,4,paving,0xd1c9b9);
    if((i+j)%3===1){
      floor([x,.044,z],3.2,3.2,undefined,0x726044,0,true);
      ring(beam,x,.16,z,1.56,.115,pale,16);
      put(orb,[x,.79,z],[2.5,1.68,2.52],0x526237);
    }
  }
  for(const x of [-16.5,16.5])for(let i=0;i<9;i++)
    floor([x,.03,-20+5*i],3,5,paving,0xddd4c6);
  const net=painted('courtMesh',256,384,(c,w,h)=>{
    c.strokeStyle='#604747';c.lineWidth=1.5;
    c.beginPath();
    for(let i=0;i<=w;i+=12){c.moveTo(i,0);c.lineTo(i,h)}
    for(let j=0;j<=h;j+=12){c.moveTo(0,j);c.lineTo(w,j)}
    c.stroke();
  },{transparent:true,depthWrite:false,opacity:.8});
  for(const [x,z,a,b] of fence){
    const len=Math.hypot(a-x,b-z),n=Math.ceil(len/3.5);
    for(let k=0;k<=n;k++){
      const u=x+(a-x)*k/n,v=z+(b-z)*k/n;
      box([u,2,v],[.085,4,.085],red);
      if(k<n)panel([u+(a-x)/n/2,2,v+(b-z)/n/2],len/n,4,net,0xffffff,x===a?Math.PI/2:0);
    }
    for(const y of [.13,3.97])beam([x,y,z],[a,y,b],.041,red);
  }
  for(const s of [-1,1]){
    for(const x of [-7,7]){
      box([x,1.8,21*s],[.13,3.6,.13],0xa2a4a0);
      beam([x,3.4,21*s],[x,3.4,19*s],.065,steel,true);
      beam([x,2.4,21*s],[x,3.4,19.2*s],.045,steel);
      box([x,3.43,18.96*s],[1.82,1.09,.088],pale);
      for(const h of [3.1,3.56])box([x,h,18.9*s],[.65,.044,.02],red);
      for(const u of [-.3,.3])box([x+u,3.33,18.9*s],[.048,.48,.02],red);
      put(hoop,[x,3.07,18.66*s],[1,1,1],0xd35e27);
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        beam([x+.23*Math.cos(a),3.07,18.66*s+.23*Math.sin(a)],
          [x+.13*Math.cos(a+.5),2.71,18.66*s+.13*Math.sin(a+.5)],.009,pale);
      }
    }
    for(const x of [-1.5,1.5]){
      box([x,1,20*s],[.09,2,.09],pale);
      beam([x,.07,21.3*s],[x,2,20*s],.04,steel);
    }
    box([0,2,20*s],[3.1,.09,.09],pale);
    panel([0,1,21*s],3,2,net);
  }
  finish();
}
function lovers(parent,r){
  const {beam,box,finish}=landmark(parent,...bridge);
  for(let i=0;i<100;i++)box([-9.9+i*.2,.041,0],[.194,.076,3.32],i%4?0x93806b:0x877663);
  for(const [,z] of rails){
    const arch=x=>[x,1.13+1.52*(1-(x/10)**2),z];
    for(let x=-10;x<=10;x+=1){
      beam([x,.05,z],arch(x),.049,red,true);
      if(x===10)break;
      beam(arch(x),arch(x+1),.093,red,true);
      beam(x%2?arch(x):[x,.16,z],x%2?[x+1,.16,z]:arch(x+1),.032,red);
    }
    for(let i=0;i<=6;i++)beam([-10,.15+i*.16,z],[10,.15+i*.16,z],i===6?.065:.013,red);
    for(let i=0;i<128;i++)box([r()*18-9,.27+.16*Math.floor(r()*5),z],[.079,.106,.064],
      [0x996028,0xddb05c,0xa08c75,0x752f2b][i%4],[0,0,r()-.5]);
  }
  finish();
}

function gardens(parent,r){
  const {root,put,beam,box,panel,floor,finish}=landmark(parent,0,0);
  root.userData.worldTrees=true;
  const rubber=painted('rubber',512,512,grit);
  const disk=(x,z,r,y,color)=>floor([x,y,z],r*2,r*2,rubber,color,0,true);
  const trees=[];
  const tree=(x,z,h)=>trees.push([x,z,h,[0x97b174,0xb7bd8a,0xc0c199,0x93aa83,0x96a982][trees.length%5]]);
  const shrub=(x,z,h)=>put(orb,[x,h*.36,z],[1.35*h,h,1.31*h],r()<.5?0x566536:0x394e2e);
  function bench(x,z){
    for(let i=0;i<5;i++)box([x,.53,z+.109*i],[2.5,.07,.095],0x835837);
    for(const a of [-.9,.9])box([x+a,.27,z+.2],[.12,.54,.52],steel);
  }
  for(const [x,z,radius,color] of [[1084,-74,5.25,0xfffcfa],[1104.4,-54,8.4,0xffce7d],[1102,-37,7.6,0x8eabc4],
    [1132.3,-46.8,9.7,0xd54745],[1135.3,-60.8,4,0xf2cc87],[1089,-39,3.8,0xd0c8b7]]){
    disk(x,z,radius+.6,.04,0xfff8de);disk(x,z,radius,.056,color);
  }
  // Strefa światła i eksperymentów.
  for(let i=0;i<12;i++){
    const a=i/12*tau;
    beam([1084+1.9*Math.sin(a),.1,-74+1.9*Math.cos(a)],[1084+1.9*Math.sin(a+1.6),2.7,-74+1.9*Math.cos(a+1.6)],.038,pale);
  }
  ring(beam,1084,2.7,-74,1.9,.05,steel);
  for(let i=0;i<3;i++){
    const a=i*tau/3,x=1104+5*Math.sin(a),z=-54+5*Math.cos(a);
    beam([1104,.086,-54],[x,.086,z],.085,pale,true);
    box([x,1.1,z],[1.3,2.1,.4],steel,[0,-a,.2]);
    box([x,1.37,z-.25],[1.1,1.28,.05],0xb8cdce,[0,-a,.2]);
  }
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    box([1102+3.1*Math.sin(a),1.25,-37+3.1*Math.cos(a)],[.8,2.44,.095],i%2?0xa9bbc0:0x9ca5ae,[0,a+.3,0]);
  }
  // Plac zabaw: lina wspinaczkowa w kształcie stożka, zjeżdżalnia i huśtawki.
  beam([1129,0,-46],[1129,4.1,-46],.11,steel);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    beam([1129+3*Math.sin(a),.12,-46+3*Math.cos(a)],[1129,4,-46],.033,0x502e22);
  }
  for(let i=1;i<=6;i++)ring(beam,1129,4-i*.56,-46,i*.432,.023,0xd49d54,12);
  for(const x of [1133,1138])for(const s of [-1,1])beam([x,0,-51+s*1.35],[x,2.96,-51],.081,steel);
  beam([1133,3,-51],[1138,3,-51],.11,0xdca749);
  for(const x of [1134.5,1136.5]){
    for(const s of [-1,1])beam([x+s*.34,3,-51],[x+s*.29,.63,-51],.02,steel);
    box([x,.59,-51],[.72,.094,.36],0x29302a);
  }
  for(const x of [1134,1135]){
    beam([x,.11,-44],[x,2.35,-44],.065,steel);
    beam([x,1.96,-44],[x,.28,-40.6],.094,0xdeb14d);
  }
  for(let i=1;i<=6;i++)box([1134.5,i*.28,-44],[1,.09,.19],steel);
  beam([1134.5,1.75,-44],[1134.5,.12,-40.65],.055,pale,true);
  box([1134.5,.96,-42.33],[1,.081,3.74],0xbdc7cb,[.45,0,0]);
  // Nasadzenia w środku istniejących kolistych alejek.
  for(const [x,z,rad] of [[1105,-5,3],[1121,1,3],[1145,-8,5],[1128,19.5,4.6],[1146,19,4],
    [1164.7,34.4,5.7],[1119,47,3.5],[1148,42,2.4],[1110,46,1.6]]){
    disk(x,z,rad,.07,0x735537);
    ring(beam,x,.29,z,rad,.18,0xc5b99d,24);
    for(let j=0;j<20;j++){
      const a=j*tau/20,u=x+rad*.7*Math.sin(a),v=z+rad*.7*Math.cos(a);
      shrub(u,v,.62+r()*.94);
      for(let k=0;k<4;k++)put(orb,[u+r()-.5,.97+r()*.26,v+r()-.5],[.28,.25,.27],j%4?0xbb7271:0xddc777);
    }
    if(rad>3.1)tree(x,z,5+r()*6);
  }
  for(const [x,z] of [[1090,-85],[1129,-81],[1118,-58],[1113,-30],[1096,-27],[1120,-26],[1145,-35],
    [1096,-14],[1117,-13],[1124,-12],[1137,4],[1148,6],[1158,-15],[1120,35],[1140,33],[1156,50],[1184,37],
    [1091,-128],[1084,-118],[1074,-110],[1116,-125],[1123,-113],[1135,-92],[1092,-61],[1099,-72],
    [1178,65],[1164,70],[1140,73],[1201,72],[1204,45],[1220,41],[1225,63],[1219,102],[1218,115],[1199,134]])
    tree(x,z,6+r()*8);
  for(const [x,z] of [[1237,50],[1239,63],[1244,81],[1250,98],[1278,50],[1281,63],[1287,85],[1294,103],
    [1259,111],[1276,114],[1287,122],[1250,116],[1236,125],[1226,131],[1239,149],[1245,163],[1247,185],
    [1234,172],[1223,170],[1198,175],[1183,181],[1170,182],[1160,174],[1147,156],[1137,139],[1133,110],
    [1141,92],[1147,70],[1162,66],[1180,50],[1176,35],[1203,18],[1217,19],[1226,27],[1242,22],
    [1152,-58],[1154,-41],[1155,-30],[1160,-8],[1157,9],[1165,15],[1172,25],[1172,41],[1180,60]])
    tree(x,z,9+r()*8);
  for(let i=0;i<28;i++){
    const z=-133+8.8*i;
    if(Math.abs(z+19)<6)continue;
    const x=1076+(z+19)*.26;
    tree(x-8+r()*3,z,8+r()*7);
    tree(x+6+r()*2,z+2,7+r()*8);
  }
  for(let i=0;i<42;i++){
    const z=-120+4.4*i;
    tree(z<-72?1144+r()*6:z<0?1175+r()*6:1180+r()*27,z,9+r()*9);
  }
  for(const [x,z] of [[1101,-64],[1099,-26],[1118,-33],[1127,-33],[1137,-33],[1116,-15],[1132,30],[1148,51]])bench(x,z);
  if(!avenueTrees(root,trees)){
    const foliage=painted('campusTree',512,512,(c,w,h)=>{
      const img=textureImage('drzewo');if(img)c.drawImage(img,0,0,w,h);
    },{alphaTest:.49});
    for(const [x,z,h] of trees)for(let i=0;i<3;i++)panel([x,h/2,z],h*.82,h,foliage,0xffffff,i*Math.PI/3);
  }
  finish();
}
export function buildCampus(parent){
  const r=randomSequence(614);
  sports(parent);lovers(parent,r);gardens(parent,r);
}
