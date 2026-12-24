// Kolej w grze: pociągi jeżdżą same po prawdziwych torach, komendy (klawisz `), wchodzenie na dach (F) i jazda. Liczby: timetable.js, train.js i railway.js.
import { runCommand } from './commands.js';
import { groundAt } from './pumptrack.js';
import { nearestStation, rails } from './railway.js';
import { createTimetable } from './timetable.js';
import { besideTrain, carPoses, climbDown, climbOn, stepOnTrain, trainBodies } from './train.js';
import { createTrainModel } from './trainModel.js';
import { createTrainSound } from './trainSound.js';

const ok = (text) => ({ ok: true, text });
const COMMANDS = [
  { name: 'spawntrain', help: 'pociąg przyjeżdża na najbliższą stację', run: (game) => ok(game.spawn()) },
  { name: 'removetrain', help: 'pociągi znikają albo wracają', run: (game) => ok(game.remove()) },
  { name: 'pomoc', help: 'lista komend', run: () => ok(COMMANDS.map((c) => `${c.name}: ${c.help}`).join(' | ')) },
  { name: 'wyczysc', help: 'czyści okienko', run: () => ok('') },
];
const CLOSE = 260; // z takiej odległości wagony są przeszkodą dla aut i gracza

// commands = okienko komend (commandConsole.js). audio = dźwięki gry.
export function createTrainFlow({ scene, input, commands, audio, getPlayer }) {
  const model = createTrainModel(scene);
  const sound = createTrainSound(audio);
  const timetable = rails().routes.length ? createTimetable() : null;
  let running = Boolean(timetable);
  let moving = []; // { train, cars } wszystkich pociągów

  const place = () => {
    moving = running ? timetable.trains.map((train) => ({ train, cars: carPoses(train) })) : [];
    model.update(moving.flatMap(({ cars }) => cars), getPlayer());
  };
  const game = {
    spawn() {
      const station = nearestStation(getPlayer());
      if (!station) return 'Nie udało się wczytać mapy kolei, więc pociągów dziś nie ma.';
      running = true;
      const train = timetable.call(station.name);
      place();
      if (!train) return `Tor na stacji ${station.name} jest zajęty. Spróbuj za chwilę.`;
      return `🚆 Pociąg ${rails().routes[train.route].name} jedzie na stację ${station.name}, ${Math.round(station.distance)} m od ciebie (stacje są na mapie). Przy pociągu F = wejście na dach.`;
    },
    remove() {
      running = Boolean(timetable) && !running;
      place();
      return running ? 'Pociągi znowu jeżdżą' : 'Pociągi zniknęły. Wpisz removetrain jeszcze raz, a wrócą.';
    },
  };
  commands.enable((line) => runCommand(game, line, COMMANDS), 'Wpisz spawntrain i naciśnij Enter, a przyjedzie pociąg. Wszystkie komendy: pomoc.');

  // Pociąg, na którym jesteśmy albo przy którym stoimy.
  const near = (player) => (player.train ? moving.find(({ train }) => train.id === player.train.id) : moving.find(({ cars }) => besideTrain(cars, player)));

  return {
    spawn: game.spawn,
    get gates() { return running ? timetable.gates : []; },
    // Auta i ludzie stają przed pociągiem, a hulajnoga się od niego odbija.
    get bodies() {
      const { x, z } = getPlayer();
      return moving.flatMap(({ train, cars }) => trainBodies(train, cars.filter((car) => Math.hypot(car.x - x, car.z - z) < CLOSE)));
    },
    step(dt) {
      commands.check();
      if (!running) return void sound.update([], getPlayer(), []);
      timetable.step(dt, getPlayer());
      place();
      sound.update(moving, getPlayer(), timetable.gates);
    },
    // Na dachu: krok razem z pociągiem. null = gracz nie jest na pociągu.
    walk(player, dt) {
      if (!player.train) return null;
      const one = near(player);
      if (!one) return { ...player, train: undefined }; // pociąg zniknął: spadamy na ziemię
      const next = stepOnTrain(player, input, dt, one.cars, groundAt);
      input.yaw += next.turn; // w zakręcie głowa skręca razem z wagonem
      if (next.player.train) next.player.train.id = one.train.id;
      return next.player;
    },
    // F: na dach albo na dół. null = pociągu tu nie ma.
    climb(player) {
      const one = near(player);
      if (!one) return null;
      if (player.train) return climbDown(player, one.cars);
      const up = climbOn(player, one.cars, groundAt);
      up.train.id = one.train.id;
      return up;
    },
    hint(player) {
      if (!near(player)) return null;
      return player.train ? 'F  zejdź z pociągu' : 'F  wejdź na dach pociągu';
    },
  };
}
