// Witryny sklepów na parterach w centrum: ramy, drzwi, szyld i markiza to prawdziwe bryły, a wnętrze za szybą liczy karta graficzna.
// Podział na lokale: shopPlan.js, obrazki towaru i szyldów: shopWindows.js.
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { createBatch } from './batch.js';
import { windowShader } from './districtLandscape.js';
import { glowAtNight, lampLight } from './nightLights.js';
import { GOODS, SHOPS } from './shopPlan.js';
import { GRID, SIGN, backMap, goodsMap, signMap } from './shopWindows.js';
import { terrainAt } from './terrain.js';

const SILL = 0.44; // cokół pod szybą
const DOOR = { wide: 1.06, high: 2.16 };
const GLASS = 0.045; // tyle szyba jest przed ścianą
const STONE = 0xa8a49b;

// Promień wzroku biegnie za szybę: trafia w podest z towarem, w ściany albo w regały w głębi.
const INSIDE = `
vec4 shopCell(sampler2D sheet,float kind,vec2 at,vec2 dx,vec2 dy){
  vec2 cell=vec2(mod(kind,${GRID[0]}.),floor(kind/${GRID[0]}.+.001));
  vec2 inside=clamp(at,.004,.996);
  return textureGrad(sheet,vec2((cell.x+inside.x)/${GRID[0]}.,1.-(cell.y+1.-inside.y)/${GRID[1]}.),dx,dy);
}
vec3 shopInside(vec2 at,vec3 d,vec4 shop,float lamp){
  float wide=shop.y,door=shop.z,tone=fract(shop.w*.37);
  const float high=2.85,deep=4.4;
  vec3 far=vec3(d.x>0.?wide-at.x:at.x,d.y>0.?high-at.y:at.y,deep)/max(abs(d),vec3(1e-4));
  float hit=min(far.x,min(far.y,far.z));
  vec3 p=vec3(at,0.)+d*hit;
  vec3 paint=mix(vec3(.62,.55,.44),vec3(.50,.55,.54),tone);
  // Rozmiar piksela na obrazku, żeby daleki towar nie migotał.
  vec2 grain=vec2(length(fwidth(vShopAt)))*vec2(1./${GRID[0] * 4}.,1./${GRID[1] * 2}.);
  vec2 dx=vec2(grain.x,0.),dy=vec2(0.,grain.y);
  vec3 color=paint;
  if(hit==far.z) color=shopCell(shopBack,shop.x,vec2(fract((p.x+shop.w)/4.),p.y/high),dx,dy).rgb;
  else if(hit==far.y) color=d.y>0.?vec3(.62)+2.2*step(.82,fract(p.x*.55+.2))*step(.35,fract(p.z*.8)):mix(vec3(.30,.23,.16),vec3(.40,.31,.22),step(.5,fract(p.x*2.6)));
  float z=p.z;
  bool open=abs(p.x-door)<.6;
  float t=(at.y-.46)/max(-d.y,1e-4); // blat podestu
  if(d.y<0. && t>0. && t*d.z<.95 && t<hit && abs(at.x+d.x*t-door)>.6){color=vec3(.55,.47,.36);z=t*d.z;hit=t;}
  float light=.24*exp(-z*.45)+lamp*(.30+.42*exp(-abs(z-1.4)*.5));
  color*=light;
  float s=.5/d.z;
  vec2 q=at+d.xy*s;
  if(s<=hit+.02 && q.x>.12 && q.x<wide-.12 && abs(q.x-door)>.66 && q.y>.44 && q.y<2.44){
    vec4 goods=shopCell(shopGoods,shop.x,vec2(fract((q.x+shop.w*1.7)/4.),(q.y-.44)/2.),dx,dy);
    color=mix(color,goods.rgb*(.34+lamp*.72),smoothstep(.25,.6,goods.a));
  }
  return color;
}`;

