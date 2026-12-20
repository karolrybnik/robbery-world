// Prawa strona studia: zakładki Kolory, Naklejki, LED i VESC.
import { LED_COLORS, PALETTE, STICKERS, TABS, partOf } from './studio.js';
import { stickerImage } from './stickers.js';
import { createPages, make } from './studioPages.js';
import { VESC, topSpeed } from './scooter.js';
import { SCOOTERS } from './scooterTypes.js';

// onPick(id, wartość) = gracz coś wybrał. Zwraca show(model, setup): zaznacza to, co ma wybrana hulajnoga.
export function createPanel(root, onPick) {
  const { addButton, addColors, addTabs, onRefresh, refresh } = createPages(root, onPick);

  function addRow(page, kind, place) {
    const { id, label } = place;
    const name = make('p', page);
    const row = make('div', page);
    onRefresh((setup, model) => {
      const part = partOf(place, SCOOTERS[model]);
      name.textContent = `${label}: ${part}`;
      for (const element of [name, row]) element.classList.toggle('hidden', !part);
    });
    if (kind !== 'paint') addButton(row, id, null, 'Nic').textContent = '✕';
    if (kind === 'sticker') {
      for (const { id: sticker, name } of STICKERS) addButton(row, id, sticker, name).style.backgroundImage = `url(${stickerImage(sticker)})`;
      return;
    }
    addColors(row, id, kind === 'led' ? LED_COLORS : PALETTE);
  }

  function addVesc(page) {
    make('p', page, 'VESC to mocny sterownik silnika.');
    const info = make('p', page);
    make('p', page, `Jazda tyłem: zatrzymaj się i trzymaj S (do ${VESC.reverse} km/h).`);
    const button = make('button', page);
    button.className = 'studio-vesc';
    let mounted = false;
    button.addEventListener('click', () => onPick('vesc', !mounted));
    onRefresh((setup, model) => {
      mounted = setup.vesc;
      info.textContent = `Prędkość: ${topSpeed({ model })} → ${topSpeed({ model, vesc: true })} km/h`;
      button.textContent = mounted ? '✔ Zamontowany (kliknij, żeby zdjąć)' : '🔧 Zamontuj VESC';
      button.classList.toggle('on', mounted);
    });
  }

  addTabs(TABS, (page, { kind, places }) => {
    if (kind === 'vesc') addVesc(page);
    else for (const place of places) addRow(page, kind, place);
  });
  return { show: (model, setup) => refresh(setup, model) };
}
