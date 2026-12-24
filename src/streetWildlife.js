// Drobne życie ulicy: rysuje gołębie (pigeons.js) i liście na wietrze (leaves.js) oraz gra trzepot skrzydeł. Tylko w nowej grafice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { animalModel, districtPilot, districtProfile, streetDetails } from './districtGraphics.js';
import { LEAVES, leafDone, leafTrees, newLeaf, stepLeaf } from './leaves.js';
import { closeTo, insidePolygon, toPoints } from './marokoMap.js';
import { PIGEONS, newFlock, pigeonPlaces, stepPigeons } from './pigeons.js';
import { terrainAt } from './terrain.js';

const BIRD_TONES = [0xffffff, 0xffffff, 0xc4bdb6, 0xffffff, 0xf0c9a8, 0xe8f0ff].map((hex) => new THREE.Color(hex)).concat(new THREE.Color(1.7, 1.65, 1.6)); // siwe, ciemne, brązowe i prawie białe
const LEAF_TONES = [0xb8912f, 0xd9a93a, 0xb5642a, 0x8f9a3c, 0xc9782c, 0x9a4a26].map((hex) => new THREE.Color(hex));
const ROUGH = [1, 0.35, 0.15, 1.7]; // jak pogoda (powers.js) zmienia wiatr dla liści: nic, deszcz, śnieg, burza
const [spot, turn, size] = [new THREE.Matrix4(), new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Vector3()];
const [place, quaternion, wingSpot] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Matrix4()];

function instanced(scene, geometry, material, count, shadow) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.count = 0;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

