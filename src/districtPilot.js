import { TILE_SIZE } from './rybnikCity.js';
import { closestOnSegment, insidePolygon } from './marokoMap.js';
import { lookOf } from './drawnFacades.js';

// Klucz z pełnego obrysu chroni przed przypisaniem starego dachu do innej bryły
// po odświeżeniu OSM, zmianie kolejności albo wycięciu terenu wokół toru.
export function pilotIndex(data) {
  if (data.version !== 1 || !data.parts || !Array.isArray(data.buildings)) throw Error('Format modeli Rybnika');
  const trees = new Map();
  for (const [x,z,height] of data.trees??[]) {
    const key = Math.floor(x/TILE_SIZE)+','+Math.floor(z/TILE_SIZE);
    if (!trees.has(key)) trees.set(key,{positions:[],heights:[]});
    const group=trees.get(key);
    group.positions.push(x,z);
    group.heights.push(height);
  }
  return { parts:data.parts, trees, regions:data.regions, byShape:new Map(data.buildings.map(b=>[b.p.join(','),b])) };
}

export function pilotModel(index,b,extra) {
  if (!index || b.closed || b.design || b.photo || b.osmWay || b.truck || b.t || b.sign) return null;
  const key=b.p.join(',');
  return index.byShape.get(key) ?? extra?.get(key);
}

// Budynek bez pomiaru z GUGiK: ta sama bryła i wysokość co w prostym modelu, ale z porządną elewacją.
// Ręcznie pokolorowane bloki bez wyglądu z drawnFacades.js, zdjęcia, wieże i wielkie hale z szyldem zostają takie, jakie są.
export function guessModel(b) {
  if (b.closed || b.design || b.photo || b.osmWay || b.truck || b.t || !['house','block','shop','garage','plain'].includes(b.k)) return null;
  if (b.k==='plain' ? b.sign : b.k==='block' && b.a && !lookOf(b)) return null;
  return { p:b.p, h:b.k==='house' ? b.h+Math.min(1.35,b.h*.15/.85) : b.h, guess:true };
}

const TOWER = 18; // wyższy "dom" to blok, którego OpenStreetMap nie opisał

// Liczba pięter i wygląd są przybliżone. Wysokości w LoD1 uwzględniają część dachu.
export function facadePlan(b,model) {
  const pitched = b.k==='house' && !model.flat && !model.roof && model.h<TOWER;
  const h = pitched ? Math.max(2.42,model.h-Math.min(1.35,model.h*.15)) : model.h-(b.lift??0); // podniesiony parter nie podnosi dachu
  const block = b.k==='block' || h>11;
  const shed = (b.k==='garage' || b.k==='plain') && h<5;
  const floors = shed ? 1 : Math.max(1,Math.min(18,Math.round(h/(block?3.05:3.14))));
  const seed = Math.abs(Math.round(b.p[0]*10)*73+Math.round(b.p[1]*10)*131);
  const family = shed ? 6 : block ? 2+seed%2 : b.k==='shop'?5:[0,1,4,5][seed%4];
  return {h,block,shed,floors,seed,family,pitched};
}

// Numery kolumn okien, w których są drzwi: zmierzone dojścia albo jedno wejście, a w długim bloku dwa.
export const doorColumns = (model,count) => model.ways ? model.ways.map(([column])=>column) : (count>=12?[.25,.75]:[.46]).map(f=>Math.floor(count*f));

// Wysokość w punkcie połaci interpolowana z trzech wierzchołków dachu.
function topAt(roof,x,z) {
  const {v,t}=roof;
  for(let i=0;i<t.length;i+=3) {
    const [a,b,c]=[v[t[i]],v[t[i+1]],v[t[i+2]]];
    const d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
    const u=((x-a[0])*(c[1]-a[1])-(z-a[1])*(c[0]-a[0]))/d;
    const w=((z-a[1])*(b[0]-a[0])-(x-a[0])*(b[1]-a[1]))/d;
    if(u>=-1e-5 && w>=-1e-5 && u+w<=1.00001) return a[2]+u*(b[2]-a[2])+w*(c[2]-a[2]);
  }
  return null;
}

export function chimneySpot(ring,model,plan,gable) {
  if(plan.shed || plan.block || plan.h<2.7) return null;
  const center=ring.reduce(([x,z],[a,b])=>[x+a/ring.length,z+b/ring.length],[0,0]);
  for(let i=0;i<ring.length;i++) {
    const corner=ring[(i+plan.seed)%ring.length];
    const [x,z]=center.map((c,k)=>c*.66+corner[k]*.34);
    if(!insidePolygon(x,z,ring) || ring.some((a,j)=>{
      const p=closestOnSegment(x,z,...a,...ring[(j+1)%ring.length]);
      return Math.hypot(p.x-x,p.z-z)<.85;
    })) continue;
    const rise=model.roof ? topAt(model.roof,x,z) : gable?.heightAt([x,z])??0;
    if(rise!==null && rise>=0) return {x,z,y:plan.h+rise};
  }
  return null;
}
