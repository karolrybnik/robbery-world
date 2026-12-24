import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { makeTerrain, setTerrain, decodeTerrain, terrainAt, roadSlope } from '../src/terrain.js';
import { createScooter, stepScooter } from '../src/scooter.js';
import { PATH, aboveGround, groundAt, groundDistance } from '../src/pumptrack.js';
import { followHills } from '../src/hillJump.js';
import { TARGETS, findHit, listTargets, wallDistance } from '../src/gunTargets.js';
import { createWalls } from '../src/marokoMap.js';
import { lookSpot } from '../src/god.js';
import { TRUCK } from '../src/truck.js';
import { floodLevel } from '../src/powers.js';
import { GROUND, fillGround, groundCorner } from '../src/cityGround.js';

const file = createReadStream('assets/maps/rybnik-terrain.bin');
const nmt = await decodeTerrain(Readable.toWeb(file).pipeThrough(new DecompressionStream('gzip')));
afterEach(()=>setTerrain(null));

test('NMT interpoluje zgodnie z przekątną siatki również dla ujemnych współrzędnych',()=>{
  const grid=makeTerrain({x0:-2,z0:-2,width:2,height:2,scale:1,step:2},
    [{start:1,data:[2]},{start:0,data:[4,10]}]);
  assert.equal(grid.height(-1.5,-1.5),1.5);
  assert.equal(grid.height(-1,-1),3);
  assert.equal(grid.height(-.5,-.5),6.5);
  assert.equal(grid.height(-3,0),0);
});

test('niepełny plik jest odrzucany, a bez NMT nadal działa płaska mapa',async()=>{
  await assert.rejects(decodeTerrain(new Blob(['NMT1']).stream()),/Niepełny/);
  assert.equal(groundAt(-2117,686),0);
});

test('wysokości względem startu i poziom Zalewu Rybnickiego',()=>{
  setTerrain(nmt);
  assert.equal(nmt.step,2);
  assert.equal(terrainAt(-185,-98),0);
  assert.ok(Math.abs(nmt.origin-247)<.5);
  assert.ok(Math.abs(terrainAt(1076,-19)+nmt.origin-226.4)<.5);
  assert.ok(Math.abs(terrainAt(-1000,-3400)+nmt.origin-220.72)<.1);
  assert.equal(terrainAt(-1000,-3400),terrainAt(-1300,-3800));
  assert.equal(terrainAt(-9000,3400),0);
});

test('Malinowa ma spadek w stronę zachodnią, nachylenie odwraca się po zawróceniu',()=>{
  setTerrain(nmt);
  const delta=terrainAt(-2117,685.8)-terrainAt(-2235.8,693.6);
  assert.ok(delta>13 && delta<15);
  const slope=heading=>roadSlope({x:-2180,z:690,heading}).pitch;
  assert.ok(slope(Math.PI/2)<0);
  assert.ok(Math.abs(slope(Math.PI/2)+slope(-Math.PI/2))<1e-6);
});

test('Praktiker ma poziomą posadzkę, a górki pumptracku zachowują swój kształt',()=>{
  const heights=PATH.map(({x,z})=>groundAt(x,z));
  setTerrain(nmt);
  assert.equal(terrainAt(2840,771),terrainAt(2861,727));
  for (const [i,{x,z}] of PATH.entries()) {
    assert.ok(Math.abs(groundAt(x,z)-terrainAt(x,z)-heights[i])<1e-6);
  }
});

test('zjazd zwiększa prędkość i przebytą drogę, podjazd zmniejsza obie wartości',()=>{
  const empty=new Map();
  function roll(grade){
    setTerrain({height:(x,z)=>-grade*z});
    let s={...createScooter({x:0,z:0,heading:0}),speed:10};
    for(let i=0;i<60;i++)s=followHills(s,stepScooter(s,{},1/60,empty),1/60);
    assert.equal(s.hop,0);
    return s;
  }
  const up=roll(.1),flat=roll(0),down=roll(-.1);
  assert.ok(up.speed<flat.speed-.9 && down.speed>flat.speed+.9);
  assert.ok(up.z>flat.z && flat.z>down.z);
});

test('przejazd po kolejnych komórkach NMT nie rozpoczyna triku ani skoku',()=>{
  setTerrain(nmt);
  let s={...createScooter({x:-2117,z:685.8,heading:Math.atan2(118.8,-7.8)}),speed:15};
  const empty=new Map();
  for(let i=0;i<300 && s.x>-2235;i++){
    s=followHills(s,stepScooter(s,{forward:true},1/60,empty),1/60);
    assert.equal(s.hop,0);
    assert.ok(!s.jump);
  }
  assert.ok(s.x<=-2235);
});

// Strzał z oczu gracza w miejsce, w którym widać cel: nad ziemią, na której stoi (kamera też jest na wysokości terenu).
const nobody={life:{walkers:[],cars:[]},bots:[],units:[],players:[]};
const noWalls={get(){}};
function shoot(from,spot,list){
  const targets=listTargets({...nobody,...list});
  const eye=aboveGround(from,1.6),seen=aboveGround(spot,TARGETS[targets[0].kind].height/2);
  const aim=[seen.x-eye.x,seen.y-eye.y,seen.z-eye.z],far=Math.hypot(...aim);
  const [x,y,z]=aim.map(v=>v/far);
  return findHit(targets,eye,{x,y,z},60,noWalls);
}

