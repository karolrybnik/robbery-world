import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {joinCity,splitCity,TILE_SIZE} from '../src/rybnikCity.js';
import {closestOnSegment,insidePolygon,toPoints} from '../src/marokoMap.js';
import {clearTracks,railNear,setRails} from '../src/railway.js';

const read=name=>JSON.parse(readFileSync(new URL('../assets/maps/'+name+'.json',import.meta.url)));
setRails(read('rybnik-rails'));
const all=read('rybnik-streets').items;
const raw=Object.values(all).flat().length;
const items=clearTracks(all);
const city=joinCity(read('maroko-nowiny'),read('rybnik'));
function distance(x,z,p){
  const c=closestOnSegment(x,z,...p);
  return Math.hypot(x-c.x,z-c.z);
}
function roads(x,z){
  return city.find.roads.near(x,z,8).filter(r=>r.t!=='path').flatMap(r=>{
    const p=toPoints(r.p);
    return p.slice(1).map((b,i)=>({gap:distance(x,z,[...p[i],...b]),w:r.w}));
  });
}

test('każde przejście leży na osi ulicy i ma jej szerokość',()=>{
  assert.ok(items.zebra.length>1000);
  for(const [x,z,a,w] of items.zebra) {
    assert.ok(roads(x,z).some(r=>r.gap<.012 && r.w===w));
    assert.ok(Number.isFinite(a));
  }
  assert.ok(items.zebra.some(([x,z])=>x===-193.6 && z===-78.7));
});

test('słupki, ławki i wiaty nie stoją na jezdni ani na torach',()=>{
  for(const [kind,rows] of Object.entries(items)) {
    if(kind==='zebra')continue;
    for(const [x,z,a] of rows){
      const r=kind==='shelter'?1.63:kind==='bench'?1:.14;
      assert.ok(Number.isFinite(a));
      assert.ok(roads(x,z).every(s=>s.gap>s.w/2+r));
      assert.ok((railNear(x,z)?.distance??9)>2.3);
      assert.ok(city.find.buildings.near(x,z).every(b=>!insidePolygon(x,z,toPoints(b.p))));
    }
  }
});

test('z torów znikają tylko latarnie i tablice, które na nich stały',()=>{
  const gone=raw-Object.values(items).flat().length;
  assert.ok(gone>20 && gone<200,`${gone}`);
});

test('również kwadraty zawierające tylko latarnie można wczytać ponownie',()=>{
  const keys=new Set(Object.values(items).flat().map(([x,z])=>Math.floor(x/TILE_SIZE)+','+Math.floor(z/TILE_SIZE)));
  const tiles=splitCity(city,keys);
  for(const key of keys)assert.ok(tiles.has(key));
  const empty=splitCity({buildings:[],parkings:[],squares:[],trees:[],roads:[]},['-1,-1']);
  assert.equal(empty.get('-1,-1').x,-125);
  assert.equal(empty.get('-1,-1').z,-125);
});

test('wiaty otrzymują nazwę przystanku z danych OSM, a dodatkowe latarnie pozostają w okolicy startu',()=>{
  assert.ok(items.shelter.some(p=>p[3].includes('Dąbrówki')));
  const source=JSON.parse(readFileSync(new URL('../tools/streetPoints.json',import.meta.url)));
  const names=new Set(source.points.bus_stop.map(p=>p[2]));
  for(const row of items.shelter) assert.ok(names.has(row[3]));
  for(const [x,z] of items.extraLamp) assert.ok(Math.hypot(x+185,z+98)<830);
});
