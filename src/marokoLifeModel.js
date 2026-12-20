// Wygląd aut i przechodniów w Escooter Life: te same modele co w zwykłym mieście.
import { kenneyCar } from './vehicleModel.js';
import { createCarGroup } from './carModel.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { toss } from './knock.js';
import { CARS, WALKERS } from './marokoLife.js';

const MODELS = ['sedan', 'hatchback-sports', 'suv', 'sedan-sports', 'van', 'sedan', 'suv-luxury', 'hatchback-sports', 'taxi', 'truck'];
const TINTS = [null, '#b9d4ff', '#ffd0c4', '#d0d0d0', '#cdeccb']; // lekko inne kolory, żeby auta się nie powtarzały
const SEE_WALKERS = 120; // dalej i tak prawie ich nie widać
const NO_FUN = { dance: false, size: 1, carSize: 1, people: null, cars: null, bounce: false, time: 0 };

export function createLifeModel(scene) {
  const cars = Array.from({ length: CARS.count }, (_, i) => { // radiowozy rysuje marokoPoliceFlow.js
    const group = kenneyCar(MODELS[i % MODELS.length], { tint: TINTS[i % TINTS.length] }) ?? createCarGroup({ color: 0x3b82f6 }).group;
    const wheels = [];
    group.traverse((part) => { if (part.name.startsWith('wheel')) wheels.push(part); });
    scene.add(group);
    return { group, wheels };
  });
  const walkers = Array.from({ length: WALKERS.count }, () => createNpcModel(scene, 'calm', Math.random));

  return {
    // fun = zabawy z panelu świata (powersFlow.js): taniec, rozmiary i skaczące auta. people, cars = zamienieni w obrazki (godModel.js), wtedy modeli nie widać.
    update(now, player, dt, fun = NO_FUN) {
      for (const { group } of [...cars, ...walkers]) group.visible = false; // wyłączonych aut i ludzi nie widać
      now.cars.filter((car) => !car.police).forEach((car, i) => {
        const { group, wheels } = cars[i];
        group.visible = !fun.cars;
        group.scale.setScalar(fun.carSize);
        const { y, roll } = toss(car); // wyrzucone wybuchem
        const jump = fun.bounce && !car.down ? Math.abs(Math.sin(fun.time * 5 + i)) * 1.1 : 0;
        group.position.set(car.x, y + jump, car.z);
        group.rotation.set(0, car.heading, roll);
        for (const wheel of wheels) wheel.rotation.x += (car.speed * dt) / 0.35;
      });
      now.walkers.forEach((walker, i) => {
        const { group } = walkers[i];
        group.visible = !fun.people && Math.hypot(walker.x - player.x, walker.z - player.z) < SEE_WALKERS;
        if (!group.visible) return;
        updateNpcModel(walkers[i], { ...walker, mode: walker.down ? 'down' : 'walk', hurt: 0, cooldown: 0 }, dt);
        group.scale.setScalar(fun.size);
        const { y, roll } = toss(walker); // wyrzucony mocną bombą
        if (y) {
          group.position.y += y;
          group.rotation.z += roll;
        }
        if (!fun.dance || walker.down) return;
        group.position.y += Math.abs(Math.sin(fun.time * 7 + i)) * 0.35;
        group.rotation.y += Math.sin(fun.time * 3.5 + i) * 1.6;
      });
    },
  };
}
