// Wygląd wielkiej rampy: asfalt, ściany po bokach, czerwono-białe bariery, linie na zeskoku, łąka i napis.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { TILE } from './surfaces.js';
import { bothSidesLit, createBatch, flatShape } from './batch.js';
import { addTrees } from './marokoModel.js';
import { addPart } from './scooterParts.js';
import { RAMP, profile } from './ramp.js';

const MEADOW = 600; // tyle metrów trawy jest dookoła
const BACK = -3; // rampa zaczyna się trochę za miejscem startu

const at = (side, s, y) => [RAMP.x + side, y, RAMP.z - s];

// Czworokąt: a, b z jednej strony, c, d z drugiej. uv = miejsca na obrazku.
function quad(batch, [a, b, c, d], [ua, ub, uc, ud], color) {
  const normal = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
    .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize();
  for (const [p, uv] of [[a, ua], [b, ub], [c, uc], [b, ub], [d, ud], [c, uc]]) batch.point(...p, normal.toArray(), ...uv, color);
}

export function buildRamp(scene) {
  const { half, end, lip } = RAMP;
  const [grass, asphalt, paint, sides] = [createBatch(), createBatch(), createBatch(), createBatch()];
  const [left, right, top, bottom] = [RAMP.x - MEADOW, RAMP.x + MEADOW, RAMP.z - end - MEADOW, RAMP.z + MEADOW];
  flatShape(grass, [[left, top], [right, top], [right, bottom], [left, bottom]], 0, TILE.trawnik);
  // Pas w poprzek rampy od s do t, na wysokości lift nad nią.
  const strip = (batch, s, t, from, to, lift, color) => quad(
    batch,
    [at(from, s, profile(s) + lift), at(to, s, profile(s) + lift), at(from, t, profile(t) + lift), at(to, t, profile(t) + lift)],
    [[from, s], [to, s], [from, t], [to, t]].map(([u, v]) => [u / TILE.asfalt, v / TILE.asfalt]), color,
  );
  for (let s = BACK; s < end; s++) {
    strip(asphalt, s, s + 1, -half, half, 0.03);
    for (const side of [-1, 1]) {
      const x = side * half;
      const [y, z] = [profile(s), profile(s + 1)];
      quad(sides, [at(x, s, 0), at(x, s + 1, 0), at(x, s, y), at(x, s + 1, z)], [[0, 0], [1, 0], [0, 1], [1, 1]], 0x64748b);
      const color = Math.floor(s / 3) % 2 ? 0xdc2626 : 0xffffff;
      quad(sides, [at(x, s, y), at(x, s + 1, z), at(x, s, y + 0.9), at(x, s + 1, z + 0.9)], [[0, 0], [1, 0], [0, 1], [1, 1]], color);
    }
  }
  for (const s of [BACK, end]) { // ściany na początku i na końcu
    const y = profile(s);
    quad(sides, [at(-half, s, 0), at(half, s, 0), at(-half, s, y + 1.5), at(half, s, y + 1.5)], [[0, 0], [1, 0], [0, 1], [1, 1]], 0x64748b);
  }
  strip(paint, lip - 0.6, lip, -half, half, 0.05, 0xfacc15); // krawędź wybicia
  for (let s = lip + 20; s < RAMP.landed; s += 10) strip(paint, s, s + 0.3, -half, half, 0.05, 0xffffff); // co 10 m, widać jak daleko lecimy

  grass.addTo(scene, texturedMaterial('trawnik', 1, 1, 0xe4e8d0, { depthWrite: false }), { order: -4 });
  asphalt.addTo(scene, bothSidesLit(texturedMaterial('asfalt', 1, 1)));
  paint.addTo(scene, bothSidesLit(plainMaterial(0xffffff)));
  sides.addTo(scene, bothSidesLit(plainMaterial(0xffffff, { roughness: 0.8 })));

  const trees = [];
  for (let s = -20; s < end + 20; s += 18) {
    for (const side of [-1, 1]) trees.push(RAMP.x + side * (16 + ((s * 7 + 200) % 5) * 5), RAMP.z - s - side * 5);
  }
  addTrees(scene, trees);

  // Brama nad początkiem zjazdu.
  const gate = new THREE.Group();
  gate.position.set(...at(0, RAMP.edge, RAMP.tower));
  const post = plainMaterial(0x1f2937);
  for (const side of [-1, 1]) addPart(gate, new THREE.BoxGeometry(0.4, 6, 0.4), post, side * (half - 0.2), 3, 0);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 3),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('MEGA RAMPA', '#111827', '#facc15'), side: THREE.DoubleSide }),
  );
  sign.position.y = 6;
  gate.add(sign);
  scene.add(gate);
}
