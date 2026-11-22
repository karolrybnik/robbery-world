// Walka gracza w grze: cios (pięść, nóż) albo strzał tam, gdzie celuje kropka na środku ekranu.
// Kto dostał, liczy combat.js; tu jest animacja ręki, smugi, dźwięk i zgłaszanie przestępstw.
import { aimDirection, spreadDirection } from './combat.js';
import { startPunch, startShot, muzzlePosition } from './fist.js';
import { showPooled } from './tracer.js';
import { currentWeapon, hasAmmo, useAmmo } from './weapons.js';
import { punchCrowd, shootCrowd, scareCrowd } from './crowd.js';
import { SETTINGS } from './player.js';

export const GUNSHOT_SCARE_RADIUS = 20; // tak daleko słychać strzał (spokojni uciekają)

// onCrime(kind, knockedOut) = co zrobić z przestępstwem (gwiazdki), kind 'gunshot' = sam strzał.
export function createAttackFlow({ crowd, solids, fist, input, hud, tracers, sounds, getPlayer, getInventory, setInventory, onCrime }) {
  let timer = 0; // przerwa między ciosami/strzałami

  function reportHit(hit) {
    if (!hit) return;
    if (hit.knockedOut) hud.message('Nokaut!', 1.5);
    onCrime(hit.kind, hit.knockedOut);
  }

  // Strzelba strzela wieloma kulkami naraz.
  function shoot(weapon) {
    if (!hasAmmo(getInventory())) {
      hud.message('Brak naboi! Kup je w sklepie z bronią.', 1.5);
      return;
    }
    setInventory(useAmmo(getInventory()));
    startShot(fist);
    sounds.shot(weapon.quiet ? 0.25 : 1);
    const player = getPlayer();
    const eye = { x: player.x, y: player.y + SETTINGS.eyeHeight, z: player.z };
    const aim = aimDirection(input.yaw, input.pitch);
    const muzzle = muzzlePosition(fist);
    for (let k = 0; k < (weapon.pellets ?? 1); k++) {
      const shot = shootCrowd(crowd, eye, spreadDirection(aim, weapon.spread), weapon, solids);
      showPooled(tracers, muzzle, shot.point);
      reportHit(shot.hit);
    }
    if (weapon.quiet) return; // tłumik: nikt nie słyszy strzału
    if (scareCrowd(crowd, player, GUNSHOT_SCARE_RADIUS) > 0) sounds.gunfireScreams(); // ludzie dookoła krzyczą
    onCrime('gunshot', false); // strzał w mieście to zawsze przestępstwo
  }

  return {
    update(dt) {
      timer = Math.max(0, timer - dt);
    },

    // Lewy przycisk myszy: cios albo strzał. Na motorze nie walczymy.
    attack(riding) {
      if (riding || timer > 0) return;
      const weapon = currentWeapon(getInventory());
      timer = weapon.cooldown;
      if (weapon.kind === 'gun') {
        shoot(weapon);
        return;
      }
      startPunch(fist);
      reportHit(punchCrowd(crowd, getPlayer(), input.yaw, weapon, solids));
    },
  };
}
