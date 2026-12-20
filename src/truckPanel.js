// Duże okno z przyciskami: panel świata i broń w ciężarówce oraz panel Boga w chmurach.
export const makeButton = (text, onClick) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', () => {
    button.blur(); // inaczej spacja klikałaby przycisk
    onClick(button);
  });
  return button;
};
const keepKeys = (field) => field.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation(); }); // pisanie nie włącza skrótów gry

// Suwak od 1 do most i pole, w które można wpisać dokładną liczbę.
// Suwak idzie coraz szybciej (jak potęgi), żeby przy milionach dało się też ustawić 5.
export function makeSlider(name, most, value, onChange) {
  const STEPS = 1000;
  const [label, range, exact] = ['label', 'input', 'input'].map((tag) => document.createElement(tag));
  label.className = 'truck-slider';
  Object.assign(range, { type: 'range', min: 0, max: STEPS });
  Object.assign(exact, { type: 'number', min: 1, max: most, value });
  const follow = (number) => { range.value = (Math.log(number) / Math.log(most)) * STEPS; };
  const read = () => Math.max(1, Math.min(most, Math.round(Number(exact.value)) || 1));
  range.addEventListener('input', () => {
    exact.value = Math.round(most ** (range.value / STEPS));
    onChange(read());
  });
  exact.addEventListener('input', () => {
    follow(read());
    onChange(read());
  });
  exact.addEventListener('change', () => { exact.value = read(); });
  keepKeys(exact);
  follow(value);
  label.append(name, exact, range);
  return label;
}

export function makeSearch(hint, onInput) {
  const field = document.createElement('input');
  Object.assign(field, { type: 'search', placeholder: hint, className: 'truck-search' });
  field.addEventListener('input', () => onInput(field.value.trim()));
  keepKeys(field);
  return field;
}

export function makeList(buttons) {
  const list = document.createElement('div');
  list.className = 'truck-list';
  list.append(...buttons);
  return list;
}

export function createPanel(input) {
  const root = document.getElementById('truck');
  const [panel, title, groups, closer] = ['panel', 'title', 'groups', 'close'].map((name) => root.querySelector(`.truck-${name}`));
  let open = false;

  function freeMouse() {
    input.keepOverlayHidden = true;
    document.exitPointerLock();
  }
  function grabMouse() {
    input.keepOverlayHidden = false;
    input.lock();
  }
  function close() {
    if (!open) return;
    open = false;
    panel.classList.add('hidden');
    document.body.classList.remove('big-panel');
    grabMouse();
  }
  closer.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape') close(); });

  return {
    freeMouse, grabMouse, close,
    get open() { return open; },
    // sections = [{ name, list }], list = z makeList. top = coś nad przyciskami (np. szukanie)
    show(name, sections, top = []) {
      title.textContent = name;
      groups.replaceChildren(...top, ...sections.flatMap(({ name: heading, list }) => {
        const h3 = document.createElement('h3');
        h3.textContent = heading;
        return [h3, list];
      }));
      groups.scrollTop = 0;
      if (open) return;
      open = true;
      panel.classList.remove('hidden');
      document.body.classList.add('big-panel');
      freeMouse();
    },
  };
}
