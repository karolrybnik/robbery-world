// Dom trafiony z bazooki w grze: dziura, zawalenie się, kurz, gruz i kto pod nim był. Liczby: fellPlan.js, kawałki: fellCut.js.
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { makeBendable } from './cityShader.js';
import { createDebris } from './debris.js';
import { districtPilot, shopWalls } from './districtGraphics.js';
import { facadePlan, guessModel, pilotModel } from './districtPilot.js';
import { FALL, copyHouse, eraseHouse, geometryOf, houseBody } from './fellCut.js';
import { FELL, canFell, fallTime, hitsFor, pileHeight, reachOf, rayHouse, ringMiddle, ringsNear, toRing } from './fellPlan.js';
import { SCARS, fellMaterial, fellUniforms } from './fellShader.js';
import { towerBody, towerPlan } from './fellTower.js';
import { toPoints } from './marokoMap.js';
import { plantOf } from './powerPlant.js';
import { groundAt } from './pumptrack.js';
import { cityTile } from './rybnikModel.js';
import { groundLevel } from './shopPlan.js';
import { punch } from './soup.js';
import { distanceVolume } from './sounds.js';
import { terrainAt } from './terrain.js';
import { texturedMaterial } from './textures.js';
import { TOWER, rayTower } from './towerPlan.js';

const SMOKE = 40; // tyle sekund dymi gruzowisko
const SEE = 700;
const cloudOf = ({ tower, h }) => (tower ? 15 : Math.min(7.5, 2.4 + h * 0.15)); // jak duże są kłęby kurzu
const loudOf = ({ tower }) => (tower ? 3 : 1); // tyle razy dalej słychać i czuć, jak pada komin albo chłodnia
const BUDGET = 5; // tyle milisekund na klatkę wolno składać dom
const DUST = [0xb8ae9e, 0xa79c8b, 0xc4bbab];

// Prawdziwa wysokość ze zmierzonego modelu (na mapie wieżowce bywają zapisane jako niskie domki) i poziom, na którym dom stoi.
function sizeOf(b) {
  const pilot = districtPilot();
  const model = !b.felled && pilot && (pilotModel(pilot, b, cityTile(b)?.extra) ?? guessModel(b));
  return { base: groundLevel(toPoints(b.p), shopWalls(b), terrainAt), h: model ? facadePlan(b, model).h : b.h };
}

let concrete = null;
function concreteMaterial() {
  if (concrete) return concrete;
  concrete = texturedMaterial('concrete', 1, 1);
  Object.assign(concrete, { vertexColors: true, roughness: 0.95 });
  makeBendable(new THREE.Mesh(new THREE.BufferGeometry(), concrete)); // gruz też leży płasko po bombie
  return concrete;
}
const plainShadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

