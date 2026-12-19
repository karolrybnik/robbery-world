// Napis z trickiem i pasek równowagi na ekranie (Escooter Life).
import { WHEELIE, trickText } from './scooterTricks.js';

export function createTrickHud() {
  const box = document.getElementById('trick');
  const [title, warning, best] = ['.trick-title', '.trick-warning', '.trick-best'].map((name) => box.querySelector(name));
  const bar = box.querySelector('.trick-bar');
  const mark = bar.querySelector('i');
  const percent = (tilt) => `${Math.max(0, Math.min(100, (tilt / WHEELIE.fall) * 100))}%`;
  bar.style.setProperty('--low', percent(WHEELIE.low));
  bar.style.setProperty('--high', percent(WHEELIE.high));

  return {
    update(scooter, riding) {
      const text = riding ? trickText(scooter) : null;
      box.classList.toggle('hidden', !text);
      if (!text) return;
      title.textContent = text.title;
      warning.textContent = text.warning;
      best.textContent = scooter.best > 0 ? `Najdłuższe wheelie: ${scooter.best.toFixed(1)} s` : '';
      bar.classList.toggle('hidden', scooter.trick !== 'wheelie');
      mark.style.left = percent(scooter.tilt);
    },
  };
}
