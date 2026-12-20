// Pociąg w grze: komendy (klawisz `), wchodzenie na dach (F) i jazda. Liczby: train.js i railway.js.
import { runCommand } from './commands.js';
import { STATIONS, nearestStation } from './railway.js';
import { besideTrain, callTrain, carPoses, climbDown, climbOn, stepOnTrain, stepTrain, trainBodies } from './train.js';
import { createTrainModel } from './trainModel.js';

const ok = (text) => ({ ok: true, text });
const COMMANDS = [
  { name: 'spawntrain', help: 'pociąg przyjeżdża na najbliższą stację', run: (game) => ok(game.spawn()) },
  { name: 'removetrain', help: 'pociąg znika', run: (game) => ok(game.remove()) },
  { name: 'pomoc', help: 'lista komend', run: () => ok(COMMANDS.map((c) => `${c.name}: ${c.help}`).join(' | ')) },
  { name: 'wyczysc', help: 'czyści okienko', run: () => ok('') },
];

// commands = okienko komend (commandConsole.js).
export function createTrainFlow({ scene, input, commands, getPlayer }) {
  const model = createTrainModel(scene);
  let train = null;
  let cars = []; // gdzie są teraz wagony

  function place(next) {
    train = next;
    cars = next ? carPoses(next) : [];
    model.update(cars);
  }

  const game = {
    spawn() {
      const { index, distance } = nearestStation(getPlayer());
      place(callTrain(index));
      return `🚆 Pociąg jedzie na stację ${STATIONS[index].name}, ${Math.round(distance)} m od ciebie (stacje są na mapie). Esc zamyka okienko. Przy pociągu F = wejście na dach.`;
    },
    remove() {
      place(null);
      return 'Pociąg zniknął';
    },
  };
  commands.enable((line) => runCommand(game, line, COMMANDS), 'Wpisz spawntrain i naciśnij Enter, a przyjedzie pociąg. Wszystkie komendy: pomoc.');

  const near = (player) => Boolean(train) && (Boolean(player.train) || besideTrain(cars, player));

  return {
    spawn: game.spawn,
    // Auta i ludzie stają przed pociągiem, a hulajnoga się od niego odbija.
    get bodies() { return train ? trainBodies(train) : []; },
    step(dt) {
      commands.check();
      if (train) place(stepTrain(train, dt));
    },
    // Na dachu: krok razem z pociągiem. null = gracz nie jest na pociągu.
    walk(player, dt) {
      if (!train || !player.train) return null;
      const next = stepOnTrain(player, input, dt, cars);
      input.yaw += next.turn; // w zakręcie głowa skręca razem z wagonem
      return next.player;
    },
    // F: na dach albo na dół. null = pociągu tu nie ma.
    climb(player) {
      if (!near(player)) return null;
      return player.train ? climbDown(player, cars) : climbOn(player, cars);
    },
    hint(player) {
      if (!near(player)) return null;
      return player.train ? 'F  zejdź z pociągu' : 'F  wejdź na dach pociągu';
    },
  };
}