function createBirds(scene) {
  const file = animalModel('golab');
  if (!file) return null;
  const parts = Object.fromEntries(['body', 'folded', 'tail', 'wing_l', 'wing_r'].map((name) => [name, file.scene.getObjectByName(name)]));
  const feathers = parts.body.material.clone();
  feathers.side = THREE.DoubleSide;
  const count = PIGEONS.flocks * PIGEONS.most;
  const add = (geometry) => instanced(scene, geometry, feathers, count, true);
  const [body, folded] = [add(mergeGeometries([parts.body.geometry, parts.tail.geometry])), add(parts.folded.geometry)];
  const wings = [parts.wing_l, parts.wing_r].map((part) => ({ mesh: add(part.geometry), at: part.position, way: part.name === 'wing_l' ? 1 : -1 }));
  return {
    draw(flocks) {
      let [all, sitting, flying] = [0, 0, 0];
      for (const bird of flocks.flatMap((f) => f.birds)) {
        const air = bird.fly !== null && bird.fly > 0;
        const small = air ? Math.min(1, (PIGEONS.gone - bird.fly) / 1.5) : 1; // daleko w górze znika powoli
        const nod = bird.mode === 'walk' && !air ? Math.sin(bird.step * 55) * 0.05 : 0;
        quaternion.setFromEuler(turn.set(bird.pitch + nod, bird.heading + Math.PI, 0)); // w pliku dziób jest w stronę +Z
        place.set(bird.x, terrainAt(bird.x, bird.z) + bird.y, bird.z);
        spot.compose(place, quaternion, size.setScalar(small));
        const tone = BIRD_TONES[Math.floor(bird.tone * BIRD_TONES.length)];
        body.setMatrixAt(all, spot);
        body.setColorAt(all, tone);
        all += 1;
        if (!air) {
          folded.setMatrixAt(sitting, spot);
          folded.setColorAt(sitting, tone);
          sitting += 1;
          continue;
        }
        const beat = Math.sin(bird.flap * Math.PI * 2) * 0.95 + 0.25;
        for (const { mesh, at, way } of wings) {
          wingSpot.makeRotationZ(way * beat).setPosition(at);
          mesh.setMatrixAt(flying, wingSpot.premultiply(spot));
          mesh.setColorAt(flying, tone);
        }
        flying += 1;
      }
      for (const [mesh, shown] of [[body, all], [folded, sitting], [wings[0].mesh, flying], [wings[1].mesh, flying]]) {
        mesh.count = shown;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}

function createLeafMesh(scene) {
  const geometry = new THREE.BufferGeometry(); // listek klonu: połówka obrysu [w bok, wzdłuż], druga jest lustrem; brzegi lekko w górę
  const half = [[0, -0.085], [0.02, -0.045], [0.062, -0.05], [0.045, -0.008], [0.06, 0.03], [0.018, 0.035], [0.004, 0.085]];
  const ring = [...half, ...half.slice(1).reverse().map(([x, z]) => [-x, z])];
  const dots = ring.flatMap((dot, i) => [[0, 0], dot, ring[(i + 1) % ring.length]]).flatMap(([x, z]) => [x, Math.abs(x) * 0.4, z]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  geometry.computeVertexNormals();
  return instanced(scene, geometry, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), LEAVES.count, false);
}

export function createWildlife({ scene, map, walls, audio, player, rng = Math.random }) {
  if (!districtProfile()?.detail) return { update() {} };
  const free = (x, z) => !closeTo(x, z, walls, 0.9) && !map.find.buildings.near(x, z).some((b) => insidePolygon(x, z, toPoints(b.p)));
  const planted = map.trees.concat(...[...(districtPilot()?.trees.values() ?? [])].map((group) => group.positions));
  const [birds, leaves, places, trees] = [createBirds(scene), createLeafMesh(scene), pigeonPlaces(streetDetails(), free), leafTrees(toPoints(planted))];
  const flapping = audio.noise('bandpass', 950);
  let [flocks, fallen, time, noise] = [[], [], 0, 0];
  for (let i = 0; i < PIGEONS.flocks; i++) {
    const flock = newFlock(places, player, PIGEONS.first, flocks, rng);
    if (flock) flocks.push(flock);
  }

  return {
    // me = { x, z, heading, speed } gracza. here = false na torze. loud = właśnie padł strzał albo był wybuch.
    update({ me, life, weather, here, loud }, dt) {
      time += dt;
      const cyclists = life.walkers.filter((w) => w.bike);
      if (birds && dt > 0) {
        const threats = [{ ...me, reach: 2.2 + Math.min(6, me.speed * 0.5) }, ...life.cars.filter((c) => c.speed > 1).map((c) => ({ ...c, reach: 4 })),
          ...cyclists.map((c) => ({ ...c, reach: 2 })), ...life.walkers.filter((w) => w.moving && !w.bike).map((w) => ({ ...w, reach: 0.7 }))];
        const step = stepPigeons(flocks, places, me, here ? threats : [], dt, rng, loud);
        flocks = step.flocks;
        if (step.started) noise = Math.max(noise, Math.min(1, step.started / 8) * 1.6);
        noise = Math.max(0, noise - dt);
        flapping.setVolume(here && noise ? Math.min(1, noise) * 0.35 * (0.55 + 0.45 * Math.sin(time * 56)) : 0);
      }
      birds?.draw(here ? flocks : []);
      const rough = ROUGH[weather];
      if (dt > 0) {
        const movers = [me, ...cyclists, ...life.cars].filter((m) => Math.hypot(m.x - me.x, m.z - me.z) < LEAVES.far);
        fallen = fallen.filter((leaf) => !leafDone(leaf, me)).map((leaf) => stepLeaf(leaf, movers, time, dt, rng, rough));
        for (let i = 0; i < 3; i++) {
          const leaf = newLeaf(trees, me, fallen.length, rng);
          if (leaf) fallen.push(leaf);
        }
      }
      leaves.count = here ? fallen.length : 0;
      fallen.forEach((leaf, i) => {
        quaternion.setFromEuler(turn.set(leaf.roll, leaf.turn, leaf.roll * 0.6));
        leaves.setMatrixAt(i, spot.compose(place.set(leaf.x, terrainAt(leaf.x, leaf.z) + leaf.y + 0.035, leaf.z), quaternion, size.setScalar(leaf.size)));
        leaves.setColorAt(i, LEAF_TONES[Math.floor(leaf.tone * LEAF_TONES.length)]);
      });
      leaves.instanceMatrix.needsUpdate = true;
      if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    },
  };
}
