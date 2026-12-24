// Uruchamiany po Blenderze. Najbliższe budynki zostają w pliku startowym,
// reszta jest ładowana według położenia na mapie, bez duplikatów na granicach.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { regionKey, tileKeyFor, unpackDistrict } from '../src/districtStream.js';
import { pilotIndex, pilotModel } from '../src/districtPilot.js';
import { withSkatepark } from '../src/skatepark.js';
import { withPumptrack } from '../src/pumptrack.js';
import { withTruck } from '../src/truck.js';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const dir='assets/maps';
const data=read('node_modules/.rybnik/district.json');
const limit=Number(process.argv[2]??42533);
if(!Number.isInteger(limit)||limit<1000||limit>42533)throw Error('Niepoprawny limit generacji.');
if(data.buildings.length<1000 || data.buildings.length>limit)
  throw Error('Sprawdź dane źródłowe i limit przed zapisem.');
data.limit=limit;
const center=withTruck(withSkatepark(withPumptrack(read(dir+'/maroko-nowiny.json'))));
const all=center.buildings.concat(read(dir+'/rybnik.json').buildings);
const index=pilotIndex(data);
const covered=all.map(b=>pilotModel(index,b)).filter(Boolean);
if(new Set(covered).size!==data.buildings.length || covered.length!==data.buildings.length)
  throw Error('Nie udało się jednoznacznie przypisać modeli do aktywnej mapy.');
const packs=new Map();
for(const b of data.buildings.splice(1000)){
  const key=regionKey(b.p[0],b.p[1]);
  if(!packs.has(key))packs.set(key,[]);
  packs.get(key).push(b);
}
data.regions={};
const files=[];
for(const [key,buildings] of packs){
  const pack={version:1,key,buildings};
  unpackDistrict(pack,key,buildings.length);
  data.regions[key]={count:buildings.length,tiles:[...new Set(buildings.map(b=>tileKeyFor(b.p)))].sort()};
  files.push([key,JSON.stringify(pack)]);
}
mkdirSync(dir+'/districts',{recursive:true});
for(const [key,text] of files)writeFileSync(dir+'/districts/'+key+'.json',text);
writeFileSync(dir+'/rybnik-pilot.json',JSON.stringify(data));
console.log('Modele',covered.length,'start',data.buildings.length,'sektory',packs.size,
  'skośne',covered.filter(b=>b.roof).length,'płaskie',covered.filter(b=>b.flat).length);
