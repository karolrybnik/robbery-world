import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frontEdge, lengthOf } from '../src/marokoFacades.js';
import { toPoints } from '../src/marokoMap.js';
import { OPTIONS } from '../src/graphics.js';
import { HALL_DOOR } from '../src/hall18.js';

const asset = path => readFileSync(new URL('../assets/' + path, import.meta.url));
const block = JSON.parse(asset('maps/maroko-nowiny.json')).buildings.find(b => b.design === 'orzepowicka18');
const glb = asset('buildings/orzepowicka18.glb');
const data = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
const primitive = name => data.meshes.find(m => m.name === name).primitives[0];

test('GLB Orzepowicka 18 ma cztery materiały, UV i kolory wierzchołków', () => {
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  for (const name of ['Glass', 'Trim', 'Plaster', 'Balconies']) {
    const part = primitive(name);
    assert.equal(data.materials[part.material].name, name);
    for (const key of ['NORMAL', 'COLOR_0', 'TEXCOORD_0']) {
      assert.equal(data.accessors[part.attributes[key]].count, data.accessors[part.attributes.POSITION].count);
    }
  }
});

test('szerokość, głębokość i szyby wejścia do 18A pokrywają się z mapą i interakcją', () => {
  const ring = toPoints(block.p);
  const [right, left] = frontEdge(block, ring);
  const w = lengthOf([right, left]);
  const d = lengthOf([left, ring[(ring.indexOf(left)+1)%ring.length]]);
  const rear = data.accessors[primitive('Balconies').attributes.POSITION];
  assert.ok(Math.abs(rear.max[0] - w) < .02 && Math.abs(rear.min[2] + d) < .02);
  const glass = data.accessors[primitive('Glass').attributes.POSITION];
  const view = data.bufferViews[glass.bufferView];
  const bin = 28 + glb.readUInt32LE(12) + (view.byteOffset || 0) + (glass.byteOffset || 0);
  const xs = [];
  for (let i=0; i<glass.count; i++) {
    const offset = bin + i*(view.byteStride || 12);
    if (glb.readFloatLE(offset+8) > 0) xs.push(glb.readFloatLE(offset));
  }
  const along = (Math.min(...xs) + Math.max(...xs)) / (2*w);
  assert.ok(Math.hypot(left[0]+(right[0]-left[0])*along-HALL_DOOR.x, left[1]+(right[1]-left[1])*along-HALL_DOOR.z) < .02);
});

test('poziomy jakości zwiększają dystans detali, a tekstury bloku są dostępne lokalnie', () => {
  const levels = Object.values(OPTIONS);
  assert.equal(levels[0].detail, 0);
  for (const [i,q] of levels.entries()) {
    if (i) assert.ok(q.detail > levels[i-1].detail && q.shadow > levels[i-1].shadow);
  }
  for (const file of ['orzepowicka18','sidewalk-normal','asphalt-normal','plaster-normal']) {
    const image = asset('textures/'+file+'.webp');
    assert.equal(image.toString('ascii',8,12), 'WEBP');
    assert.equal(image.readUInt32LE(4) + 8, image.length);
  }
});