test('strzał trafia w dolinie przy ciężarówce, na starcie i na wzniesieniu',()=>{
  setTerrain(nmt);
  const places=[[TRUCK.x+8,TRUCK.z+20],[-185,-98],[-2117,685.8],[-2180,690]];
  assert.ok(terrainAt(...places[0])<-10);
  for(const [x,z] of places)for(const [dx,dz] of [[12,0],[-12,0],[0,12],[0,-12]]){
    const spot={id:1,x:x+dx,z:z+dz};
    for(const list of [{life:{walkers:[],cars:[spot]}},{life:{walkers:[spot],cars:[]}},{units:[spot]},
      {players:[{...spot,y:0}]},{bots:[{id:1,where:'street',scooter:spot}]}])
      assert.equal(shoot({x,z},spot,list).target?.id,1,`${x},${z} ${JSON.stringify(list)}`);
  }
});

test('pocisk zatrzymuje się na zboczu, a na wzniesieniu nie przelatuje przez domy',()=>{
  setTerrain({height:(x,z)=>40-.2*z}); // pod górę na północ
  const eye=aboveGround({x:0,z:0},1.6),north={x:0,y:0,z:-1};
  assert.ok(Math.abs(groundDistance(eye,north,50)-8)<1e-6);
  assert.equal(groundDistance(eye,{x:0,y:0,z:1},50),50);
  const walls=createWalls({wall:[-3,-6,3,-6,3,-7,-3,-7],buildings:[],trees:[]});
  assert.ok(Math.abs(wallDistance(eye,north,50,walls)-6)<1e-6);
});

test('Bóg celuje w to miejsce na zboczu, na które patrzy',()=>{
  setTerrain({height:(x,z)=>-.5*z}); // pod górę na północ
  const spot=lookSpot({x:0,y:90,z:0},0,-Math.PI/4);
  assert.ok(Math.abs(spot.z+60)<1e-6 && Math.abs(spot.x)<1e-6);
});

test('powódź zalewa doliny, a wzniesienia zostają suche',()=>{
  assert.equal(floodLevel(.7),.7); // płaska mapa: jak dawniej
  setTerrain(nmt);
  const deep=([x,z],depth)=>floodLevel(depth)-terrainAt(x,z);
  const truck=[TRUCK.x,TRUCK.z],start=[-185,-98],lake=[-1000,-3400],hill=[-2117,685.8];
  assert.ok(Math.abs(deep(truck,.7)-.7)<1e-9);
  assert.ok(deep(lake,.7)>deep(truck,.7)); // niżej jest głębiej
  assert.ok(deep(start,.7)<0 && deep(hill,.7)<0);
  assert.ok(deep(start,25)>0 && deep(hill,25)<0); // wielka woda dochodzi do startu, ale nie na wzgórze
});

// Odczyt mapy wysokości taki sam jak groundBelow w cityShader.js (karta graficzna uśrednia cztery najbliższe punkty).
function groundBelow(heights,corner,x,z){
  const u=(x-corner.x)/GROUND.step,v=(z-corner.z)/GROUND.step;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const at=(k,l)=>heights[(j+l)*GROUND.size+i+k];
  return (at(0,0)*(1-a)+at(1,0)*a)*(1-b)+(at(0,1)*(1-a)+at(1,1)*a)*b;
}

test('burzenie miasta zna ziemię pod domami na wzgórzu i w dolinie',()=>{
  setTerrain(nmt);
  const heights=new Float32Array(GROUND.size**2);
  for(const player of [{x:-185,z:-98},{x:-2117,z:685.8},{x:TRUCK.x,z:TRUCK.z}]){
    const corner=groundCorner(player);
    fillGround(heights,corner);
    // Domy widać z 600 m, a mapa odświeża się dopiero po przejściu GROUND.refresh metrów.
    const reach=600+GROUND.refresh,errors=[];
    for(let dx=-reach;dx<=reach;dx+=37)for(let dz=-reach;dz<=reach;dz+=37){
      const [x,z]=[player.x+dx,player.z+dz];
      errors.push(Math.abs(groundBelow(heights,corner,x,z)-terrainAt(x,z)));
    }
    errors.sort((a,b)=>a-b);
    assert.ok(errors.every(Number.isFinite),'mapa obejmuje całą okolicę');
    assert.ok(errors[Math.floor(errors.length*.99)]<.5,`99% punktów: ${errors[Math.floor(errors.length*.99)]}`);
  }
});

test('odświeżona mapa wysokości trafia w te same punkty terenu, więc ruiny nie drgają',()=>{
  setTerrain(nmt);
  const a=groundCorner({x:-2117,z:685.8}),b=groundCorner({x:-1916.3,z:688.1});
  assert.equal((b.x-a.x)%GROUND.step,0);
  assert.equal((b.z-a.z)%GROUND.step,0);
  const [first,second]=[a,b].map(corner=>fillGround(new Float32Array(GROUND.size**2),corner));
  for(let x=-2100;x<-1900;x+=7.3)assert.ok(Math.abs(groundBelow(first,a,x,690)-groundBelow(second,b,x,690))<1e-4);
});
