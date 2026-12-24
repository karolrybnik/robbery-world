// Moce z panelu świata w grze: co robi każdy przycisk, wybuchy, nuke i trafienia od innych graczy. Lista: powers.js.
import { PARTY, createBlasts } from './blasts.js';
import { createGod } from './godFlow.js';
import { createJets } from './jets.js';
import { landing } from './hall18.js';
import { shopArrival } from './praktiker.js';
import { aboveGround } from './pumptrack.js';
import { PARK, fromPark } from './skatepark.js';
import { wreck } from './carWreck.js';
import { blastPush, kill, knock, whole } from './knock.js';
import { scare } from './marokoLife.js';
import { distanceVolume } from './sounds.js';
import { createWrecks } from './wreckFlow.js';
import { NUKE, USUAL, cleanNuke } from './nuke.js';
import { createFelling } from './fellFlow.js';
import { createNukes } from './nukeFlow.js';
import { createRockets } from './rocketFlow.js';
import { createRescueFlow } from './rescueFlow.js';
import { cityTile } from './rybnikModel.js';
import { RUIN } from './ruins.js';
import { SPAWN } from './marokoMap.js';
import { POWERS, fresh, heal, hurt, noPowers, pressPower, rideWalls, rideWith, sizeOf, tempoOf, walkWith } from './powers.js';
import { TRUCK_DOOR } from './truck.js';
import { exitFrom, outside } from './studio.js';
import { createWaterFlow } from './waterFlow.js';
import { createWeather } from './weather.js';
import { toPoints } from './marokoMap.js';
import { roofsNear } from './church.js';

