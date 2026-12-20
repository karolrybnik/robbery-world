// Start gry: tworzy obraz 3D, kamerę (oczy gracza) i główną pętlę gry.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { loadTextures } from './textures.js';
import { loadCharacters } from './characterModels.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { renderThumbnails } from './weaponThumbs.js';
import { createShopFlow } from './shopFlow.js';
import { createHeistFlow } from './heistFlow.js';
import { createVentFlow } from './ventFlow.js';
import { createView } from './screen.js';
import { createStartFlow } from './startFlow.js';
import { createLoadingScreen } from './loadingScreen.js';
import { TEXTURE_NAMES } from './surfaces.js';
import { ALL_LOOKS } from './characterLooks.js';
import { createBaseFlow } from './baseFlow.js';
import { hintText } from './hints.js';
import { createPrologue } from './prologueFlow.js';
import { createPrisonFlow } from './prisonFlow.js';
import { createMapScreen } from './mapScreen.js';
import { createMissionFlow } from './missionFlow.js';
import { createTowerFlow } from './towerFlow.js';
import { createHelicopterFlow } from './helicopterFlow.js';
import { createCommandConsole } from './commandConsole.js';
import { createPlayer, stepPlayer, SETTINGS } from './player.js';
import { createBike, stepBike, toggleRide, riderEye } from './bike.js';
import { createVehicleModel, updateVehicleModel, loadCars } from './vehicleModel.js';
import { CAR_MODELS } from './garage.js';
import { createPhoneFlow } from './phoneFlow.js';
import { createCrowd, drawCrowd, scareCrowd, syncPolice } from './crowd.js';
import { updateLaw } from './lawFlow.js';
import { createTrafficFlow } from './trafficFlow.js';
import { createAttackFlow, GUNSHOT_SCARE_RADIUS } from './attackFlow.js';
import { createAudio } from './audio.js';
import { createSounds } from './soundFlow.js';
import { createFist, setWeaponView, updateFist } from './fist.js';
import { createTracerPool, updateTracerPool } from './tracer.js';
import { createInventory, selectSlot, cycleWeapon, currentWeapon } from './weapons.js';
import { WANTED, createWanted, addCrime, raiseAlarm, updateWanted, wantedNews } from './wanted.js';
import { createEscooterLife } from './escooterFlow.js';
import { createPatrol, syncPatrol, drawPatrol } from './patrol.js';

const MAX_HEALTH = 100;
const cheats = { god: false, noPolice: false, timeScale: 1 }; // sztuczki z komend (tryb sandbox)

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');

const { renderer, scene, camera } = createView(canvas); // obraz 3D na całe okno
const fist = createFist(camera);
const shotTracers = createTracerPool(scene, 10); // smugi naszych strzałów (śrut to wiele smug naraz)
const policeTracers = createTracerPool(scene, 6); // smugi strzałów policji
let inventory = createInventory(); // pięści, nóż, pistolet z 200 nabojami i 200 $
let inventoryOpen = false;
setWeaponView(fist, inventory.selected); // na start w ręce są pięści

// Menu działa od razu; po kliknięciu "Graj" widać ekran wczytywania, aż wszystko będzie gotowe.
const loading = createLoadingScreen(TEXTURE_NAMES.length + ALL_LOOKS.length + CAR_MODELS.length);
const audio = createAudio();
audio.load(); // dźwięki dochodzą w tle (gra nie czeka)
const input = createInput(canvas, overlay);
const start = createStartFlow({ input, loading, onPlay: (mode, online) => ({ story: () => prologue.start(), sandbox: () => startSandbox(), escooter: () => escooter.start(online) })[mode]() });
const escooter = createEscooterLife({ renderer, input, audio, getCommands: () => commands }); // osobna mapa: Maroko-Nowiny
await Promise.all([loadTextures(loading.fileLoaded), loadCharacters(loading.fileLoaded), loadCars(loading.fileLoaded), escooter.load()]); // tekstury, postacie, auta, mapa
const { solids, spawn, secretDoor, bookcase, followSun, setNight } = buildWorld(scene);
const thumbs = renderThumbnails(); // zdjęcia broni do sklepu i ekwipunku
const hud = createHud(thumbs);
const prison = createPrisonFlow(scene, solids, { hud }); // więzienie za granicą, przy autostradzie
let player = createPlayer(spawn);
let health = MAX_HEALTH;
let wanted = createWanted();
const tower = createTowerFlow(scene, solids, { hud, place(spot) { player = { ...createPlayer(spot), onGround: true }; input.yaw = spot.yaw; } });
const helis = createHelicopterFlow(scene); // helikoptery policji (lecą po napadzie na kantor w wieżowcu)

