import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';
import {districtStream,unpackDistrict,tileKeyFor} from '../src/districtStream.js';
import {pilotIndex,pilotModel,facadePlan} from '../src/districtPilot.js';
import {signedArea,toPoints} from '../src/marokoMap.js';
import {withPumptrack} from '../src/pumptrack.js';
import {withSkatepark} from '../src/skatepark.js';
import {withTruck} from '../src/truck.js';

const asset=name=>JSON.parse(readFileSync(new URL('../assets/maps/'+name+'.json',import.meta.url)));
const manifest=asset('rybnik-pilot');
const start=pilotIndex(manifest);
test('każda paczka jest osiągalna, a bryły i powierzchnie dachów pasują do czynnej mapy',()=>{
  const center=withTruck(withSkatepark(withPumptrack(asset('maroko-nowiny'))));
  const active=new Map(center.buildings.concat(asset('rybnik').buildings).map(b=>[b.p.join(','),b]));
  const seen=new Set(start.byShape.keys());
  let total=0;
  for(const [key,{tiles,count}] of Object.entries(start.regions)){
    const pack=asset('districts/'+key);
    const extra=unpackDistrict(pack,key,count);
    assert.deepEqual([...new Set(pack.buildings.map(b=>tileKeyFor(b.p)))].sort(),tiles);
    total+=count;
    for(const [id,m] of extra){
      const b=active.get(id);
      assert.ok(b&&!seen.has(id));
      seen.add(id);
      assert.equal(pilotModel(start,b,extra),m);
      assert.equal(pilotModel(start,b),undefined);
      assert.ok(facadePlan(b,m).h>=2);
      assert.ok(!m.roof || !m.flat);
      assert.ok(m.front===undefined || (Number.isInteger(m.front)&&m.front>=0&&m.front<b.p.length/2));
      for(const [x,z] of toPoints(m.p)){
        assert.ok(x<1080||x>1400||z< -230||z>240);
        assert.ok(x<2690||x>2990||z<680||z>905);
        assert.ok(x<1360||x>1570||z<337||z>546);
      }
      if(!m.roof)continue;
      const {v,t}=m.roof;
      let area=0;
      for(let j=0;j<t.length;j+=3){
        const part=signedArea(t.slice(j,j+3).map(i=>v[i]));
        assert.ok(part>0);
        area+=part;
      }
      assert.ok(Math.abs(area-signedArea(toPoints(m.p)))<.13,id);
    }
  }
  assert.equal(total+start.byShape.size,seen.size);
  // Pełna wersja miasta, o ile nie wybrano mniejszej próbki w generatorze.
  assert.equal(seen.size,Math.min(manifest.limit,32547));
});
const home={x:-410,z:830},far={x:7800,z:-5100};
const row={p:[-420,817,-409,817,-409,825,-420,825],h:8};
const pack={version:1,key:'-1,0',buildings:[row]};
const regions={'-1,0':{tiles:['-2,3'],count:1}};
test('ujemne współrzędne, jeden transfer na sektor, zwolnienie danych i powrót',async()=>{
  let requests=0;
  const stream=districtStream(regions,async()=>{requests++;return pack});
  stream.update(far);
  assert.equal(requests,0);
  stream.update(home);stream.update(home);
  assert.equal(stream.at('-2,3'),null);
  await tick();
  assert.equal(stream.at('-2,3').get(row.p.join()),row);
  assert.equal(stream.at('-2,2'),null);
  stream.update(home);
  assert.equal(requests,1);
  stream.update(far);
  assert.equal(stream.at('-2,3'),null);
  stream.update(home);await tick();
  assert.equal(requests,2);
  assert.equal(stream.at('-2,3').size,1);
});
test('opóźniona odpowiedź po teleportacji nie podmienia nowych danych',async()=>{
  const calls=[];
  const stream=districtStream(regions,(_,signal)=>new Promise(resolve=>calls.push({signal,resolve})));
  stream.update(home);stream.update(far);stream.update(home);
  assert.equal(calls[0].signal.aborted,true);
  calls[1].resolve(pack);await tick();
  calls[0].resolve({...pack,buildings:[{...row,h:22}]});await tick();
  assert.equal(stream.at('-2,3').get(row.p.join()).h,8);
});
test('uszkodzona lub obca paczka nie zastępuje zabudowy z mapy',async t=>{
  for(const b of [{...row,h:112},{...row,roof:{v:[[1,2,3]],t:[1,3,7],rim:[]}}])
    assert.throws(()=>unpackDistrict({...pack,buildings:[b]},pack.key,1));
  assert.throws(()=>unpackDistrict(pack,'0,0',1));
  const warnings=t.mock.method(console,'warn',()=>{});
  const stream=districtStream(regions,async()=>{throw Error('HTTP 404')});
  stream.update(home);await tick();stream.update(home);await tick();
  assert.equal(stream.at('-2,3'),null);
  assert.equal(warnings.mock.callCount(),1);
});
