// Intro gry: sceny jedna po drugiej. Rozmowa za kasynem, napad, ucieczka motorem, wypadek i szpital.
// Liczby i napisy są w prologue.js, ucieczka w prologueChase.js, wypadek w prologueCrash.js.
import {
  START, LINES, lineAt, linesTime, BROTHER_IN, BROTHER_OUT, headingTo,
  SLOW, IMPACT, RIDE, CRASH_S, crawlStep, HOSPITAL_SPOT, smooth,
} from './prologue.js';
import { CASINO } from './fortuna.js';
import { NPC } from './npc.js';
import { createStoryUi } from './prologueUi.js';
import { createActors, drawActors, removeActors, placeBike, actor } from './prologueActors.js';
import {
  createRide, placeRiders, stepRide, stepChase, passengerEye, playerShoots, policeShoot, turnToward,
} from './prologueChase.js';
import { startCrash, stepCrash, surround } from './prologueCrash.js';
import { resetGuards, scareCrowd } from './crowd.js';
import { setWeaponView } from './fist.js';
import { startRun, runBrother, brotherShoots } from './prologueBrother.js';

const OFF = { walk: true, eye: null, roll: 0, hideHand: false, hint: '', stars: null, engine: null };
const SCARE_RADIUS = 45; // krzyki: goście kasyna uciekają

