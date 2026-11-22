// Okienko rozmowy z Lucią (klawisz O): pytanie i przyciski do klikania.
// Na czas rozmowy myszka jest wolna (jak na mapie), a gra stoi.
export function createLuciaTalk({ input }) {
  const root = document.getElementById('lucia-talk');
  const question = root.querySelector('.talk-question');
  const whoLabel = root.querySelector('.talk-who');
  const list = root.querySelector('.talk-options');
  let open = false;

  function close() {
    if (!open) return;
    open = false;
    root.classList.add('hidden');
    input.keepOverlayHidden = false;
    input.lock();
  }

  document.addEventListener('keydown', (e) => {
    if (open && (e.code === 'KeyO' || e.code === 'Escape')) close();
  });

  return {
    get open() { return open; },

    // options = [{ id, text, locked }] (locked = czemu jeszcze nie można, albo null). choose(id) = kliknięty przycisk.
    // who = kto mówi (Lucia albo Franklin).
    show(text, options, choose, who = 'Lucia') {
      question.textContent = text;
      whoLabel.textContent = `${who}:`;
      list.replaceChildren(...options.map((o) => {
        const button = document.createElement('button');
        button.textContent = o.text;
        button.disabled = Boolean(o.locked);
        if (o.locked) {
          const note = document.createElement('small');
          note.textContent = o.locked;
          button.append(note);
        }
        button.addEventListener('click', () => {
          close();
          choose(o.id);
        });
        return button;
      }));
      open = true;
      input.keepOverlayHidden = true;
      document.exitPointerLock();
      root.classList.remove('hidden');
    },
  };
}
