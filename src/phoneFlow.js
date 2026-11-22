// Telefon w grze (strzałka w górę): Kontakty (Lucia, Franklin), Salon (kupno drogich pojazdów)
// i Garaż (wybieramy, którym pojazdem jeździmy: przywozimy go obok siebie).
// game = obiekt gry z main.js (player, inventory, bike, riding, missions, solids, traffic, input).
import { createPhone } from './phone.js';
import { createFranklinFlow } from './franklinFlow.js';
import { VEHICLES, SALON, ownedVehicles, buyVehicle, kmh } from './garage.js';
import { createBike, specOf } from './bike.js';
import { hitsAny } from './player.js';

const icon = (id) => (VEHICLES[id].kind === 'car' ? '🚗' : '🏍️');
const price = (n) => `${n.toLocaleString('pl-PL')} $`;
const topSpeed = (id) => `do ${kmh(specOf({ model: id }).maxSpeed)} km/h`;

export function createPhoneFlow({ scene, hud, input, game, crowd, sounds, tracers }) {
  const franklin = createFranklinFlow({ scene, hud, input, crowd, sounds, tracers });

  const say = (text) => {
    hud.message(text, 3.5);
    return text;
  };

  function buy(id) {
    const result = buyVehicle(game.inventory, id);
    game.inventory = result.inventory;
    return result.message;
  }

  // Pojazd z garażu staje obok nas (przed nami, z boku albo za nami, gdzie jest miejsce).
  function deliver(id) {
    const { name } = VEHICLES[id];
    if (game.traffic.driving) return say('Najpierw wysiądź z auta (F).');
    if (game.riding) {
      game.bike = { ...game.bike, model: id, speed: 0 };
      return say(`Przesiadka: jedziesz teraz ${name}!`);
    }
    const p = game.player;
    if (Math.abs(p.y ?? 0) > 1) return say('Tutaj pojazdu nie przywiozą. Zejdź na ulicę!');
    const yaw = game.input.yaw;
    const spec = specOf({ model: id });
    const radius = spec.radius + 0.3;
    const d = spec.radius + 1.6; // tyle metrów od nas (bliżej niż mountDistance: od razu można wsiąść)
    // [do przodu, w prawo]: przód = (-sin, -cos), prawo = (cos, -sin), jak w bike.js
    const spots = [[1, 0], [0, 1], [0, -1], [-1, 0]].map(([ahead, right]) => ({
      x: p.x - Math.sin(yaw) * ahead * d + Math.cos(yaw) * right * d,
      z: p.z - Math.cos(yaw) * ahead * d - Math.sin(yaw) * right * d,
    }));
    const spot = spots.find((s) => !hitsAny({ x: s.x, y: 0, z: s.z }, game.solids, radius));
    if (!spot) return say('Tu jest za ciasno na pojazd. Wyjdź na ulicę!');
    game.bike = createBike({ x: spot.x, z: spot.z, heading: yaw, model: id });
    return say(`${name} stoi obok ciebie! Wsiądź: F`);
  }

  const pages = {
    home: () => ({
      title: 'Telefon',
      apps: [
        { page: 'contacts', icon: '📇', name: 'Kontakty' },
        { page: 'salon', icon: '🏎️', name: 'Salon' },
        { page: 'garage', icon: '🔑', name: 'Garaż' },
      ],
    }),
    contacts: () => ({
      title: 'Kontakty',
      rows: [
        {
          icon: '👩', name: 'Lucia', note: 'Przychodzi do ciebie', button: '📞', closes: true,
          action: () => say(game.missions.call(game.player)),
        },
        {
          icon: '🧢', name: 'Franklin', note: 'Kolega na napady, przyjeżdża autem', button: '📞', closes: true,
          action: () => say(franklin.call(game.player, game.solids)),
        },
      ],
    }),
    salon: () => ({
      title: 'Salon pojazdów',
      rows: SALON.map((id) => {
        const v = VEHICLES[id];
        const owned = ownedVehicles(game.inventory).includes(id);
        const missing = v.price - game.inventory.money;
        let locked = null;
        if (owned) locked = 'Już stoi w twoim garażu';
        else if (missing > 0) locked = `${price(v.price)} · brakuje ${price(missing)}`;
        return {
          icon: icon(id), name: v.name, note: `${price(v.price)} · ${topSpeed(id)}`, button: owned ? '✔' : 'Kup', locked, action: () => buy(id),
        };
      }),
    }),
    garage: () => ({
      title: 'Garaż',
      rows: ownedVehicles(game.inventory).map((id) => {
        const current = (game.bike.model ?? 'motor') === id;
        return {
          icon: icon(id), name: VEHICLES[id].name, note: topSpeed(id), button: 'Przywieź', closes: true,
          locked: current ? 'Tym jeździsz teraz' : null, action: () => deliver(id),
        };
      }),
    }),
  };
  const phone = createPhone({ input, pages, money: () => game.inventory.money });

  return {
    // world = { player, bike, riding, solids, wantedLevel }
    update(dt, world) {
      if (input.phonePressed && !phone.open) phone.show();
      franklin.update(dt, world, !game.missions.luciaNear(world));
    },
    hint: (world) => franklin.hint(world),
    heistBonus: (player) => franklin.heistBonus(player),
  };
}
