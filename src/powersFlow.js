// Moce z panelu świata w grze: co robi każdy przycisk, wybuchy, nuke i trafienia od innych graczy. Lista: powers.js.
import { PARTY, createBlasts } from './blasts.js';
import { createGod } from './godFlow.js';
import { createJets } from './jets.js';
import { landing } from './hall18.js';
import { knock } from './knock.js';
import { NUKE, USUAL, cleanNuke } from './nuke.js';
import { createNukes } from './nukeFlow.js';
import { RUIN } from './ruins.js';
import { SPAWN } from './marokoMap.js';
import { POWERS, fresh, heal, hurt, noPowers, pressPower, rideWalls, rideWith, sizeOf, tempoOf, walkWith } from './powers.js';
import { TRUCK_DOOR } from './truck.js';
import { exitFrom, outside } from './studio.js';
import { createWeather } from './weather.js';

const COUNTDOWN = 5; // sekundy do wybuchu
const FILMS = ['', 'grayscale(1) contrast(1.15)', 'grayscale(1) sepia(1) hue-rotate(65deg) saturate(4) brightness(1.4)', 'sepia(0.85) contrast(1.1) brightness(0.95)'];
const SHOP = { x: 2803, z: 842 }; // przed wejściem do Praktikera

// game = to, co moce mogą zmieniać w grze (escooterFlow.js).
export function createPowersFlow({ scene, camera, canvas, input, audio, online, game }) {
  let state = noPowers();
  let body = fresh(); // zdrowie, gdy strzelają do nas inni
  let countdown = 0;
  let glare = 0; // biały błysk po bombie
  let shake = 0;
  let untilMeteor = 0;
  let untilFirework = 0;
  let time = 0;
  let nuke = USUAL; // moc i ilość bomb z suwaków w panelu
  const blasts = createBlasts(scene);
  const weather = createWeather(scene);
  const jets = createJets();
  const siren = audio.siren();
  const boomSound = (volume = 0.8, rate = 0.28) => audio.play('pistol', volume, rate);
  const around = (from, to) => {
    const [angle, far] = [Math.random() * Math.PI * 2, from + Math.random() * (to - from)];
    return { x: game.player.x + Math.cos(angle) * far, z: game.player.z + Math.sin(angle) * far };
  };

  function knockDown() { // inni nas przewrócili
    if (game.riding) game.crash();
    else game.player = { ...game.player, vy: 8, onGround: false };
  }
  function hitMe(damage, text) {
    if (state.shield || game.away || god.up) return;
    body = hurt(body, damage);
    if (!body.down) return;
    knockDown();
    game.say(text);
  }

  // Wszystko bliżej niż radius od spot przewraca się. from = kto jest bliżej niż tyle, ten już dostał.
  // up = z jaką prędkością lecą w górę (bez tego: ludzie padają, a auta trochę podskakują).
  function knockAround(spot, radius, from = 0, up = undefined) {
    const close = (t) => {
      const far = Math.hypot(t.x - spot.x, t.z - spot.z);
      return far < radius && far >= from;
    };
    const { life } = game;
    game.life = {
      ...life,
      cars: life.cars.map((c) => (!c.down && close(c) ? knock(c, 'car', up) : c)),
      walkers: life.walkers.map((w) => (!w.down && close(w) ? knock(w, 'walker', up) : w)),
    };
    game.bots.knock((bot) => close(bot.scooter));
    if (game.units.some(close)) game.endChase();
  }

  function explode(spot, size = 3, radius = 5) {
    blasts.boom({ y: 0.6, ...spot }, size);
    boomSound(0.5, 0.4);
    shake = Math.max(shake, 0.25);
    knockAround(spot, radius);
  }

  const feel = {
    flash: (force) => { glare = Math.max(glare, force); },
    shake: (force) => { shake = Math.max(shake, force); },
    sound: boomSound,
    knockAround, around,
    throwMe(up) { // mocna bomba wyrzuca w powietrze też nas
      if (state.shield || game.away || god.up) return;
      if (game.riding) game.crash();
      else game.player = { ...game.player, vy: up, onGround: false };
    },
  };
  const nukes = createNukes({ scene, camera, blasts, game, feel });

  const setFilter = () => { canvas.style.filter = god.state.filter || FILMS[state.film]; };
  function repair() { // naprawa świata: miasto, ludzie, pogoda i wszystkie ustawienia jak dawniej
    state = noPowers();
    countdown = shake = 0;
    nukes.clear();
    god.reset();
    const stand = (one) => ({ ...one, down: 0 });
    game.life = { ...game.life, cars: game.life.cars.map(stand), walkers: game.life.walkers.map(stand) };
    game.endChase();
    game.say('🔧 Świat naprawiony');
  }
  const god = createGod({ scene, camera, input, game, blasts, tools: { explode, launch: nukes.launch, repair, setFilter } });

  // Nad zburzonym (albo przez Boga obniżonym czy podwyższonym) miastem lata się tak, jak naprawdę wysokie są domy.
  function cityFor(scooter) {
    const tall = god.state.tall * (nukes.ruins.fallenAt(scooter) ? RUIN.height : 1);
    if (tall === 1) return game.map;
    return { find: { buildings: { near: (...spot) => game.map.find.buildings.near(...spot).map((b) => ({ ...b, h: b.h * tall })) } } };
  }

  const go = (point) => game.goTo(landing(point, game.map, game.cityWalls));
  const ACTIONS = {
    nuke: () => { countdown = COUNTDOWN; },
    launch: () => {
      game.life = { ...game.life, cars: game.life.cars.map((c) => knock(c, 'car')) };
      boomSound();
    },
    bots: () => game.bots.toggle(),
    calm: () => {
      game.endChase();
      game.say('🚓 Policja odpuszcza');
    },
    bring: () => {
      const spot = outside(4, TRUCK_DOOR);
      game.scooter = { ...game.stopped(game.scooter), ...spot, heading: exitFrom(TRUCK_DOOR).yaw };
    },
    train: () => {
      game.callTrain();
      game.say('🚆 Pociąg jedzie na najbliższą stację PKP');
    },
    ramp: () => game.toggleArena('ramp'),
    track: () => game.toggleArena('track'),
    home: () => go(SPAWN),
    shop: () => go(SHOP),
    confetti: () => blasts.burst({ ...game.player, y: 4 }, { count: 700, speed: 8, up: 5, fall: 3, life: 5, palette: PARTY }),
    god: () => god.enter(),
    reset: () => repair(),
  };

  return {
    get state() { return state; },
    get glare() { return glare; },
    god,
    get tempo() { return tempoOf(state) * god.state.tempo; },
    get nuke() { return nuke; },
    setNuke(change) { nuke = cleanNuke({ ...nuke, ...change }); },
    explode,
    knockAround,
    press(id) {
      state = pressPower(state, POWERS.find((p) => p.id === id));
      ACTIONS[id]?.();
      setFilter();
    },
    walk(player, dt, walls) {
      return god.up ? god.fly(player, dt / this.tempo) : walkWith(state, player, input, dt, walls);
    },
    walls: (scooter, walls) => (game.away ? walls : rideWalls(state, scooter, walls, cityFor(scooter))),
    ride: (before, after, keys, dt, walls) => (game.away ? after : rideWith(state, before, after, keys, dt, walls, cityFor(before))),
    fun: () => ({ dance: state.dance, size: sizeOf(state) * god.state.peopleSize, carSize: god.state.carSize, people: god.state.people, cars: god.state.cars, bounce: state.bounce, time }), // dla marokoLifeModel.js

    // Jak się lata (napis na dole ekranu, dopóki nie jesteśmy wysoko).
    hint: (scooter) => (state.fly && !game.away && scooter.hop < 3 ? 'Trzymaj SPACJĘ: lecisz w górę  ·  W: do przodu  ·  puść Spację: opadasz' : null),

    // Co klatkę w czasie gry (nie w pauzie).
    step(dt) {
      time += dt;
      body = heal(body, dt);
      if (countdown > 0) {
        const before = Math.ceil(countdown);
        countdown -= dt;
        if (countdown > 0 && (Math.ceil(countdown) !== before || before === COUNTDOWN)) game.say(`☢️ ${Math.ceil(countdown)}`);
        if (before > NUKE.drop && countdown <= NUKE.drop) { // ostatnie sekundy: bomba już spada (tylko u nas, do innych graczy jej nie wysyłamy)
          nukes.launch(nuke);
        }
      }
      untilMeteor -= dt;
      if (state.meteors && untilMeteor <= 0) {
        untilMeteor = 0.5 + Math.random() * 0.7;
        blasts.meteor({ ...around(8, 60), y: 0 }, (spot) => {
          explode(spot, 4, 6);
          if (Math.hypot(spot.x - game.player.x, spot.z - game.player.z) < 5) hitMe(100, '☄️ Meteoryt!');
        });
      }
      untilFirework -= dt;
      if (state.fireworks && untilFirework <= 0) {
        untilFirework = 0.45;
        const palette = [PARTY[Math.floor(Math.random() * PARTY.length)], 0xffffff];
        blasts.burst({ ...around(25, 70), y: 22 + Math.random() * 22 }, { count: 130, speed: 13, up: 1, fall: 4, life: 2.2, palette });
        audio.play('pistol', 0.12, 0.6);
      }
      for (const { damage, nick } of online?.takeEvents() ?? []) hitMe(damage, `💥 ${nick} Cię trafił!`);
      god.step(dt);
      nukes.step(dt);
      blasts.update(dt);
      if (weather.update(state, camera.position, dt, !game.away, nukes.heat, god.state)) audio.play('pistol', 0.5, 0.16); // grzmot
    },

    // Po ustawieniu kamery: błysk gaśnie, obraz się trzęsie. playing = nie ma pauzy.
    // bike = pojazd, na którym jedziemy ({ group, ecross }), albo null. up = trzymana Spacja.
    frame(dt, playing, bike, up) {
      if (!game.away) god.frame(playing ? dt : 0);
      const flying = state.fly && !game.away && bike;
      jets.update(flying ? bike.group : null, bike?.ecross, up ? 1 : 0, time);
      glare = Math.max(0, glare - dt / 2.5);
      shake = Math.max(0, shake - dt * 0.6);
      const force = playing ? Math.min(0.45, shake * 0.25) + (state.quake ? 0.07 : 0) : 0;
      if (force) {
        camera.position.y += (Math.random() - 0.5) * force;
        camera.rotation.z += (Math.random() - 0.5) * force * 0.25;
      }
      siren.setVolume(playing && (state.siren || countdown > 0) ? 0.1 : 0);
    },
  };
}