// Motor stoi obok miejsca startu (na chodniku, bo ulicą jeżdżą auta).
let bike = createBike({ x: 6, z: 14, heading: 0 });
const bikeModel = createVehicleModel(scene); // motor albo pojazd z salonu (telefon → Garaż)
let riding = false;

// Przechodnie. Agresywni nie pojawiają się blisko startu.
const crowd = createCrowd(scene, { calm: 26, aggressive: 10, avoid: spawn });
const sounds = createSounds(audio); // strzały, ptaki i wiatr, głosy, krzyki w kasynie
const patrol = createPatrol(scene); // radiowozy (pojawiają się od 2 gwiazdek)

// F: wsiadanie albo zsiadanie z motoru.
function toggleBike() {
  let mounted;
  ({ player, bike, riding, mounted } = toggleRide({ player, bike, riding }, solids));
  if (mounted) input.yaw = bike.heading; // patrzymy do przodu motoru
}

// force = komenda "gwiazdki" działa nawet przy włączonym "bezpolicji".
function setWanted(next, force = false) {
  if (prologue.active || (cheats.noPolice && next.level > 0 && !force)) return; // w intrze policja jest "z filmu"
  const news = wantedNews(wanted, next);
  if (news) hud.message(news, 2);
  wanted = next;
  syncPolice(crowd, wanted.level, player);
  syncPatrol(patrol, wanted.level, player);
}

// Budzimy się gdzie indziej (łóżko albo cela), policja przestaje szukać, łup przepada. Motor zostaje, gdzie był.
function wakeUpAt(spot, yaw, text) {
  riding = false;
  traffic.leave(true); // z auta też wysiadamy
  bike = { ...bike, speed: 0 };
  player = createPlayer(spot);
  start.wakeUp(yaw);
  wanted = createWanted();
  syncPolice(crowd, 0, player);
  syncPatrol(patrol, 0, player);
  const lostLoot = inventory.loot > 0;
  inventory = { ...inventory, loot: 0 }; // łup z torby przepada
  hud.message(lostLoot ? `${text} Łup przepadł.` : text);
  mission.fail(); // złapani albo w celi: misja się nie udała
}

function hurt(damage) {
  if (cheats.god) return; // komenda "niesmiertelnosc"
  health -= damage;
  hud.flash();
  if (health > 0) return;
  // Pobity albo złapany: wracamy do łóżka z pełnym zdrowiem.
  const caught = wanted.level > 0;
  health = MAX_HEALTH;
  wakeUpAt(spawn, 0, caught ? 'Złapała Cię policja!' : 'Pobili Cię! Budzisz się w swoim łóżku.');
}

// Trzymane G, gdy szuka nas policja: poddajemy się i siedzimy w celi (10 s za gwiazdkę).
function checkSurrender(dt) {
  if (!prison.trySurrender(input.keys.surrender && !riding, wanted.level, dt)) return;
  prison.lockUp(wanted.level);
  wakeUpAt(prison.spot, prison.yaw, 'Poddałeś się. Trafiasz do więzienia!');
}

// Cios albo strzał (lewy klik). Przestępstwo daje gwiazdki.
const attacks = createAttackFlow({
  crowd, solids, fist, input, hud, tracers: shotTracers, sounds, getPlayer: () => player, getInventory: () => inventory,
  setInventory: (next) => { inventory = next; },
  onCrime: (kind, knockedOut) => setWanted(addCrime(wanted, kind, knockedOut)),
});

// Auta na ulicach. Trzymane K przy stojącym aucie: kradzież (przestępstwo, gwiazdka).
const traffic = createTrafficFlow(scene, solids, {
  input, onCrime: () => { setWanted(addCrime(wanted, 'calm', false)); hud.message('Kradzież auta!', 2); },
});

// Tab, klawisze 1-3 i kółko myszy: ekwipunek i wybór broni.
function handleInventoryKeys() {
  if (input.inventoryPressed) inventoryOpen = !inventoryOpen;
  if (input.slotPressed !== -1) inventory = selectSlot(inventory, input.slotPressed);
  if (input.wheel !== 0) inventory = cycleWeapon(inventory, input.wheel);
  setWeaponView(fist, inventory.selected);
}