const COUNTDOWN = 5; // sekundy do wybuchu
const EXTRA = 200; // numery wraków radiowozów, które brały udział w pościgu
const SAFE_FALL = 6; // z tylu metrów upadek jeszcze nie boli
const PANIC = 55; // tak daleko od wybuchu ludzie uciekają (od strzału bliżej)
const FILMS = ['', 'grayscale(1) contrast(1.15)', 'grayscale(1) sepia(1) hue-rotate(65deg) saturate(4) brightness(1.4)', 'sepia(0.85) contrast(1.1) brightness(0.95)'];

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
  const roofs = game.map.buildings.filter((b) => b.closed || b.church).map((b) => toPoints(b.p)); // tu da się wejść, więc deszcz ma nie padać w środku
  const jets = createJets();
  const wrecks = createWrecks({ scene, blasts });
  let extras = 0;
  const siren = audio.siren();
  const boomSound = (volume = 0.8, rate = 0.28) => audio.play('boom', volume, 0.45 + rate);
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
  function landed(meters) { // upadek z dachu
    boomSound(Math.min(0.6, meters / 50), 0.9);
    shake = Math.max(shake, Math.min(0.8, meters / 30));
    if (state.shield || god.up || meters < SAFE_FALL) return;
    body = hurt(body, (meters - SAFE_FALL) * 5);
    game.say(body.down ? `💥 Auć! Upadek z ${Math.round(meters)} metrów` : '😵 Bolało!');
  }

  const farFrom = (spot) => Math.hypot(spot.x - game.player.x, spot.z - game.player.z);
  const each = (list, change) => { game.life = { ...game.life, [list]: game.life[list].map(change) }; };
  function panic(spot, radius = PANIC) {
    const { paths, rng } = game.life;
    each('walkers', (w) => (Math.hypot(w.x - spot.x, w.z - spot.z) < radius ? scare(w, spot, paths, rng) : w));
  }

  // Wszystko bliżej niż radius od spot ginie: ludzie padają, a z aut zostają płonące wraki. from = kto jest bliżej niż tyle, ten już dostał.
  // up = z jaką prędkością lecą w górę (bez tego jak od zwykłego wybuchu).
  function knockAround(spot, radius, from = 0, up = undefined) {
    const close = (t) => {
      const far = Math.hypot(t.x - spot.x, t.z - spot.z);
      return far < radius && far >= from;
    };
    const struck = game.units.filter(close);
    if (struck.length) game.endChase();
    each('cars', (c) => (!c.down && close(c) ? wreck(c, up) : c));
    each('walkers', (w) => (!w.down && close(w) ? kill(w, { ...blastPush(w, spot, radius, up), speed: w.speed }) : w));
    game.life.cars.push(...struck.map((unit) => ({ ...wreck(unit, up), police: true, extra: true, id: EXTRA + (extras++ % 8) })));
    game.bots.knock((bot) => close(bot.scooter));
  }

  // spot bez y = tuż nad ziemią w tym miejscu
  function explode(spot, size = 3, radius = 5) {
    blasts.boom({ ...aboveGround(spot, 0.6), ...spot }, size);
    const far = farFrom(spot);
    boomSound(0.9 * distanceVolume(far, 260), 0.62 - 0.1 * Math.min(3, size / 3));
    shake = Math.max(shake, 0.9 * Math.max(0, 1 - far / (14 * size)));
    knockAround(spot, radius);
    each('cars', (c) => (!c.down && Math.hypot(c.x - spot.x, c.z - spot.z) < radius * 1.8 ? { ...c, hurt: Math.min(1, (c.hurt ?? 0) + 0.45) } : c)); // sąsiednie auta zaczynają dymić
    panic(spot);
  }

  // Auto albo autobus wybucha i zostaje z niego wrak.
  function blowUp(id) {
    const car = game.life.cars.find((c) => c.id === id);
    if (!car || car.down) return;
    each('cars', (c) => (c === car ? wreck(c) : c));
    explode({ x: car.x, z: car.z }, car.bus ? 5 : 3.4, car.bus ? 6 : 4);
  }

  const feel = {
    flash: (force) => { glare = Math.max(glare, force); },
    shake: (force) => { shake = Math.max(shake, force); },
    sound: boomSound,
    knockAround, around,
    hurt: hitMe,
    throwMe(up) { // mocna bomba wyrzuca w powietrze też nas
      if (state.shield || game.away || god.up) return;
      if (game.riding) game.crash();
      else game.player = { ...game.player, vy: up, onGround: false };
    },
  };
  const nukes = createNukes({ scene, camera, blasts, game, feel });
  const felling = createFelling({ scene, blasts, audio, game, feel });
  const rockets = createRockets({ scene, blasts, onHit: (spot, dir, house, { size, radius }) => {
    explode(spot, size, radius);
    if (farFrom(spot) < radius && Math.abs(spot.y - camera.position.y) < radius) hitMe(100, '🚀 Za blisko!');
    if (house) felling.strike(house, spot, dir);
  } });

  const lost = (spot) => nukes.ruins.fallenAt(spot) || god.state.tall !== 1; // tu leżą gruzy po bombie albo miasto jest wygięte
  const rescue = createRescueFlow({ scene, blasts, audio, game, wrecks, felling, skip: (spot) => lost(spot) || state.flood });
  const setFilter = () => { canvas.style.filter = god.state.filter || FILMS[state.film]; };
  function repair() { // naprawa świata: miasto, ludzie, pogoda i wszystkie ustawienia jak dawniej
    state = noPowers();
    countdown = shake = 0;
    nukes.clear();
    felling.clear();
    rescue.clear();
    god.reset();
    wrecks.clear();
    game.life = { ...game.life, cars: game.life.cars.filter((c) => !c.extra).map(whole), walkers: game.life.walkers.map(whole) };
    game.endChase();
    game.say('🔧 Świat naprawiony');
  }
  const water = createWaterFlow({ blasts, audio, setting: () => ({ state, god: god.state }) });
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
      game.say(game.callTrain());
    },
    ramp: () => game.toggleArena('ramp'),
    track: () => game.toggleArena('track'),
    home: () => go(SPAWN),
    shop: () => {
      const store=game.map.buildings.find(b=>b.closed);
      if(store)game.goTo(shopArrival(store));
      else game.say('Brak mapy Żorskiej');
    },
    campus: () => game.goTo({x:1062,z:-17.1,heading:-1.42}),
    skate: () => game.goTo({...fromPark(-24,-12.5),heading:-Math.PI/2-PARK.turn}),
    confetti: () => blasts.burst(aboveGround(game.player, 4), { count: 700, speed: 8, up: 5, fall: 3, life: 5, palette: PARTY }),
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
    explode, blowUp, knockAround, panic, landed,
    // Dom leży w gruzach albo jest wygięty. spot = drzwi (blockDoors.js) albo miejsce.
    fallenAt: (spot) => Boolean(spot.b?.felled) || lost(spot),
    // Strzał z bazooki: muzzle = wylot lufy, from i dir = skąd i gdzie patrzymy, free = po ilu metrach coś innego niż dom.
    rocket(muzzle, from, { x, y, z }, free) {
      const house = game.away ? null : felling.aim(from, { x, y, z }, free + 1);
      const far = house?.distance ?? free;
      const [dx, dy, dz] = [from.x + x * far - muzzle.x, from.y + y * far - muzzle.y, from.z + z * far - muzzle.z];
      const length = Math.hypot(dx, dy, dz) || 1;
      const dir = { x: dx / length, y: dy / length, z: dz / length };
      if (house) felling.expect(house.b, { x: muzzle.x + dx, y: muzzle.y + dy, z: muzzle.z + dz }, dir);
      rockets.launch(muzzle, dir, length, house?.b);
    },
    arm: () => felling.warm(cityTile({ p: [game.player.x, game.player.z] })?.houses),
    felling, rescue,
    // Zastrzelony człowiek. push jak w kill (knock.js).
    shootDown: (id, push) => each('walkers', (w) => (w.id === id && !w.down ? kill(w, { ...push, speed: w.moving ? w.speed ?? w.pace : 0 }) : w)),
    // part = jaka część wytrzymałości auta już przepadła: najpierw dymi, potem się pali.
    damageCar: (id, part) => each('cars', (c) => (c.id === id && !c.down ? { ...c, hurt: Math.max(part, c.hurt ?? 0) } : c)),
    press(id) {
      state = pressPower(state, POWERS.find((p) => p.id === id));
      ACTIONS[id]?.();
      setFilter();
    },
    walk(player, dt, walls) {
      if (god.up) return god.fly(player, dt / this.tempo);
      const next = walkWith(state, player, input, dt, walls);
      return game.away ? next : water.walk(player, next, input.keys.jump, dt);
    },
    walls: (scooter, walls) => (game.away ? walls : rideWalls(state, scooter, walls, cityFor(scooter))),
    ride: (before, after, keys, dt, walls) => (game.away ? after : rideWith(state, before, after, keys, dt, walls, cityFor(before))),
    wade: (before, after, dt) => (game.away ? after : water.ride(before, after, dt)), // w Zalewie i w powodzi woda hamuje
    fun: () => ({ dance: state.dance, size: sizeOf(state) * god.state.peopleSize, carSize: god.state.carSize, people: god.state.people, cars: god.state.cars, bounce: state.bounce, time, wrecks, walls: game.walls }), // dla marokoLifeModel.js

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
        blasts.meteor(aboveGround(around(8, 60)), (spot) => {
          explode(spot, 4, 6);
          if (Math.hypot(spot.x - game.player.x, spot.z - game.player.z) < 5) hitMe(100, '☄️ Meteoryt!');
        });
      }
      untilFirework -= dt;
      if (state.fireworks && untilFirework <= 0) {
        untilFirework = 0.45;
        const palette = [PARTY[Math.floor(Math.random() * PARTY.length)], 0xffffff];
        blasts.burst(aboveGround(around(25, 70), 22 + Math.random() * 22), { count: 130, speed: 13, up: 1, fall: 4, life: 2.2, palette });
        audio.play('pistol', 0.12, 0.6);
      }
      for (const { damage, nick } of online?.takeEvents() ?? []) hitMe(damage, `💥 ${nick} Cię trafił!`);
      god.step(dt);
      nukes.step(dt);
      rockets.step(dt);
      felling.step(dt);
      if (!game.away) wrecks.step(game.life.cars, game.player, dt, blowUp);
      blasts.update(dt);
      if (weather.update(state, camera.position, dt, !game.away, nukes.heat, god.state, [...roofsNear(roofs, camera.position), ...(game.shelter ? [game.shelter] : [])])) audio.play('pistol', 0.5, 0.16); // grzmot
    },

    // Po ustawieniu kamery: błysk gaśnie, obraz się trzęsie. playing = nie ma pauzy.
    // bike = pojazd, na którym jedziemy ({ group, ecross }), albo null. up = trzymana Spacja.
    frame(dt, playing, bike, up) {
      if (!game.away) god.frame(playing ? dt : 0);
      water.frame(dt, playing && !game.away);
      rescue.sound(playing && !game.away);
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
