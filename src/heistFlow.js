// Napady w czasie gry: trzymane E przy znaku $, łup w torbie, chowanie łupu w tajnej bazie.
import {
  createHeists, updateHeists, heistNear, waitTime, heistProgress, addLoot, stashLoot, refill,
} from './heist.js';
import { createHeistMarkers, updateHeistMarkers } from './heistModel.js';
import { BASEMENT } from './villa.js';

// getInventory/setInventory = ekwipunek gracza, onAlarm(heist) = co zrobić, gdy zaczyna się napad,
// canRob(heist, player) = czy wolno tu rabować (kantor tylko z Lucią), onLoot(heist) = napad się udał,
// bonus(player) = ile razy więcej łupu (z Lucią i Franklinem więcej).
export function createHeistFlow(scene, {
  hud, getInventory, setInventory, onAlarm, canRob = () => true, onLoot = () => {}, bonus = () => 1,
}) {
  let state = createHeists();
  const markers = createHeistMarkers(scene);
  let inBase = false;

  return {
    // Jedna klatka napadu. holding = czy gracz trzyma E.
    update(player, holding, dt) {
      const near = heistNear(player);
      const result = updateHeists(state, player, holding && (!near || canRob(near, player)), dt);
      state = result.state;
      if (result.started) {
        onAlarm(result.started);
        hud.message(`Napad: ${result.started.name}! Alarm!`, 2);
      }
      if (result.cancelled) hud.message('Napad przerwany!', 1.5);
      if (result.finished) {
        const reward = Math.round(result.finished.reward * bonus(player));
        const extra = reward > result.finished.reward ? ' Z ekipą więcej!' : '';
        setInventory(addLoot(getInventory(), reward));
        hud.message(`Łup: +${reward} $!${extra} Zanieś go do tajnej bazy.`, 3);
        onLoot(result.finished);
      }
    },

    // Napad od razu do zrobienia, bez czekania (misja z tym napadem zaczyna się od nowa).
    refill(id) {
      state = refill(state, id);
    },

    // W piwnicy willi łup zamienia się w pieniądze.
    checkBase(player) {
      const now = player.y < BASEMENT.ceiling - 0.5;
      if (now && getInventory().loot > 0) {
        const stashed = stashLoot(getInventory());
        setInventory(stashed.inventory);
        hud.message(`Schowano łup: +${stashed.amount} $! 💰`, 3);
      } else if (now && !inBase) {
        hud.message('Tajna baza! 💰', 2);
      }
      inBase = now;
    },

    // Podpowiedź przy znaku $ (albo pusty tekst).
    hint(player) {
      const near = heistNear(player);
      if (!near || state.active) return '';
      if (!canRob(near, player)) return `${near.name}: tylko razem z Lucią (Misja 2 albo O → Chodź zrobić napad)`;
      const wait = waitTime(state, near);
      return wait > 0 ? `${near.name}: pusto, wróć za ${Math.ceil(wait)} s` : `Trzymaj E: napad (${near.name}, ${near.reward} $)`;
    },

    draw(time) {
      hud.setLoot(getInventory().loot);
      hud.setHeist(heistProgress(state));
      updateHeistMarkers(markers, state, time);
    },
  };
}
