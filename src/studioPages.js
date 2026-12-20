// Wspólne klocki paneli w studiu: zakładki i rzędy przycisków. Korzystają z nich studioPanel.js (hulajnogi) i wardrobePanel.js (postać).
import { fromCss, toCss } from './studio.js';

export const make = (tag, parent, text = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
};

// onPick(id, wartość) = gracz coś wybrał. refresh(...args) woła wszystkie funkcje z onRefresh(...): odświeża przyciski.
export function createPages(root, onPick) {
  const tabs = root.querySelector('.studio-tabs');
  const rows = root.querySelector('.studio-rows');
  const updates = [];

  function addButton(row, id, value, title) {
    const button = make('button', row);
    button.title = title;
    button.addEventListener('click', () => onPick(id, value));
    updates.push((setup) => button.classList.toggle('on', setup[id] === value));
    return button;
  }

  function addColors(row, id, colors) {
    for (const color of colors) addButton(row, id, color, toCss(color)).style.background = toCss(color);
    const own = make('input', row); // dowolny inny kolor
    own.type = 'color';
    own.title = 'Własny kolor';
    own.addEventListener('input', () => onPick(id, fromCss(own.value)));
    updates.push((setup) => { own.value = toCss(setup[id] ?? 0xffffff); });
  }

  // list = zakładki z label. fill(page, tab) wypełnia stronę, onOpen(tab) = gracz otworzył zakładkę.
  function addTabs(list, fill, onOpen = () => {}) {
    const pages = list.map((tab) => {
      const button = make('button', tabs, tab.label);
      const page = make('section', rows);
      fill(page, tab);
      button.addEventListener('click', () => open(tab));
      return { tab, button, page };
    });
    function open(chosen) {
      for (const { tab, button, page } of pages) {
        button.classList.toggle('on', tab === chosen);
        page.classList.toggle('hidden', tab !== chosen);
      }
      onOpen(chosen);
    }
    open(list[0]);
  }

  return { addButton, addColors, addTabs, onRefresh: (update) => updates.push(update), refresh: (...args) => updates.forEach((update) => update(...args)) };
}
