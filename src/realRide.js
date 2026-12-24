// Składa dokładny pojazd: tył, przód (skręca), kierownica i dwa kręcące się koła. Każda część ma wersję z bliska i z daleka.
import * as THREE from 'three';
import { ecrossShape } from './ecrossFrame.js';
import { crossBack, crossFront } from './realEcrossFrame.js';
import { rideBars, scooterBack, scooterFront } from './realScooterFrame.js';
import { Kit, rideMaterial } from './rideKit.js';
import { crossWheel, scooterWheel } from './rideWheels.js';
import { WHEEL_Z } from './scooterTricks.js';

const NEAR = 14; // bliżej widać śruby i linki, dalej prostszy model (metry)

const shapes = new Map(); // gotowe bryły: boty i inni gracze jeżdżą na tych samych modelach
function shapeOf(key, fine, build) {
  const name = `${key} ${fine}`;
  if (!shapes.has(name)) {
    const kit = new Kit(fine);
    build(kit);
    shapes.set(name, kit.geometry());
  }
  return shapes.get(name);
}

// Koło, które kręci się wokół swojej osi. shape(fine) = bryła, both = wersja z bliska i z daleka albo tylko ta prostsza.
export function addWheel(parent, y, z, radius, shape, material, both = true) {
  const hub = new THREE.Group();
  hub.position.set(0, y, z);
  parent.add(hub);
  const parts = addPair(hub, shape, material, both ? [true, false] : [false]);
  return { hub, radius, parts };
}

function addPair(parent, shape, material, kinds = [true, false]) {
  return kinds.map((fine) => {
    const mesh = new THREE.Mesh(shape(fine), material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  });
}

// Zwraca paint(kolory), koła do kręcenia i detail(odległość od gracza).
export function buildRide(group, front, bars, { name, ecross, look }) {
  const { material, paint } = rideMaterial();
  const pairs = [
    addPair(group, (fine) => shapeOf(`${name} tył`, fine, (kit) => (ecross ? crossBack : scooterBack)(kit, look)), material),
    addPair(front, (fine) => shapeOf(`${name} przód`, fine, (kit) => (ecross ? crossFront : scooterFront)(kit, look)), material),
    addPair(bars, (fine) => shapeOf(`kierownica ${Boolean(ecross)}`, fine, (kit) => rideBars(kit, ecross)), material),
  ];
  const wheels = wheelPlaces(ecross, look).map(([rear, y, z, shape]) => addWheel(rear ? group : front, y, z, y, shape, material));
  pairs.push(...wheels.map(({ parts }) => parts));
  let shown = null;
  return {
    paint, wheels,
    detail(distance) {
      const fine = distance < NEAR;
      if (fine === shown) return;
      shown = fine;
      for (const [near, far] of pairs) [near.visible, far.visible] = [fine, !fine];
    },
  };
}

// [czy tylne, wysokość osi = promień, miejsce, bryła]
export function wheelPlaces(ecross, look) {
  if (!ecross) return [[false, look.wheel, 0, (fine) => scooterWheel(fine, look, false)], [true, look.wheel, WHEEL_Z, (fine) => scooterWheel(fine, look, true)]];
  const { rake } = ecrossShape(look);
  return [[false, look.wheel, -rake, (fine) => crossWheel(fine, look.wheel, look.tire, false)], [true, look.rear, look.base, (fine) => crossWheel(fine, look.rear, look.tire * 1.1, true)]];
}
