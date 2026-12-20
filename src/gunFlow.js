// Broń w Escooter Life (ze ściany w tajnej ciężarówce): wybór kółkiem myszy, strzelanie lewym przyciskiem. Trafienia: gunTargets.js.
import * as THREE from 'three';
import { spreadDirection } from './combat.js';
import { createFist, muzzlePosition, setWeaponView, startShot, updateFist } from './fist.js';
import { createDamage, findHit, listTargets } from './gunTargets.js';
import { createTracerPool, showPooled, updateTracerPool } from './tracer.js';
import { WEAPONS } from './weapons.js';

const OFFENCE = 4; // tyle sekund po głośnym strzale policja może nas za to ścigać
const ROCKET = { size: 3.5, radius: 5, cooldown: 0.25 }; // wybuchowe naboje

// powers = powersFlow.js, game = to samo co tam.
export function createGunFlow({ scene, camera, audio, online, powers, game }) {
  scene.add(camera); // broń w ręce wisi na kamerze
  const view = createFist(camera);
  view.group.visible = false;
  const tracers = createTracerPool(scene, 12);
  const label = document.getElementById('gun');
  const owned = [];
  let held = null; // broń w ręce albo null
  let wait = 0;
  let loud = 0;
  const countDamage = createDamage();
  const direction = new THREE.Vector3();

  function hold(id) {
    held = id;
    if (id) setWeaponView(view, id);
    label.textContent = id ? `🔫 ${WEAPONS[id].name}` : '';
    label.classList.toggle('hidden', !id);
  }

  function hit(target, damage) {
    if (target.kind === 'player') {
      online?.hit(target.id, damage);
      return;
    }
    if (!countDamage(target, damage)) return;
    if (target.kind === 'car' || target.kind === 'police') powers.explode(target, 3, 3.5);
    else powers.knockAround(target, 0.3);
  }

  function shoot(gun, third) {
    camera.getWorldDirection(direction);
    const from = camera.position;
    const skip = third ? Math.hypot(from.x - game.player.x, from.z - game.player.z) + 0.5 : 0;
    const targets = game.away ? [] : listTargets({ life: game.life, bots: game.bots.list, units: game.units, players: online?.seen() ?? [] });
    const muzzle = third ? { x: game.player.x, y: from.y - 0.6, z: game.player.z } : muzzlePosition(view);
    for (let i = 0; i < (gun.pellets ?? 1); i++) {
      const dir = spreadDirection(direction, gun.spread);
      const { target, distance } = findHit(targets, from, dir, gun.range, game.walls, skip);
      const end = { x: from.x + dir.x * distance, y: from.y + dir.y * distance, z: from.z + dir.z * distance };
      showPooled(tracers, muzzle, end);
      if (target) hit(target, gun.damage);
      if (powers.state.rockets && i === 0 && distance < gun.range) powers.explode(end, ROCKET.size, ROCKET.radius);
    }
    startShot(view);
    audio.play('pistol', gun.quiet ? 0.15 : 0.45, 0.9 + Math.random() * 0.2);
    wait = powers.state.rockets ? Math.max(gun.cooldown, ROCKET.cooldown) : gun.cooldown;
    if (!gun.quiet) loud = OFFENCE;
  }

  return {
    get held() { return held; },
    get owned() { return owned; },
    get offence() { return loud > 0 ? 'strzelanie na ulicy' : ''; },
    // Ze ściany: klik bierze broń do ręki, drugi klik odkłada.
    toggle(id) {
      const i = owned.indexOf(id);
      if (i < 0) owned.push(id);
      else owned.splice(i, 1);
      hold(i < 0 ? id : owned[0] ?? null);
    },
    // Co klatkę w czasie gry.
    step(input, dt, third) {
      wait = Math.max(0, wait - dt);
      loud = Math.max(0, loud - dt);
      if (input.wheel && owned.length) { // kółko: kolejne bronie i puste ręce
        const all = [null, ...owned];
        hold(all[(all.indexOf(held) + input.wheel + all.length) % all.length]);
      }
      const gun = WEAPONS[held];
      if (gun && wait === 0 && (gun.auto ? input.attackHeld : input.attackPressed)) shoot(gun, third);
      updateTracerPool(tracers, dt);
    },
    draw(dt, third) { updateFist(view, dt, Boolean(held) && !third); },
  };
}
