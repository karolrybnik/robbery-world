// Straż i karetka na ekranie: wozy z niebieskimi światłami, załoga, strumień wody, wąż i nosze (modele: tools/buildRescue.py).
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { relative } from './cyclists.js';
import { makeCanvas } from './builders.js';
import { headlightsOn } from './nightLights.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { groundAt } from './pumptrack.js';
import { material, part, streetCar } from './streetCars.js';
import { rescuer } from './streetPeople.js';
import { roadSlope } from './terrain.js';

const CREWS = { fire: ['strazak', 'strazak'], ambulance: ['ratownik', 'ratowniczka'] };
const HANDS = 0.76; // na takiej wysokości ratownicy niosą nosze
const NOZZLE = [0.03, 1.16, -0.42]; // gdzie strażak trzyma prądownicę

let halo = null;
function haloMaterial() {
  if (halo) return halo;
  const tile = makeCanvas(64, 64);
  const c = tile.getContext('2d');
  const light = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgba(190,215,255,1)');
  light.addColorStop(0.2, 'rgba(60,110,255,.6)');
  light.addColorStop(1, 'rgba(20,50,255,0)');
  c.fillStyle = light;
  c.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  return halo = new THREE.SpriteMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
}

// Niebieskie światła: dwa szybkie błyski raz z jednej, raz z drugiej strony.
function blueLights(group, lamps) {
  const box = new THREE.BoxGeometry(0.42, 0.14, 0.2);
  const sides = [1, -1].map(() => new THREE.MeshStandardMaterial({ color: 0x1540c8, emissive: 0x2a62ff, roughness: 0.3 }));
  const lights = [];
  for (let i = 0; i < lamps.length; i += 3) {
    const [x, y, z] = [lamps[i], lamps[i + 2], -lamps[i + 1]];
    const side = x > 0 ? 0 : 1;
    const lamp = new THREE.Mesh(box, sides[side]);
    lamp.position.set(x, y + 0.04, z);
    lamp.scale.x = z < 0 ? 1 : 0.5; // z tyłu są mniejsze
    const glow = new THREE.Sprite(haloMaterial());
    glow.position.set(x, y + 0.1, z);
    group.add(lamp, glow);
    lights.push({ glow, side });
  }
  return (time, on) => {
    const beat = (time * 2.1) % 1;
    const lit = [0, 1].map((side) => on && (beat + side * 0.5) % 1 < 0.5 && ((beat + side * 0.5) % 0.2) < 0.11);
    sides.forEach((m, side) => { m.emissiveIntensity = lit[side] ? 3 : 0; });
    for (const { glow, side } of lights) {
      glow.visible = lit[side];
      glow.scale.setScalar(1.3 + 1.7 * atmosphere.night.value);
    }
  };
}

