import { stepPlayer } from '../src/player.js';
const DT = 1 / 60;

// Pomocnik do testów: idzie po kolei do każdego punktu (W wciśnięte, głowa obrócona w stronę punktu).
export function walk(player, route, solids) {
  let p = player;
  for (const target of route) {
    for (let t = 0; t < 6 && Math.hypot(target.x - p.x, target.z - p.z) > 0.2; t += DT) {
      const yaw = Math.atan2(-(target.x - p.x), -(target.z - p.z));
      p = stepPlayer(p, { keys: { forward: true }, yaw }, DT, solids, { x: 0, y: 0, z: 0 });
    }
  }
  // chwila na wylądowanie na stopniu
  for (let t = 0; t < 0.5; t += DT) p = stepPlayer(p, { keys: {}, yaw: 0 }, DT, solids, { x: 0, y: 0, z: 0 });
  return p;
}

