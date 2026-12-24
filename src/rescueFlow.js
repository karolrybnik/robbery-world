// Straż pożarna i karetka w grze: po wybuchu, zawaleniu domu albo postrzale przyjeżdżają na sygnale. Liczby: rescue.js, wygląd: rescueModel.js.
import * as THREE from 'three';
import { reachOf } from './fellPlan.js';
import { groundAt } from './pumptrack.js';
import { UNITS, createRescue, spraying, stepRescue } from './rescue.js';
import { createRescueUnit } from './rescueModel.js';
import { distanceVolume } from './sounds.js';

const SIREN = 0.075, HEAR = 280; // głośność tuż obok i z ilu metrów słychać
const SMOKE = 40; // tyle sekund po zawaleniu domu straż jeszcze przyjedzie (tyle dymi gruz, fellFlow.js)
const STEAM = 0xe4e9ec;

// skip(spot) = tam nikt nie przyjedzie (gruzy po bombie, powódź).
export function createRescueFlow({ scene, blasts, audio, game, wrecks, felling, skip }) {
  const slots = Object.entries(UNITS).flatMap(([type, { max }]) => Array.from({ length: max }, () => ({ type, id: null, model: createRescueUnit(scene, type) })));
  const ready = slots.every(({ model }) => model);
  const sirens = {
    fire: audio.siren({ pitch: 560, swing: 85, rate: 0.75, shape: 'square' }), // dwa tony na zmianę
    ambulance: audio.siren({ pitch: 1000, swing: 380, rate: 1.7, shape: 'sawtooth' }),
  };
  let state = createRescue();
  let time = 0;
  let untilHorn = 0;

  // Gdzie leci woda: strażacy celują w dwa miejsca, które powoli się przesuwają.
  function aimAt({ target }) {
    const { spot, kind, key } = target;
    return [0, 1].map((i) => {
      const [x, z] = [spot.x + Math.sin(time * 1.1 + i * 2) * 0.7, spot.z + Math.cos(time * 0.8 + i * 2) * 0.7];
      if (kind === 'fire') return new THREE.Vector3(x, groundAt(spot.x, spot.z) + 0.75 + 0.3 * Math.sin(time * 1.7 + i), z);
      const { middle, base } = key; // gruz: trochę w głąb od ściany
      const far = Math.hypot(middle.x - x, middle.z - z) || 1;
      return new THREE.Vector3(x + ((middle.x - x) / far) * 2.5, base + 1.9 + 0.4 * Math.sin(time + i), z + ((middle.z - z) / far) * 2.5);
    });
  }
  function water(unit, dt) {
    const aim = aimAt(unit);
    if (unit.target.kind === 'fire') wrecks.douse(unit.target.id, dt);
    else unit.target.key.age += dt; // gruzowisko szybciej przestaje dymić
    for (const spot of aim) if (Math.random() < dt * 11) blasts.fire.dust(spot, 0.75, { speed: 1.4, color: STEAM });
    return aim;
  }

  return {
    get units() { return state.units; }, // wozy, przed którymi inni ustępują i o które można się rozbić
    get crew() { return state.units.flatMap((unit) => unit.crew); },
    clear() {
      state = createRescue();
      for (const slot of slots) {
        slot.id = null;
        slot.model?.hide();
      }
    },
    // Jedna klatka. others = radiowozy i wagony. Zwraca ruch uliczny bez tych, których zabrała karetka.
    step(life, others, dt) {
      if (!ready) return life;
      time += dt;
      const ruins = [...felling.bodies.values()].filter((b) => b.landed && b.age < b.last + SMOKE).map((key) => ({ key, ring: key.ring, reach: reachOf(key.h) }));
      const streets = life.cars.some((c) => !c.police); // auta wyłączone przyciskiem: służby też nie jeżdżą
      const known = state.count;
      const next = stepRescue(state, { life, player: game.player, others, ruins, walls: game.cityWalls, skip: (spot) => !streets || skip(spot) }, dt);
      state = next.state;
      if (state.count > known && state.units.length === 1) game.say(state.units[0].type === 'fire' ? '🚒 Jedzie straż pożarna' : '🚑 Jedzie karetka');

      for (const slot of slots) if (slot.id !== null && !state.units.some((u) => u.id === slot.id)) {
        slot.id = null;
        slot.model.hide();
      }
      untilHorn -= dt;
      for (const unit of state.units) {
        const slot = slots.find((s) => s.id === unit.id) ?? slots.find((s) => s.type === unit.type && s.id === null);
        slot.id = unit.id;
        if (unit.target.kind === 'fire' && (unit.phase === 'drive' || unit.phase === 'walk')) wrecks.hold(unit.target.id);
        slot.model.draw(unit, time, dt, spraying(unit) ? water(unit, dt) : null);
        if (unit.siren && unit.stuck > 1 && untilHorn <= 0) { // ktoś stoi na drodze
          untilHorn = 2.5;
          audio.play('horn', 0.35 * distanceVolume(Math.hypot(unit.x - game.player.x, unit.z - game.player.z), 90), 1.7);
        }
      }
      return next.life;
    },
    // Co klatkę, też w pauzie: wtedy syreny milkną.
    sound(playing) {
      for (const [type, siren] of Object.entries(sirens)) {
        const near = Math.min(...state.units.filter((u) => u.type === type && u.siren).map((u) => Math.hypot(u.x - game.player.x, u.z - game.player.z)));
        siren.setVolume(playing && near < HEAR ? SIREN * distanceVolume(near, HEAR) : 0);
      }
    },
  };
}
