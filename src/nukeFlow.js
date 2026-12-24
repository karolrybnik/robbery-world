// Bomby z NUKE ALL w grze: zrzucanie kilku po kolei, fala, która przewraca, błysk, trzęsienie i popiół. Wygląd: nukeCloud.js.
import { LIMITS, NUKE, TOGETHER, cleanNuke, nukeDoom, nukeLasts, nukeSize, nukeSpread } from './nuke.js';
import { createNukeCloud } from './nukeCloud.js';
import { aboveGround } from './pumptrack.js';
import { createRuins } from './ruins.js';

const FAR = 230; // tyle metrów przed nami wybucha bomba o mocy 5
const HOT_SKY = 24; // tyle sekund niebo jest czerwone
const SMOKE = { count: 4, speed: 1.5, up: 0, fall: 0, life: 1.2, palette: [0xffffff, 0xcccccc, 0xff8a24] };

// feel = { flash(jak mocno), shake(jak mocno), sound(głośność, tempo), throwMe(prędkość w górę), knockAround, around }
export function createNukes({ scene, camera, blasts, game, feel }) {
  const clouds = []; // grzyby robimy dopiero, gdy są potrzebne, i używamy ich ponownie
  let waiting = []; // bomby, które jeszcze nie spadają
  let waves = []; // fale: { x, z, r (jak daleko doszła), size, spread, doom (0..1: jaka katastrofa), first }
  let untilNext = 0;
  let untilAsh = 0;
  let untilFire = 0;
  const ruins = createRuins();

  function drop({ power, count, i }) {
    let cloud = clouds.find((c) => !c.busy);
    if (!cloud) clouds.push(cloud = createNukeCloud(scene));
    const [size, spread, first] = [nukeSize(power), nukeSpread(power), i === 0];
    const yaw = camera.rotation.y + (first ? 0 : (Math.random() - 0.5) * 2.4); // pierwsza tam, gdzie patrzymy, reszta dookoła
    const far = FAR * spread * (first ? 1 : 0.8 + Math.random() * 0.9);
    const wave = { x: game.player.x - Math.sin(yaw) * far, z: game.player.z - Math.cos(yaw) * far, r: 0, size, spread, doom: nukeDoom(power), first };
    cloud.drop(wave, size, spread, Math.min(count, TOGETHER), nukeLasts(count), () => land(wave));
  }

  function land(wave) {
    const { size, spread, doom, first } = wave;
    waves.push(wave);
    if (doom) ruins.start(wave, NUKE.wave * spread, NUKE.reach * size);
    feel.flash(first ? 1.3 : 0.25); // następne błyskają słabo, żeby ekran nie migał
    feel.shake(0.8);
    feel.sound(0.7, 0.2 / spread);
    blasts.burst(aboveGround(wave, 12 * size), { count: first ? 700 : 120, speed: 75 * spread, up: 40 * spread, fall: 22, life: 5 }); // płonące odłamki
    if (first) game.say(doom ? '☢️ KATASTROFA!!!' : '☢️ BUUUUM!');
  }

  function stepWave(wave, dt) {
    const before = wave.r;
    wave.r += NUKE.wave * wave.spread * dt;
    feel.knockAround(wave, wave.r, before, wave.doom ? 12 + 16 * wave.doom : undefined);
    const far = Math.hypot(wave.x - game.player.x, wave.z - game.player.z);
    if (far < before || far >= wave.r) return;
    feel.shake(Math.min(5, 3 * wave.size)); // fala dobiegła do nas: huk i wiatr
    feel.sound(1, 0.1);
    feel.sound(1, 0.16);
    blasts.burst(aboveGround(game.player, 1), { count: wave.first ? 260 : 80, speed: 22 * wave.spread, up: 3, fall: 5, life: 2, palette: [0xcbb89a, 0x8d7f6a, 0xff9a3c] });
    if (wave.doom && wave.first) feel.throwMe(12 + 16 * wave.doom);
  }

  // Po katastrofie w ruinach dookoła wciąż coś wybucha.
  function burnRuins(dt) {
    ruins.step(dt);
    untilFire -= dt;
    if (untilFire > 0 || !ruins.fallenAt(game.player)) return;
    untilFire = 0.5 + Math.random() * 1.2;
    blasts.boom(aboveGround(feel.around(25, 110), 1.5), 3 + Math.random() * 5);
    feel.sound(0.15, 0.3);
  }

  return {
    ruins,
    clear() {
      waiting = [];
      waves = [];
      for (const cloud of clouds) cloud.clear();
      ruins.repair();
    },
    launch(setting) {
      const nuke = cleanNuke(setting);
      const bombs = Array.from({ length: nuke.count }, (_, i) => ({ ...nuke, i }));
      waiting = [...waiting, ...bombs].slice(0, LIMITS.count);
    },
    // 0..1: jak bardzo niebo jest teraz czerwone
    get heat() { return Math.max(ruins.strength * 0.7, ...clouds.map((c) => Math.min(1, 1.6 * (1 - c.age / HOT_SKY)))); },

    step(dt) {
      untilNext -= dt;
      if (waiting.length && untilNext <= 0) {
        drop(waiting.shift());
        untilNext = NUKE.gap;
      }
      for (const cloud of clouds) cloud.update(dt, (spot) => blasts.burst(spot, SMOKE));
      for (const wave of waves) stepWave(wave, dt);
      burnRuins(dt);
      waves = waves.filter((w) => w.r < NUKE.reach * w.size);
      untilAsh -= dt;
      if (untilAsh <= 0 && clouds.some((c) => c.age > 4 && c.age < NUKE.lasts - 5)) { // popiół i iskry z nieba
        untilAsh = 0.12;
        blasts.burst(aboveGround(feel.around(2, 22), 12 + Math.random() * 6), { count: 6, speed: 1.6, up: -1, fall: 0.25, life: 6, palette: [0x555555, 0x999999, 0xff8a24] });
      }
    },
  };
}
