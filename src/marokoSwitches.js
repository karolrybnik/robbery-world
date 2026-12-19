// Przyciski na górze ekranu w Escooter Life: policja, przechodnie i auta (włącz / wyłącz).
// W czasie gry myszka jest złapana, więc działają też klawisze 1, 2 i 3.
import { fillCars, fillWalkers } from './marokoLife.js';
import { addPatrols } from './marokoPolice.js';

export const SWITCHES = [
  { id: 'police', label: '🚓 Policja' },
  { id: 'walkers', label: '🚶 Przechodnie' },
  { id: 'cars', label: '🚗 Auta' },
];

// Usuwa z ulicy to, co wyłączone, albo dokłada nowe w pobliżu gracza.
export function switchLife(life, id, on, player) {
  if (id === 'walkers') return on ? fillWalkers({ ...life, walkers: [] }, player) : { ...life, walkers: [] };
  const police = id === 'police';
  const rest = { ...life, cars: life.cars.filter((car) => Boolean(car.police) !== police) };
  if (!on) return rest;
  return police ? addPatrols(rest, player) : fillCars(rest, player);
}

// onSwitch(id, on) = gracz coś włączył albo wyłączył.
export function createSwitches(onSwitch) {
  const box = document.getElementById('switches');
  const buttons = SWITCHES.map(({ id, label }, i) => {
    const button = document.createElement('button');
    let on = true;
    const show = () => {
      button.textContent = `${i + 1}  ${label}: ${on ? 'WŁ.' : 'WYŁ.'}`;
      button.classList.toggle('off', !on);
    };
    button.addEventListener('click', () => {
      on = !on;
      show();
      button.blur(); // inaczej spacja w grze klikałaby przycisk
      onSwitch(id, on);
    });
    show();
    box.append(button);
    return button;
  });
  return { press: (slot) => buttons[slot]?.click() }; // slot = input.slotPressed (-1 = nic)
}
