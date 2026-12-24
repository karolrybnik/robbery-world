// Bomba z NUKE ALL: spada z nieba, potem kula ognia, kłębiący się grzyb z dymu, pierścienie i fala po ziemi.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { NUKE } from './nuke.js';
import { groundAt } from './pumptrack.js';

const DROP_FROM = 260; // wysokość, z której spada (metry)
const TOP = 135; // jak wysoko rośnie grzyb przy mocy 5
const MOST_PUFFS = 600; // tyle kłębów dymu na wszystkie grzyby razem (przy wielu bombach każdy ma ich mniej)
const HOT = [0xffe9a0, 0xffb030, 0xf2641a, 0x97301a, 0x4a3733].map((hex) => new THREE.Color(hex)); // od najgorętszego do zimnego dymu

const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (v) => Math.max(0, Math.min(1, v));

// Miękki blask kuli ognia: jasny środek, rozmyty brzeg.
function glowTexture() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  for (const [at, color] of [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,236,170,0.95)'], [0.6, 'rgba(255,150,50,0.5)'], [1, 'rgba(255,90,20,0)']]) glow.addColorStop(at, color);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Miękki kłąb dymu.
function puffTexture() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const [angle, far] = [i * 2.4, (i / 26) * 30];
    const [x, y, r] = [64 + Math.cos(angle) * far, 64 + Math.sin(angle) * far, 33 - (i % 5) * 3];
    const light = 255 - (i % 6) * 13 - Math.round(y * 0.35);
    const glow = ctx.createRadialGradient(x, y - 4, 2, x, y, r);
    glow.addColorStop(0, `rgba(${light}, ${light}, ${light}, 0.5)`);
    glow.addColorStop(1, `rgba(${light}, ${light}, ${light}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Kamera widzi tylko 600 m, a wielki grzyb jest dalej. Co jest za daleko, rysujemy na samym końcu widoku, zamiast ucinać.
function farAway(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);');
  };
  return material;
}

let textures = null; // wspólne dla wszystkich grzybów

export function createNukeCloud(scene) {
  textures ??= { puff: puffTexture(), glow: glowTexture() };
  const place = new THREE.Group();
  place.visible = false;
  scene.add(place);
  const rnd = (from, to) => from + Math.random() * (to - from);
  const make = (count, kind) => Array.from({ length: count }, (_, i) => {
    const sprite = new THREE.Sprite(farAway(new THREE.SpriteMaterial({ map: textures.puff, transparent: true, depthWrite: false, fog: false, rotation: rnd(0, 6) })));
    place.add(sprite);
    return { sprite, kind, around: rnd(0, Math.PI * 2), roll: rnd(0, Math.PI * 2), k: (i + Math.random()) / count, size: rnd(0.7, 1.45), turn: rnd(-0.15, 0.15), spare: (i * 0.618) % 1 };
  });
  const puffs = [...make(34, 'dust'), ...make(34, 'stem'), ...make(120, 'cap')];

  const glow = (color) => farAway(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const fire = new THREE.Sprite(farAway(new THREE.SpriteMaterial({ map: textures.glow, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
  const ground = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2), glow(0xffe2b0)); // fala po ziemi
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), glow(0xbfdcff)); // powietrzna bańka
  const rings = [0.5, 0.78].map((height) => ({ height, mesh: new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 64).rotateX(Math.PI / 2), glow(0xfff0dc)) })); // białe pierścienie na słupie
  place.add(fire, ground, dome, ...rings.map((r) => r.mesh));

  const bomb = new THREE.Group();
  const dark = farAway(plainMaterial(0x2f3b2f, { roughness: 0.5 }));
  const band = farAway(plainMaterial(0xfacc15));
  bomb.add(new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 4, 8, 20), dark));
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 0.5, 20), band);
  stripe.position.y = -1.2;
  bomb.add(stripe);
  for (const turn of [0, Math.PI / 2]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(4, 1.8, 0.15), dark);
    fin.position.y = 3.2;
    fin.rotation.y = turn;
    bomb.add(fin);
  }
  bomb.visible = false;
  scene.add(bomb);
  for (const root of [place, bomb]) root.traverse((part) => { part.frustumCulled = false; });
  let size = 1; // ile razy większy niż przy mocy 5
  let spread = 1;
  let puffy = 1; // gdy kłębów jest mniej, są większe
  let lasts = NUKE.lasts;
  let onLand = null;
  let falling = null; // sekundy od zrzucenia
  let time = Infinity; // sekundy od wybuchu
  const tint = new THREE.Color();

  // heat = 1 rozpalony .. 0 zimny dym
  function paint({ sprite }, heat, opacity) {
    const at = (1 - clamp(heat)) * (HOT.length - 1);
    const i = Math.min(HOT.length - 2, Math.floor(at));
    sprite.material.color.copy(tint.copy(HOT[i]).lerp(HOT[i + 1], at - i));
    sprite.material.opacity = opacity;
  }

  function movePuff(p, dt) {
    const rise = 1 - Math.exp(-time * 0.42); // jak bardzo grzyb już urósł
    const fade = clamp((lasts - time) / (lasts * 0.3));
    const top = 12 + TOP * rise;
    const { sprite } = p;
    sprite.material.rotation += p.turn * dt;
    let big;
    if (p.kind === 'dust') { // kłęby przy ziemi rozlewają się na boki
      const far = (14 + 75 * (1 - Math.exp(-time * 0.55))) * (0.45 + p.k * 0.65);
      sprite.position.set(Math.cos(p.around) * far, 5 + p.size * 4, Math.sin(p.around) * far);
      big = (14 + 16 * rise) * p.size;
      paint(p, 0.85 - time * 0.16 - p.k * 0.2, 0.85 * fade * clamp(time * 3));
    } else if (p.kind === 'stem') { // słup dymu płynie w górę
      const up = (p.k + time * 0.05) % 1;
      const wide = 7 + 9 * Math.abs(up - 0.45) + (1 - up) * 6;
      const angle = p.around + time * 0.25;
      sprite.position.set(Math.cos(angle) * wide * 0.6, 4 + up * top, Math.sin(angle) * wide * 0.6);
      big = (17 + 8 * rise) * p.size;
      paint(p, 1 - time * 0.07 - (1 - up) * 0.3, fade * clamp(time * 2) * clamp(up * 8) * clamp((1 - up) * 8));
    } else { // kapelusz: wielki obwarzanek, który cały czas się przewija
      const wide = 10 + 38 * smooth(rise);
      const thick = 9 + 15 * rise;
      const roll = p.roll - time * 0.75;
      const inside = p.k < 0.25; // wypełnia środek
      const out = inside ? wide * p.k * 2 : wide + Math.cos(roll) * thick;
      const y = top + (inside ? thick * 0.8 * p.size : Math.sin(roll) * thick * 0.8);
      sprite.position.set(Math.cos(p.around) * out, y, Math.sin(p.around) * out);
      big = (24 + 27 * rise) * p.size;
      const under = inside ? 0.1 : (1 - Math.sin(roll)) * 0.2; // od spodu świeci ogniem
      paint(p, 0.9 - time * 0.05 + under, fade * clamp(time * 2.5));
    }
    sprite.scale.setScalar(big * puffy);
  }

  return {
    get busy() { return falling !== null || time < lasts; },
    get age() { return time; },
    clear() { // naprawa świata: znika od razu
      falling = null;
      time = Infinity;
      place.visible = bomb.visible = false;
    },
    // count = ile grzybów będzie naraz, howLong = ile sekund widać grzyb, landed() = co zrobić w chwili wybuchu
    drop({ x, z }, howBig, howWide, count, howLong, landed) {
      [size, spread, lasts, onLand] = [howBig, howWide, howLong, landed];
      const share = Math.min(1, MOST_PUFFS / (count * puffs.length));
      puffy = share ** -0.35;
      for (const p of puffs) p.sprite.visible = p.spare < share;
      place.scale.setScalar(size);
      bomb.scale.setScalar(Math.max(0.7, size));
      falling = 0;
      time = Infinity;
      place.position.set(x, groundAt(x, z), z);
      bomb.position.set(x, place.position.y + DROP_FROM * spread, z);
    },
    // trail(miejsce) = dym za spadającą bombą.
    update(dt, trail) {
      if (falling !== null) {
        falling += dt;
        const k = falling / NUKE.drop;
        bomb.visible = k < 1;
        bomb.position.y = place.position.y + DROP_FROM * spread * (1 - k * k) + 2;
        bomb.rotation.y += dt * 3;
        trail({ x: bomb.position.x, y: bomb.position.y + 5 * size, z: bomb.position.z });
        if (k < 1) return;
        falling = null;
        time = 0;
        onLand();
        return;
      }
      time += dt;
      place.visible = time < lasts;
      if (!place.visible) return;
      for (const p of puffs) if (p.sprite.visible) movePuff(p, dt);
      const reach = Math.max(1, (time * NUKE.wave * spread) / size); // jak daleko jest fala
      const ball = 1 - Math.exp(-time * 2.4);
      fire.scale.setScalar(20 + 190 * ball);
      fire.position.y = 8 + time * 9;
      fire.material.opacity = clamp(1.1 - time * 0.4);
      ground.position.y = 1.2 / size;
      ground.scale.setScalar(reach);
      ground.material.opacity = clamp(0.95 - time / 6);
      dome.scale.setScalar(reach);
      dome.material.opacity = 0.16 * clamp(1 - time / 3.5);
      for (const { height, mesh } of rings) {
        const t = time - 1.2 - height * 2;
        mesh.visible = t > 0;
        mesh.position.y = TOP * height * (1 - Math.exp(-time * 0.42)) + 12;
        mesh.scale.set(16 + t * 16, 40, 16 + t * 16);
        mesh.material.opacity = 0.55 * clamp(1 - t / 5);
      }
    },
  };
}
