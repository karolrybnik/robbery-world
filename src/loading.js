// Ekran wczytywania: zdjęcia z gry (assets/loading) z podpisami i pasek postępu. Same liczby i napisy, bez grafiki.
export const LOADING_SLIDES = [
  { image: 'ulica', text: 'Miasto żyje: przechodnie chodzą chodnikami, a Ty możesz robić, co chcesz.' },
  { image: 'chuligani', text: 'Nie zaczepiaj ludzi w czerwonych koszulkach. Jak ich uderzysz, oddają!' },
  { image: 'policja', text: 'Za przestępstwa dostajesz gwiazdki. Im więcej gwiazdek, tym więcej policji.' },
  { image: 'bank', text: 'Bank to największy łup. Stań przy sejfie i trzymaj E.' },
  { image: 'bron', text: 'W sklepie BROŃ kupisz coś mocniejszego niż pięści. Naciśnij B.' },
  { image: 'willa', text: 'Twoja willa ma basen i tajną bazę za regałem z książkami.' },
];

// Escooter Life ma własny ekran: bez zdjęć z miasta, sam napis na czarnym tle.
export const ESCOOTER_SLIDES = [{ image: null, text: '🛴 Escooter Life: Rybnik, Maroko-Nowiny i Smolna' }];

export const SLIDE_TIME = 3.5; // tyle sekund widać jedno zdjęcie
export const MIN_LOADING_TIME = 3; // nawet gdy wszystko jest gotowe, pokazujemy ekran chociaż tyle

// Które zdjęcie pokazać po tylu sekundach.
export function slideAt(seconds, count = LOADING_SLIDES.length) {
  return Math.floor(Math.max(0, seconds) / SLIDE_TIME) % count;
}

// Ile procent: liczymy wczytane pliki, a 100% dopiero, gdy świat jest zbudowany (finished).
export function loadingPercent(done, total, finished) {
  if (finished) return 100;
  if (total <= 0) return 99;
  return Math.min(99, Math.round((done / total) * 100));
}

// Czy można już zaczynać grę.
export function canStart(finished, seconds) {
  return finished && seconds >= MIN_LOADING_TIME;
}
