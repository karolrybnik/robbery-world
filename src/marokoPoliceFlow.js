// Policja w Escooter Life na ekranie: radiowozy z kogutami, syrena i napisy. Liczby są w marokoPolice.js.
import { roadSlope } from './terrain.js';
import { createPoliceCarModel, updatePoliceCarModel } from './policeCarModel.js';
import { groundAt } from './pumptrack.js';
import { toss } from './knock.js';
import { setBurnt } from './burnt.js';
import { distanceVolume } from './sounds.js';
import { POLICE, createPolice, isChasing, offenceOf, policeText, stepPolice } from './marokoPolice.js';

const NEWS_TIME = 3.5;
const SIREN = 0.12; // głośność tuż obok

export function createPoliceFlow(scene, { walls, audio }) {
  let police = createPolice();
  let time = 0;
  let newsLeft = 0;
  const models = new Map(); // numer radiowozu → model
  const siren = audio.siren();
  const corner = document.getElementById('wanted');
  const message = document.getElementById('message');

  function news(event) {
    const text = {
      start: `🚨 Policja! ${police.reason}`,
      lost: '😎 Zgubiłeś policję!',
      caught: `🚓 Złapany! Mandat za: ${police.reason}`,
    }[event];
    if (!text) return;
    message.textContent = text;
    newsLeft = NEWS_TIME;
  }

  return {
    say(text) { // napis na środku ekranu
      message.textContent = text;
      newsLeft = NEWS_TIME;
    },
    get holding() { return police.hold > 0; }, // policjant wypisuje mandat, gracz stoi
    get units() { return police.units; }, // radiowozy poza zwykłym ruchem

    // Policja wyłączona przyciskiem: koniec pościgu i mandatu, radiowozy znikają (włączona pojawi się w update).
    clear() {
      police = createPolice();
      newsLeft = 0;
      for (const { group } of models.values()) group.visible = false;
    },

    // Jedna klatka. Zwraca { life, caught }: ruch uliczny po zmianach i czy właśnie nas złapali.
    // crime = za co jeszcze mogą nas gonić (strzelanie).
    // wrecks = wreckFlow.js: jak leżą spalone radiowozy.
    update(life, player, scooter, riding, dt, crime = '', wrecks = null) {
      time += dt;
      const speed = riding ? Math.abs(scooter.speed) * scooter.boost : 0;
      const step = stepPolice(police, life, { player, speed, offence: crime || (riding ? offenceOf(scooter) : '') }, dt, walls);
      police = step.police;
      news(step.event);
      newsLeft = Math.max(0, newsLeft - dt);

      const chasing = isChasing(police);
      for (const { group } of models.values()) group.visible = false;
      for (const car of [...step.life.cars.filter((c) => c.police), ...police.units]) {
        if (!models.has(car.id)) models.set(car.id, createPoliceCarModel(scene));
        models.get(car.id).group.visible = true;
        updatePoliceCarModel(models.get(car.id), car, time, chasing && police.units.includes(car));
        const { y, roll, pitch = 0 } = wrecks?.poseOf(car) ?? toss(car); // wrak albo wyrzucony w górę
        setBurnt(models.get(car.id).group, Boolean(car.wreck));
        models.get(car.id).group.position.y = groundAt(car.x, car.z) + y;
        const slope=roadSlope(car);
        const rotation=models.get(car.id).group.rotation;
        rotation.set(slope.pitch+pitch,rotation.y,roll+slope.roll,'YXZ');
      }
      return { life: step.life, caught: step.event === 'caught' };
    },

    // Napisy i syrena (też w czasie pauzy, wtedy cicho).
    draw(player, playing) {
      const text = policeText(police);
      corner.textContent = text;
      corner.classList.toggle('hidden', !text);
      message.classList.toggle('hidden', newsLeft <= 0);
      const loud = playing && isChasing(police) && police.hold <= 0;
      const nearest = Math.min(...police.units.map((u) => Math.hypot(u.x - player.x, u.z - player.z)));
      siren.setVolume(loud ? SIREN * distanceVolume(nearest, POLICE.viewDistance * 1.5) : 0);
    },
  };
}
