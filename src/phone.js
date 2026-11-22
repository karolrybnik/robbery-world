// Ekran telefonu (strzałka w górę): aplikacje Kontakty, Salon i Garaż. Tylko wygląd i klikanie,
// co robią przyciski, mówi phoneFlow.js (pages). Na czas telefonu myszka jest wolna, a gra stoi.

// pages = { home, contacts, ... }: każda strona to funkcja zwracająca { title, apps } albo { title, rows }.
// apps = [{ page, icon, name }] (kafelki na ekranie głównym),
// rows = [{ icon, name, note, button, locked, closes, action }] (wiersze z przyciskiem; action() zwraca napis,
// locked = czemu nie można kliknąć, closes = po kliknięciu telefon się chowa).
export function createPhone({ input, pages, money }) {
  const root = document.getElementById('phone');
  const screen = root.querySelector('.phone-screen');
  const title = root.querySelector('.phone-title');
  const status = root.querySelector('.phone-status');
  const back = root.querySelector('.phone-back');
  const cash = root.querySelector('.phone-money');
  let open = false;
  let page = 'home';

  function close() {
    if (!open) return;
    open = false;
    root.classList.add('hidden');
    input.keepOverlayHidden = false;
    input.lock();
  }

  function appButton(app) {
    const button = document.createElement('button');
    button.className = 'phone-app';
    const icon = document.createElement('span');
    icon.textContent = app.icon;
    button.append(icon, app.name);
    button.addEventListener('click', () => show(app.page));
    return button;
  }

  function rowOf(row) {
    const box = document.createElement('div');
    box.className = 'phone-row';
    const icon = document.createElement('span');
    icon.className = 'phone-icon';
    icon.textContent = row.icon;
    const text = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = row.name;
    const note = document.createElement('small');
    note.textContent = row.locked ?? row.note ?? '';
    text.append(name, note);
    box.append(icon, text);
    if (row.button) {
      const button = document.createElement('button');
      button.textContent = row.button;
      button.disabled = Boolean(row.locked);
      button.addEventListener('click', () => {
        status.textContent = row.action() ?? '';
        if (row.closes) close();
        else render();
      });
      box.append(button);
    }
    return box;
  }

  function render() {
    const view = pages[page]();
    title.textContent = view.title;
    back.disabled = page === 'home';
    cash.textContent = `${money()} $`;
    if (view.apps) {
      const grid = document.createElement('div');
      grid.className = 'phone-apps';
      grid.append(...view.apps.map(appButton));
      screen.replaceChildren(grid);
    } else {
      screen.replaceChildren(...view.rows.map(rowOf));
    }
  }

  function show(next) {
    page = next;
    status.textContent = '';
    render();
  }

  back.addEventListener('click', () => show('home'));
  document.addEventListener('keydown', (e) => {
    if (open && (e.code === 'ArrowUp' || e.code === 'Escape')) close();
  });

  return {
    get open() { return open; },

    // Wyjmujemy telefon: zawsze na ekranie głównym.
    show() {
      open = true;
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
      show('home');
    },
  };
}
