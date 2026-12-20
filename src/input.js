// Klawiatura i myszka: zapamiętuje, co jest wciśnięte i gdzie patrzy gracz.
import { applyMouseLook } from './player.js';

// e.code działa tak samo przy każdym układzie klawiatury.
const KEY_MAP = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyE: 'rob', // trzymane E: napad
  KeyG: 'surrender', // trzymane G: poddaj się policji
  KeyK: 'steal', // trzymane K: ukradnij auto
  ControlLeft: 'wheelie', // hulajnoga: jazda na tylnym kole
  ControlRight: 'wheelie',
  F1: 'oneHand', // trzymane w czasie wheelie: jedna ręka
  F2: 'leg', // trzymane: noga za ramę (hulajnoga) albo podskakiwanie na siedzeniu (e-cross)
  KeyQ: 'noHands', // trzymane w czasie wheelie na e-crossie: bez rąk
  KeyR: 'stand', // ...stanie na siedzeniu
  KeyC: 'clock', // ...12 o'clock, motocykl w pionie
  ArrowUp: 'flipFront', // trzymane w powietrzu: salto do przodu (Q i R działają tam też)
  ArrowDown: 'flipBack', // ...salto do tyłu
  ArrowLeft: 'spinLeft', // ...obrót w lewo
  ArrowRight: 'spinRight', // ...obrót w prawo
};

const BROWSER_KEYS = ['F3', 'F4', 'F6', 'F7', 'F10'];

function releaseAllKeys(keys) {
  for (const name of Object.keys(keys)) keys[name] = false;
}