// feel = { shake, sound, hurt(obrażenia, napis), knockAround } z powersFlow.js.
export function createFelling({ scene, blasts, audio, game, feel }) {
  const bodies = new Map(); // budynek → { ring, base, h, hits, parts, group, uniforms, age, ... }
  const stones = createDebris(scene, { count: 220, material: new THREE.MeshStandardMaterial({ roughness: 0.95 }), groundAt });
  let warmed = null; // materiały przygotowane wcześniej, żeby pierwszy strzał nie zaciął gry
  let job = null; // dom, który właśnie składamy: { b, steps, done, body }

  function makeMesh(part, uniforms, sphere) {
    const source = part.mesh?.material ?? concreteMaterial();
    const mesh = new THREE.Mesh(geometryOf(part.soup), fellMaterial([source].flat()[0], uniforms, 'color' in part.soup.sizes));
    mesh.customDepthMaterial = fellMaterial(part.mesh?.customDepthMaterial ?? plainShadow, uniforms);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.geometry.boundingSphere = sphere; // kawałki uciekają ze swoich miejsc, więc z zapasem
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
  function draw(body) {
    for (const part of body.parts) {
      if (part.made && !part.changed) continue;
      const mesh = makeMesh(part, body.uniforms, body.sphere);
      if (part.made) {
        mesh.material = part.made.material;
        mesh.customDepthMaterial = part.made.customDepthMaterial;
        part.made.geometry.dispose();
        body.group.remove(part.made);
      }
      part.made = mesh;
      part.changed = false;
      body.group.add(mesh);
    }
  }

  // Składa dom z kawałków: po trochu co klatkę, kiedy rakieta jeszcze leci. Dom z osobnym modelem nie ma czego oddać.
  function* build(b, point, dir) {
    const parts = [];
    const rest = { b, hits: 0, falling: false, landed: false, uniforms: fellUniforms(), group: new THREE.Group(), parts };
    const tower = plantOf(b);
    if (tower) { // komin albo chłodnia elektrowni
      const plan = towerPlan(b, tower, point, dir, game);
      for (const part of towerBody(plan)) {
        parts.push(part);
        yield;
      }
      if (plan.way) rest.uniforms.fellTip.value.set(plan.way.x, plan.way.z, plan.time, 0);
      return { ...plan, ...rest, sphere: new THREE.Sphere(undefined, Infinity) };
    }
    const ring = toPoints(b.p);
    const { base, h } = sizeOf(b);
    const plan = { ring, base, h, middle: ringMiddle(ring), hit: point, dir };
    plan.groundUnder = (x, z) => terrainAt(x, z) - plan.base;
    const houses = cityTile(b)?.houses;
    const taken = houses ? copyHouse(houses, ring, ringsNear(game.map, b)) : [];
    if (!taken.length) return null;
    const top = Math.max(h, ...taken.map(({ soup: { data: { position } } }) => position.reduce((best, v, i) => (i % 3 === 1 && v > best ? v : best), -Infinity) - base)); // razem z wieżą
    yield;
    const wide = Math.max(...ring.map(([x, z]) => Math.hypot(x - plan.middle.x, z - plan.middle.z)));
    const sphere = new THREE.Sphere(new THREE.Vector3(plan.middle.x, base + top / 2, plan.middle.z), Math.hypot(wide, top / 2) + 8);
    for (const part of houseBody(taken, plan, h < 9 ? 0xa06a50 : 0x9d978c)) {
      parts.push(part);
      yield;
    }
    return { ...plan, ...rest, top, sphere };
  }
  function work(until) {
    while (job && !job.done && performance.now() < until) {
      const { done, value } = job.steps.next();
      if (done) Object.assign(job, { done, body: value });
    }
  }
  function open(b, point, dir) { // rakieta doleciała: dokańcza składanie i podmienia dom w mieście
    if (job?.b !== b) job = { b, steps: build(b, point, dir) };
    work(Infinity);
    const { body } = job;
    job = null;
    if (!body) return null;
    if (body.tower) {
      body.tower.shell.visible = false;
      body.tower.group.add(body.group);
    } else {
      b.cut = true; // przy ponownej budowie kwadratu ten dom pomijamy (rybnikModel.js)
      eraseHouse(cityTile(b).houses, body.ring, ringsNear(game.map, b));
      scene.add(body.group);
    }
    bodies.set(b, body);
    return body;
  }

  function wound(body, point, dir) {
    const size = Math.min(FELL.hole * (0.85 + Math.random() * 0.4), body.h * 0.4) * (body.tower ? TOWER.hole : 1);
    const { x, y, z } = body.tower?.spot ?? { x: 0, y: 0, z: 0 }; // kawałki wieży liczą od jej stopy
    const scar = body.uniforms.fellScars.value[body.hits % SCARS].set(point.x - x, point.y - y, point.z - z, size);
    for (const part of body.parts) {
      if (punch(part.soup, { x: scar.x, y: scar.y, z: scar.z, r: size })) part.changed = true;
    }
    for (let i = 0; i < 34; i++) {
      const s = 0.12 + Math.random() ** 2 * 0.55;
      const out = 3 + Math.random() * 9;
      stones.throw({ x: point.x - dir.x, y: point.y + (Math.random() - 0.5) * size, z: point.z - dir.z },
        [-dir.x * out + (Math.random() - 0.5) * 7, 1 + Math.random() * 6, -dir.z * out + (Math.random() - 0.5) * 7],
        [s * (1 + Math.random()), s * 0.6, s], { hex: i % 3 ? 0x8f8a80 : 0x9a5b43, life: 50, bounce: 0.22 });
    }
    blasts.fire.dust(point, 2.6, { count: 12, speed: 5, color: DUST[0] });
  }

  function collapse(body) {
    const { b, h, top, tower, way, time } = body;
    const last = way ? time + TOWER.crush : fallTime(top);
    Object.assign(body, { falling: true, age: -FELL.creak, last, landAt: way ? time : last * 0.72 });
    Object.assign(b, { felled: true, whole: b.h, h: pileHeight(h) });
    game.cityWalls.forget(b); // pocisk ma przelatywać nad gruzem, a nie wbijać się w dom, którego nie ma
    audio.play('crumble', 0.95 * distanceVolume(away(body), 320 * loudOf(body)), 0.75 + 4 / (h + 12));
    feel.shake(Math.max(0, 0.7 - away(body) / (160 * loudOf(body))));
    game.say(way ? '🏭 Komin się przewraca!' : tower ? '🏭 Chłodnia się wali!' : '🏚️ Dom się wali!');
  }

  const away = ({ ring }) => Math.max(0, toRing(game.player.x, game.player.z, ring));
  const edgeSpot = ({ ring }, spread) => {
    const i = Math.floor(Math.random() * ring.length);
    const [[ax, az], [bx, bz]] = [ring[i], ring[(i + 1) % ring.length]];
    const k = Math.random();
    return { x: ax + (bx - ax) * k + (Math.random() - 0.5) * spread, z: az + (bz - az) * k + (Math.random() - 0.5) * spread };
  };

  function land(body) { // gruz uderza w ziemię: przygniata wszystko, co było przy ścianach
    body.landed = true;
    if (body.trail) body.ring = body.trail; // komin leży teraz długim pasem
    const { ring, h } = body;
    const reach = body.trail ? TOWER.reach : reachOf(h);
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 6);
      for (let k = 0; k < steps; k++) feel.knockAround({ x: ax + ((bx - ax) * k) / steps, z: az + ((bz - az) * k) / steps }, reach);
    });
    const big = cloudOf(body);
    for (let i = 0; i < 16 + Math.min(h, 220); i++) blasts.fire.dust({ ...edgeSpot(body, 4), y: body.base + 1.5 }, big * 1.25, { speed: 11, color: DUST[i % 3] }); // tuman rozchodzi się po ulicy
    if (away(body) < reach) feel.hurt(100, '🧱 Przygniótł Cię gruz!');
    feel.shake(Math.max(0, 0.95 - away(body) / (180 * loudOf(body))));
    audio.play('boom', 0.7 * distanceVolume(away(body), 320 * loudOf(body)), 0.42 + 3 / (h + 10));
  }

  function smoulder(body, dt) {
    const { h, base, age, last, tower, way, landed } = body;
    const size = cloudOf(body);
    if (tower) tower.working = Math.max(0, 1 - Math.max(0, age) / 2); // para się rozwiewa, a lampy gasną
    body.puffs = (body.puffs ?? 0) + dt * (age < last ? 34 : age < last + 1.5 ? 18 : 0); // kłęby tylko wtedy, gdy coś spada
    while (body.puffs > 1) {
      body.puffs--;
      const spot = edgeSpot(body, 3);
      const lift = way ? (landed ? 1 : 6 * Math.random()) : age < last ? Math.random() * Math.max(1, h - (FELL.pull / 2) * Math.max(0, age) ** 2) * 0.5 : 0.5;
      blasts.fire.dust({ ...spot, y: base + lift }, size, { speed: 5.5, color: DUST[Math.floor(Math.random() * 3)] });
    }
    if (age > last && age < last + SMOKE && away(body) < 160) blasts.fire.burn({ x: body.middle.x, y: base + pileHeight(h) * 0.7, z: body.middle.z }, 0.12, 1.5, dt);
  }

  return {
    // Najbliższy dom na drodze rakiety: { b, distance } albo null.
    aim(from, dir, range) {
      const long = range + TOWER.skin;
      const [toX, toZ] = [from.x + dir.x * long, from.z + dir.z * long];
      const near = game.map.find.buildings.inBox({ minX: Math.min(from.x, toX) - 1, maxX: Math.max(from.x, toX) + 1, minZ: Math.min(from.z, toZ) - 1, maxZ: Math.max(from.z, toZ) + 1 });
      const towers = near.filter((b) => plantOf(b) && !b.felled);
      let best = rayHouse(from, dir, range, near.filter((b) => !towers.includes(b)), sizeOf);
      for (const b of towers) {
        const distance = rayTower(from, dir, long, plantOf(b));
        if (distance < (best?.distance ?? long)) best = { b, distance };
      }
      return best;
    },
    // Rakieta wystrzelona: za chwilę trafi w dom b w miejscu point.
    expect(b, point, dir) {
      if (canFell(b) && !bodies.has(b) && job?.b !== b) job = { b, steps: build(b, point, dir) };
    },
    // Rakieta trafiła.
    strike(b, point, dir) {
      if (!canFell(b)) return;
      const body = bodies.get(b) ?? open(b, point, dir);
      if (!body) return;
      wound(body, point, dir);
      body.hits++;
      draw(body);
      if (body.hits >= hitsFor(body.h)) collapse(body);
      else game.say(`💥 Jeszcze ${hitsFor(body.h) - body.hits === 1 ? 'jedno trafienie' : 'dwa trafienia'} i runie`);
    },
    // Gdy bierzemy bazookę do ręki: karta graficzna szykuje materiały, zanim padnie pierwszy strzał.
    warm(houses) {
      if (warmed || !houses) return;
      warmed = { group: new THREE.Group(), frames: 0 };
      const [uniforms, seen] = [fellUniforms(), new Set()];
      const add = (mesh, attributes) => {
        const sizes = { ...Object.fromEntries(Object.entries(attributes).map(([name, { itemSize }]) => [name, itemSize])), ...FALL };
        const data = Object.fromEntries(Object.entries(sizes).map(([name, size]) => [name, new Array(size * 3).fill(0)])); // pusty trójkąt: nic nie widać
        warmed.group.add(makeMesh({ mesh, soup: { sizes, data } }, uniforms, new THREE.Sphere(undefined, Infinity)));
      };
      houses.traverse((mesh) => {
        const source = [mesh.material].flat()[0];
        if (!mesh.isMesh || mesh.renderOrder < 0 || seen.has(source)) return;
        seen.add(source);
        add(mesh, { ...mesh.geometry.attributes, ...(mesh.instanceColor ? { color: { itemSize: 3 } } : {}) });
      });
      const blocks = { position: { itemSize: 3 }, normal: { itemSize: 3 }, uv: { itemSize: 2 }, color: { itemSize: 3 } };
      add(null, blocks);
      const tower = plantOf(game.map.buildings.find(plantOf));
      if (tower) {
        add(tower.shell, tower.shell.geometry.attributes);
        add({ material: tower.lining }, blocks);
      }
      scene.add(warmed.group);
    },
    step(dt) {
      work(performance.now() + BUDGET);
      if (warmed?.group.visible && ++warmed.frames > 5) warmed.group.visible = false; // programy już są
      stones.update(dt);
      for (const body of bodies.values()) {
        body.group.visible = Boolean(body.tower) || away(body) < SEE;
        body.uniforms.lit.value = body.falling ? 0 : atmosphere.lit.value;
        if (!body.falling || body.age > body.last + SMOKE) continue;
        body.age += dt;
        body.uniforms.fellTime.value = Math.max(0, body.age);
        smoulder(body, dt);
        if (!body.landed && body.age > body.landAt) land(body);
      }
    },
    // Naprawa świata: domy wracają na miejsce.
    clear() {
      stones.clear();
      job = null;
      const tiles = new Set();
      for (const [b, body] of bodies) {
        for (const { made } of body.parts) {
          made.geometry.dispose();
          made.material.dispose();
          made.customDepthMaterial.dispose();
        }
        body.group.removeFromParent();
        if (b.felled) b.h = b.whole;
        b.cut = b.felled = false;
        game.cityWalls.forget(b);
        if (body.tower) Object.assign(body.tower, { working: 1 }).shell.visible = true;
        else tiles.add(cityTile(b));
      }
      bodies.clear();
      for (const tile of tiles) tile?.rebuild();
    },
    get bodies() { return bodies; },
  };
}
