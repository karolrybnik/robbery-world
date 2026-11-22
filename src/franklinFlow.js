// Franklin na ekranie: jego postać (zielona koszulka), auto, którym przyjeżdża, rozmowa (O) i strzały.
// Zasady są w franklin.js.
import { createNpcModel, updateNpcModel } from './npcModel.js';
import { actor } from './prologueActors.js';
import { createLuciaTalk } from './luciaTalk.js';
import { carModel } from './vehicleModel.js';
import { companionShoot } from './companionShots.js';
import { canTalk, talkOptions, chooseTalk, heistBonus } from './luciaCompanion.js';
import { FRANKLIN_TALK, createFranklin, callFranklin, stepFranklin, franklinHere } from './franklin.js';

export function createFranklinFlow({ scene, hud, input, crowd, sounds, tracers }) {
  const talkUi = createLuciaTalk({ input });
  let franklin = createFranklin();
  let body = null; // postać i auto tworzymy przy pierwszym telefonie
  let car = null;

  function draw(dt) {
    if (!body) return;
    car.visible = Boolean(franklin.car);
    if (franklin.car) {
      car.position.set(franklin.car.x, 0, franklin.car.z);
      car.rotation.y = franklin.car.heading;
    }
    const buddy = franklinHere(franklin);
    body.group.visible = Boolean(buddy) && !buddy.onBike; // w czasie jazdy siedzi z tyłu (nie widać go)
    if (!body.group.visible) return;
    updateNpcModel(body, { ...actor(buddy.x, buddy.z, buddy.heading), moving: buddy.moving }, dt);
    body.group.position.y += buddy.y ?? 0;
  }

  function talk() {
    const buddy = franklinHere(franklin);
    talkUi.show('Co robimy?', talkOptions(buddy, FRANKLIN_TALK), (choice) => {
      const result = chooseTalk(franklinHere(franklin), choice, FRANKLIN_TALK);
      franklin = { ...franklin, buddy: result.companion };
      hud.message(`Franklin: ${result.reply}`, 3);
    }, 'Franklin');
  }

  return {
    // Telefon do Franklina. Zwraca jego odpowiedź.
    call(player, solids) {
      const result = callFranklin(franklin, player, solids);
      franklin = result.franklin;
      if (!body && franklin.car) {
        body = createNpcModel(scene, 'franklin', Math.random, true);
        car = carModel('suv');
        scene.add(car);
      }
      return result.reply;
    },

    // world = { player, bike, riding, solids, wantedLevel }. canTalkNow = O nie jest teraz dla Lucii.
    update(dt, world, canTalkNow) {
      const buddy = franklinHere(franklin);
      if (input.talkPressed && canTalkNow && canTalk(buddy, world.player, world.riding)) talk();
      franklin = stepFranklin(franklin, world, dt);
      if (franklin.event === 'arrived') hud.message('Franklin jest na miejscu! Idzie z tobą na napad (O: pogadaj z nim).', 3.5);
      if (franklinHere(franklin)) franklin = { ...franklin, buddy: companionShoot(franklin.buddy, world, { crowd, sounds, tracers }) };
      draw(dt);
    },

    hint({ player, riding }) {
      if (franklin.stage === 'driving') return 'Franklin jedzie do ciebie...';
      return canTalk(franklinHere(franklin), player, riding) ? 'O: pogadaj z Franklinem' : '';
    },

    // Napad z Franklinem: więcej łupu (gdy jest blisko i wzięliśmy go na napad).
    heistBonus: (player) => heistBonus(franklinHere(franklin), player),
  };
}