export function createInput(canvas, overlay) {
  const state = {
    keys: { forward: false, back: false, left: false, right: false, jump: false, run: false, rob: false, surrender: false, steal: false, wheelie: false, oneHand: false, leg: false, noHands: false, stand: false, clock: false, flipFront: false, flipBack: false, spinLeft: false, spinRight: false },
    yaw: 0,
    pitch: 0,
    locked: false, // true = myszka "złapana" przez grę, gramy
    usePressed: false, // F wciśnięte (jednorazowo); gra to "zjada" w następnej klatce
    attackPressed: false, // lewy przycisk myszy (jednorazowo), tak samo jak F
    attackHeld: false, // lewy przycisk wciąż trzymany (broń automatyczna strzela seriami)
    rightHeld: false, // prawy przycisk trzymany (wheelie: przód wyżej)
    wheeliePressed: false, // Ctrl: poderwij koło hulajnogi (jednorazowo)
    shopPressed: false, // B: otwórz sklep z bronią (jednorazowo)
    mapPressed: false, // M: otwórz mapę (jednorazowo)
    rideMapPressed: false, // N: mapa w czasie jazdy hulajnogą (jednorazowo)
    trackPressed: false, // Shift + J: tor do jazdy hulajnogą, wejście i wyjście (jednorazowo)
    rampPressed: false, // Shift + K: wielka rampa, wejście i wyjście (jednorazowo)
    botsPressed: false, // Shift + B: boty w Escooter Life (jednorazowo)
    viewPressed: false, // V: widok z oczu albo z trzeciej osoby w Escooter Life (jednorazowo)
    talkPressed: false, // O: pogadaj z Lucią (jednorazowo)
    consolePressed: false, // ~: okienko komend w sandboxie (jednorazowo)
    keepOverlayHidden: false, // true, gdy myszkę zwolnił sklep (wtedy nie pokazujemy ekranu pauzy)
    inventoryPressed: false, // Tab: otwórz/zamknij ekwipunek (jednorazowo)
    slotPressed: -1, // klawisz 1, 2 albo 3 → 0, 1, 2 (jednorazowo); -1 = nic
    wheel: 0, // kółko myszy: 1 = w dół (następna broń), -1 = w górę (jednorazowo)
    skipPressed: false, // Enter: pomiń intro (jednorazowo)
  };

  // Klawisze 1-9 nad literami i na klawiaturze numerycznej.
  const slotOf = (code) => {
    const match = /^(Digit|Numpad)([1-9])$/.exec(code);
    return match ? Number(match[2]) - 1 : -1;
  };

  function setKey(e, pressed) {
    const action = KEY_MAP[e.code];
    if (!action) return;
    state.keys[action] = pressed;
    e.preventDefault();
  }

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault(); // Tab nie przeskakuje po stronie
    // Skróty przeglądarki (Ctrl + litera, F3 = szukanie) zabierają myszkę i pauzują grę. F5, F11 i F12 działają dalej.
    if (state.locked && (e.ctrlKey || BROWSER_KEYS.includes(e.code)) && e.code !== 'F5') e.preventDefault();
    if (state.locked && !e.repeat) {
      if (KEY_MAP[e.code] === 'wheelie') state.wheeliePressed = true;
      if (e.code === 'KeyF') state.usePressed = true;
      if (e.code === 'Tab') state.inventoryPressed = true;
      if (e.code === 'KeyB') state.shopPressed = true;
      if (e.code === 'KeyM') state.mapPressed = true;
      if (e.code === 'KeyN') state.rideMapPressed = true;
      if (e.code === 'KeyJ' && e.shiftKey) state.trackPressed = true;
      if (e.code === 'KeyK' && e.shiftKey) state.rampPressed = true;
      if (e.code === 'KeyB' && e.shiftKey) state.botsPressed = true;
      if (e.code === 'KeyV') state.viewPressed = true;
      if (e.code === 'KeyO') state.talkPressed = true;
      if (e.code === 'ArrowUp') state.phonePressed = true; // telefon
      if (e.code === 'Backquote') state.consolePressed = true;
      if (e.code === 'Enter') state.skipPressed = true;
      if (slotOf(e.code) !== -1) state.slotPressed = slotOf(e.code);
    }
    setKey(e, true);
  });
  document.addEventListener('keyup', (e) => setKey(e, false));

  overlay.addEventListener('click', () => state.lock());

  // Łapie myszkę (np. po kliknięciu ekranu startowego albo zamknięciu sklepu).
  state.lock = async () => {
    try {
      await canvas.requestPointerLock();
    } catch {
      // Niektóre okienka podglądu nie pozwalają "złapać" myszki.
      const hint = overlay.querySelector('.start');
      if (hint) hint.textContent = `Tu nie da się złapać myszki. Otwórz grę w Chrome: ${location.href}`;
      overlay.classList.remove('hidden');
    }
  };

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    overlay.classList.toggle('hidden', state.locked || state.keepOverlayHidden);
    if (!state.locked) {
      releaseAllKeys(state.keys); // pauza: postać się zatrzymuje
      state.attackHeld = false;
      state.rightHeld = false;
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (state.locked && e.button === 0) {
      state.attackPressed = true;
      state.attackHeld = true;
    }
    if (state.locked && e.button === 2) state.rightHeld = true;
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.attackHeld = false;
    if (e.button === 2) state.rightHeld = false;
  });

  document.addEventListener('contextmenu', (e) => {
    if (state.locked) e.preventDefault(); // prawy klik w grze nie otwiera menu
  });

  document.addEventListener('wheel', (e) => {
    if (state.locked && e.deltaY !== 0) state.wheel = Math.sign(e.deltaY);
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.locked) return;
    const look = applyMouseLook(state, e.movementX, e.movementY);
    state.yaw = look.yaw;
    state.pitch = look.pitch;
  });

  // Na końcu klatki: jednorazowe naciśnięcia zostały już obsłużone.
  state.clearPresses = () => {
    state.usePressed = false;
    state.wheeliePressed = false;
    state.attackPressed = false;
    state.inventoryPressed = false;
    state.slotPressed = -1;
    state.wheel = 0;
    state.shopPressed = false;
    state.mapPressed = false;
    state.rideMapPressed = false;
    state.trackPressed = false;
    state.rampPressed = false;
    state.botsPressed = false;
    state.viewPressed = false;
    state.talkPressed = false;
    state.phonePressed = false;
    state.consolePressed = false;
    state.skipPressed = false;
  };

  return state;
}
