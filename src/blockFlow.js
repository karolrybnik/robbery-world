// Wchodzenie do bloków: drzwi, winda, mieszkania, dach i skok z dachu. Liczby: blockPlan.js, blockInside.js, blockLift.js.
import { atDoor } from './studio.js';
import { groundAt } from './pumptrack.js';
import { nearestDoor } from './blockDoors.js';
import { blockKit, showBlock } from './blockModel.js';
import { aimed, createVisit, hintFor, inLift, onRoof, press, stepVisit, worldOf } from './blockInside.js';

const WIDE = 1.5; // szerokość drzwi, w które trzeba trafić
const KEEP = 6; // tyle sekund po wyjściu wnętrze jeszcze jest (murek na dachu, gdy spadamy)

// fallen(e) = czy ten dom właśnie leży w gruzach, onLanding(ile metrów) = gracz spadł z dachu.
export function createBlocks({ scene, input, audio, fallen, onLanding }) {
  let visit = null;
  let model = null;
  let since = 0;
  let falling = 0; // z jak wysoka lecimy
  const look = () => ({ yaw: input.yaw, pitch: input.pitch });

  function clear() {
    model?.remove();
    model = null;
  }
  // Wnętrze liczy wysokość od morza, a reszta gry od ziemi pod graczem.
  function toWorld(player) {
    const { x, y, z } = worldOf(visit);
    return { ...player, x, z, block: true, y: y - groundAt(x, z), vy: visit.me.vy, onGround: visit.me.onGround };
  }

  return {
    get visit() { return visit; },
    get inside() { return Boolean(visit); },
    get shelter() { return visit && !onRoof(visit) ? visit.ring : null; }, // tu nie pada

    // Co klatkę, gdy idziemy pieszo. null = nie jesteśmy w bloku.
    walk(player, dt) {
      if (!visit) {
        since += dt;
        if (since > KEEP) clear();
        if (falling && player.onGround) {
          onLanding(falling);
          falling = 0;
        }
        const near = blockKit() && player.y < 0.8 && nearestDoor(player, 2);
        if (!near || fallen(near.e) || !atDoor(player, { ...near.e, width: WIDE })) return null;
        clear();
        visit = createVisit(near.e, blockKit().shape);
        model = showBlock(scene, visit);
        audio.play('clack', 0.5, 0.6);
      }
      if (fallen(visit.e)) { // dom się wali: ledwo zdążyliśmy wybiec
        const { x, z, out, b } = visit.e;
        const far = b.felled ? 7 : 3; // gruz z jednego domu leci dalej, a całe miasto po bombie siada na miejscu
        const spot = { x: x + out[0] * far, z: z + out[1] * far };
        falling = onRoof(visit) ? worldOf(visit).y - groundAt(spot.x, spot.z) : 0; // z dachu zrzuca nas na ulicę
        visit = null;
        clear(); // wnętrze znika razem z domem
        return { ...player, ...spot, block: false, y: falling, vy: 2, onGround: false };
      }
      if (input.usePressed || (input.attackPressed && inLift(visit))) {
        const before = visit;
        visit = press(visit, look(), !input.usePressed);
        if (visit !== before) audio.play('pistol', 0.05, 3);
        input.usePressed = input.attackPressed = false;
      }
      const step = stepVisit(visit, input, dt);
      visit = step.visit;
      if (step.event === 'ding') audio.play('bell', 0.35, 0.8);
      if (step.event === 'start') audio.play('clack', 0.25, 0.5);
      if (!step.out) return toWorld(player);
      const { out } = step;
      visit = null;
      since = 0;
      if (!out.fell) {
        audio.play('clack', 0.5, 0.6);
        return { ...player, block: false, x: out.x, z: out.z, y: 0, vy: 0, onGround: true };
      }
      falling = out.worldY - groundAt(out.x, out.z);
      return { ...player, block: false, x: out.x, z: out.z, y: falling, vy: out.vy, onGround: false };
    },

    draw() { if (visit) model.update(visit, aimed(visit, look())); },
    hint(player) {
      if (visit) return hintFor(visit, look()) || null;
      const near = blockKit() && player.y < 0.8 && nearestDoor(player, 5);
      return near && !fallen(near.e) ? '🏢 Wejdź w drzwi, żeby zobaczyć klatkę schodową' : null;
    },
    leave() { // teleport albo tor: od razu na zewnątrz
      visit = null;
      falling = 0;
      clear();
    },
  };
}
