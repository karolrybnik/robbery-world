// Ekran wczytywania po kliknięciu "Graj": zmieniające się zdjęcia z gry, podpis i pasek postępu.
// Gdy wszystko gotowe, czeka na kliknięcie (dopiero kliknięcie pozwala grze "złapać" myszkę).
import { LOADING_SLIDES, slideAt, loadingPercent, canStart } from './loading.js';

export function createLoadingScreen(total) {
  const screen = document.getElementById('loading');
  const image = screen.querySelector('.loading-image');
  const caption = screen.querySelector('.loading-caption');
  const bar = screen.querySelector('.loading-bar i');
  const status = screen.querySelector('.loading-status');
  let done = 0;
  let finished = false;
  let districtReady = true;
  let shownAt = 0;
  let slide = -1;
  let onStart = null;
  let slides = LOADING_SLIDES;

  // Zdjęcia wczytujemy od razu, żeby się nie doczytywały w trakcie pokazu.
  for (const s of LOADING_SLIDES) new Image().src = `assets/loading/${s.image}.jpg`;

  function draw() {
    if (!onStart) return;
    const seconds = (performance.now() - shownAt) / 1000;
    const next = slideAt(seconds, slides.length);
    if (next !== slide) {
      slide = next;
      image.style.backgroundImage = slides[slide].image ? `url(assets/loading/${slides[slide].image}.jpg)` : 'none';
      caption.textContent = slides[slide].text;
      image.style.animation = 'none'; // przybliżanie zaczyna się od nowa z każdym zdjęciem
      void image.offsetWidth;
      image.style.animation = '';
    }
    const percent = loadingPercent(done, total, finished && districtReady);
    bar.style.width = `${percent}%`;
    const ready = canStart(finished && districtReady, seconds);
    screen.classList.toggle('ready', ready);
    status.textContent = ready ? 'Kliknij, żeby zacząć' : `Wczytywanie... ${percent}%`;
    requestAnimationFrame(draw);
  }

  screen.addEventListener('click', () => {
    if (!onStart || !districtReady || !canStart(finished, (performance.now() - shownAt) / 1000)) return;
    const start = onStart;
    onStart = null;
    screen.classList.add('hidden');
    start();
  });

  return {
    fileLoaded() { done++; }, // jeden plik (tekstura albo postać) wczytany
    finish() { finished = true; }, // świat zbudowany, można grać
    // Pokazuje ekran; start() zostanie wywołane po kliknięciu, gdy wszystko będzie gotowe.
    // newSlides = co pokazywać w czasie czekania (domyślnie zdjęcia z miasta).
    show(start, newSlides = LOADING_SLIDES, district) {
      districtReady = !district;
      district?.then(() => { districtReady = true; });
      onStart = start;
      slides = newSlides;
      shownAt = performance.now();
      slide = -1;
      screen.classList.remove('hidden');
      draw();
    },
  };
}
