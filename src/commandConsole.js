// Okienko komend w trybie sandbox i w Escooter Life: klawisz ~ otwiera, wpisujemy komendę i Enter.
// Strzałka w górę przywraca poprzednią komendę. Esc albo ~ zamyka. Komendy są w commands.js.
import { runCommand } from './commands.js';

const MAX_LINES = 40; // tyle linijek najwyżej trzymamy w okienku

// game = obiekt, przez który komendy zmieniają grę (main.js).
export function createCommandConsole({ input, game }) {
  const root = document.getElementById('console');
  const log = root.querySelector('.console-log');
  const field = root.querySelector('input');
  let enabled = false; // tylko w trybie sandbox i w Escooter Life
  let run = (line) => runCommand(game, line);
  let open = false;
  const history = [];
  let back = 0; // ile komend wstecz (strzałka w górę)

  function write(text, kind) {
    const line = document.createElement('div');
    line.className = kind;
    line.textContent = text;
    log.appendChild(line);
    while (log.children.length > MAX_LINES) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function close() {
    open = false;
    root.classList.add('hidden');
    field.blur();
    input.keepOverlayHidden = false;
    input.lock();
  }

  function submit() {
    const line = field.value.trim();
    field.value = '';
    if (!line) return;
    history.push(line);
    back = 0;
    write(`> ${line}`, 'console-in');
    const result = run(line);
    if (line.toLowerCase() === 'wyczysc') log.replaceChildren();
    else write(result.text, result.ok ? 'console-ok' : 'console-bad');
  }

  // Klawisze w polu tekstowym nie sterują grą (nie idą dalej do gry).
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Enter') submit();
    if (e.code === 'Escape' || e.code === 'Backquote') {
      e.preventDefault();
      close();
    }
    if (e.code === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      back = Math.min(history.length, back + 1);
      field.value = history[history.length - back];
    }
  });
  field.addEventListener('keyup', (e) => e.stopPropagation());

  return {
    // Od teraz ~ otwiera komendy. Bez niczego = tryb sandbox, a Escooter Life podaje swoje komendy i powitanie.
    enable(other = run, hello = 'Tryb sandbox! Wpisz komendę i naciśnij Enter. Wszystkie komendy: pomoc (albo M → Komendy).') {
      enabled = true;
      run = other;
      write(hello, 'console-ok');
    },

    // Co klatkę: ~ otwiera okienko.
    check() {
      if (!enabled || open || !input.consolePressed) return;
      open = true;
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
      setTimeout(() => field.focus(), 0); // znak ~ nie wpisze się do pola
    },
  };
}
