// Dopasowanie OSM do uproszczonego układu jezdni gry. Wszystkie kąty
// w radianach. Oś X modelu wzdłuż drogi, Z w prawo od kierunku jazdy.
import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {Readable} from 'node:stream';
import {joinCity} from '../src/rybnikCity.js';
import {createGrid,boxOf} from '../src/grid.js';
import {toPoints,insidePolygon,closestOnSegment} from '../src/marokoMap.js';
import {parkingCars} from '../src/estateParking.js';
import {railNear,setRails} from '../src/railway.js';
import {approaches} from './trafficSignals.js';
import {boards,gardenTables,shopWalls} from './shopWalls.js';
import {shopKey} from '../src/shopPlan.js';
import {decodeTerrain} from '../src/terrain.js';

const read=name=>JSON.parse(readFileSync('assets/maps/'+name+'.json'));
const {source,date,points}=JSON.parse(readFileSync('tools/streetPoints.json'));
const city=joinCity(read('maroko-nowiny'),read('rybnik'));
const pins=[...toPoints(city.trees),...read('rybnik-pilot').trees.map(([x,z])=>[x,z])];
const trees=createGrid(pins,boxOf,12);
const cars=parkingCars();
const segments=city.roads.flatMap(r=>{
  const p=toPoints(r.p);
  return p.slice(1).map(([u,v],i)=>{
    const [x,z]=p[i],d=Math.hypot(u-x,v-z);
    return {ends:[x,z,u,v],r,d,a:Math.atan2(v-z,u-x)};
  }).filter(s=>s.d>.15);
});
const lines=createGrid(segments,s=>boxOf(s.ends),40);
setRails(JSON.parse(readFileSync('assets/maps/rybnik-rails.json','utf8')));
function gap(x,z,p) {
  const c=closestOnSegment(x,z,...p);
  return Math.hypot(x-c.x,z-c.z);
}
function nearest(x,z,dist,ok) {
  let best;
  for(const s of lines.near(x,z,dist)){
    if(!ok(s.r))continue;
    const c=closestOnSegment(x,z,...s.ends);
    const d=Math.hypot(c.x-x,c.z-z);
    if(d>dist||best&&d>best.dist-.01) continue;
    best={...c,dist:d,...s,side:(z-c.z)*Math.cos(s.a)-(x-c.x)*Math.sin(s.a)<0?-1:1};
  }
  return best;
}
const road=r=>r.t==='road',drive=r=>r.t!=='path';
const grid=new Map(),output={};
function free(x,z,r){
  if(x>1080&&x<1400&&z>-230&&z<240 || x>2690&&x<2990&&z>680&&z<905)return false;
  if((railNear(x,z)?.distance??Infinity)<2.4+r)return false;
  if(lines.near(x,z,9).some(s=>drive(s.r)&&gap(x,z,s.ends)<s.r.w/2+r+.06))return false;
  if(trees.near(x,z,3).some(([u,v])=>Math.hypot(x-u,z-v)<r+.38))return false;
  for(const b of city.find.buildings.near(x,z,r+.1).concat(cars.filter(c=>Math.hypot(c.x-x,c.z-z)<6))){
    const p=toPoints(b.p);
    if(insidePolygon(x,z,p)||p.some((a,i)=>gap(x,z,[...a,...p[(i+1)%p.length]])<r+.1))return false;
  }
  const i=Math.floor(x/8),j=Math.floor(z/8);
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
    if(grid.get(a+','+b)?.some(([u,v,t])=>Math.hypot(u-x,v-z)<r+t+.25))return false;
  return true;
}
const round=x=>Math.round(x*100)/100;
function add(kind,x,z,a,r,...extra){
  if(r&&!free(x,z,r))return false;
  (output[kind]??=[]).push([round(x),round(z),Math.round(a*10000)/10000,...extra]);
  if(r){
    const key=Math.floor(x/8)+','+Math.floor(z/8);
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push([x,z,r]);
  }
  return true;
}
function offset(s,side,along,across) {
  const a=s.a+(side===1?0:Math.PI),c=Math.cos(a),d=Math.sin(a);
  return [s.x+c*along-d*across,s.z+d*along+c*across,a];
}
for(const [x,z,name,roof] of points.bus_stop){
  const s=nearest(x,z,21,road);
  if(!s)continue;
  const w=Math.max(s.dist,s.r.w/2+1.8);
  const pos=offset(s,s.side,0,w);
  const covered=roof==='yes'&&[-1.85,0,1.85].every(t=>free(...offset(s,s.side,t,w).slice(0,2),1.01));
  if(!add(covered?'shelter':'stopPost',...pos,covered?1.64:.21,name))
    add('stopPost',...offset(s,s.side,1.6,s.r.w/2+1.25),.21,name);
}
for(const [x,z] of points.crossing){
  const s=nearest(x,z,1.65,road)??nearest(x,z,1,drive);
  if(!s || output.zebra?.some(([u,v])=>Math.hypot(s.x-u,s.z-v)<4.4))continue;
  add('zebra',s.x,s.z,s.a,0,s.r.w);
  for(const side of s.r.o?[1]:[1,-1]){
    for(const delta of [0,1,-.38,1.8])
      if(add('cross',...offset(s,side,-2.36-delta,s.r.w/2+.63),.18))break;
  }
}
for(const kind of ['give_way','stop']){
  for(const [x,z] of points[kind]){
    const s=nearest(x,z,1.5,drive);
    if(!s) continue;
    // Kierunek na drodze dwukierunkowej ustala najbliższa poprzeczna droga.
    let side=1;
    if(!s.r.o){
      const cross=nearest(x,z,16,r=>drive(r)&&r!==s.r&&r.n!==s.r.n);
      if(!cross)continue;
      side=(cross.x-x)*Math.cos(s.a)+(cross.z-z)*Math.sin(s.a)<0?-1:1;
    }
    for(const d of [0,-1,-2.2,-3.6])
      if(add(kind,...offset(s,side,d,s.r.w/2+.65),.21))break;
  }
}
for(const [x,z] of points.street_lamp){
  const s=nearest(x,z,14,road)??nearest(x,z,12,()=>true);
  const a=s?s.a+(s.side<0?Math.PI:0):0;
  if(!add('lamp',x,z,a,.17)&&s&&s.dist<s.r.w/2+.38)
    add('lamp',...offset(s,s.side,0,s.r.w/2+.69),.17);
}
for(const [kind,radius] of [['bench',1.02],['waste_basket',.32]]){
  for(const [x,z] of points[kind]){
    const s=nearest(x,z,14,r=>r.t==='path')??nearest(x,z,14,()=>true);
    add(kind,x,z,s?s.a+(s.side<0?Math.PI:0):0,radius);
  }
}
// Uzupełnienia w obszarze próbnym. Zachowujemy osobną kategorię od pomiarów.
const poles=(output.lamp??[]).filter(([x,z])=>Math.hypot(x+185,z+98)<880);
for(const r of city.roads){
  if(!road(r)||(!r.lined&&r.n!=='Orzepowicka'))continue;
  const path=toPoints(r.p);
  let next=13;
  for(let j=1;j<path.length;j++){
    const [x,z]=path[j-1],[u,v]=path[j],len=Math.hypot(x-u,z-v);
    for(;next<len;next+=34){
      const s={x:x+(u-x)*next/len,z:z+(v-z)*next/len,a:Math.atan2(v-z,u-x)};
      if(Math.hypot(s.x+185,s.z+98)>820||poles.some(([a,b])=>Math.hypot(a-s.x,b-s.z)<25))continue;
      for(const side of r.o?[1]:[1,-1]){
        const pos=offset(s,side,0,r.w/2+.86);
        if(add('extraLamp',...pos,.24)){poles.push(pos);break;}
      }
    }
    next-=len;
  }
}
// Sygnalizatory na końcu, żeby nie przesunęły znaków i latarni. Linia zatrzymania jest w danych dla aut (trafficLights.js).
for(const {x,z,a,w,group} of approaches(points.traffic_signals,segments.filter(s=>road(s.r)))){
  const places=[.65,1.3,2.1].flatMap(gap=>[0,1,-1,2.2,-2.2,-3.6].map(d=>offset({x,z,a},1,d,w/2+gap)));
  if(!places.some(place=>add('signal',...place,.21,group,round(x),round(z),w)))console.warn('Brak miejsca na sygnalizator',round(x),round(z));
}
// Sklepy, ogródki kawiarniane i reklamy też na końcu: nic wcześniejszego nie zmienia miejsca.
const nmt=await decodeTerrain(Readable.toWeb(createReadStream('assets/maps/rybnik-terrain.bin')).pipeThrough(new DecompressionStream('gzip')));
const walls=shopWalls(city,nmt.height);
const walkway=r=>r.t==='path';
for(const {x,z,a,look} of gardenTables(city,walls)){
  const path=nearest(x,z,5,walkway);
  if(!path||path.dist>path.r.w/2+1)add('cafe',x,z,a,1.2,look);
}
for(const {kind,x,z,a,r,look} of boards(city))add(kind,x,z,a,r,look);
const shops=walls.map(({b,edge,start})=>[shopKey(b),edge,start]);
writeFileSync('assets/maps/rybnik-streets.json',JSON.stringify({source,date,items:output,shops}));
console.log(Object.fromEntries(Object.entries(output).map(([k,a])=>[k,a.length])),'ściany ze sklepami:',shops.length);
