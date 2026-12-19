// Wygląd aut i przechodniów w Escooter Life: te same modele co w zwykłym mieście.
import { kenneyCar } from './vehicleModel.js';
import { createCarGroup } from './carModel.js';
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { CARS, WALKERS } from './marokoLife.js';

const MODELS = ['sedan', 'hatchback-sports', 'suv', 'sedan-sports', 'van', 'sedan', 'suv-luxury', 'hatchback-sports', 'taxi', 'truck'];
const TINTS = [null, '#b9d4ff', '#ffd0c4', '#d0d0d0', '#cdeccb']; // lekko inne kolory, żeby auta się nie powtarzały
const SEE_WALKERS = 120; // dalej i tak prawie ich nie widać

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
    update(now, player, dt) {
      for (const { group } of [...cars, ...walkers]) group.visible = false; // wyłączonych aut i ludzi nie widać
      now.cars.filter((car) => !car.police).forEach((car, i) => {
        const { group, wheels } = cars[i];
        group.visible = true;
        group.position.set(car.x, 0, car.z);
        group.rotation.y = car.heading;
        for (const wheel of wheels) wheel.rotation.x += (car.speed * dt) / 0.35;
      });
      now.walkers.forEach((walker, i) => {
        const { group } = walkers[i];
        group.visible = Math.hypot(walker.x - player.x, walker.z - player.z) < SEE_WALKERS;
        if (group.visible) updateNpcModel(walkers[i], { ...walker, mode: 'walk', hurt: 0, cooldown: 0 }, dt);
      });
    },
  };
}
