// Auta na ulicach w grze: wygląd (z drzwiami kierowcy), przeszkody, kradzież (trzymane K) i jazda ukradzionym autem.
// Liczby są w traffic.js (ruch) i stealScene.js (scenka kradzieży).
import * as THREE from 'three';
import { createCarGroup, CAR_SHAPES } from './carModel.js';
import { kenneyCar, TRAFFIC_LOOKS } from './vehicleModel.js';
import { plainMaterial } from './builders.js';
import { toSolid } from './rooms.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { placeTilted } from './prologueActors.js';
import { BODY_CENTER } from './prologue.js';
import { stepBike, dismountSpot } from './bike.js';
import { createTraffic, stepTraffic, stealableCar, chaseEye, STEAL, CAR } from './traffic.js';
import { stealScene, STEAL_TIME } from './stealScene.js';

const NOTHING = { minX: 0, maxX: 0, minY: -1000, maxY: -1000, minZ: 0, maxZ: 0 };
const RUN_AWAY = 4; // tyle sekund widać uciekającego kierowcę

// Auto z drzwiami kierowcy (lewe), które obracają się na zawiasie z przodu. look = model 3D (vehicleModel.js);
// gdyby się nie wczytał, auto jest z klocków. W aucie 3D drzwi widać tylko, gdy są otwarte (przy kradzieży).
function buildCar(scene, color, type, look) {
  const shape = CAR_SHAPES[type] ?? CAR_SHAPES.sedan;
  const model3d = kenneyCar(look, { length: shape.length });
  const group = model3d ?? createCarGroup({ color, type }).group;
  const width = model3d ? model3d.userData.width : shape.width;
  const hinge = new THREE.Group();
  hinge.position.set(-width / 2 - 0.03, 0, shape.cabinZ - shape.cabinLength / 2);
  const height = model3d ? model3d.userData.height * 0.6 : shape.bodyHeight + shape.cabinHeight - 0.1;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, height, 1.1), plainMaterial(model3d ? 0x9ca3af : color));
  door.position.set(0, shape.bodyBottom + height / 2, 0.55);
  hinge.add(door);
  group.add(hinge);
  scene.add(group);
  return { group, hinge, doorOnlyOpen: Boolean(model3d) };
}

// Przeszkoda auta: prostokąt dookoła (obrócony o 90° przy jeździe wschód-zachód).
function carBox(car) {
  const s = CAR_SHAPES[car.type] ?? CAR_SHAPES.sedan;
  const alongX = Math.abs(Math.sin(car.heading)) > 0.7;
  const h = s.bodyBottom + s.bodyHeight + s.cabinHeight;
  return toSolid({ x: car.x, y: 0, z: car.z, w: alongX ? s.length : s.width, h, d: alongX ? s.width : s.length });
}

