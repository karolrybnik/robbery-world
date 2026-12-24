// Ruch na ulicy w Escooter Life: auta, przechodnie, boty i policja ruszają się, a gracz nie może przez nich przejść.
import { pushAlong, stepLife } from './marokoLife.js';
import { slide } from './marokoMap.js';
import { SETTINGS } from './player.js';
import { SCOOTER } from './scooter.js';
import { hitCar } from './scooterCrash.js';

// game = to samo co w powersFlow.js: stan gry, który stąd czytamy i zmieniamy. Zwraca krok(dt, from), from = gdzie gracz był przed tą klatką.
export function createLiveStreet({ game, police, bots, train, powers, guns, lifeModel }) {
  return (dt, from) => {
    if (powers.state.freeze) return lifeModel.update(game.life, game.player, 0, powers.fun());
    const patrol = police.update(game.life, game.player, game.scooter, game.riding, dt, guns.offence, powers.fun().wrecks);
    if (patrol.caught) game.scooter = game.stopped(game.scooter);
    const others = [...police.units, ...train.bodies]; // radiowozy w pościgu i wagony
    const helped = powers.rescue.step({ ...patrol.life, gates: train.gates }, others, dt); // straż i karetka
    const { crew } = powers.rescue;
    const big = [...others, ...powers.rescue.units];
    bots.step(game.player, { ...helped, cars: [...helped.cars, ...big] }, dt);
    const { riders } = bots;
    game.life = stepLife(helped, game.player, dt, [...big, ...riders, ...crew]);
    const { life, player, riding, scooter } = game;
    const above = player.train || player.block || powers.god.up || (riding && scooter.hop > 3); // nad głowami nikogo nie potrąci
    const bump = above ? {} : pushAlong({ cars: [...life.cars, ...big], walkers: [...life.walkers, ...riders, ...crew] }, from, player, riding ? SCOOTER.radius : SETTINGS.radius);
    if (bump.dx || bump.dz) game.player = { ...player, ...slide(player, bump.dx, bump.dz, game.walls) };
    if (riding) {
      if (bump.car && !bump.car.down && hitCar(scooter, bump.car, from)) game.crash();
      game.scooter = { ...game.scooter, x: game.player.x, z: game.player.z, speed: bump.car ? Math.min(game.scooter.speed, 2) : game.scooter.speed };
    }
    lifeModel.update(game.life, game.player, dt, powers.fun());
  };
}
