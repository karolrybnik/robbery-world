import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pilotIndex, pilotModel, facadePlan, chimneySpot } from '../src/districtPilot.js';
import { gableRoof } from '../src/marokoRoofs.js';
import { signedArea, toPoints, closeTo, slide, closestOnSegment, insidePolygon } from '../src/marokoMap.js';
import { joinCity, createCityWalls, splitCity } from '../src/rybnikCity.js';
import { PATH, withPumptrack } from '../src/pumptrack.js';
import { shopFrame } from '../src/praktiker.js';
import { parkingCars } from '../src/estateParking.js';
import { withSkatepark } from '../src/skatepark.js';
import { withRailway } from '../src/railway.js';
import { withTruck } from '../src/truck.js';

const asset = name => JSON.parse(readFileSync(new URL('../assets/maps/'+name+'.json',import.meta.url)));
const city = withRailway(joinCity(withTruck(withSkatepark(withPumptrack(asset('maroko-nowiny')))),asset('rybnik')),asset('rybnik-rails'));
city.parked = parkingCars();
const data = asset('rybnik-pilot');
const index = pilotIndex(data);
const covered = city.buildings.filter(b => pilotModel(index,b));

test('każda bryła ma dokładnie jeden obrys w czynnej mapie, niezależnie od kolejności',()=>{
  assert.equal(covered.length,data.buildings.length);
  assert.ok(covered.length>=1000);
  assert.equal(new Set(covered.map(b=>pilotModel(index,b))).size,covered.length);
  for (const b of covered) {
    const model = pilotModel(index,b);
    const plan = facadePlan(b,model);
    assert.ok(plan.h>=2 && plan.h<=55 && plan.floors>=1);
    assert.deepEqual(facadePlan({...b,i:0},model),plan);
    assert.ok(model.front===undefined || model.front<b.p.length/2);
    assert.equal(pilotModel(null,b),null);
    assert.equal(pilotModel(index,{...b,closed:true}),null);
    assert.equal(pilotModel(index,{...b,photo:'rynek'}),null);
  }
  for(const name of ['sill','balcony','canopy','plants','chairs','aerial','chimney','fence']) assert.ok(data.parts[name].length);
});

test('kominy leżą na dachach i odsunięto je od krawędzi',()=>{
  const types=new Set();
  for (const b of covered.filter(b=>b.k==='house')) {
    const row=pilotModel(index,b), plan=facadePlan(b,row);
    const ring=toPoints(b.p);
    const gable=plan.pitched ? gableRoof(ring,signedArea(ring)) : null;
    const spot=chimneySpot(ring,row,plan,gable);
    if(!spot) continue;
    const {x,y,z}=spot;
    assert.ok(insidePolygon(x,z,ring));
    for (const [i,a] of ring.entries()) {
      const p=closestOnSegment(x,z,...a,...ring[(i+1)%ring.length]);
      assert.ok(Math.hypot(p.x-x,p.z-z)>=.85);
    }
    const rise=row.roof?Math.max(...row.roof.v.map(v=>v[2])):gable?.rise??0;
    assert.ok(y>=plan.h && y<=plan.h+rise+.001);
    types.add(row.roof?'mesh':gable?'gable':'flat');
  }
  assert.equal(types.size,3);
});

test('ogrodzenia zachowują przejście przy drzwiach i omijają ulice',()=>{
  for (const model of data.buildings) {
    if(model.drive) assert.ok(Math.abs(signedArea(model.drive))>9);
    if(!model.fence) continue;
    const ring=toPoints(model.p),[x,z]=ring[model.front],[a,b]=ring[(model.front+1)%ring.length];
    const width=Math.hypot(a-x,b-z), n=Math.round(width/3.55);
    const f=(model.ways[0][0]+.5)/n;
    const doorX=x+(a-x)*f,doorZ=z+(b-z)*f;
    for (const [u,v,r,s] of model.fence) {
      const steps=Math.ceil(Math.hypot(r-u,s-v)/.4);
      for (let i=0;i<=steps;i++) {
        const px=u+i*(r-u)/steps,pz=v+i*(s-v)/steps;
        const p=closestOnSegment(px,pz,doorX,doorZ,doorX+(b-z)*26/width,doorZ-(a-x)*26/width);
        assert.ok(Math.hypot(px-p.x,pz-p.z)>1);
        for(const road of city.find.roads.near(px,pz,10)) {
          const pts=toPoints(road.p);
          for(let j=1;j<pts.length;j++){
            const q=closestOnSegment(px,pz,...pts[j-1],...pts[j]);
            assert.ok(Math.hypot(q.x-px,q.z-pz)>road.w/2);
          }
        }
      }
    }
  }
});

test('trójkąty dachów z Blendera pokrywają powierzchnię OSM i są zwrócone ku górze',()=>{
  const models=data.buildings.filter(m=>m.roof);
  assert.ok(models.length>400);
  for(const {roof:{v,t,rim},p} of models) {
    assert.ok(v.flat().every(Number.isFinite));
    assert.ok(t.length%3===0 && rim.length%2===0);
    assert.ok([...rim,...t].every(i=>Number.isInteger(i) && i>=0 && i<v.length));
    let area=0;
    for(let i=0;i<t.length;i+=3) {
      const part=signedArea(t.slice(i,i+3).map(j=>v[j]));
      assert.ok(part>0);
      area+=part;
    }
    assert.ok(Math.abs(area-signedArea(toPoints(p)))<.13, p.join(','));
  }
});

test('Kampus, Praktiker, ich otoczenie i ręczne modele mają pierwszeństwo',()=>{
  for (const b of covered) {
    assert.ok(!b.design && !b.osmWay && !b.sign && !b.t && !b.truck && !b.closed);
    for(const [x,z] of toPoints(b.p)) {
      assert.ok(x<1080||x>1400||z< -230||z>240);
      assert.ok(x<2690||x>2990||z<680||z>905);
    }
  }
  const walls=createCityWalls(city);
  for (const point of PATH) assert.ok(!closeTo(point.x,point.z,walls,1));
  const shop = city.buildings.find(b=>b.closed);
  const {at,length} = shopFrame(shop);
  const [x,z]=at(length/2,-3), [tx,tz]=at(length/2,11);
  const next=slide({x,z},tx-x,tz-z,walls,.5);
  assert.ok(Math.hypot(next.x-tx,next.z-tz)<.05);
});

test('każde dodatkowe drzewo ma istniejący kwadrat i nie zasłania osi jezdni',()=>{
  const tiles=splitCity(city);
  let count=0;
  for (const [key,group] of index.trees) {
    assert.ok(tiles.has(key));
    assert.equal(group.positions.length,group.heights.length*2);
    count+=group.heights.length;
  }
  assert.equal(count,data.trees.length);
  assert.ok(count>0);
  for (const [x,z,height] of data.trees) {
    assert.ok(height>=4.5 && height<=29);
    // Po selekcji zapisujemy obie współrzędne z dokładnością do decymetra.
    assert.ok(Math.hypot(x+185.2,z+98)<820+Math.SQRT2*.05);
    for (const road of city.find.roads.near(x,z,10)) {
      const points=toPoints(road.p);
      for (let i=1;i<points.length;i++) {
        const p=closestOnSegment(x,z,...points[i-1],...points[i]);
        assert.ok(Math.hypot(x-p.x,z-p.z)>road.w/2);
      }
    }
  }
});