let looks = null;
function materials() {
  if (looks) return looks;
  const [goods, back] = [goodsMap(), backMap()];
  const glass = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.2 });
  glass.onBeforeCompile = (shader) => {
    lampLight(shader);
    Object.assign(shader.uniforms, { shopGoods: { value: goods }, shopBack: { value: back }, shopDay: atmosphere.glow, shopNight: atmosphere.lit });
    shader.vertexShader = `attribute vec2 shopAt; attribute vec4 shop; varying vec2 vShopAt; varying vec4 vShop; varying vec3 shopPoint,shopNormal;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vShopAt=shopAt; vShop=shop; shopPoint=(modelMatrix*vec4(position,1.)).xyz; shopNormal=normalize(mat3(modelMatrix)*normal);`)}`;
    shader.fragmentShader = `uniform sampler2D shopGoods,shopBack; uniform vec3 shopDay; uniform float shopNight; varying vec2 vShopAt; varying vec4 vShop; varying vec3 shopPoint,shopNormal;\n${INSIDE}\n${shader.fragmentShader
      .replace('#include <opaque_fragment>', `
      {
        vec3 to=normalize(shopPoint-cameraPosition);
        vec3 d=vec3(dot(to,vec3(shopNormal.z,0.,-shopNormal.x)),to.y,max(.06,-dot(to,shopNormal)));
        float open=1.-.75*shopNight*step(.8,fract(vShop.w*.618)); // w nocy co piąty sklep ma zgaszone światło
        outgoingLight=shopInside(vShopAt,d,vShop,open)*mix(vec3(1.),shopDay,.35)*vec3(1.06,1.,.90);
        diffuseColor.a=.42;
      }
      #include <opaque_fragment>`)}`;
    windowShader(shader);
  };
  const frame = new THREE.MeshStandardMaterial({ roughness: 0.62 });
  const sign = glowAtNight(new THREE.MeshStandardMaterial({ map: signMap(), roughness: 0.6 }), 'diffuseColor.rgb*.85');
  return looks = { glass, frame, sign };
}

// Szyby mają własne dane (gdzie jest punkt w lokalu i jaki to sklep), więc nie mieszczą się w zwykłym createBatch.
function createPanes() {
  const data = { position: [3, []], normal: [3, []], shopAt: [2, []], shop: [4, []] };
  return {
    data,
    addTo(scene, material) {
      if (!data.position[1].length) return;
      const geometry = new THREE.BufferGeometry();
      for (const [name, [size, list]] of Object.entries(data)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      scene.add(new THREE.Mesh(geometry, material));
    },
  };
}

// Układ lokalu: x w prawo dla patrzącego z ulicy (0 = lewy brzeg), y w górę od progu, z w stronę ulicy.
function frameOf([a, c], to, base) {
  const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const [dx, dz] = [(c[0] - a[0]) / length, (c[1] - a[1]) / length];
  const place = (x, y, z) => [a[0] + dx * (to - x) + dz * z, base + y, a[1] + dz * (to - x) - dx * z];
  const turn = (x, y, z) => [-dx * x + dz * z, y, -dz * x - dx * z];
  return { place, turn };
}

export function createShops() {
  const [solid, signs, panes] = [createBatch(), createBatch(), createPanes()];
  let at = null;

  function quad(batch, points, normal, color, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const n = at.turn(...normal);
    for (const k of [0, 1, 2, 0, 2, 3]) batch.point(...at.place(...points[k]), n, ...uv[k], color);
  }
  // Prostopadłościan bez tyłu, bo tył przylega do ściany.
  function block([x0, x1], [y0, y1], [z0, z1], color) {
    quad(solid, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], color);
    quad(solid, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], color);
    quad(solid, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], color);
    quad(solid, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], color);
    quad(solid, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], color);
  }

  function awning(wide, y, color) {
    const [out, drop, n] = [1.25, 0.5, Math.max(5, Math.round(wide / 0.36))];
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [0.14 + (i * (wide - 0.28)) / n, 0.14 + ((i + 1) * (wide - 0.28)) / n];
      const tone = i % 2 ? 0xf1ece0 : color;
      const roof = [[x0, y - drop, out], [x1, y - drop, out], [x1, y, 0.13], [x0, y, 0.13]];
      const edge = [[x0, y - drop - 0.2, out], [x1, y - drop - 0.2, out], [x1, y - drop, out], [x0, y - drop, out]];
      for (const [cloth, [nx, ny, nz]] of [[roof, [0, 0.91, 0.41]], [edge, [0, 0, 1]]]) { // płótno widać z obu stron
        quad(solid, cloth, [nx, ny, nz], tone);
        quad(solid, [...cloth].reverse(), [nx, -ny, -nz], tone);
      }
    }
  }

  function signboard(spec, wide, y) {
    const index = SHOPS.findIndex((s) => s.name === spec.name);
    const [w, h] = SIGN.size;
    const [u, v] = [((index % 2) * SIGN.wide + 2) / w, 1 - ((Math.floor(index / 2) + 1) * SIGN.high - 1) / h];
    const [du, dv] = [(SIGN.wide - 4) / w, (SIGN.high - 2) / h];
    const half = Math.min(wide - 0.5, 3.7) / 2;
    quad(signs, [[wide / 2 - half, y - half / 8, 0.142], [wide / 2 + half, y - half / 8, 0.142], [wide / 2 + half, y + half / 8, 0.142], [wide / 2 - half, y + half / 8, 0.142]], [0, 0, 1], 0xffffff,
      [[u, v], [u + du, v], [u + du, v + dv], [u, v + dv]]);
    if (spec.number % 2) return;
    // Ikona na wysięgniku, widoczna dla idących chodnikiem.
    const i = GOODS.indexOf(spec.goods);
    const [iu, iv, size] = [((i % 8) * SIGN.icon + 2) / w, 1 - (960 + (Math.floor(i / 8) + 1) * SIGN.icon - 2) / h, 0.52];
    const [x, z, low] = [0.2, 0.22, y - 0.5];
    block([x - 0.02, x + 0.02], [y + 0.02, y + 0.06], [0.1, z + size], 0x2a2c2e);
    const icon = [[iu, iv], [iu + (SIGN.icon - 4) / w, iv], [iu + (SIGN.icon - 4) / w, iv + (SIGN.icon - 4) / h], [iu, iv + (SIGN.icon - 4) / h]];
    quad(signs, [[x - 0.025, low, z], [x - 0.025, low, z + size], [x - 0.025, low + size, z + size], [x - 0.025, low + size, z]], [-1, 0, 0], 0xffffff, icon);
    quad(signs, [[x + 0.025, low, z + size], [x + 0.025, low, z], [x + 0.025, low + size, z], [x + 0.025, low + size, z + size]], [1, 0, 0], 0xffffff, icon);
    block([x - 0.024, x + 0.024], [low, low + size], [z, z + size], 0xd8d2c2);
  }

  function unit(spec, high, base) {
    const wide = spec.to - spec.from;
    const door = Math.max(0.75, Math.min(wide - 0.75, spec.door * wide));
    const [left, right] = [door - DOOR.wide / 2, door + DOOR.wide / 2];
    const top = Math.min(high - 0.62, 2.62); // nad szybą jest pas z szyldem
    const { frame, color } = spec;
    // Szyba na cały lokal.
    const corners = [[0.1, 0.02], [wide - 0.1, 0.02], [wide - 0.1, top], [0.1, top]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      panes.data.position[1].push(...at.place(...corners[k], GLASS));
      panes.data.normal[1].push(...at.turn(0, 0, 1));
      panes.data.shopAt[1].push(...corners[k]);
      panes.data.shop[1].push(GOODS.indexOf(spec.goods), wide, door, spec.number);
    }
    for (const [x0, x1] of [[0, 0.2], [wide - 0.2, wide]]) block([x0, x1], [0, top], [0, 0.12], frame);
    block([0, wide], [top, high - 0.05], [0, 0.13], color);
    block([-0.03, wide + 0.03], [high - 0.09, high], [0, 0.21], frame);
    block([0, wide], [top - 0.05, top + 0.03], [0, 0.17], frame);
    for (const [x0, x1] of [[0.2, left], [right, wide - 0.2]]) {
      if (x1 - x0 < 0.06) continue;
      block([x0, x1], [0, SILL], [0, 0.1], frame);
      block([x0, x1], [SILL, SILL + 0.045], [0, 0.17], STONE);
      const parts = Math.max(1, Math.round((x1 - x0) / 1.35));
      for (let i = 1; i < parts; i++) block([x0 + ((x1 - x0) * i) / parts - 0.03, x0 + ((x1 - x0) * i) / parts + 0.03], [SILL, top], [0.03, 0.1], frame);
      block([x0, x1], [2.13, 2.19], [0.03, 0.09], frame);
    }
    // Drzwi: ościeżnica, listwa na dole, klamka i nadświetle.
    for (const x of [left, right]) block([x - 0.045, x + 0.045], [0, top], [0.02, 0.12], frame);
    block([left, right], [DOOR.high - 0.04, DOOR.high + 0.05], [0.02, 0.11], frame);
    block([left, right], [0.02, 0.24], [0.02, 0.08], frame);
    block([right - 0.17, right - 0.13], [0.85, 1.35], [0.07, 0.13], 0xc9ccce);
    // Schodki, gdy chodnik jest niżej niż próg.
    const [x, , z] = at.place(door, 0, 0.7);
    const low = Math.min(0.7, base - terrainAt(x, z));
    block([left - 0.15, right + 0.15], [Math.min(-0.02, -low), 0.03], [0, 0.42], STONE);
    if (low > 0.2) block([left - 0.15, right + 0.15], [-low, -low / 2], [0.42, 0.78], STONE);
    signboard(spec, wide, (top + high) / 2 - 0.02);
    if (spec.awning) awning(wide, top - 0.02, color);
  }

  return {
    // edge = [a, c] jak w marokoFacades.js, list = lokale ze splitShops, high = wysokość parteru, base = poziom progu.
    add(edge, list, high, base) {
      for (const spec of list) {
        at = frameOf(edge, spec.to, base);
        unit(spec, Math.min(high, 3.4), base);
      }
    },
    finish(scene) {
      const group = new THREE.Group();
      const { glass, frame, sign } = materials();
      solid.addTo(group, frame, { shadow: true });
      signs.addTo(group, sign);
      panes.addTo(group, glass);
      for (const mesh of [...group.children]) {
        mesh.userData.facade = true; // po bombie wali się razem z domem (cityShader.js)
        scene.add(mesh);
      }
    },
  };
}