// Strumień wody: krople lecą łukiem z prądownicy do celu. Wszystko liczy karta graficzna.
function createJet(scene) {
  const count = 520;
  const seeds = new Float32Array(count * 3).map(() => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = { from: { value: new THREE.Vector3() }, to: { value: new THREE.Vector3() }, time: { value: 0 }, reach: { value: 0 }, tall: { value: 900 }, light: { value: 1 } };
  const drops = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform vec3 from,to; uniform float time,reach,tall; varying float vFade;
      void main(){
        float t=fract(position.x+time*1.9);
        vec3 spread=vec3(sin(position.y*6.283),cos(position.y*6.283),sin(position.z*6.283+1.))*sqrt(position.z);
        vec3 p=mix(from,to,t)+spread*(.012+.30*t*t);
        p.y+=t*(1.-t)*1.9;
        vec4 view=viewMatrix*vec4(p,1.);
        vFade=t<reach?mix(.55,.2,t):0.;
        gl_Position=projectionMatrix*view;
        gl_PointSize=vFade>0.?mix(.045,.22,t)*tall*projectionMatrix[1][1]*.5/max(.3,-view.z):0.;
      }`,
    fragmentShader: `uniform float light; varying float vFade;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        if(r>1.) discard;
        gl_FragColor=vec4(vec3(.86,.93,1.)*light,vFade*(1.-r*r));
        #include <colorspace_fragment>
      }`,
  }));
  drops.frustumCulled = false;
  drops.visible = false;
  drops.renderOrder = 7;
  const size = new THREE.Vector2();
  drops.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget();
    uniforms.tall.value = target ? target.height : renderer.getDrawingBufferSize(size).y;
    uniforms.light.value = Math.max(0.2, 1 - 0.75 * atmosphere.night.value);
  };
  scene.add(drops);
  return {
    from: uniforms.from.value, to: uniforms.to.value,
    step(on, dt) {
      uniforms.time.value += dt;
      uniforms.reach.value = on ? Math.min(1, uniforms.reach.value + dt * 1.8) : 0;
      drops.visible = on;
    },
  };
}

// Wąż: z boku wozu na ziemię, łagodnym łukiem do strażaka i w górę do rąk.
function createHose(scene) {
  const hose = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xb9b19c, roughness: 0.9 }));
  hose.visible = false;
  hose.frustumCulled = false;
  hose.castShadow = true;
  scene.add(hose);
  let last = '';
  return (start, end, hand, bend) => {
    hose.visible = Boolean(start);
    if (!start) return;
    const key = [start.x, start.z, end.x, end.z].map((v) => v.toFixed(1)).join();
    if (key === last) return; // rysujemy od nowa tylko wtedy, gdy strażak idzie
    last = key;
    const [dx, dz] = [end.x - start.x, end.z - start.z];
    const low = (k, side) => {
      const [x, z] = [start.x + dx * k - dz * side * bend, start.z + dz * k + dx * side * bend];
      return new THREE.Vector3(x, groundAt(x, z) + 0.045, z);
    };
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(start.x, groundAt(start.x, start.z) + 0.95, start.z), low(0.05, 0.02), low(0.35, 0.16), low(0.65, -0.06), low(0.93, 0.02), hand], false, 'catmullrom', 0.4);
    hose.geometry.dispose();
    hose.geometry = new THREE.TubeGeometry(curve, 30, 0.034, 5);
  };
}

const piece = (name) => {
  const mesh = new THREE.Mesh(part(name).geometry, material());
  mesh.castShadow = true;
  return mesh;
};

// Jeden wóz z załogą. null = nie ma modeli (prostsza grafika).
export function createRescueUnit(scene, type) {
  const crew = CREWS[type].map((name) => part('helmet') && rescuer(name, type === 'fire' ? piece('helmet') : null)).filter(Boolean)
    .map((person) => createNpcModel(scene, 'calm', Math.random, false, person));
  const group = crew.length === 2 && streetCar(type);
  if (!group) return null;
  scene.add(group);
  const flash = blueLights(group, group.userData.lamps);
  const wheels = group.getObjectsByProperty('name', 'wheel');
  const beam = group.getObjectByName('reflektor');
  const stretcher = type === 'ambulance' ? piece('stretcher') : null;
  if (stretcher) scene.add(stretcher);
  const jets = type === 'fire' ? crew.map(() => ({ jet: createJet(scene), hose: createHose(scene) })) : [];
  for (const { group: person } of jets.length ? crew : []) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.5, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c1b1b, roughness: 0.5 }));
    pipe.position.set(...NOZZLE);
    pipe.name = 'pradownica';
    person.add(pipe);
  }

  function hide() {
    group.visible = false;
    for (const person of crew) person.group.visible = false;
    if (stretcher) stretcher.visible = false;
    for (const { jet, hose } of jets) {
      jet.step(false, 0);
      hose(null);
    }
  }
  hide();

  return {
    hide,
    // aim = [cel wody każdego strażaka] albo null, gdy nie leją.
    draw(unit, time, dt, aim) {
      const slope = roadSlope(unit);
      const moving = unit.phase === 'drive' || unit.phase === 'leave';
      group.visible = true;
      group.position.set(unit.x, groundAt(unit.x, unit.z), unit.z);
      group.rotation.set(slope.pitch, unit.heading, slope.roll, 'YXZ');
      for (const wheel of wheels) wheel.rotation.x -= (unit.speed * dt) / group.userData.radius;
      if (beam) beam.visible = headlightsOn();
      flash(time, unit.siren || !moving);
      crew.forEach((model, i) => {
        const member = unit.crew[i];
        model.group.visible = Boolean(member);
        const tools = jets[i];
        if (!member) {
          tools?.jet.step(false, dt);
          return void tools?.hose(null);
        }
        updateNpcModel(model, { ...member, mode: 'walk', hurt: 0, cooldown: 0 }, dt);
        const { along, side: across } = relative(unit, member);
        const inside = Math.abs(along) < unit.body.halfLength && Math.abs(across) < unit.body.halfWidth; // w wozie podłoga jest wyżej
        model.group.position.y += groundAt(member.x, member.z) + (inside ? 0.5 : 0);
        if (model.phone) model.phone.visible = false;
        if (!tools) return;
        const out = unit.phase !== 'back';
        model.group.getObjectByName('pradownica').visible = out;
        model.group.updateMatrixWorld();
        const hand = tools.jet.from.set(NOZZLE[0], NOZZLE[1] + 0.02, NOZZLE[2] - 0.25).applyMatrix4(model.group.matrixWorld);
        if (aim) tools.jet.to.copy(aim[i]);
        tools.jet.step(Boolean(aim), dt);
        const [sin, cos] = [Math.sin(unit.heading), Math.cos(unit.heading)];
        const side = member.side * (unit.body.halfWidth - 0.05);
        tools.hose(out ? { x: unit.x + cos * side - sin * 0.1, z: unit.z - sin * side - cos * 0.1 } : null, member, hand.clone().setY(hand.y - 0.05), member.side * 0.7);
      });
      if (!stretcher) return;
      stretcher.visible = Boolean(unit.stretcher);
      if (!unit.stretcher) return;
      const { x, z, heading } = unit.stretcher;
      stretcher.position.set(x, groundAt(x, z) + HANDS, z);
      stretcher.rotation.y = heading;
    },
  };
}
