// Okienko w menu: gracz podaje nick, a serwer sprawdza, czy nikt go teraz nie używa.
import { joinGame, serverAddress } from './online.js';
import { cleanNick, nickProblem } from './nick.js';
import { loadOutfit } from './outfit.js';

const KEY = 'escooter-nick'; // ostatni nick, żeby nie wpisywać go za każdym razem
const remembered = () => {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
};
const remember = (nick) => {
  try { localStorage.setItem(KEY, nick); } catch { /* tryb prywatny: trudno, gra i tak działa */ }
};

// onReady(online) = wchodzimy do gry (online = null: gramy sami). onBack = powrót do menu.
export function createNickMenu(menu, { onReady, onBack }) {
  const panel = menu.querySelector('.menu-nick');
  const field = panel.querySelector('input');
  const enter = panel.querySelector('.nick-enter');
  const alone = panel.querySelector('.nick-alone');
  const note = panel.querySelector('.nick-note');
  let joining = false;

  const close = () => panel.classList.add('hidden');

  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (joining) return;
    const nick = cleanNick(field.value);
    note.textContent = nickProblem(nick) ?? 'Łączę z serwerem...';
    if (nickProblem(nick)) return;
    joining = true;
    enter.disabled = true;
    try {
      const online = await joinGame({ address: serverAddress(location), nick, outfit: loadOutfit(() => localStorage) });
      remember(online.nick);
      close();
      onReady(online);
    } catch (error) {
      note.textContent = error.message;
      alone.classList.toggle('hidden', error.why !== 'offline' && error.why !== 'full');
      field.select();
    } finally {
      joining = false;
      enter.disabled = false;
    }
  });
  field.addEventListener('keydown', (e) => e.stopPropagation()); // litery i spacja nie sterują grą
  alone.addEventListener('click', () => {
    if (joining) return;
    close();
    onReady(null);
  });
  panel.querySelector('.menu-back').addEventListener('click', () => {
    if (joining) return;
    close();
    onBack();
  });

  return {
    open() {
      if (!serverAddress(location)) { // nie ma jeszcze serwera w internecie
        onReady(null);
        return;
      }
      note.textContent = '';
      alone.classList.add('hidden');
      field.value = remembered();
      panel.classList.remove('hidden');
      field.focus();
    },
  };
}
