// Menu startowe (Graj, Ustawienia) i budzenie się w łóżku.
import { wakeUpPose } from './wakeUp.js';
import { ESCOOTER_SLIDES } from './loading.js';
import { createNickMenu } from './nickMenu.js';
import { graphicsMenu } from './graphics.js';
import { loadDistrictGraphics } from './districtGraphics.js';

// loading = ekran wczytywania (po wyborze trybu; gra startuje, gdy wszystko gotowe). onPlay(mode, online) = start gry (online = połączenie z innymi graczami albo null).
export function createStartFlow({ input, onPlay, loading }) {
  const menu = document.getElementById('menu');
  const fade = document.getElementById('fade');
  const note = menu.querySelector('.menu-note');
  let time = -1; // ile sekund od obudzenia; -1 = już nie wstajemy

  // Ekran robi się czarny i powoli jaśnieje, a my leżymy twarzą do drzwi sypialni (albo kraty w więzieniu).
  function wakeUp(yaw = 0) {
    time = 0;
    input.yaw = yaw;
    fade.style.transition = 'none';
    fade.style.opacity = '1';
    void fade.offsetWidth; // przeglądarka musi "zobaczyć" czarny ekran, zanim zacznie go rozjaśniać
    fade.style.transition = 'opacity 2s ease-in';
    fade.style.opacity = '0';
  }

  // Graj: wybór trybu. Fabuła = intro i historia, sandbox = swobodna gra z komendami (~).
  const main = menu.querySelector('.menu-main');
  const graphics = graphicsMenu(menu, main);
  const modes = menu.querySelector('.menu-modes');
  const showModes = (on) => {
    main.classList.toggle('hidden', on);
    modes.classList.toggle('hidden', !on);
  };
  menu.querySelector('.menu-play').addEventListener('click', () => showModes(true));
  modes.querySelector('.menu-back').addEventListener('click', () => showModes(false));
  function play(mode, online = null) {
    menu.classList.add('hidden');
    loading.show(() => {
      onPlay(mode, online);
      input.lock();
    }, mode === 'escooter' ? ESCOOTER_SLIDES : undefined,
    mode === 'escooter' ? loadDistrictGraphics(graphics()) : undefined);
  }
  const nickMenu = createNickMenu(menu, { onReady: (online) => play('escooter', online), onBack: () => showModes(false) });
  for (const button of menu.querySelectorAll('.menu-mode')) {
    const { mode } = button.dataset; // 'story', 'sandbox' albo 'escooter'
    button.addEventListener('click', () => {
      if (mode !== 'escooter') return play(mode);
      main.classList.add('hidden');
      note.textContent = '';
      nickMenu.open(); // najpierw nick, potem gra
    });
  }

  return {
    wakeUp,
    // Co klatkę: podczas wstawania ustawia, gdzie patrzymy. Zwraca, o ile niżej są oczy.
    update(dt) {
      if (time < 0) return 0;
      time += dt;
      const pose = wakeUpPose(time);
      input.pitch = pose.pitch;
      if (pose.done) time = -1;
      return pose.drop;
    },
  };
}
