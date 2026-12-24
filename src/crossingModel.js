// Przejazdy kolejowe: krzyż św. Andrzeja, migające światła, a na większych ulicach opuszczane rogatki.
import * as THREE from 'three';
import { makeCanvas, plainMaterial } from './builders.js';
import { closestOnSegment } from './marokoMap.js';
import { box } from './scooterFrame.js';
import { addPart, mergeParts } from './scooterParts.js';
import { terrainAt } from './terrain.js';

const OUT = 5; // metry od środka skrajnego toru do słupka

// Najbliższa ulica: kierunek i szerokość.
function roadAt({ x, z }, map) {
  let best = null;
  for (const road of map.find.roads.inBox({ minX: x - 6, maxX: x + 6, minZ: z - 6, maxZ: z + 6 })) {
    for (let i = 2; i < road.p.length; i += 2) {
      const [ax, az, bx, bz] = road.p.slice(i - 2, i + 2);
      const spot = closestOnSegment(x, z, ax, az, bx, bz);
      const [far, long] = [Math.hypot(spot.x - x, spot.z - z), Math.hypot(bx - ax, bz - az) || 1];
      if (!best || far < best.far) best = { far, w: road.w, car: road.t === 'road', dir: [(bx - ax) / long, (bz - az) / long] };
    }
  }
  return best;
}

function stripes() {
  const canvas = makeCanvas(256, 16);
  const c = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#ffffff' : '#d3151b';
    c.fillRect(i * 32, 0, 32, 16);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
}

export function createCrossings(list, map) {
  const built = new Map(); // numer przejazdu → { arms, lamps }
  let time = 0;
  let paint = null;
  function materials() {
    return paint ??= {
      arm: stripes(), post: plainMaterial(0x3c4348), white: plainMaterial(0xf2f2ee), red: plainMaterial(0xc8161c),
      lit: new THREE.MeshBasicMaterial({ color: 0xff2a1c }), dark: plainMaterial(0x2a0d0c), black: plainMaterial(0x101214),
    };
  }
  return {
    build(i) {
      const group = new THREE.Group();
      const one = { arms: [], lamps: [] };
      const road = roadAt(list[i], map);
      built.set(i, one);
      if (!road?.car) return group; // ścieżka albo chodnik: nic nie stoi
      const m = materials();
      for (const way of [1, -1]) {
        const [fx, fz] = road.dir.map((v) => v * way); // tak jedzie auto, które widzi ten znak
        const [side, out] = [road.w / 2 + 0.7, OUT + list[i].reach];
        const [x, z] = [list[i].x - fx * out - fz * side, list[i].z - fz * out + fx * side];
        const post = new THREE.Group(); // przód (-Z) w stronę torów, +X w prawo
        post.position.set(x, terrainAt(x, z), z);
        post.rotation.y = Math.atan2(-fx, -fz);
        addPart(post, box(0.11, 3.2, 0.11), m.post, 0, 1.6, 0);
        for (const turn of [0.6, -0.6]) {
          const board = addPart(post, box(1.15, 0.17, 0.03), m.white, 0, 3, 0.08);
          board.rotation.z = turn;
          for (const end of [-0.48, 0.48]) {
            const tip = addPart(post, box(0.19, 0.172, 0.034), m.red, Math.cos(turn) * end, 3 + Math.sin(turn) * end, 0.08);
            tip.rotation.z = turn;
          }
        }
        addPart(post, box(0.8, 0.36, 0.08), m.black, 0, 2.3, 0.08);
        if (list[i].gates) addPart(post, box(0.4, 1.05, 0.4), m.post, 0, 0.52, -0.5);
        mergeParts(post);
        for (const lamp of [-0.2, 0.2]) {
          const bulb = addPart(post, new THREE.CircleGeometry(0.12, 16), m.dark, lamp, 2.3, 0.13);
          one.lamps.push({ bulb, phase: lamp > 0 ? 1 : 0 });
        }
        if (list[i].gates) {
          const long = road.w > 5.5 ? road.w / 2 + 0.4 : road.w + 0.6;
          const arm = new THREE.Group();
          arm.position.set(0, 1, -0.5);
          addPart(arm, box(long, 0.12, 0.05), m.arm, -long / 2 - 0.1, 0, 0);
          addPart(arm, box(0.8, 0.24, 0.18), m.post, 0.4, 0, 0); // przeciwwaga
          post.add(arm);
          one.arms.push(arm);
        }
        group.add(post);
      }
      return group;
    },
    forget: (i) => built.delete(i),
    update() {
      time = (performance.now() / 1000) % 1;
      for (const [i, { arms, lamps }] of built) {
        const { down = 0, closed } = list[i]; // stan z timetable.js
        for (const arm of arms) arm.rotation.z = -(1 - down) * 1.45;
        for (const { bulb, phase } of lamps) bulb.material = closed && (time < 0.5) === (phase === 0) ? paint.lit : paint.dark;
      }
    },
  };
}
