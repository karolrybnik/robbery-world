// Kamera z trzeciej osoby w Escooter Life (klawisz V). Same liczby, bez grafiki.
import { slide } from './marokoMap.js';

export const CHASE = {
  walk: 2.9, ride: 3.6, // jak daleko za graczem jest kamera (metry)
  pivot: 1.35, // na tę wysokość patrzymy
  up: 0.3, // kamera jest trochę nad graczem...
  tilt: -0.1, // ...i patrzy odrobinę w dół (radiany)
  floor: 0.3, // niżej nad ziemię kamera nie schodzi
  gap: 0.25, // tyle zostaje do ściany
  back: 4, // m/s: tak szybko kamera odsuwa się z powrotem, gdy ściana się skończy
};

// Gdzie stoi kamera. target = { x, y, z } stóp gracza i ground = wysokość ziemi pod nim (w dolinie poniżej zera), yaw i pitch z myszki, before = odległość z poprzedniej klatki.
export function chaseCamera(target, { yaw, pitch }, riding, walls, before = Infinity, dt = 0) {
  const look = pitch + CHASE.tilt;
  const height = target.y + CHASE.pivot + CHASE.up;
  const back = { x: Math.sin(yaw) * Math.cos(look), y: -Math.sin(look), z: Math.cos(yaw) * Math.cos(look) }; // od gracza do kamery
  let room = riding ? CHASE.ride : CHASE.walk;
  if (back.y < 0) room = Math.min(room, (height - (target.ground ?? 0) - CHASE.floor) / -back.y);
  const step = 0.15;
  for (let d = step; d <= room; d += step) { // szukamy pierwszej ściany za plecami
    const spot = { x: target.x + back.x * d, z: target.z + back.z * d };
    const free = slide(spot, 0, 0, walls, CHASE.gap);
    if (Math.hypot(free.x - spot.x, free.z - spot.z) > 1e-6) room = d - step;
  }
  const distance = Math.min(room, before + CHASE.back * dt); // zbliża się od razu, oddala płynnie
  return { x: target.x + back.x * distance, y: height + back.y * distance, z: target.z + back.z * distance, yaw, pitch: look, distance };
}
