// Ogień, dym i kurz: obłoki, które rosną, unoszą się i znikają. Wspólne dla wybuchów, płonących aut i walących się domów.
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';

const KINDS = {
  fire: { count: 500, fall: -2.2, drag: 1.6 },
  smoke: { count: 900, fall: -0.9, drag: 0.9 },
};
const AWAY = -9999;

const vertex = `attribute vec4 puff; attribute vec3 tone; varying vec4 vPuff; varying vec3 vTone;
uniform float tall; varying float vFar;
void main(){
  vPuff=puff; vTone=tone;
  vec4 view=modelViewMatrix*vec4(position,1.);
  vFar=-view.z;
  gl_Position=projectionMatrix*view;
  gl_PointSize=puff.x>0.?min(900.,puff.x*tall*projectionMatrix[1][1]*.5/max(.2,-view.z)):0.;
}`;
// Kłębiasty obłok: kilka oktaw szumu wycina poszarpany brzeg, a każdy obłok jest inaczej obrócony (puff.z) i starszy (puff.w).
const fragment = `varying vec4 vPuff; varying vec3 vTone; varying float vFar; uniform float light,burning; uniform vec3 haze; uniform float hazeFar;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=gl_PointCoord-.5;
  float r=length(p)*2.;
  if(r>1.)discard;
  float c=cos(vPuff.z),s=sin(vPuff.z);
  vec2 q=mat2(c,-s,s,c)*p*4.+vPuff.z*7.;
  float n=soft(q)*.55+soft(q*2.3+vPuff.w)*.3+soft(q*5.1)*.15;
  float shape=smoothstep(1.,.15,r+(n-.5)*.9);
  float a=shape*vPuff.y;
  if(a<.004)discard;
  vec3 tone=vTone;
  float cover=a;
  if(burning>.5){ // środek jaśnieje, brzeg czerwienieje; ogień świeci, więc tylko trochę zasłania tło
    tone=mix(vec3(.85,.1,.01),vTone,smoothstep(.2,.7,n+vPuff.y*.3))*(1.+.45*shape*vPuff.y);
    cover=a*.72;
  }
  else {
    float shade=.62+.5*(n-.35)-p.y*.45; // z góry oświetlone, od spodu ciemne
    tone*=shade*light;
    tone=mix(tone,haze,clamp(vFar/hazeFar,0.,1.)*.85);
  }
  gl_FragColor=vec4(tone,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,cover);
}`;

function layer(scene, { count, fall, drag }, burning) {
  const [place, puff, tone] = [new Float32Array(count * 3).fill(AWAY), new Float32Array(count * 4), new Float32Array(count * 3)];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
  geometry.setAttribute('puff', new THREE.BufferAttribute(puff, 4));
  geometry.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
  const uniforms = { tall: { value: 900 }, light: { value: 1 }, burning: { value: burning ? 1 : 0 }, haze: { value: new THREE.Color() }, hazeFar: { value: 600 } };
  const material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const cloud = new THREE.Points(geometry, material);
  cloud.frustumCulled = false;
  cloud.visible = false;
  cloud.renderOrder = burning ? 6 : 5;
  scene.add(cloud);
  const size = new THREE.Vector2();
  cloud.onBeforeRender = (renderer, s, camera) => {
    const target = renderer.getRenderTarget();
    uniforms.tall.value = target ? target.height : renderer.getDrawingBufferSize(size).y;
    uniforms.light.value = Math.max(0.12, 1 - 0.82 * atmosphere.night.value - 0.3 * atmosphere.overcast.value);
    if (s.fog) {
      uniforms.haze.value.copy(s.fog.color);
      uniforms.hazeFar.value = s.fog.far;
    }
  };
  const all = Array.from({ length: count }, () => ({ left: 0 }));
  const color = new THREE.Color();
  let next = 0;
  let alive = 0;
  return {
    add({ x, y, z }, { vx = 0, vy = 0, vz = 0, size: from = 1, grow = 1, life = 1, alpha = 1, color: hex = 0xffffff, lift = 1 }) {
      const i = next;
      next = (next + 1) % count;
      all[i] = { left: life, life, vx, vy, vz, from, grow, alpha, lift };
      place.set([x, y, z], i * 3);
      puff.set([from, 0, Math.random() * 6.28, Math.random() * 9], i * 4);
      color.set(hex).toArray(tone, i * 3);
      geometry.attributes.tone.needsUpdate = true;
      alive = Math.max(alive, 1);
    },
    update(dt) {
      if (!alive) return;
      alive = 0;
      const slow = Math.exp(-drag * dt);
      for (let i = 0; i < count; i++) {
        const p = all[i];
        if (p.left <= 0) continue;
        p.left -= dt;
        if (p.left <= 0) {
          place[i * 3 + 1] = AWAY;
          puff[i * 4] = 0;
          continue;
        }
        alive++;
        const age = 1 - p.left / p.life;
        p.vx *= slow; p.vz *= slow;
        p.vy = p.vy * slow - fall * p.lift * dt;
        place[i * 3] += p.vx * dt;
        place[i * 3 + 1] += p.vy * dt;
        place[i * 3 + 2] += p.vz * dt;
        puff[i * 4] = p.from + p.grow * Math.sqrt(age) * p.from;
        puff[i * 4 + 1] = p.alpha * Math.min(1, age * 12) * (1 - age) ** 1.3;
        puff[i * 4 + 2] += dt * 0.25;
      }
      cloud.visible = alive > 0;
      geometry.attributes.position.needsUpdate = geometry.attributes.puff.needsUpdate = true;
    },
  };
}