// onCrime() = kradzież auta to przestępstwo. input = klawisze i kamera.
export function createTrafficFlow(scene, solids, { input, onCrime }) {
  const seen = {}; // ile aut danego rodzaju już jest (kolejne dostają kolejny model z TRAFFIC_LOOKS)
  const cars = createTraffic().map((state) => {
    const solid = carBox(state);
    solids.push(solid);
    const looks = TRAFFIC_LOOKS[state.type] ?? TRAFFIC_LOOKS.sedan;
    seen[state.type] = (seen[state.type] ?? -1) + 1;
    return { state, solid, model: buildCar(scene, state.color, state.type, looks[seen[state.type] % looks.length]) };
  });
  let held = 0; // jak długo trzymamy K
  let scene_ = null; // trwająca kradzież: { car, t, from, fromYaw, withDriver }
  let driven = null; // auto, które prowadzimy
  let runner = null; // kierowca, który ucieka: { model, pose, t }

  function startSteal(car, player, eye) {
    scene_ = { car, t: 0, from: eye, fromYaw: input.yaw, withDriver: car.state.driver };
    car.state = { ...car.state, mode: 'player', speed: 0, driver: false };
    if (scene_.withDriver) runner = { model: createNpcModel(scene, 'calm', Math.random), car: car.state, from: eye, pose: null, t: 0 };
    onCrime();
  }

  function drawRunner(dt) {
    if (!runner?.pose) return;
    const { pose, model } = runner;
    if (pose.running) {
      updateNpcModel(model, { x: pose.x, z: pose.z, heading: pose.heading, mode: 'flee', moving: true, step: runner.t * 8, cooldown: 0, hurt: 0 }, dt);
    } else {
      updateNpcModel(model, { x: pose.x, z: pose.z, heading: pose.heading, mode: 'down', cooldown: 0, hurt: 0 }, 0);
      const k = Math.abs(pose.tilt) / (Math.PI / 2);
      placeTilted(model.group, { x: pose.x, y: BODY_CENTER + (0.25 - BODY_CENTER) * k, z: pose.z }, pose.heading, pose.tilt);
    }
    if (runner.t > STEAL_TIME + RUN_AWAY) {
      scene.remove(model.group);
      runner = null;
    }
  }

  return {
    get busy() { return scene_ !== null; },
    frozen: false, // komenda "ruch": auta stoją w miejscu
    get driving() { return driven !== null; },
    speed: () => (driven ? driven.state.speed : null),

    // Jedna klatka. player = gracz, eye = jego oczy, people = przechodnie, walking = idzie pieszo (może kraść).
    update(dt, player, eye, people, walking) {
      const states = stepTraffic(cars.map((c) => c.state), player, people, this.frozen ? 0 : dt);
      cars.forEach((c, i) => { c.state = states[i]; });

      const target = walking ? stealableCar(cars.map((c) => c.state), player) : null;
      held = target && input.keys.steal ? held + dt : 0;
      if (held >= STEAL.hold) {
        held = 0;
        startSteal(cars.find((c) => c.state === target), player, eye);
      }

      if (scene_) {
        scene_.t += dt;
        const view = stealScene(scene_.car.state, scene_.t, scene_.from, scene_.fromYaw, scene_.withDriver);
        input.yaw = view.yaw;
        input.pitch = view.pitch;
        scene_.view = view;
        if (view.done) {
          driven = scene_.car;
          scene_ = null;
        }
      }
      if (runner) {
        runner.t += dt; // kierowca dalej ucieka, też po scence
        runner.pose = stealScene(runner.car, runner.t, runner.from, 0).driver;
      }
      for (const c of cars) Object.assign(c.solid, c === driven ? NOTHING : carBox(c.state));
    },

    // Komenda "auto": najbliższe wolne auto staje w miejscu spot ({ x, z, heading }), puste. Zwraca true, gdy się udało.
    bringCar(spot) {
      const free = cars.filter((c) => c !== driven && c !== scene_?.car);
      if (free.length === 0) return false;
      const car = free.reduce((a, b) => (Math.hypot(b.state.x - spot.x, b.state.z - spot.z) < Math.hypot(a.state.x - spot.x, a.state.z - spot.z) ? b : a));
      car.state = { ...car.state, ...spot, speed: 0, mode: 'parked', driver: false };
      return true;
    },

    // Jazda ukradzionym autem (jak motorem). Zwraca, gdzie jest gracz.
    drive(keys, dt) {
      const before = driven.state.heading;
      driven.state = { ...driven.state, ...stepBike(driven.state, keys, dt, solids, CAR) };
      input.yaw += driven.state.heading - before; // głowa skręca razem z autem
      return { x: driven.state.x, z: driven.state.z };
    },

    // F w aucie: wysiadamy. Zwraca miejsce obok auta albo null (ściany dookoła).
    // force = wysiadamy zawsze (np. złapała nas policja i budzimy się gdzie indziej).
    leave(force = false) {
      if (!driven) return null;
      const spot = dismountSpot(driven.state, solids, CAR.exitDistance);
      if (!spot && !force) return null;
      driven.state = { ...driven.state, mode: 'parked', speed: 0 };
      driven = null;
      return spot;
    },

    // Gdzie jest kamera: w czasie kradzieży ze scenki, w aucie za autem, pieszo null.
    eye() {
      if (scene_?.view) return scene_.view.eye;
      return driven ? chaseEye(driven.state, input.yaw, input.pitch) : null; // za autem
    },

    hint(player) {
      if (driven) return `${Math.round(Math.abs(driven.state.speed) * 3.6)} km/h  ·  F wysiądź`;
      if (held > 0) return `Kradniesz auto... ${Math.round((held / STEAL.hold) * 100)}%`;
      return stealableCar(cars.map((c) => c.state), player) ? 'Trzymaj K: ukradnij auto' : '';
    },

    draw(dt) {
      for (const c of cars) {
        c.model.group.position.set(c.state.x, 0, c.state.z);
        c.model.group.rotation.y = c.state.heading;
        const door = scene_?.car === c ? scene_.view?.door ?? 0 : 0;
        c.model.hinge.rotation.y = -door * 1.2; // otwiera się na zewnątrz
        c.model.hinge.visible = !c.model.doorOnlyOpen || door > 0.02;
      }
      drawRunner(dt);
    },
  };
}
