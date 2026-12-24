// Auta na ulicach i parkingach Rybnika z pliku assets/cars/rybnik.glb (Blender, tools/buildCars.py).
// Przód w kierunku -Z, w metrach. Kolor jest w wierzchołkach, a UV.x rozróżnia lakier, szkło, chrom i lampy.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { districtProfile, streetCarModels } from './districtGraphics.js';
import { reflections } from './districtLandscape.js';
import { atmosphere } from './atmosphere.js';
import { headlight } from './nightLights.js';

// Rodzaj auta z ruchu ulicznego → nadwozie z pliku.
const BODIES={sedan:'sedan','hatchback-sports':'hatchback',suv:'suv','suv-luxury':'suv','sedan-sports':'sport',van:'van',truck:'kombi',taxi:'taxi',police:'police',bus:'bus',fire:'fire',ambulance:'ambulance'};
const PAINTS={taxi:0xe9a921,police:0xb9bec4,bus:0xeef0ee,fire:0xb01016,ambulance:0xe8c60c};
const palette=[0xe8e6e2,0x354858,0x24272b,0x989d9e,0xaaa79c,0x792522,0x183452,0x5c655c];
const finishes={};
export const part=name=>streetCarModels()?.getObjectByName(name);
// Odległość, od której wystarcza uproszczona bryła z wtopionymi kołami.
const nearCar=()=>districtProfile().detail/3;

// Wspólne wykończenie aut, autobusów i pociągów. parked = auto bez kierowcy, w nocy ma zgaszone światła.
export function material(parked=false){
  if(finishes[parked]) return finishes[parked];
  const finish=finishes[parked]=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  finish.onBeforeCompile=shader=>{
    const reflectCity=reflections(shader);
    shader.uniforms.beams=parked?{value:0}:atmosphere.lamps;
    shader.vertexShader='varying float panel; varying vec3 enamel,carPos;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      carPos=position;
      vColor=color;
      panel=uv.x;
      #ifdef USE_INSTANCING_COLOR
        enamel=instanceColor;
      #else
        enamel=color.rgb;
      #endif
    `);
    shader.fragmentShader='uniform float beams; varying float panel; varying vec3 enamel,carPos;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        bool body=abs(panel-1.)<.1,lit=panel>4.5,glass=abs(panel-2.)<.1 || lit; // lit = okno, za którym w nocy świeci światło
        if(body) diffuseColor.rgb=enamel;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=body?.31:glass?.16:panel>2.5?.24:.76;`)
      .replace('#include <opaque_fragment>',`
        if(glass || body || panel>2.5){
          vec3 incident=normalize(-vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(incident,normal),viewMatrix);
          float rim=pow(1.-clamp(-dot(incident,normal),0.,1.),4.);
          float horizon=.078+.055*sin(21.*ray.x+7.*ray.z)+.043*sin(35.*ray.z);
          float sky=smoothstep(horizon-.013,horizon+.013,ray.y);
          vec3 reflected=mix(vec3(.048,.057,.044),mix(vec3(.78,.86,.97),vec3(.16,.33,.58),clamp(ray.y,0.,1.)),sky);
          float sunlit=clamp(dot(ambientLightColor,vec3(2.4)),.04,1.);
          ${reflectCity?`if(glass || body) {
            vec3 worldPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
            vec3 bend=vec3(carPos.x*.09,(carPos.y-1.18)*.29,carPos.z*.065);
            vec3 localSky=behindGlass(worldPos,normalize(ray+bend));
            reflected=mix(reflected,localSky,glass?.89:.73);
          }`:''}
          outgoingLight+=reflected*sunlit*(glass?.23+.36*rim:body?.081+.29*rim:.12);
          if(lit) outgoingLight+=vec3(1.,.83,.56)*beams*.3;
          else if(panel>3.5) outgoingLight+=diffuseColor.rgb*(.61*(1.-beams*.4)+beams*2.4);
        }
        #include <opaque_fragment>
      `);
  };
  return finish;
}

