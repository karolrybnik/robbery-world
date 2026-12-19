// Prawa strona studia: zakładki Kolory, Naklejki, LED i VESC.
import { LED_COLORS, PALETTE, STICKERS, TABS, fromCss, toCss } from './studio.js';
import { stickerImage } from './stickers.js';
import { VESC, topSpeed } from './scooter.js';

const make = (tag, parent, text = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
};

// onPick(id, wartość) = gracz coś wybrał. Zwraca show(model, setup): zaznacza to, co ma wybrana hulajnoga.
export function createPanel(root, onPick) {
  const tabs = root.querySelector('.studio-tabs');
  const rows = root.querySelector('.studio-rows');
  const updates = []; // funkcje, które odświeżają przyciski

  function addButton(row, id, value, title) {
    const button = make('button', row);
    button.title = title;
    button.addEventListener('click', () => onPick(id, value));
    updates.push((model, setup) => button.classList.toggle('on', setup[id] === value));
    return button;
  }

  function addRow(page, kind, { id, label, part }) {
    make('p', page, `${label}: ${part}`);
    const row = make('div', page);
    if (kind !== 'paint') addButton(row, id, null, 'Nic').textContent = '✕';
    if (kind === 'sticker') {
      for (const { id: sticker, name } of STICKERS) addButton(row, id, sticker, name).style.backgroundImage = `url(${stickerImage(sticker)})`;
      return;
    }
    for (const color of kind === 'led' ? LED_COLORS : PALETTE) addButton(row, id, color, toCss(color)).style.background = toCss(color);
    const own = make('input', row); // dowolny inny kolor
    own.type = 'color';
    own.title = 'Własny kolor';
    own.addEventListener('input', () => onPick(id, fromCss(own.value)));
    updates.push((model, setup) => { own.value = toCss(setup[id] ?? 0xffffff); });
  }

  function addVesc(page) {
    make('p', page, 'VESC to mocny sterownik silnika.');
    const info = make('p', page);
    make('p', page, `Jazda tyłem: zatrzymaj się i trzymaj S (do ${VESC.reverse} km/h).`);
    const button = make('button', page);
    button.className = 'studio-vesc';
    let mounted = false;
    button.addEventListener('click', () => onPick('vesc', !mounted));
    updates.push((model, setup) => {
      mounted = setup.vesc;
      info.textContent = `Prędkość: ${topSpeed({ model })} → ${topSpeed({ model, vesc: true })} km/h`;
      button.textContent = mounted ? '✔ Zamontowany (kliknij, żeby zdjąć)' : '🔧 Zamontuj VESC';
      button.classList.toggle('on', mounted);
    });
  }

  const pages = TABS.map(({ label, kind, places }) => {
    const tab = make('button', tabs, label);
    const page = make('section', rows);
    if (kind === 'vesc') addVesc(page);
    else for (const place of places) addRow(page, kind, place);
    tab.addEventListener('click', () => open(page));
    return { tab, page };
  });
  function open(chosen) {
    for (const { tab, page } of pages) {
      tab.classList.toggle('on', page === chosen);
      page.classList.toggle('hidden', page !== chosen);
    }
  }
  open(pages[0].page);

  return { show: (model, setup) => updates.forEach((update) => update(model, setup)) };
}