// place(spot) = postaw gracza w miejscu { x, z, yaw }.
export function createPrologue({ scene, input, hud, fist, crowd, solids, vent, sounds, getPlayer, getInventory, setInventory, place }) {
  const ui = createStoryUi();
  let phase = 'off';
  let t = 0; // sekundy od początku sceny
  let time = 0; // sekundy od początku intra (miganie kogutów)
  let actors = null;
  let ride = null;
  let crash = null;
  let kicker = null;
  let crawl = null;
  let walker = null;
  let shotTimer = 0;
  let scream = -1;
  let fastBlack = false;

  function go(next) {
    phase = next;
    t = 0;
  }

  const brother = () => actors.brother.state;
  const story = (extra) => ({ ...OFF, walk: false, ...extra });
  const placeAt = (spot) => {
    place(spot);
    Object.assign(input, { yaw: spot.yaw, pitch: spot.pitch ?? 0 });
  };

  // Krzyki z sali (napisy) i za każdym razem goście znowu uciekają.
  function screams(from) {
    const k = Math.floor((t - from) / LINES.screams[0].time);
    if (k < 0) return null;
    if (k !== scream) {
      scream = k;
      scareCrowd(crowd, CASINO, SCARE_RADIUS);
    }
    return LINES.screams[k % LINES.screams.length];
  }

  const scenes = {
    // Za kasynem: rozmowa z bratem. Można się rozglądać, ale nie chodzić.
    talk() {
      brother().heading = headingTo(brother(), getPlayer());
      ui.say(lineAt(LINES.intro, t));
      if (t >= linesTime(LINES.intro)) {
        ui.say(null);
        ui.cinema(false);
        go('kick');
      }
      return story({ hint: '' });
    },

    // Gracz kopie kratkę (F trzy razy, jak w zwykłej grze).
    kick() {
      if (vent.broken()) {
        walker = startRun(brother());
        scareCrowd(crowd, CASINO, SCARE_RADIUS);
        go('rob');
      }
      return { ...OFF, hint: 'Cel: kopnij kratkę w tylnej ścianie kasyna (podejdź i naciśnij F)' };
    },

    // Brat wbiega i strzela do ochrony, gracz zbiera pieniądze w skarbcu (trzymane E).
    rob(dt) {
      walker = runBrother(brother(), walker, BROTHER_IN, dt);
      if (walker.done) shotTimer = brotherShoots(actors, crowd, solids, shotTimer, dt);
      ui.say(lineAt(LINES.breakIn, t) ?? screams(linesTime(LINES.breakIn)));
      if (getInventory().loot > 0) {
        walker = startRun(brother());
        go('escape');
      }
      return { ...OFF, stars: 4, hint: 'Cel: wejdź przez kratkę do skarbca i trzymaj E przy $' };
    },

    // Uciekamy przez kratkę do motoru. Brat już na nim siedzi.
    escape(dt) {
      if (!ride) ride = createRide();
      if (walker) walker = runBrother(brother(), walker, BROTHER_OUT, dt);
      if (walker?.done) walker = null;
      if (!walker) placeRiders(ride, actors);
      ui.say(lineAt(LINES.loot, t)); // w ucieczce już bez krzyków
      const p = getPlayer();
      if (Math.hypot(p.x - ride.x, p.z - ride.z) < 2.5) {
        walker = null;
        placeRiders(ride, actors);
        Object.assign(input, { yaw: ride.heading, pitch: 0 });
        setInventory({ ...getInventory(), selected: 'pistol' }); // pistolet w ręce
        setWeaponView(fist, 'pistol');
        go('ride');
      }
      return { ...OFF, stars: 4, hint: 'Cel: wracaj przez kratkę do czarnego motoru!' };
    },

    // Brat prowadzi, a my strzelamy do radiowozów.
    ride(dt) {
      stepRide(ride, actors, input, dt);
      stepChase(ride, actors, dt, time);
      const eye = passengerEye(ride);
      playerShoots(ride, actors, input, fist, eye, dt, () => hud.message('Radiowóz wypadł z drogi!', 1.5));
      policeShoot(ride, actors, eye, dt);
      const [first, second] = LINES.escape;
      ui.say(t < first.time ? first : (t > 14 && t < 14 + second.time ? second : null));
      if (ride.s >= CRASH_S - RIDE.speed * IMPACT) { // zwolnione tempo zaczyna się chwilę przed uderzeniem
        crash = startCrash(ride, actors);
        ui.cinema(true);
        go('crash');
      }
      return story({ eye, stars: 4, hint: 'Lewy klik: strzelaj do radiowozów!', engine: ride.speed });
    },

    // Wypadek w zwolnionym tempie: nic nie robimy, tylko patrzymy.
    crash(dt) {
      ui.say(lineAt(LINES.crash, t * SLOW));
      const now = stepCrash(crash, ride, actors, input, t * SLOW, dt * SLOW, time);
      if (now.done) {
        crawl = { ...crash.lying };
        ui.say(null);
        ui.fadeTo(1, 0.4);
        go('black');
      }
      return story({ eye: now.eye, roll: now.roll, hideHand: true, stars: 4, engine: t * SLOW < IMPACT ? RIDE.speed * SLOW : null });
    },

    // Czarny ekran, a potem powoli widać, że dookoła stoi policja i SWAT.
    black() {
      if (!kicker && t > 0.5) kicker = surround(crash, actors);
      if (t >= 2.5) {
        ui.fadeTo(0, 2.5);
        go('crawl');
      }
      return lyingStory();
    },

    // Czołgamy się do brata (W).
    crawl(dt) {
      if (input.keys.forward) {
        crawl = crawlStep(crawl, crash.brotherLands, dt);
        crawl.moving = true;
      } else {
        crawl.moving = false;
      }
      input.yaw = turnToward(input.yaw, headingTo(crawl, crash.brotherLands), Math.min(1, dt * 2));
      input.pitch = -0.12;
      if (crawl.arrived) go('cry');
      return lyingStory(t > 1.5 ? 'W: czołgaj się do brata' : '');
    },

    cry() {
      ui.big('NIE, WSTAWAJ');
      if (t >= 3.2) {
        ui.big(null);
        crash.turnFrom = input.yaw;
        go('turn');
      }
      return lyingStory('', Math.sin(t * 9) * 0.02);
    },

    // Powoli patrzymy w prawo: tam stoi antyterrorysta.
    turn() {
      const to = headingTo(crawl, kicker.state);
      input.yaw = crash.turnFrom + (turnToward(crash.turnFrom, to, 1) - crash.turnFrom) * smooth(t / 3);
      input.pitch = -0.12 + 0.35 * smooth(t / 3);
      if (t >= 3.4) go('kicked');
      return lyingStory();
    },

    // Kopniak w twarz i czarny ekran.
    kicked() {
      const k = kicker.state;
      const toPlayer = headingTo(k, crawl);
      const step = smooth(t / 0.4) * 0.7; // krok w naszą stronę
      crash.kickFrom ??= { x: k.x, z: k.z };
      Object.assign(k, {
        x: crash.kickFrom.x - Math.sin(toPlayer) * step,
        z: crash.kickFrom.z - Math.cos(toPlayer) * step,
        heading: toPlayer, moving: t < 0.4, aiming: false, cooldown: t > 0.3 ? NPC.attackCooldown : 0,
      });
      const eye = lyingEye();
      const f = smooth((t - 0.35) / 0.25); // but leci do twarzy
      actors.boot.visible = t > 0.35;
      actors.boot.position.set(k.x + (eye.x - k.x) * f, 0.3 + (eye.y - 0.3) * f, k.z + (eye.z - k.z) * f);
      actors.boot.lookAt(eye.x, eye.y, eye.z);
      if (t >= 0.62) {
        hud.flash();
        actors.boot.visible = false;
        ui.fadeTo(1, 0);
        go('dark');
      }
      return lyingStory();
    },

    // Czarny ekran. Potem budzimy się przed szpitalem.
    dark() {
      if (actors) finishStory();
      if (t >= (fastBlack ? 0.8 : 3)) {
        ui.fadeTo(0, 2.5);
        go('hospital');
      }
      return story({ hideHand: true });
    },

    hospital() {
      ui.say(t > 1.5 ? lineAt(LINES.hospital, t - 1.5) : null);
      if (t >= 1.5 + linesTime(LINES.hospital)) {
        ui.clear();
        phase = 'off';
        hud.message('Od teraz grasz sam. Powodzenia!', 3);
        return OFF;
      }
      return story({ hideHand: true });
    },
  };

  // Leżymy na asfalcie: oczy tuż nad ziemią, trochę bujamy się przy czołganiu.
  function lyingEye() {
    const bob = crawl.moving ? Math.sin(time * 6) * 0.04 : 0;
    return { x: crawl.x, y: 0.35 + bob, z: crawl.z };
  }

  function lyingStory(hint = '', shake = 0) {
    return story({ eye: lyingEye(), roll: 0.15 + shake, hideHand: true, hint });
  }

  // Sprzątanie po intrze: znika brat, motor i policja, ochrona wraca, kratka jest nowa, łup przepadł.
  function finishStory() {
    if (actors) removeActors(actors);
    actors = null;
    ui.say(null);
    ui.big(null);
    ui.skipHint(false);
    ui.cinema(true);
    resetGuards(crowd);
    vent.repair();
    setInventory({ ...getInventory(), loot: 0 });
    placeAt(HOSPITAL_SPOT);
  }

  return {
    get active() {
      return phase !== 'off';
    },

    // Graj: zaczynamy za kasynem, ekran powoli jaśnieje.
    start() {
      actors = createActors(scene, crowd.rng, sounds);
      Object.assign(brother(), actor(START.brother.x, START.brother.z, START.brother.heading));
      ride = null;
      crash = null;
      kicker = null;
      walker = null;
      scream = -1;
      fastBlack = false;
      placeBike(actors, START.bike.x, START.bike.z, START.bike.heading);
      vent.repair();
      setInventory({ ...getInventory(), loot: 0 });
      placeAt(START.player);
      ui.cinema(true);
      ui.skipHint(true);
      ui.fadeTo(1, 0);
      ui.fadeTo(0, 2.5);
      go('talk');
    },

    // Co klatkę (dt = 0 w pauzie). Zwraca, co robi gra: { walk, eye, roll, hideHand, hint, stars }.
    update(dt) {
      if (phase === 'off') return OFF;
      if (input.skipPressed && !['dark', 'hospital'].includes(phase)) {
        fastBlack = true;
        ui.fadeTo(1, 0);
        go('dark');
      }
      time += dt;
      const result = scenes[phase](dt);
      t += dt;
      if (actors) drawActors(actors, dt * (phase === 'crash' ? SLOW : 1), time);
      return result;
    },
  };
}