// Gdzie stoją koła: strona zewnętrzna felgi jest w modelu od +X, więc lewe koła są obrócone.
function wheelSpots({track,axles,radius}){
  return axles.flatMap(y=>[-1,1].map(side=>({at:[side*track,radius,-y],turn:side<0?Math.PI:0})));
}

function shaded(mesh){
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

function painted(geometry,color){
  const body=shaded(new THREE.InstancedMesh(geometry,material(),1));
  body.setColorAt(0,new THREE.Color(color));
  return body;
}

// Jedno auto w ruchu albo null, gdy modeli nie ma (niska grafika, brak pliku).
export function streetCar(type,index=0){
  const model=part(BODIES[type]);
  if(!model) return null;
  const color=PAINTS[type]??palette[index%palette.length];
  const group=new THREE.Group(),near=new THREE.Group(),lod=new THREE.LOD();
  near.add(painted(model.geometry,color));
  for(const {at,turn} of wheelSpots(model.userData)){
    const tire=shaded(new THREE.Mesh(part(model.userData.wheel).geometry,material()));
    tire.name='wheel';
    tire.position.set(...at);
    tire.rotation.y=turn;
    near.add(tire);
  }
  lod.addLevel(near,0);
  lod.addLevel(painted(part(model.name+'-far').geometry,color),nearCar());
  group.add(lod,headlight(5.4,15,model.userData.length/2-.1));
  group.userData={height:model.userData.height,radius:model.userData.radius,lamps:model.userData.lamps};
  return group;
}

// Kilka sąsiednich aut z parkingu: z bliska wspólne siatki na typ, z daleka jedna sklejona bryła.
function parkedChunk(cars){
  const u=cars.reduce((sum,car)=>sum+car.u,0)/cars.length,v=cars.reduce((sum,car)=>sum+car.v,0)/cars.length;
  const lod=new THREE.LOD(),near=new THREE.Group(),rough=[];
  const copies=new Map();
  const add=(geometry,matrix,color)=>{
    if(!copies.has(geometry)) copies.set(geometry,[]);
    copies.get(geometry).push({matrix,color});
  };
  for(const car of cars){
    const model=part(BODIES[car.type]),{length,wheel}=model.userData;
    const color=new THREE.Color(palette[car.paint%palette.length]);
    const at=new THREE.Matrix4().makeRotationY(car.flipped?Math.PI:0).setPosition(car.u-u,.028,car.v-v);
    at.scale(new THREE.Vector3().setScalar(car.len/length));
    add(model.geometry,at,color);
    for(const {at:spot,turn} of wheelSpots(model.userData))
      add(part(wheel).geometry,new THREE.Matrix4().makeRotationY(turn).setPosition(...spot).premultiply(at));
    const shape=part(model.name+'-far').geometry.clone().applyMatrix4(at),paint=shape.attributes.uv,tone=shape.attributes.color;
    for(let i=0;i<paint.count;i++) if(Math.round(paint.getX(i))===1) tone.setXYZ(i,color.r,color.g,color.b);
    rough.push(shape);
  }
  for(const [geometry,list] of copies){
    const mesh=shaded(new THREE.InstancedMesh(geometry,material(true),list.length));
    list.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix);
      if(color) mesh.setColorAt(i,color);
    });
    near.add(mesh);
  }
  lod.addLevel(near,0);
  lod.addLevel(shaded(new THREE.Mesh(mergeGeometries(rough),material(true))),nearCar()*.6);
  lod.position.set(u,0,v);
  return lod;
}

const CHUNK=11; // metry wzdłuż rzędu, około czterech miejsc
// Wszystkie auta parkingu. false = nie ma modeli i rysuje je zapasowy kod.
export function streetParking(group,cars){
  if(!part('sedan')) return false;
  const chunks=new Map();
  cars.forEach((car,i)=>{
    const key=`${car.v}:${Math.floor(car.u/CHUNK)}`;
    if(!chunks.has(key)) chunks.set(key,[]);
    chunks.get(key).push({...car,paint:i*3+car.type.length});
  });
  for(const list of chunks.values()) group.add(parkedChunk(list));
  return true;
}
