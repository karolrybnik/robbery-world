// Napisy i paski na ekranie: podpowiedź, zdrowie, czerwony błysk, komunikat, broń, ekwipunek.
import { WEAPONS, QUICK_SLOTS, ammoOf } from './weapons.js';

// Tekst pod bronią: dla broni palnej liczba naboi.
function weaponLabel(id, inventory) {
  const w = WEAPONS[id];
  return w.kind === 'gun' ? `${w.name} · ${ammoOf(inventory, id)} naboi` : w.name;
}

// thumbs = { id: zdjęcie broni } (pięści nie mają zdjęcia, mają ikonkę).
export function createHud(thumbs = {}) {
  const weaponEl = document.getElementById('weapon');
  const inventoryEl = document.getElementById('inventory');
  const slotsEl = document.getElementById('slots');
  const moneyEl = document.getElementById('money');
  let inventoryKey = '';
  let ownedKey = '';
  let slotEls = [];

  // Okienka ekwipunku tworzymy od nowa tylko wtedy, gdy zmieni się lista broni (np. po zakupie).
  function buildSlots(owned) {
    slotsEl.textContent = '';
    slotEls = owned.map((id, i) => {
      const el = document.createElement('div');
      el.className = 'slot';
      const picture = thumbs[id] ? `<img src="${thumbs[id]}" alt="">` : `<span class="icon">${WEAPONS[id].icon}</span>`;
      el.innerHTML = `<span class="key">${i < QUICK_SLOTS ? i + 1 : ''}</span>${picture}<span class="label"></span>`;
      slotsEl.appendChild(el);
      return el;
    });
  }

  const hint = document.getElementById('hint');
  const healthFill = document.getElementById('health-fill');
  const flashEl = document.getElementById('flash');
  const messageEl = document.getElementById('message');
  const wantedEl = document.getElementById('wanted');
  const lootEl = document.getElementById('loot');
  const heistEl = document.getElementById('heist');
  const heistLabel = heistEl.querySelector('span');
  const heistFill = heistEl.querySelector('i');
  let lootShown = -1;
  let messageTimer = 0;
  let flashTimer = 0;

  function show(el, visible) {
    el.classList.toggle('hidden', !visible);
  }

  return {
    setHint(text) {
      if (hint.textContent !== text) hint.textContent = text;
      show(hint, text !== '');
    },

    // value: 0..100
    setHealth(value) {
      healthFill.style.width = `${Math.max(0, value)}%`;
      healthFill.classList.toggle('low', value <= 30);
    },

    // Gwiazdki poszukiwania, np. ★★☆. Bez gwiazdek nic nie widać.
    setWanted(level, max) {
      const text = '★'.repeat(level) + '☆'.repeat(max - level);
      if (wantedEl.textContent !== text) wantedEl.textContent = text;
      show(wantedEl, level > 0);
    },

    // Broń w prawym dolnym rogu i okno ekwipunku (open = czy otwarte przez Tab).
    setInventory(inventory, open) {
      const key = `${inventory.selected}|${JSON.stringify(inventory.ammo)}|${inventory.money}|${open}`;
      if (inventory.owned.join() !== ownedKey) {
        ownedKey = inventory.owned.join();
        buildSlots(inventory.owned);
        inventoryKey = '';
      }
      if (key === inventoryKey) return; // nic się nie zmieniło
      inventoryKey = key;
      const current = WEAPONS[inventory.selected];
      weaponEl.textContent = `${current.icon} ${weaponLabel(inventory.selected, inventory)}`;
      moneyEl.textContent = `💵 ${inventory.money} $`;
      inventory.owned.forEach((id, i) => {
        slotEls[i].classList.toggle('selected', id === inventory.selected);
        slotEls[i].querySelector('.label').textContent = weaponLabel(id, inventory);
      });
      show(inventoryEl, open);
    },

    // Łup w torbie (pokazany tylko, gdy coś w niej jest).
    setLoot(amount) {
      if (amount === lootShown) return;
      lootShown = amount;
      lootEl.innerHTML = `🎒 Łup: ${amount} $<small>zanieś do tajnej bazy</small>`;
      show(lootEl, amount > 0);
    },

    // Pasek napadu: { name, value 0..1 } albo null.
    setHeist(progress) {
      show(heistEl, progress !== null);
      if (!progress) return;
      heistLabel.textContent = `Napad: ${progress.name} · trzymaj E`;
      heistFill.style.width = `${Math.round(progress.value * 100)}%`;
    },

    flash() {
      flashTimer = 0.25;
    },

    message(text, seconds = 2.5) {
      messageEl.textContent = text;
      messageTimer = seconds;
    },

    update(dt) {
      flashTimer = Math.max(0, flashTimer - dt);
      flashEl.style.opacity = String(flashTimer > 0 ? 0.45 * (flashTimer / 0.25) : 0);
      messageTimer = Math.max(0, messageTimer - dt);
      show(messageEl, messageTimer > 0);
    },
  };
}
