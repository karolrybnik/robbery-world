import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { edgesOf } from '../src/marokoFacades.js';
import { closestOnSegment, closeTo, insidePolygon, toPoints } from '../src/marokoMap.js';
import { createCityWalls, joinCity } from '../src/rybnikCity.js';
import { landing } from '../src/hall18.js';
import { parkingCars, lotPoint, lots } from '../src/estateParking.js';
import { SIX, FOUR, SIDES, photoSide, photoUV, sourceColumn, sourceRow, boundary } from '../src/orzepowickaPhotos.js';

const asset = path => readFileSync(new URL('../assets/'+path, import.meta.url));
const city = joinCity(JSON.parse(asset('maps/maroko-nowiny.json')), null);
city.parked = parkingCars();

test('zdjęcie Orzepowickiej pokrywa trzy właściwe ściany przy parkingu', () => {
  const image = asset('textures/orzepowicka4-6.webp');
  assert.equal(image.toString('ascii',8,12),'WEBP');
  assert.equal(image.readUInt32LE(4)+8,image.length);
  for (const id of [SIX, FOUR]) {
    const blocks = city.buildings.filter(b => b.osmWay === id);
    assert.equal(blocks.length,1);
    const edges = edgesOf(toPoints(blocks[0].p));
    const visible = edges.map(edge => photoSide(id,edge)).filter(Boolean);
    assert.deepEqual(visible,SIDES.filter(side => side.way === id));
    assert.ok(edges.every(edge => !photoSide(undefined,edge)));
  }
});

test('wszystkie próbki ze zdjęcia leżą w jego granicach i okna mają właściwą orientację', () => {
  for (const side of SIDES) {
    for (let col=0;col<side.columns;col++) {
      for (let row=-1;row<=10;row++) {
        const r = sourceRow(side,col,row);
        const uv = (i,j) => photoUV(side,sourceColumn(side,col,row,i)/side.columns,boundary(r+j));
        for (const i of [0,1]) {
          assert.ok(uv(1,i)[0]>uv(0,i)[0]);
          assert.ok(uv(i,0)[1]>uv(i,1)[1]);
          for (const j of [0,1]) assert.ok(uv(i,j).every(v=>v>=0 && v<=1));
        }
      }
    }
  }
});

test('auta stoją w obrębie parkingów OSM i poza jezdniami i ścieżkami', () => {
  const lots = city.parkings.map(toPoints);
  assert.equal(city.parked.length,46);
  assert.deepEqual(parkingCars(),city.parked);
  for (const car of city.parked) {
    const corners = toPoints(car.p);
    assert.ok(lots.some(p => corners.every(([x,z]) => insidePolygon(x,z,p))),car.p.join(','));
    for (const [x,z] of corners) {
      for (const road of city.find.roads.near(x,z,10)) {
        const points = toPoints(road.p);
        for (let i=1;i<points.length;i++) {
          const p = closestOnSegment(x,z,...points[i-1],...points[i]);
          assert.ok(Math.hypot(p.x-x,p.z-z) > road.w/2+.4, [x,z,road.t].join(','));
        }
      }
    }
  }
});

test('kolizje pokrywają się z autami, a teleportacja wybiera wolne miejsce', () => {
  const walls = createCityWalls(city);
  for (const car of city.parked) {
    const [x,z] = lotPoint(lots[car.lot],car.u,car.v);
    for (const [a,b] of toPoints(car.p)) assert.ok(closeTo(a,b,walls,.05));
    const spot = landing({x,z},city,walls);
    assert.ok(spot && !closeTo(spot.x,spot.z,walls,1));
    assert.ok(!city.parked.some(c=>insidePolygon(spot.x,spot.z,toPoints(c.p))));
  }
});
