// Misje na ekranie: postać Lucii, napisy z rozmową, komunikaty, podpowiedzi i kropka na mapie.
// Zasady misji są w missionLucia.js (Misja 1), missionKantor.js (Misja 2) i missionWeapon.js (Misja 3),
// a to, co Lucia robi po misjach (klawisz O), w luciaCompanion.js.
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { actor } from './prologueActors.js';
import { createStoryUi } from './prologueUi.js';
import { createLuciaTalk } from './luciaTalk.js';
import { companionShoot } from './companionShots.js';
import { isCar } from './garage.js';
import { WEAPONS, giveAway } from './weapons.js';
import {
  createLuciaMission, startLuciaMission, stepLuciaMission, isPlaying, luciaLine, luciaHint, luciaMarker,
} from './missionLucia.js';
import {
  createKantorMission, startKantorMission, stepKantorMission, kantorPlaying, kantorLine, kantorHint, kantorMarker, luciaHelpsRob,
} from './missionKantor.js';
import {
  createWeaponMission, startWeaponMission, stepWeaponMission, weaponPlaying, weaponLine, weaponHint, weaponMarker,
  canGiveWeapon, giveWeapon,
} from './missionWeapon.js';
import {
  createCompanion, canTalk, talkOptions, chooseTalk, stepCompanion, luciaHelps, heistBonus,
} from './luciaCompanion.js';
import { MISSION_IDS as IDS, isUnlocked, missionStatus } from './missionOrder.js';

// Zasady każdej misji (kolejność jest w missionOrder.js).
const MISSIONS = {
  lucia: {
    title: 'Spotkanie z Lucią', create: createLuciaMission, start: startLuciaMission, step: stepLuciaMission,
    playing: isPlaying, line: luciaLine, hint: luciaHint, marker: luciaMarker,
  },
  kantor: {
    title: 'Napad na kantor', heist: 'kantor', create: createKantorMission, start: startKantorMission, step: stepKantorMission,
    playing: kantorPlaying, line: kantorLine, hint: kantorHint, marker: kantorMarker,
  },
  weapon: {
    title: 'Daj Lucii broń', create: createWeaponMission, start: startWeaponMission, step: stepWeaponMission,
    playing: weaponPlaying, line: weaponLine, hint: weaponHint, marker: weaponMarker,
  },
};

