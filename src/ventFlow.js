// Kratka wentylacyjna z tyłu kasyna w grze: wygląd kratki, kopanie (F) z nogą widoczną z oczu
// i wylatująca kratka. Logika liczenia kopnięć jest w vent.js.
import * as THREE from 'three';
import { plainMaterial } from './builders.js';
import { createVent, canKickVent, kickVent, repairVent, VENT_AT } from './vent.js';
import { CASINO, VENT } from './fortuna.js';

const KICK_TIME = 0.45; // sekundy: noga w przód i z powrotem
const HIT_AT = 0.2; // po tylu sekundach stopa uderza w kratkę
const FALL_TIME = 0.5; // tak długo kratka przewraca się do środka
const SWING = 1.75; // jak wysoko unosi się noga (kąt)

// Kratka: rama i poziome pręty. Grupa obraca się wokół dolnej krawędzi (tak się przewraca).
function buildGrate(scene) {
  const metal = plainMaterial(0x9ca3af, { metalness: 0.6, roughness: 0.4 });
  const group = new THREE.Group();
  const add = (w, h, x, y) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), metal);
    bar.position.set(x, y, 0);
    bar.castShadow = true;
    group.add(bar);
  };
  const { w, h } = VENT;
  add(w, 0.1, 0, 0.05);
  add(w, 0.1, 0, h - 0.05);
  add(0.1, h, -w / 2 + 0.05, h / 2);
  add(0.1, h, w / 2 - 0.05, h / 2);
  for (let y = 0.25; y < h - 0.1; y += 0.2) add(w - 0.1, 0.05, 0, y);
  group.position.set(VENT_AT.x, 0, VENT_AT.z);
  scene.add(group);
  return group;
}

// Noga gracza "z oczu": biodro pod kamerą, przy kopnięciu noga wylatuje do przodu.
function buildLeg(camera) {
  const hip = new THREE.Group();
  const pants = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), plainMaterial(0x1f2937));
  pants.position.y = -0.4;
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), plainMaterial(0x3b2a1a));
  shoe.position.set(0, -0.86, -0.08);
  hip.add(pants, shoe);
  hip.position.set(0.12, -0.55, 0);
  hip.visible = false;
  camera.add(hip);
  return hip;
}

// onBreak(stars) = co zrobić, gdy kratka wyleci (alarm na tyle gwiazdek, SWAT).
export function createVentFlow(scene, solids, camera, { onBreak }) {
  const vent = createVent();
  solids.push(vent.solid);
  const grate = buildGrate(scene);
  const leg = buildLeg(camera);
  let kick = 0; // ile sekund trwa kopnięcie (0 = nie kopiemy)
  let hit = false; // czy stopa już uderzyła w tym kopnięciu
  let shake = 0; // drganie kratki po uderzeniu
  let fall = 0; // jak bardzo kratka już się przewróciła (0..1)

  return {
    // F przy kratce: kopnięcie. Zwraca true, jeśli kopnęliśmy (wtedy F nie robi nic innego).
    tryKick(player) {
      if (!canKickVent(vent, player)) return false;
      if (kick === 0) {
        kick = KICK_TIME;
        hit = false;
      }
      return true;
    },

    broken: () => vent.broken,

    // Nowa kratka na swoim miejscu (np. po intro).
    repair() {
      repairVent(vent);
      fall = 0;
      shake = 0;
    },

    hint(player) {
      return canKickVent(vent, player) ? `F kopnij kratkę wentylacji (${vent.kicks}/${VENT.kicks})` : '';
    },

    update(dt) {
      if (kick > 0) {
        kick = Math.max(0, kick - dt);
        const t = 1 - kick / KICK_TIME; // 0..1
        leg.visible = kick > 0;
        leg.rotation.x = SWING * Math.sin(t * Math.PI);
        if (!hit && t >= HIT_AT / KICK_TIME) {
          hit = true;
          shake = 0.3;
          if (kickVent(vent)) onBreak(VENT.stars);
        }
      }
      shake = Math.max(0, shake - dt);
      if (vent.broken) fall = Math.min(1, fall + dt / FALL_TIME);
      // Przewraca się do środka kasyna (w stronę jego drzwi), a po uderzeniu drży.
      grate.rotation.x = CASINO.facing * (fall * Math.PI / 2 + Math.sin(shake * 60) * shake * 0.3);
    },
  };
}