// Kratka z tyłu kasyna: po wykopaniu alarm na 4 gwiazdki i SWAT.
const vent = createVentFlow(scene, solids, camera, {
  onBreak(stars) {
    sounds.panic(); // w kasynie ludzie krzyczą
    if (prologue.active) return;
    setWanted(raiseAlarm(wanted, stars));
    scareCrowd(crowd, player, GUNSHOT_SCARE_RADIUS);
    hud.message('Kratka wyleciała! ALARM! Jedzie SWAT!', 3);
  },
});

// F: kopie kratkę w kasynie, przy regale w willi przesuwa regał (tajne przejście), w innych miejscach motor.
function useKey() {
  if (traffic.driving) {
    const spot = traffic.leave();
    if (spot) player = { ...createPlayer({ x: spot.x, y: 0, z: spot.z }), onGround: true };
    return;
  }
  if (!riding && (vent.tryKick(player) || tower.tryUse(player))) return; // kratka w kasynie, winda w wieżowcu
  if (riding || !base.canUseDoor(player)) toggleBike();
  else base.toggleDoor(player);
}

// Zmiana ekwipunku (zakupy, komendy): wybrana broń od razu w ręce.
function setInventory(next) {
  inventory = next;
  setWeaponView(fist, inventory.selected);
}
const shop = createShopFlow({ thumbs, input, getInventory: () => inventory, setInventory, onOpen: () => { inventoryOpen = false; } });

// Napady (sklep, jubiler, bank) i chowanie łupu w tajnej bazie.
const heists = createHeistFlow(scene, {
  hud, getInventory: () => inventory, setInventory: (next) => { inventory = next; },
  onAlarm(heist) {
    if (heist.id === 'casino') sounds.panic();
    if (heist.helicopters) helis.call();
    setWanted(raiseAlarm(wanted, heist.stars));
    scareCrowd(crowd, player, GUNSHOT_SCARE_RADIUS);
  },
  canRob: (heist, at) => !heist.needsLucia || mission.luciaHelps(at), onLoot: (heist) => mission.heistDone(heist), // kantor tylko z Lucią
  bonus: (at) => mission.heistBonus(at) * phone.heistBonus(at), // napad z Lucią albo Franklinem: więcej kasy
});
const prologue = createPrologue({ // intro: napad na kasyno z bratem (prologueFlow.js)
  scene, input, hud, fist, crowd, solids, vent, sounds, getPlayer: () => player, getInventory: () => inventory,
  setInventory: (next) => { inventory = next; },
  place(spot) { riding = false; player = { ...createPlayer({ x: spot.x, y: 0, z: spot.z }), onGround: true }; },
});

// Willa: regał z tajnym przejściem i stół z planem, który gubi policję.
const base = createBaseFlow({ secretDoor, bookcase, hud, getWanted: () => wanted, setWanted });

// Misje (M → Misje) i Lucia po misjach (O: rozmowa z nią).
const mission = createMissionFlow({ scene, hud, input, crowd, sounds, tracers: shotTracers, getInventory: () => inventory, setInventory,
  refillHeist: (id) => heists.refill(id) });
const map = createMapScreen({ input, getPlayer: () => player, missions: mission }); // M: mapa świata, misje i lista komend
// Tryb sandbox: komendy (commands.js) zmieniają grę przez ten obiekt.
const game = {
  get player() { return player; }, get inventory() { return inventory; }, set inventory(next) { setInventory(next); },
  get wanted() { return wanted; }, get bike() { return bike; }, set bike(next) { bike = next; }, get riding() { return riding; },
  heal: () => { health = MAX_HEALTH; },
  moveTo(spot) { riding = false; traffic.leave(true); player = { ...createPlayer({ x: spot.x, y: spot.y ?? 0, z: spot.z }), onGround: true }; },
  toPrison() { prison.lockUp(1); wakeUpAt(prison.spot, prison.yaw, 'Do celi!'); },
  setWanted, setNight, cheats, spawn, solids, input, crowd, traffic, vent, prologue, helis, missions: mission,
};
const commands = createCommandConsole({ input, game });
const phone = createPhoneFlow({ scene, hud, input, game, crowd, sounds, tracers: shotTracers }); // ↑: telefon (kontakty, salon, garaż)
const startSandbox = () => { commands.enable(); wakeUpAt(spawn, 0, 'Tryb sandbox! Naciśnij ~, żeby wpisać komendę.'); };
const clock = new THREE.Clock();

