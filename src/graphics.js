// Ustawienia są wybierane przed wejściem do Escooter Life.
const KEY = 'escooter-graphics';
export const OPTIONS = {
  low:    { label: 'Niska',   ratio: .75, shadow: 1024, detail: 0,   normals: false },
  medium: { label: 'Średnia', ratio: 1,   shadow: 1536, detail: 65,  normals: false },
  high:   { label: 'Wysoka',  ratio: 1.5, shadow: 2048, detail: 130, normals: true },
  ultra:  { label: 'Ultra',   ratio: 2,   shadow: 4096, detail: 240, normals: true },
};
let selected = 'high';
export const quality = () => OPTIONS[selected];

export function graphicsMenu(menu, main) {
  const panel = menu.querySelector('.graphics');
  const list = panel.querySelector('.quality-options');
  const info = panel.querySelector('output');
  const original = panel.querySelector('input');
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Object.hasOwn(OPTIONS, saved?.level)) selected = saved.level;
    original.checked = saved?.original === true;
  } catch { /* przeglądarka bez zapisu */ }
  function refresh() {
    const q = quality();
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.quality === selected));
      button.disabled = original.checked;
    }
    info.textContent = original.checked ? 'Poprzedni wygląd miasta. Zaparkowane auta pozostają na mapie.' :
      q.detail ? `Model 3D do ${q.detail} m · cienie ${q.shadow} px` : 'Uproszczone bryły i niższa rozdzielczość.';
  }
  for (const [level, { label }] of Object.entries(OPTIONS)) {
    const button = document.createElement('button');
    button.dataset.quality = level;
    button.textContent = label;
    button.onclick = () => { selected = level; refresh(); };
    list.append(button);
  }
  original.onchange = refresh;
  menu.querySelector('.menu-settings').onclick = () => {
    main.classList.add('hidden');
    panel.classList.remove('hidden');
    refresh();
  };
  panel.querySelector('.menu-back').onclick = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ level: selected, original: original.checked })); } catch {}
    panel.classList.add('hidden');
    main.classList.remove('hidden');
  };
  return () => original.checked ? null : quality();
}
