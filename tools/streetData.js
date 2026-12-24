// OSM © współtwórcy OpenStreetMap, ODbL 1.0. Uruchom z katalogu gry.
import { readFileSync,writeFileSync } from 'node:fs';
import { toMeters,round } from './mapShapes.js';
import { insidePolygon,toPoints } from '../src/marokoMap.js';

const query='[out:json][timeout:60][bbox:50.034,18.44,50.188,18.658];(node[highway~"^(street_lamp|crossing|bus_stop|traffic_signals|give_way|stop)$"];node[amenity~"^(bench|waste_basket)$"];node[traffic_sign~"^(PL:)?(B-33|B-2|D-6|D-1|A-7|B-20)"];);out body;';
const url=process.argv[2]??'https://overpass-api.de/api/interpreter';
const res=await fetch(url+'?data='+encodeURIComponent(query),{headers:{'User-Agent':'Rybnik-Escooter-map/1.0'},signal:AbortSignal.timeout(85000)});
if(!res.ok) throw Error(res.status+' '+(await res.text()).slice(0,200));
const {elements,remark,osm3s}=await res.json();
if(remark||!elements?.length) throw Error(remark||'Brak danych');
const wall=toPoints(JSON.parse(readFileSync('assets/maps/rybnik.json')).wall);
const data={source:'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',date:osm3s.timestamp_osm_base,points:{}};
for(const node of elements){
  const [x,z]=toMeters(node).map(round),t=node.tags;
  if(!insidePolygon(x,z,wall)) continue;
  const kind=t.highway??t.amenity??t.traffic_sign?.replace(/^PL:/,'');
  if(t.crossing==='no') continue;
  if(kind==='crossing' && (t.crossing==='unmarked'||t['crossing:markings']==='no'))continue;
  const item=[x,z];
  if(kind==='bus_stop') item.push(t.name??'',t.shelter??'');
  if(kind==='crossing') item.push(t.crossing==='traffic_signals'||t['crossing:signals']==='yes'?1:0);
  (data.points[kind]??=[]).push(item);
}
console.log(data.date,Object.fromEntries(Object.entries(data.points).map(([k,a])=>[k,a.length])));
writeFileSync('tools/streetPoints.json',JSON.stringify(data));