// crowd, sounds, tracers = do strzałów Lucii. getInventory/setInventory = nasz ekwipunek (broń dla Lucii).
// refillHeist(id) = napad z misji od razu ma pieniądze (gdy misja zaczyna się od nowa).
export function createMissionFlow({ scene, hud, input, crowd, sounds, tracers, getInventory, setInventory, refillHeist = () => {} }) {
  const ui = createStoryUi();
  const talkUi = createLuciaTalk({ input });
  const states = Object.fromEntries(IDS.map((id) => [id, MISSIONS[id].create()]));
  const completed = new Set(); // ukończone misje (otwierają następne)
  let robbed = false; // właśnie udał się napad (misja sprawdza to w najbliższej klatce)
  let model = null; // Lucia (tworzymy dopiero przy pierwszym starcie misji)
  let companion = null; // Lucia po misjach (jest od końca Misji 1)
  let inCar = false; // jedziemy autem z salonu: Lucii w środku nie widać

  const playingId = () => IDS.find((id) => MISSIONS[id].playing(states[id])) ?? null;
  // Lucia z misji, która trwa, a bez misji ta po misjach.
  const shownLucia = () => (playingId() ? states[playingId()].lucia : companion);

  function draw(dt) {
    if (!model) return;
    const lucia = shownLucia();
    model.group.visible = Boolean(lucia) && !(lucia.onBike && inCar);
    if (!lucia) return;
    const { x, z, heading, moving = false, y = 0 } = lucia;
    updateNpcModel(model, { ...actor(x, z, heading), moving }, dt);
    model.group.position.y += y; // np. w kantorze stoi na 18. piętrze
  }

  // Misja 3: dajemy Lucii broń, którą trzymamy w ręce.
  function offerWeapon() {
    const id = getInventory().selected;
    const weapon = WEAPONS[id];
    const gun = weapon.kind === 'gun';
    talkUi.show('Masz coś dla mnie?', [
      { id: 'give', text: gun ? `Daj broń: ${weapon.name}` : 'Daj broń', locked: gun ? null : 'Weź broń palną do ręki (kup ją w sklepie)' },
      { id: 'close', text: 'Nic, na razie' },
    ], (choice) => {
      if (choice !== 'give') return;
      setInventory(giveAway(getInventory(), id));
      states.weapon = giveWeapon(states.weapon, id);
      hud.message(`Lucia ma teraz: ${weapon.name}`, 3);
    });
  }

  // O przy Lucii: w Misji 3 dajemy jej broń, a po misjach mówimy, co ma robić.
  function talk({ player, riding }) {
    const id = playingId();
    if (id === 'weapon' && canGiveWeapon(states.weapon, player)) return offerWeapon();
    if (id) {
      if (canTalk(states[id].lucia, player, riding)) hud.message(`Lucia: Najpierw skończmy misję „${MISSIONS[id].title}”!`, 3);
      return;
    }
    if (!canTalk(companion, player, riding)) return;
    talkUi.show('Co robimy?', talkOptions(companion), (choice) => {
      const result = chooseTalk(companion, choice);
      companion = result.companion;
      hud.message(`Lucia: ${result.reply}`, 3);
    });
  }

  // Sandbox: misja ukończona bez grania. Lucia (jeśli jeszcze jej nie ma) staje obok nas (at).
  function complete(id, at) {
    completed.add(id);
    states[id] = { ...MISSIONS[id].create(), stage: 'done' };
    if (!model) model = createNpcModel(scene, 'lucia', Math.random);
    companion = createCompanion(companion ?? { x: at.x + 1.5, z: at.z, y: at.y ?? 0 }, completed.has('weapon') || Boolean(companion?.armed));
  }


  const api = {
    count: IDS.length, // ile jest misji
    // 'locked' (najpierw poprzednia misja), 'off' (gotowa), 'playing' albo 'done'.
    status: (id) => missionStatus(IDS, completed, id, MISSIONS[id].playing(states[id])),

    start(id) {
      if (!isUnlocked(IDS, completed, id)) {
        hud.message('Misje robi się po kolei. Najpierw ukończ poprzednią!', 3);
        return;
      }
      for (const other of IDS) if (MISSIONS[other].playing(states[other])) states[other] = MISSIONS[other].create(); // naraz trwa jedna misja
      states[id] = MISSIONS[id].start(companion ?? undefined); // misja zaczyna się tam, gdzie Lucia stoi
      if (MISSIONS[id].heist) refillHeist(MISSIONS[id].heist); // nie trzeba czekać, aż napad znowu ma pieniądze
      if (!model) model = createNpcModel(scene, 'lucia', Math.random);
      ui.say(null);
      draw(0);
      hud.message(`MISJA ${IDS.indexOf(id) + 1}: ${MISSIONS[id].title}!`, 3.5);
    },

    // Złapali nas, pobili albo siedzimy w celi: misja się nie udała (można zacząć od nowa).
    fail() {
      const id = playingId();
      if (!id) return;
      states[id] = MISSIONS[id].create();
      ui.say(null);
      draw(0);
      hud.message('Misja nieudana. Zacznij ją od nowa w oknie mapy (M → Misje).', 4);
    },

    // Napad się udał (heistFlow.js): misja z kantorem idzie dalej.
    heistDone(heist) {
      if (heist.needsLucia) robbed = true;
    },

    // Kantor da się obrabować tylko z Lucią: w Misji 2 albo gdy wzięliśmy ją na napad (O).
    luciaHelps: (player) => luciaHelpsRob(states.kantor, player) || (!playingId() && luciaHelps(companion, player)),
    // Ile razy więcej łupu (napad z Lucią: więcej).
    heistBonus: (player) => (playingId() ? 1 : heistBonus(companion, player)),

    // world = { player, bike, riding, solids, wantedLevel }
    update(dt, world) {
      inCar = isCar(world.bike);
      if (input.talkPressed) talk(world);
      const id = playingId();
      if (id) {
        states[id] = MISSIONS[id].step(states[id], { ...world, robbed }, dt);
        const { event } = states[id];
        if (event === 'leftBike') hud.message('Lucia czeka, aż znowu wsiądziesz na motor.', 2.5);
        if (event === 'done') {
          completed.add(id);
          companion = createCompanion(states[id].lucia, completed.has('weapon')); // po misji Lucia zostaje i czeka na nas
          const nextId = IDS[IDS.indexOf(id) + 1];
          hud.message(nextId ? `MISJA UKOŃCZONA! Otwarta: ${MISSIONS[nextId].title}` : 'MISJA UKOŃCZONA! Pogadaj z Lucią (O).', 4);
        }
        ui.say(MISSIONS[id].line(states[id]));
      } else if (companion) {
        companion = stepCompanion(companion, world, dt);
        companion = companionShoot(companion, world, { crowd, sounds, tracers }); // na napadzie strzela do policji
      }
      robbed = false;
      draw(dt);
    },

    hint(world) {
      const id = playingId();
      if (id) return MISSIONS[id].hint(states[id], world);
      return canTalk(companion, world.player, world.riding) ? 'O: pogadaj z Lucią' : '';
    },

    // Czy O teraz otworzy rozmowę z Lucią (wtedy Franklin nie odpowiada na O).
    luciaNear: ({ player, riding }) => canTalk(shownLucia(), player, riding),

    // Telefon: Lucia przychodzi do nas i idzie za nami. Zwraca, co odpowiada.
    call(at) {
      if (!companion) return 'Lucia nie odbiera... Najpierw zagraj Misję 1 (M → Misje).';
      if (playingId()) return 'Lucia: Przecież jestem z tobą na misji!';
      const mode = companion.mode === 'stay' ? 'follow' : companion.mode;
      companion = { ...companion, x: at.x + 1.2, z: at.z + 1.2, y: at.y ?? 0, onBike: false, moving: false, mode };
      return 'Lucia: Już jestem! Idę za tobą.';
    },

    // Kropka na mapie: gdzie jechać (albo null).
    marker() {
      const id = playingId();
      return id ? MISSIONS[id].marker(states[id]) : null;
    },

    // Sandbox (komenda pominmisje): misja, która trwa, od razu jest ukończona. Zwraca jej nazwę albo null.
    skip(at) {
      const id = playingId();
      if (!id) return null;
      complete(id, at);
      ui.say(null);
      draw(0);
      return MISSIONS[id].title;
    },

    // Sandbox (komenda misja <nr>): wcześniejsze misje liczą się jako ukończone, a misja nr zaczyna się.
    jumpTo(number, at) {
      const id = IDS[number - 1];
      if (!id) return null;
      for (const before of IDS.slice(0, number - 1)) if (!completed.has(before)) complete(before, at);
      api.start(id);
      return MISSIONS[id].title;
    },
  };
  return api;
}
