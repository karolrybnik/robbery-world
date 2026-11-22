// Intro na ekranie: napisy z rozmową, wielki napis na środku, pasy jak w kinie i ściemnianie ekranu.
const NAMES = { brat: 'Brat:', ty: 'Ty:', lucia: 'Lucia:', tlo: '' };

export function createStoryUi() {
  const subtitle = document.getElementById('subtitle');
  const big = document.getElementById('story-big');
  const cinema = document.getElementById('cinema');
  const skip = document.getElementById('skip');
  const fade = document.getElementById('fade');
  let shown = null;

  const show = (el, visible) => el.classList.toggle('hidden', !visible);

  return {
    // line = { who, text } albo null (nic nie mówią).
    say(line) {
      if (line === shown) return;
      shown = line;
      show(subtitle, Boolean(line));
      if (!line) return;
      subtitle.className = line.who === 'tlo' ? 'tlo' : '';
      subtitle.innerHTML = line.who === 'tlo' ? '' : `<b class="${line.who}">${NAMES[line.who]}</b>`;
      subtitle.append(line.text);
    },

    big(text) {
      if (big.textContent !== (text ?? '')) big.textContent = text ?? '';
      show(big, Boolean(text));
    },

    cinema(on) {
      show(cinema, on);
    },

    skipHint(on) {
      show(skip, on);
    },

    // Ekran ściemnia się (opacity 1) albo jaśnieje (0) przez seconds sekund. 0 sekund = od razu.
    fadeTo(opacity, seconds) {
      fade.style.transition = 'none';
      if (seconds > 0) {
        void fade.offsetWidth; // przeglądarka musi "zobaczyć" stary stan, zanim zacznie zmianę
        fade.style.transition = `opacity ${seconds}s ease-in-out`;
      }
      fade.style.opacity = String(opacity);
    },

    clear() {
      this.say(null);
      this.big(null);
      this.cinema(false);
      this.skipHint(false);
    },
  };
}
