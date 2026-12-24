// Obrysy z jednej paczki obejmują 4 × 4 kwadraty widoku. Indeks startowy
// wskazuje dokładnie, które z tych kwadratów potrzebują dodatkowych modeli.
import { TILE_SIZE } from './rybnikCity.js';

export const REGION_SIZE = TILE_SIZE * 4;
export const regionKey = (x,z) => Math.floor(x/REGION_SIZE)+','+Math.floor(z/REGION_SIZE);
export const tileKeyFor = p => Math.floor(p[0]/TILE_SIZE)+','+Math.floor(p[1]/TILE_SIZE);

export function unpackDistrict(data,key,count) {
  if(data?.version!==1 || data.key!==key || !Array.isArray(data.buildings) || data.buildings.length!==count)
    throw Error('Niekompletna paczka '+key);
  const shapes=new Map();
  for(const b of data.buildings){
    if(!Array.isArray(b.p) || b.p.length<6 || b.p.length%2 || !b.p.every(Number.isFinite)
      || regionKey(b.p[0],b.p[1])!==key || !Number.isFinite(b.h) || b.h<2 || b.h>55)
      throw Error('Nieprawidłowy obrys lub wysokość '+key);
    if(b.roof){
      const {v,t,rim}=b.roof;
      const valid=i=>Number.isInteger(i)&&i>=0&&i<v.length;
      if(!v.every(p=>p.length===3&&p.every(Number.isFinite)) || !t.length || t.length%3 || rim.length%2
        || !t.every(valid) || !rim.every(valid))throw Error('Nieprawidłowa siatka dachu '+key);
    }
    shapes.set(b.p.join(','),b);
  }
  if(shapes.size!==count)throw Error('Powtórzony obrys '+key);
  return shapes;
}

async function download(key,signal){
  const res=await fetch('assets/maps/districts/'+key+'.json',{signal});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}

// Prosty model z mapy jest widoczny także podczas ładowania, po błędzie
// albo przy utracie połączenia. Wyjazd z okolicy zwalnia dane i zatrzymuje transfer.
export function districtStream(regions,load=download){
  const byTile=new Map();
  const areas=Object.entries(regions).map(([key,{count,tiles}])=>{
    const [x,z]=key.split(',').map(Number);
    const area={key,count,x:(x+.5)*REGION_SIZE,z:(z+.5)*REGION_SIZE,shapes:null,request:null,retry:0};
    for(const tile of tiles)byTile.set(tile,area);
    return area;
  });
  async function start(area){
    const request=new AbortController();
    area.request=request;
    const timer=setTimeout(()=>request.abort(),15000);
    try{
      const data=await load(area.key,request.signal);
      if(area.request===request)area.shapes=unpackDistrict(data,area.key,area.count);
    }catch(error){
      if(area.request===request){
        area.retry=performance.now()+30000;
        console.warn('Zostawiam podstawowe budynki w sektorze '+area.key,error);
      }
    }finally{
      clearTimeout(timer);
      if(area.request===request)area.request=null;
    }
  }
  return {
    at(tile){return byTile.get(tile)?.shapes??null},
    update({x,z}){
      const pending=[];
      let free=4;
      for(const area of areas){
        const dx=Math.max(0,Math.abs(area.x-x)-REGION_SIZE/2);
        const dz=Math.max(0,Math.abs(area.z-z)-REGION_SIZE/2);
        const dist=dx*dx+dz*dz;
        if(dist>1200**2){
          area.shapes=null;
          area.request?.abort();
          area.request=null;
        }else if(area.request)free--;
        else if(dist<810**2 && !area.shapes && performance.now()>=area.retry)pending.push({dist,area});
      }
      pending.sort((a,b)=>a.dist-b.dist);
      for(const {area} of pending.slice(0,free))start(area);
    }
  };
}
