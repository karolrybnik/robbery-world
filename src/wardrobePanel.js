// Prawa strona studia przy „Mojej postaci”: zakładki z szafy (WARDROBE w outfit.js).
import { TEXT_MAX, WARDROBE } from './outfit.js';
import { patternCanvas } from './riderCloth.js';
import { stickerImage } from './stickers.js';
import { createPages, make } from './studioPages.js';

// onPick(id, wartość) = gracz coś wybrał, onOpen(zakładka) = otworzył zakładkę. Zwraca show(strój).
export function createWardrobePanel(root, onPick, onOpen) {
  const { addButton, addColors, addTabs, onRefresh, refresh } = createPages(root, onPick);

  function addText(row, id) {
    const field = make('input', row);
    field.type = 'text';
    field.maxLength = TEXT_MAX;
    field.placeholder = 'Wpisz, co chcesz';
    field.addEventListener('input', () => onPick(id, field.value));
    field.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation(); }); // litery i spacja nie sterują grą
    onRefresh((outfit) => { if (field.value !== outfit[id]) field.value = outfit[id]; });
  }

  function addRow(page, { id, label, kind, options, colors, none, when }) {
    const name = make('p', page, label);
    const row = make('div', page);
    if (when) onRefresh((outfit) => [name, row].forEach((element) => element.classList.toggle('hidden', !when(outfit)))); // np. twarzy nie widać pod kaskiem
    if (none) addButton(row, id, null, 'Nic').textContent = '✕';
    if (kind === 'text') addText(row, id);
    else if (kind === 'color') addColors(row, id, colors);
    else {
      for (const option of options) {
        const button = addButton(row, id, option.id, option.name);
        if (kind === 'words') {
          button.className = 'studio-word';
          button.textContent = option.name;
        } else if (kind === 'sticker') button.style.backgroundImage = `url(${stickerImage(option.id)})`;
        else button.style.backgroundImage = `url(${patternCanvas(option.id, 0x1c1c1f, 0xf1f5f9, 128, 128).toDataURL()})`;
      }
    }
  }

  addTabs(WARDROBE, (page, { rows }) => {
    for (const row of rows) addRow(page, row);
    const hidden = make('p', page, 'Tu nic nie widać pod kaskiem. Zdejmij go w zakładce Kask.');
    onRefresh((outfit) => hidden.classList.toggle('hidden', rows.every(({ when }) => !when || when(outfit)) || rows.some(({ id }) => id === 'head')));
  }, onOpen);
  return { show: refresh };
}