const FLAMES = [0xffd98a, 0xffa030, 0xff7414];
const spread = (k) => (Math.random() - 0.5) * 2 * k;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createFireSmoke(scene) {
  const fire = layer(scene, KINDS.fire, true);
  const smoke = layer(scene, KINDS.smoke, false);
  const near = ({ x, y, z }, k) => ({ x: x + spread(k), y: y + spread(k * 0.6), z: z + spread(k) });
  return {
    // Kula ognia, która przechodzi w ciemny dym i pył z ziemi. size jak w blasts.boom (auto = 3).
    boom(spot, size) {
      const k = size / 3;
      for (let i = 0; i < 26; i++) fire.add(near(spot, 0.5 * k), { vx: spread(9 * k), vy: 2 + Math.random() * 8 * k, vz: spread(9 * k), size: (1.1 + Math.random() * 1.5) * k, grow: 1.8, life: 0.35 + Math.random() * 0.5, alpha: 0.95, color: pick(FLAMES) });
      for (let i = 0; i < 24; i++) smoke.add(near(spot, 0.9 * k), { vx: spread(5 * k), vy: 1.5 + Math.random() * 6 * k, vz: spread(5 * k), size: (1.3 + Math.random() * 1.6) * k, grow: 2.2, life: 2 + Math.random() * 2.6, alpha: 0.75, color: pick([0x14120f, 0x26221d, 0x3b352d]) });
      for (let i = 0; i < 16; i++) { // pierścień kurzu przy ziemi
        const turn = (i / 16) * Math.PI * 2;
        smoke.add(near(spot, 0.3 * k), { vx: Math.cos(turn) * 11 * k, vy: 0.4, vz: Math.sin(turn) * 11 * k, size: 0.9 * k, grow: 2.6, life: 1.1 + Math.random() * 0.6, alpha: 0.42, color: 0x9a8b74, lift: 0.2 });
      }
    },
    // Wołane co klatkę dla czegoś, co płonie. heat 0..1: ile płomieni, a ile samego dymu.
    burn(spot, heat, size, dt) {
      if (Math.random() < dt * 26 * heat) fire.add(near(spot, 0.55 * size), { vx: spread(0.4), vy: 0.8 + Math.random() * 1.2, vz: spread(0.4), size: (0.5 + Math.random() * 0.7) * size, grow: 0.5, life: 0.4 + Math.random() * 0.5, alpha: 0.85, color: pick(FLAMES) });
      if (Math.random() < dt * (5 + 9 * heat)) smoke.add(near({ ...spot, y: spot.y + 0.5 * size }, 0.4 * size), { vx: 0.5 + spread(0.4), vy: 1.4 + Math.random() * 0.9, vz: 0.25 + spread(0.4), size: (0.6 + Math.random() * 0.5) * size, grow: 3.4, life: 3 + Math.random() * 2.5, alpha: 0.3 + 0.35 * heat, color: heat > 0.3 ? 0x191714 : 0x6d6a66 });
    },
    // Kłąb kurzu z gruzu.
    dust(spot, size, { speed = 3, count = 1, color = 0xb4a894 } = {}) {
      for (let i = 0; i < count; i++) smoke.add(near(spot, size * 0.4), { vx: spread(speed), vy: Math.random() * speed * 0.5, vz: spread(speed), size: size * (0.7 + Math.random() * 0.6), grow: 1.7, life: 2.5 + Math.random() * 3, alpha: 0.55, color, lift: 0.25 });
    },
    update(dt) {
      fire.update(dt);
      smoke.update(dt);
    },
  };
}
