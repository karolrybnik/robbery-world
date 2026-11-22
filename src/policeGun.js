// Uzbrojony policjant: celuje i strzela do gracza, gdy go widzi. Bez grafiki.
import { hasLineOfSight } from './combat.js';

export const POLICE_GUN = {
  range: 18, // z jakiej odległości strzela
  cooldown: 1.2, // sekundy między strzałami
  accuracy: 0.55, // szansa trafienia (0..1)
  damage: 8, // ile zdrowia zabiera trafienie
  gunHeight: 1.45, // na jakiej wysokości trzyma pistolet
  targetHeight: 1.2, // w jaką wysokość gracza celuje
  missSpread: 1.5, // o ile metrów mija gracza przy pudle
};

// Antyterrorysta (SWAT) strzela częściej, celniej i z dalszej odległości.
export const SWAT_GUN = { ...POLICE_GUN, range: 24, cooldown: 0.9, accuracy: 0.7, damage: 10 };

// Próba strzału. n = stan policjanta (zmieniany tutaj: kierunek, celowanie, przerwa).
// Zwraca null, gdy gracz jest za daleko albo schowany, inaczej { damage, shot: { from, to } }.
// gun = jaka broń (zwykły policjant albo SWAT).
export function tryPoliceShot(n, player, dist, solids, rng, gun = POLICE_GUN) {
  const g = gun;
  const from = { x: n.x, y: g.gunHeight, z: n.z };
  const target = { x: player.x, y: (player.y ?? 0) + g.targetHeight, z: player.z };
  if (dist > g.range || !hasLineOfSight(from, target, solids)) {
    n.aiming = false;
    return null;
  }

  // Widzi gracza: staje, odwraca się do niego i celuje.
  n.aiming = true;
  n.moving = false;
  n.heading = Math.atan2(-(player.x - n.x), -(player.z - n.z));
  if (n.cooldown > 0) return { damage: 0, shot: null };

  n.cooldown = g.cooldown;
  const hit = rng() < g.accuracy;
  const miss = hit ? 0 : (rng() < 0.5 ? -1 : 1) * g.missSpread;
  // pudło: pocisk leci obok gracza (w bok, prostopadle do linii strzału)
  const side = { x: Math.cos(n.heading), z: -Math.sin(n.heading) };
  const to = { x: target.x + side.x * miss, y: target.y, z: target.z + side.z * miss };
  return { damage: hit ? g.damage : 0, shot: { from, to } };
}
