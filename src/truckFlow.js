// Tajna ciężarówka: kod, otwieranie drzwi, chodzenie w środku i panele (świat, broń). Miejsca: truck.js, moce: powers.js.
import * as THREE from 'three';
import { createPlayer, SETTINGS } from './player.js';
import { stepWalker } from './marokoMap.js';
import { atDoor, exitFrom, outside } from './studio.js';
import { GUNS } from './commands.js';
import { LIMITS } from './nuke.js';
import { GROUPS, POWERS, powerLabel } from './powers.js';
import { CODE_LENGTH, ENTRY, TRUCK_DOOR, codeFits, ladderEnd, roomWalls, spotNear } from './truck.js';
import { openTruckDoor } from './truckModel.js';
import { buildTruckRoom } from './truckRoom.js';
import { createPanel, makeButton, makeList, makeSlider } from './truckPanel.js';
import { WEAPONS } from './weapons.js';

const OPENING = 1.2; // tyle sekund otwierają się drzwi
const FADE = 0.35;
const HOVER = 'lightbeex'; // na tym lecimy po wejściu na latający motocykl

// game = { player, goOut(miejsce), ride(model, miejsce) } z escooterFlow.js
export function createTruck({ input, audio, powers, guns, game }) {
  const root = document.getElementById('truck');
  const find = (name) => root.querySelector(`.truck-${name}`);
  const [pad, digits, keys, black] = ['pad', 'digits', 'keys', 'black'].map(find);
  const panel = createPanel(input);
  const { freeMouse, grabMouse } = panel;
  const hint = document.getElementById('hint');
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 60);
  camera.rotation.order = 'YXZ';
  const walls = roomWalls();
  let mode = 'street'; // 'street', 'code' (klawiatura), 'opening' (drzwi), 'inside'
  let unlocked = false; // kod wystarczy wpisać raz, do odświeżenia strony
  let typed = '';
  let room = null; // budujemy dopiero przy pierwszym wejściu
  let walker = null;
  let spot = null; // miejsce, przy którym działa F
  let time = 0;
  let dark = 0; // jak bardzo jest ciemno (0..1)

  const beep = (rate) => audio.play('pistol', 0.08, rate);

  function showTyped(bad = false) {
    digits.textContent = bad ? 'ZŁY KOD' : '●'.repeat(typed.length).padEnd(CODE_LENGTH, '–');
    digits.classList.toggle('bad', bad);
  }
  function closePad() {
    mode = 'street';
    pad.classList.add('hidden');
    grabMouse();
  }
  function type(key) {
    if (mode !== 'code') return;
    if (typed.length < CODE_LENGTH) typed += key;
    beep(3);
    showTyped();
    if (typed.length < CODE_LENGTH) return;
    const good = codeFits(typed);
    typed = '';
    if (!good) {
      showTyped(true);
      beep(0.8);
      return;
    }
    unlocked = true;
    closePad();
    startOpening();
  }
  function erase() {
    typed = '';
    showTyped();
  }

  function startOpening() {
    mode = 'opening';
    time = 0;
    audio.play('pistol', 0.2, 0.35);
  }
  function enter() {
    mode = 'inside';
    room ??= buildTruckRoom();
    walker = { ...createPlayer({ x: ENTRY.x, y: 0, z: ENTRY.z }), onGround: true };
    input.yaw = ENTRY.yaw;
    input.pitch = 0;
    document.body.classList.add('in-truck');
  }
  // then = co zrobić na ulicy zamiast zwykłego wyjścia drzwiami.
  function leave(then = () => game.goOut(exitFrom(TRUCK_DOOR))) {
    panel.close();
    mode = 'street';
    dark = 1;
    document.body.classList.remove('in-truck');
    openTruckDoor(0);
    then();
  }

  // --- panele ---
  function showWorld() {
    const buttons = new Map();
    const refresh = () => {
      for (const [power, button] of buttons) {
        button.textContent = `${power.icon} ${powerLabel(powers.state, power)}`;
        button.classList.toggle('on', Boolean(powers.state[power.id]));
      }
    };
    const press = (power) => {
      beep(2);
      const before = game.player;
      powers.press(power.id);
      refresh();
      if (power.out) leave(game.player === before ? undefined : () => {}); // teleport sam postawił nas gdzie indziej
    };
    panel.show('PANEL ZARZĄDZANIA ŚWIATEM', GROUPS.map((group) => ({
      name: group.name,
      list: makeList(group.powers.flatMap((power) => {
        const button = makeButton('', () => press(power));
        button.classList.toggle('danger', Boolean(power.danger));
        buttons.set(power, button);
        if (power.id !== 'nuke') return button;
        const { power: force, count } = powers.nuke;
        return [
          button,
          makeSlider('💥 Moc bomby', LIMITS.power, force, (value) => powers.setNuke({ power: value })),
          makeSlider('🔢 Ilość bomb', LIMITS.count, count, (value) => powers.setNuke({ count: value })),
        ];
      })),
    })));
    refresh();
  }
  function showGuns() {
    const kinds = [...new Set(GUNS.map((id) => WEAPONS[id].group))];
    panel.show('BROŃ ZE ŚCIANY', kinds.map((name) => ({
      name,
      list: makeList(GUNS.filter((id) => WEAPONS[id].group === name).map((id) => {
        const button = makeButton(`${WEAPONS[id].icon} ${WEAPONS[id].name}`, () => {
          guns.toggle(id);
          button.classList.toggle('on', guns.owned.includes(id));
        });
        button.classList.toggle('on', guns.owned.includes(id));
        return button;
      })),
    })));
  }

  function use({ id }) {
    if (id === 'world') showWorld();
    else if (id === 'guns') showGuns();
    else if (id === 'exit') leave();
    else if (id === 'bike') {
      leave(() => {
        if (!powers.state.fly) powers.press('fly');
        game.ride(HOVER, { ...outside(5, TRUCK_DOOR), heading: exitFrom(TRUCK_DOOR).yaw });
      });
    } else {
      walker = { ...walker, ...ladderEnd(id) };
      input.yaw = Math.PI; // plecami do drabinki
      dark = 1;
    }
  }

  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✕']) {
    keys.append(makeButton(key, () => { if (key === 'C') erase(); else if (key === '✕') closePad(); else type(key); }));
  }
  document.addEventListener('keydown', (e) => {
    if (mode !== 'code') return;
    if (e.code === 'Escape') {
      closePad();
      return;
    }
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (digit) type(digit[1]);
    if (e.code === 'Backspace') erase();
  });

  return {
    get active() { return mode !== 'street'; },
    hint: (player) => (atDoor(player, TRUCK_DOOR) ? (unlocked ? 'F  wejdź do ciężarówki' : 'F  wpisz kod') : null),

    // F przy drzwiach. Zwraca true, gdy zajęliśmy się tym klawiszem.
    tryEnter(player) {
      if (!input.usePressed || !atDoor(player, TRUCK_DOOR)) return false;
      if (unlocked) startOpening();
      else {
        mode = 'code';
        erase();
        pad.classList.remove('hidden');
        freeMouse();
      }
      return true;
    },

    // Co klatkę: drzwi, chodzenie w środku i F.
    step(dt) {
      if (mode === 'opening') {
        time += dt;
        openTruckDoor(Math.min(1, time / (OPENING - FADE)));
        dark = Math.max(0, (time - OPENING + FADE) / FADE);
        if (time >= OPENING) enter();
      } else dark = Math.max(0, dark - dt / FADE);
      black.style.opacity = Math.min(1, dark);
      if (mode !== 'inside') return;
      input.mapPressed = false;
      if (!input.locked) return;
      room.spin(dt);
      walker = stepWalker(walker, input, dt, walls);
      spot = spotNear(walker);
      if (!spot || !input.usePressed) return;
      input.usePressed = false; // żeby to samo F nie zadziałało jeszcze na ulicy
      use(spot);
    },

    // Dostaje widok z ulicy, a oddaje to, co trzeba narysować.
    frame(dt, street) {
      if (mode !== 'inside') return street;
      hint.textContent = spot?.hint ?? '';
      hint.classList.toggle('hidden', !spot || panel.open);
      camera.aspect = street.camera.aspect;
      camera.updateProjectionMatrix();
      camera.position.set(walker.x, walker.y + SETTINGS.eyeHeight, walker.z);
      camera.rotation.set(input.pitch, input.yaw, 0);
      return { scene: room.scene, camera };
    },
  };
}
