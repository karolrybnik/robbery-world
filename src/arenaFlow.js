// Wejście na tor (Shift + J) i na rampę (Shift + K) oraz powrót dokładnie tam, gdzie byliśmy. Miejsca: arenas.js.
import { ARENAS } from './arenas.js';
import { reachable } from './scooterFleet.js';

// game = stan gry z escooterFlow.js (player, scooter, riding, walls, life...).
export function createArenas({ scene, input, fleet, cityWalls, lifeModel, game }) {
  const built = {}; // bariery toru i rampy, gdy już tam byliśmy
  let home = null; // na torze i rampie: gdzie wrócimy do miasta (arena = gdzie jesteśmy)

  return {
    get home() { return home; },
    get label() { return home && ARENAS[home.arena].label; },
    toggle(name) { // zawsze na hulajnodze
      if (home?.arena === name) {
        const { x, z, heading } = home.scooter;
        game.scooter = { ...game.stopped(game.scooter), x, z, heading };
        game.player = home.player;
        game.riding = home.riding;
        input.yaw = home.yaw;
        game.walls = cityWalls;
        home = null;
        lifeModel.update(game.life, game.player, 0);
      } else {
        if (!home) {
          if (!game.riding && reachable(game.player, fleet) >= 0) game.current = reachable(game.player, fleet); // pieszo: najbliższa hulajnoga albo ostatnia
          home = { player: game.player, scooter: game.scooter, riding: game.riding, yaw: input.yaw };
        }
        home.arena = name;
        game.endChase();
        lifeModel.update({ ...game.life, cars: [], walkers: [] }, game.player, 0); // na torze nikogo nie ma
        const arena = ARENAS[name];
        if (!built[name]) { // budujemy dopiero przy pierwszym wejściu
          arena.build(scene);
          built[name] = arena.makeWalls();
        }
        game.walls = built[name];
        game.goTo(arena.start);
      }
      input.pitch = 0;
    },
  };
}