// Ta funkcja wykonuje się ok. 60 razy na sekundę.
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05) * cheats.timeScale; // przy przycięciu gra nie "skacze"; komenda "czas"
  attacks.update(dt);

  const story = prologue.update(input.locked ? dt : 0); // intro: co gracz może robić i skąd patrzy kamera
  const onFoot = !riding && !traffic.driving && !traffic.busy; // pieszo (nie w aucie, nie na motorze, nie w trakcie kradzieży)
  if (input.locked && story.walk) {
    handleInventoryKeys();
    if (input.usePressed) useKey();
    shop.check(player, !onFoot);
    map.check();
    commands.check();
    heists.update(player, input.keys.rob && onFoot, dt);
    checkSurrender(dt);
    if (input.attackPressed) {
      if (inventoryOpen) inventoryOpen = false; // klik przy otwartym ekwipunku tylko go zamyka
      else if (base.nearTable(player)) base.useTable();
      else attacks.attack(!onFoot);
    } else if (input.attackHeld && currentWeapon(inventory).auto && !inventoryOpen) {
      attacks.attack(!onFoot); // broń automatyczna strzela, dopóki trzymamy przycisk
    }
    if (riding) {
      const before = bike.heading;
      bike = stepBike(bike, input.keys, dt, solids);
      input.yaw += bike.heading - before; // głowa skręca razem z motorem
      player = { ...player, x: bike.x, y: 0, z: bike.z, vy: 0, onGround: true };
    } else if (traffic.driving) {
      player = { ...player, ...traffic.drive(input.keys, dt), y: 0, vy: 0, onGround: true };
    } else if (!traffic.busy && !tower.busy) { // w windzie stoimy
      player = stepPlayer(player, input, dt, solids, spawn);
    }
    const eyes = { x: player.x, y: player.y + SETTINGS.eyeHeight, z: player.z };
    traffic.update(dt, player, eyes, crowd.people.map((p) => p.state), onFoot); // auta jadą, K = kradzież
    const law = updateLaw({
      crowd, patrol, player, dt, solids, wantedLevel: wanted.level, inVehicle: !onFoot, tracers: policeTracers, sounds, hud,
    });
    if (law.damage > 0) hurt(law.damage);
    const world = { player, bike, riding, solids, wantedLevel: wanted.level };
    mission.update(dt, world);
    phone.update(dt, world);
    tower.update(dt);
    helis.update(dt, player, wanted.level, clock.elapsedTime);
    setWanted(updateWanted(wanted, Math.min(law.nearest, helis.nearest(player)), dt)); // helikopter też nas widzi
  }
  input.clearPresses();

  base.update(dt, player);
  heists.checkBase(player);
  vent.update(dt);
  prison.update(input.locked ? dt : 0); // w pauzie kara stoi
  updateVehicleModel(bikeModel, bike);
  updateFist(fist, dt, onFoot && !story.hideHand);
  traffic.draw(dt);
  updateTracerPool(shotTracers, dt);
  updateTracerPool(policeTracers, dt);
  drawCrowd(crowd, input.locked ? dt : 0, player); // w pauzie ludzie stoją
  drawPatrol(patrol, clock.elapsedTime);
  const hints = [mission.hint({ riding, bike, player }), phone.hint({ riding, player }), tower.hint(player), hintText({ riding, bike, player, wantedLevel: wanted.level, heists, vent, secretDoor, prison, traffic })];
  const hint = story.walk ? hints.filter(Boolean).join('  ·  ') : '';
  hud.setHint(hint || story.hint);
  hud.setHealth(health);
  hud.setWanted(story.stars ?? wanted.level, WANTED.max);
  hud.setInventory(inventory, inventoryOpen && input.locked);
  heists.draw(clock.elapsedTime);
  hud.update(dt);
  sounds.update(dt, input.locked, player, riding ? bike.speed : traffic.speed() ?? story.engine); // story.engine = motor brata w intrze

  const eye = story.eye ?? traffic.eye() ?? (riding ? riderEye(bike) : { x: player.x, y: player.y + SETTINGS.eyeHeight, z: player.z });
  camera.position.set(eye.x, eye.y - start.update(dt), eye.z);
  camera.rotation.set(input.pitch, input.yaw, story.roll);
  followSun(eye);
  renderer.render(scene, camera);
});
loading.finish(); // wszystko gotowe: na ekranie wczytywania pojawi się "Kliknij, żeby zacząć"
