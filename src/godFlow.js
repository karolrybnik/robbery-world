// Tryb Boga: latanie w chmurach, panel z 450 opcjami i co robi każda z nich. Lista: god.js, wygląd: godModel.js.
import { city, paintCity } from './cityShader.js';
import { GOD_GROUPS, findPlace, flyGod, isPicked, lookSpot, noGod, pickGod, searchGod, throwSpeed } from './god.js';
import { createGodModel } from './godModel.js';
import { landing } from './hall18.js';
import { knock } from './knock.js';
import { SPAWN } from './marokoMap.js';
import { createPlayer, getMoveDirection } from './player.js';
import { aboveGround } from './pumptrack.js';
import { createPanel, makeButton, makeList, makeSearch } from './truckPanel.js';

const WIDE = 90; // gdy czegoś jest dużo, spada w takim kole (metry)
const DROP_GAP = 0.12; // co tyle sekund następny piorun, meteoryt albo wybuch

// tools = { explode, launch(bomba), repair(), setFilter() } z powersFlow.js
export function createGod({ scene, camera, input, game, blasts, tools }) {
  const model = createGodModel(scene);
  const panel = createPanel(input);
  let state = noGod();
  let up = false; // czy jesteśmy w chmurach
  let shown = GOD_GROUPS[0]; // otwarty dział
  let jobs = []; // rzeczy do zrobienia po kolei
  let untilJob = 0;

  const target = () => lookSpot(game.player, input.yaw, input.pitch);
  const near = (spot, wide) => {
    const [angle, far] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * wide];
    return { x: spot.x + Math.cos(angle) * far, z: spot.z + Math.sin(angle) * far };
  };
  // count razy po kolei: pierwszy dokładnie tam, gdzie patrzymy, reszta dookoła.
  function many(count, run) {
    const spot = target();
    jobs = [...jobs, ...Array.from({ length: count }, (_, i) => () => run(i ? near(spot, WIDE) : spot))].slice(0, 300);
  }
  function land(point) {
    const spot = landing(point, game.map, game.cityWalls) ?? SPAWN;
    up = false;
    game.player = { ...createPlayer({ x: spot.x, y: 0, z: spot.z }), onGround: true };
    input.pitch = 0;
  }
  const throwAll = (list, kind, metres) => game.life[list].map((one) => knock(one, kind, throwSpeed(metres)));

  const ACTS = {
    repair: () => tools.repair(),
    down: () => land(game.player),
    downThere: () => land(target()),
    statue: (icon) => {
      const spot = target();
      model.statue(icon, spot);
      tools.explode(spot, 4, 8);
    },
    bolt: (count) => many(count, (spot) => {
      model.bolt(spot);
      tools.explode(spot, 2, 6);
    }),
    meteor: (count) => many(count, (spot) => blasts.meteor(aboveGround(spot), () => tools.explode(spot, 5, 9))),
    boom: (count) => many(count, (spot) => tools.explode(spot, 7, 12)),
    nuke: (bomb) => tools.launch(bomb),
    firework: (color) => many(10, (spot) => {
      blasts.burst(aboveGround(near(spot, 20), 30 + Math.random() * 45), { count: 170, speed: 17, up: 1, fall: 4, life: 2.6, palette: [color, color, '#ffffff'] });
    }),
    throwPeople: (metres) => { game.life = { ...game.life, walkers: throwAll('walkers', 'walker', metres) }; },
    throwCars: (metres) => { game.life = { ...game.life, cars: throwAll('cars', 'car', metres) }; },
    go: (name) => { game.player = { ...game.player, ...findPlace(game.map, name) }; },
  };

  function apply() { // ustawienia, które od razu widać na karcie graficznej
    for (const kind of ['grass', 'roads', 'houses', 'leaves']) paintCity(kind, state[kind]);
    city.cityTall.value.set(state.tall, state.trees);
    city.cityShape.value = state.shape;
    tools.setFilter();
  }
  function choose(option) {
    if (option.act) {
      panel.close(); // żeby od razu to zobaczyć
      ACTS[option.act](option.value);
      return;
    }
    state = pickGod(state, option);
    if (option.field === 'height') game.player = { ...game.player, y: state.height };
    apply();
  }

  function showPanel() {
    const list = makeList([]);
    const show = (options) => {
      const buttons = options.map((option) => makeButton(option.name, () => {
        choose(option);
        light();
      }));
      const light = () => buttons.forEach((button, i) => button.classList.toggle('on', isPicked(state, options[i])));
      options.forEach((option, i) => buttons[i].classList.toggle('danger', option.act === 'repair'));
      light();
      list.replaceChildren(...buttons);
    };
    const tabs = GOD_GROUPS.map((group) => makeButton(group.name, () => {
      shown = group;
      mark();
      show(group.options);
    }));
    const mark = () => tabs.forEach((tab, i) => tab.classList.toggle('on', GOD_GROUPS[i] === shown));
    mark();
    show(shown.options);
    const search = makeSearch('🔎 Szukaj, np. pizza, kurczak, pioruny, czerwony', (text) => show(text ? searchGod(text) : shown.options));
    panel.show('PANEL BOGA', [{ name: 'Opcje', list }, { name: 'Działy', list: makeList(tabs) }], [search]);
  }

  return {
    get up() { return up; },
    get state() { return state; },
    enter() {
      const { x, z } = game.player;
      if (game.riding) {
        game.riding = false;
        game.scooter = game.stopped(game.scooter);
      }
      game.endChase();
      up = true;
      game.player = { ...createPlayer({ x, y: state.height, z }), onGround: false };
      input.pitch = -0.45;
      game.say('☁️ Jesteś Bogiem!');
    },
    // Cofa wszystko, co zmienił Bóg.
    reset() {
      state = noGod();
      jobs = [];
      model.clearStatues();
      apply();
    },
    hint: () => (up ? 'F  panel Boga (450 opcji)  ·  W A S D leć  ·  Spacja wyżej  ·  Shift niżej' : null),
    // Krok lotu zamiast chodzenia. dt = prawdziwy czas, żeby Bóg nie zwalniał razem ze światem.
    fly(player, dt) {
      if (input.usePressed) {
        input.usePressed = false;
        showPanel();
      }
      return flyGod(player, getMoveDirection(input.keys, input.yaw), input.keys, state.speed, dt);
    },
    step(dt) {
      untilJob -= dt;
      if (!jobs.length || untilJob > 0) return;
      jobs.shift()();
      untilJob = DROP_GAP;
    },
    frame(dt) {
      city.cityTime.value += dt;
      city.cityGod.value.set(game.player.x, game.player.z);
      model.update(state, game.life, game.player, camera.position, up, dt);
    },
  };
}
