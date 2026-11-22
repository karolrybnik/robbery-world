// Menu sklepu z bronią (na ekranie): zdjęcia broni, statystyki, ceny i przyciski "Kup".
import { WEAPONS, GROUPS, SHOP_ITEMS } from './weaponCatalog.js';
import { offerFor, canAfford } from './shop.js';

// Paski statystyk: jak mocno, jak daleko i jak szybko (0..1 względem najlepszej broni).
function stats(w) {
  const damage = w.damage * (w.pellets ?? 1);
  const range = w.kind === 'gun' ? w.range : w.reach;
  return [
    ['Siła', Math.min(1, damage / 150)],
    ['Zasięg', Math.min(1, w.kind === 'gun' ? range / 300 : range / 30)],
    ['Szybkość', Math.min(1, 0.035 / w.cooldown) ** 0.4],
  ];
}

function buttonText(offer) {
  if (offer.action === 'buy') return `Kup · ${offer.price} $`;
  if (offer.action === 'ammo') return `+${offer.amount} naboi · ${offer.price} $`;
  return 'Masz ✓';
}

// thumbs = { id: obrazek }, onBuy(id), onClose().
export function createShopMenu(thumbs, { onBuy, onClose }) {
  const root = document.getElementById('shop');
  const list = root.querySelector('.shop-list');
  const moneyEl = root.querySelector('.shop-money');
  const noticeEl = root.querySelector('.shop-notice');
  root.querySelector('.shop-close').addEventListener('click', onClose);
  document.addEventListener('keydown', (e) => {
    if (!root.classList.contains('hidden') && (e.code === 'Escape' || e.code === 'KeyB')) onClose();
  });

  const buttons = {};
  for (const group of GROUPS) {
    const heading = document.createElement('h3');
    heading.textContent = group;
    list.appendChild(heading);
    const grid = document.createElement('div');
    grid.className = 'shop-grid';
    list.appendChild(grid);
    for (const id of SHOP_ITEMS.filter((item) => WEAPONS[item].group === group)) {
      const w = WEAPONS[id];
      const card = document.createElement('div');
      card.className = 'shop-card';
      const bars = stats(w)
        .map(([label, value]) => `<div class="bar"><span>${label}</span><i style="width:${Math.round(value * 100)}%"></i></div>`)
        .join('');
      const extra = [w.auto ? 'seria' : '', w.pellets ? 'śrut' : '', w.quiet ? 'tłumik' : ''].filter(Boolean).join(' · ');
      card.innerHTML = `<img src="${thumbs[id]}" alt=""><b>${w.name}</b><small>${extra}</small>${bars}<button></button>`;
      const button = card.querySelector('button');
      button.addEventListener('click', () => onBuy(id));
      buttons[id] = button;
      grid.appendChild(card);
    }
  }

  function refresh(inventory) {
    moneyEl.textContent = `💵 ${inventory.money} $`;
    for (const [id, button] of Object.entries(buttons)) {
      const offer = offerFor(inventory, id);
      button.textContent = buttonText(offer);
      button.disabled = !canAfford(inventory, id);
      button.classList.toggle('owned', offer.action === 'owned');
    }
  }

  return {
    show(inventory) {
      noticeEl.textContent = 'Wybierz broń. Kupiona broń od razu trafia do ręki.';
      refresh(inventory);
      root.classList.remove('hidden');
    },
    hide() {
      root.classList.add('hidden');
    },
    // Po zakupie: nowe ceny i przyciski, napis z wynikiem.
    update(inventory, message, ok) {
      refresh(inventory);
      noticeEl.textContent = message;
      noticeEl.classList.toggle('bad', !ok);
    },
  };
}
