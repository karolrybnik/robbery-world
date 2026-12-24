// Kamera w Escooter Life: z oczu (na hulajnodze pochyla się razem z nią) albo z trzeciej osoby.
import { SETTINGS } from './player.js';
import { CHASE, chaseCamera } from './chaseCamera.js';
import { eyeOnHill } from './hillJump.js';
import { groundAt } from './pumptrack.js';
import { scooterEye, speedFeel } from './scooter.js';
import { lying, wobbleAngle } from './scooterTricks.js';

// Zwraca funkcję, która co klatkę ustawia kamerę.
export function createRideCamera(camera) {
  let chase = null; // gdzie była kamera w poprzedniej klatce

  return function aim({ player, scooter, riding, third, input, walls, time, dt }) {
    const ground = groundAt(player.x, player.z); // na pumptracku są górki
    const eye = riding ? eyeOnHill(scooterEye(scooter), scooter) : { x: player.x, y: ground + player.y + SETTINGS.eyeHeight, z: player.z };
    const feel = speedFeel(riding ? scooter.speed : 0, time, scooter.mode);
    camera.fov += (feel.fov - camera.fov) * Math.min(1, dt * 5); // płynnie, bez skoków
    camera.updateProjectionMatrix();
    camera.position.set(eye.x, eye.y + (input.locked ? feel.shake : 0), eye.z);
    const roll = scooter.lean * 0.6 + wobbleAngle(scooter, time) * 0.12 + lying(scooter) * 1.1;
    const nod = scooter.tilt * (scooter.tilt > 0 ? 0.35 : 0.95) - scooter.stand * 0.42; // w stoppie i stojąc na siedzeniu patrzymy w dół, na kierownicę
    camera.rotation.set(input.pitch + (riding ? nod + eye.pitch * 0.85 + scooter.flip : 0), input.yaw + (riding ? scooter.spin : 0), riding ? roll + eye.roll * 0.85 : 0);
    if (!third) return;
    chase = chaseCamera({ x: player.x, y: ground + (riding ? scooter.hop : player.y), z: player.z, ground }, input, riding, walls, chase?.distance, dt);
    camera.position.set(chase.x, Math.max(chase.y, groundAt(chase.x, chase.z) + CHASE.floor), chase.z);
    camera.rotation.set(chase.pitch, chase.yaw, 0);
  };
}
