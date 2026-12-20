# Robbery World: co już zrobiliśmy

Stan na 19 grudnia 2026. Gra przechodzi wszystkie testy (519 testów).

## 📌 Na czym skończyliśmy (20 grudnia 2026)

Ostatnio robiliśmy tryb **Escooter Life** (opis niżej). Na GitHubie i na stronie https://karolrybnik.github.io/robbery-world/ jest wszystko, co opisane niżej (wysłane 20 grudnia 2026).

**Guzik ▶ Graj jest ukryty** (20 grudnia 2026, decyzja Filipa): z menu można wejść tylko do Escooter Life. Fabuła i Sandbox są dalej w kodzie, nic nie usunęliśmy. Żeby guzik wrócił, usuń klasę `hidden` przy `menu-play` w `index.html`.

**Multiplayer w Escooter Life działa** (20 grudnia 2026, opis niżej w „Multiplayer”). Serwer jest już w internecie: https://escooter-life.karolrybnik.workers.dev (Cloudflare).

**Następny krok:** zagrać z kolegą z innego domu (tego jeszcze nie sprawdzaliśmy) i wybrać, co dalej. Po każdej zmianie w `src/room.js` i plikach, których używa, trzeba wysłać na nowo także serwer (`npm run wyslij-serwer`), najlepiej przed grą.

**20 grudnia 2026 doszło** (szczegóły niżej, w Escooter Life):
- Trzy **e-crossy**: Sur-Ron Light Bee X, KuKirin X1 i Yozma IN10, z malowaniem w studiu.
- Cztery **tricki tylko na e-crossie** (bunny hop, bez rąk, stanie na siedzeniu, 12 o'clock) i podskakiwanie na siedzeniu.
- **Widok z trzeciej osoby** pod V i nowa postać kierowcy.
- **Moja postać** w studiu: kaski, ubrania, wzory, własny napis. Strój zostaje po F5.
- **Blok Orzepowicka 18** pomalowany jak prawdziwy.

**19 grudnia 2026 doszło:**
- Start gry przed Orzepowicką 18A (wcześniej: ulica Budowlanych).
- **Tor** pod Shift + J (opis niżej, w Escooter Life).
- **Studio** w bloku Orzepowicka 18: przerabianie hulajnóg: 3 kolory, naklejki, LED-y i VESC (opis niżej, w Escooter Life).
- Przyciski na górze: policja, przechodnie i auta (klawisze 1, 2, 3).
- Próba prawdziwych fasad: cztery kamienice na południu Rynku (opis niżej, w Escooter Life).
- 30 nowych hulajnóg (razem 41) w dwóch rzędach przed blokiem Orzepowicka 18.
- Dźwięk silnika i hamowania dla każdej hulajnogi.
- Dualtrony strzelają po **puszczeniu** W. Ostatnia zmiana: kliknięcia ok. 2 razy wolniejsze (ok. 10 na sekundę). Tempo: `SHOTS` w `scooterVoice.js`, głośność i długość: `CRACKLE` i `CRACKLE_FADE` w `scooterSounds.js`.

**Pomysły, na które nie ma jeszcze decyzji (najpierw zapytać):**
- [ ] Zapamiętywanie przeróbek ze studia po odświeżeniu strony (teraz znikają). Pytanie padło dwa razy, bez odpowiedzi.
- [ ] Górki na pumptracku: teraz tor jest płaski, a cała mapa nie ma wysokości terenu.
- [ ] Szybsze rysowanie przechodniów w Escooter Life: to większość rysowań w klatce (w miejscu startu ok. 5700 z ludźmi, ok. 325 bez nich), bo gra rysuje ich też za plecami gracza (`frustumCulled = false` w `characterModels.js`).

**Czego nie sprawdziliśmy:**
- Każdej rzeczy z szafy w każdej pozie i tricku (oglądaliśmy tylko wybrane stroje).
- Bloku Orzepowicka 18 w czasie chodzenia po grze (oglądaliśmy go na podglądzie mapy).
- Toru po złagodzeniu zakrętów: czy są już dość łagodne (w grze dojechaliśmy tylko do pierwszego, całe okrążenie sprawdza test).
- Naklejek i LED-ów na wszystkich 41 modelach (oglądaliśmy KuKirina G3 Pro i VSETT 8).
- Dźwięku silnika i płynności gry z VESC oraz tego, czy w zwykłym Chrome myszka działa od razu po wyjściu ze studia.
- Jak brzmią hulajnogi i strzały Dualtrona na słuch, i czy tempo kliknięć jest już dobre.
- Wyłączania policji przyciskiem w czasie pościgu (w samej grze).
- Wyglądu 30 nowych hulajnóg na zdjęciach. Z nowych jeździliśmy w grze tylko KuKirinem G3.
- Płynności gry na powiększonej mapie i przy rzędach hulajnóg (na oko, w zwykłym oknie Chrome).
- Jazdy 200 km/h w samej grze (w grze było 46 km/h, resztę sprawdzają testy) i przejazdu po pumptracku.
- Kolorów zgadniętych bez dobrego zdjęcia: Dworek 17 i 21, Świętego Józefa 20 i 20A, część kamienic w centrum, jeden ceglany budynek kampusu. Poprawia się je w `tools/marokoColors.js`, potem `node tools/buildMaroko.js` (pobiera dane z internetu) i `npm test`.

## Jak uruchomić grę

1. Tylko za pierwszym razem: w folderze gry wpisz `npm install` (pobiera `ws`, część serwera do multiplayera).
2. Wpisz `npm start`.
3. Otwórz w Chrome adres **http://localhost:8080**.
4. Testy uruchamiasz komendą `npm test`.

## Sterowanie

| Klawisz | Co robi |
|---|---|
| **W A S D** | chodzenie (i jazda motorem/autem) |
| **Myszka** | rozglądanie się |
| **Spacja** / **Shift** | skok / bieg |
| **Lewy klik** | cios albo strzał |
| **Tab**, **1-9**, kółko myszy | ekwipunek i wybór broni |
| **F** | motor (wsiądź/zsiądź), wysiadanie z auta, kopanie kratki w kasynie, regał w willi |
| **E** (trzymaj) | napad przy znaku $ |
| **K** (trzymaj) | kradzież auta, które stoi przed Tobą |
| **G** (trzymaj) | poddanie się policji (trafiasz do więzienia) |
| **B** | sklep z bronią (w sklepie) |
| **M** | mapa świata, misje i lista komend |
| **O** | rozmowa z Lucią albo Franklinem (stań blisko) |
| **↑** (strzałka w górę) | telefon: Kontakty, Salon, Garaż |
| **~** | komendy (tylko w trybie Sandbox) |
| **Enter** | pominięcie intra |
| **Esc** | pauza |

## Menu i tryby gry

- **Menu startowe:** 🛴 Escooter Life i Ustawienia (Ustawienia są jeszcze puste). Guzik **Graj** jest na razie ukryty.
- Po kliknięciu **Graj** (gdy znów będzie widoczny) wybierasz tryb:
  - **📖 Fabuła:** zaczyna się od intra (opis niżej).
  - **🧪 Sandbox:** budzisz się w łóżku w willi, a klawisz **~** otwiera okienko komend.
- Zanim gra wystartuje, jest **ekran wczytywania** ze zdjęciami z gry.

## 👥 Multiplayer (Escooter Life)

- Po kliknięciu **Escooter Life** podajesz **nick**: 3-14 znaków, litery, cyfry, _ i -. Brzydkie słowa nie przechodzą. Gra pamięta ostatni nick.
- Nick jest zajęty **tylko wtedy, gdy ktoś nim gra** (decyzja Filipa). Po zamknięciu karty od razu jest wolny. „Filip” i „FILIP” to ten sam nick. Gdy komuś zniknie internet bez zamknięcia karty, nick zwalnia się najpóźniej po 2,5 minuty.
- Widać innych graczy: postać w ich stroju, hulajnogę z przeróbkami ze studia (kolory, naklejki, LED-y, VESC), tricki i **nick nad głową**. Swój nick widać pod **V**.
- Na dole po lewej: nasz nick, liczba graczy i czy działa połączenie. Po zerwaniu gra sama łączy się znowu.
- Gdy serwer nie odpowiada, pojawia się przycisk **Gram sam**.
- **Próba:** `npm start`, potem gra w dwóch osobnych oknach Chrome (schowana karta się nie rusza).
- **Czego nie ma:** wspólnych aut, przechodniów i policji (każdy ma swoje), zderzeń między graczami, czatu.
- **Pliki:** zasady nicków `nick.js`, pokój na serwerze `room.js` (nie zna sieci, więc przyda się też w internecie), połączenie `online.js`, dane o ruchu `netState.js`, okienko `nickMenu.js`, rysowanie `multiplayer.js` i `nickTag.js`. Sieć podłącza `server.js`.
- **Serwer w internecie (Cloudflare):** kod w `cloud/worker.js`, ustawienia w `wrangler.jsonc`, wysyłanie: `npm run wyslij-serwer`. Logowanie: `npx wrangler login`. Adres serwera jest w `INTERNET_SERVER` (`online.js`). Próba na komputerze: `npx wrangler dev`. Gdy wyskoczy błąd `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (Norton sprawdza połączenia), najpierw wpisz w tym samym terminalu `$env:NODE_OPTIONS='--use-system-ca'`.
- **Zabezpieczenia:** do serwera w internecie wpuszcza tylko nasza strona (`ORIGINS`), najwyżej 40 wiadomości na sekundę od jednej osoby (`FLOOD` w `room.js`), a kto w 10 s nie poda nicku, zostaje rozłączony.

## 🛴 Escooter Life

- Osobny tryb z menu startowego: **chodzenie** (WASD, myszka, Shift, spacja) i **jazda hulajnogą**. Nie ma walki, misji ani telefonu.
- Mapa jest wzorowana na trzech dzielnicach Rybnika: **Maroko-Nowiny**, **Smolna** i **Śródmieście** (centrum miasta), w prawdziwej wielkości: prawdziwy układ ulic, rond i ok. 4400 budynków. Między dzielnicami nie ma muru, do centrum dojeżdża się np. ulicą Raciborską. Na znanych miejscach są szyldy (np. C.H. Wanda, Bushido, kościół, szkoły).
- **Śródmieście:** Rynek z ratuszem i kolorowymi kamienicami, bazylika z dwiema wieżami, Focus Park, Rybnik Plaza, teatr, zamek, dworzec PKP, sąd, policja. Wieże wpisuje się w `tools/marokoColors.js` (`towers`). Kamienice bez danych dookoła Rynku mają zgadnięte 3 piętra.
- **Blok Orzepowicka 18** ma układ kolorów i okien jak prawdziwy: od ulicy żółty i zielony pas, dwie klatki z wejściami, a z boków żółty prostokąt z adresem. Jest narysowany od nowa, bez zdjęć bloku (Street View nie wolno kopiować), z tego samego obrazka okna co inne bloki. Układ: `orzepowicka18.js`, wejścia, napis i rynna: `orzepowicka18Model.js`, włącza go `design` w `tools/marokoColors.js`. Od podwórka są zwykłe balkony.
- **Bryły z Geoportalu: odrzucone** (20 grudnia 2026). Próbny dom przy Lektorskiej usunięty, bo różnicy prawie nie było widać.
- **Prawdziwe fasady (próba):** cztery kamienice na południu Rynku (Lili, notariusz, LODY, De'Gustacja) mają ściany ze zdjęcia z Mapillary. Obrazek `assets/textures/rynek.jpg` robi `tools/cutFacades.py`, miejsca na obrazku są w `PHOTOS` (`src/marokoFacades.js`), a budynek dostaje zdjęcie przez `photo` w `tools/marokoColors.js`. Autor zdjęcia i licencja: `assets/textures/CREDITS.txt`.
- **Osiedle Dworek** (między Świętego Józefa a ulicą Dworek): 9 wieżowców z prawdziwymi kolorami, balkonami, budką windy na dachu, tabliczką z numerem i drzewami dookoła. Lista kolorów: `DWOREK` w `tools/marokoColors.js`, wygląd ścian: `highriseWall` w `marokoFacades.js`.
- **Kampus** przy ulicy Rudzkiej: ceglany Uniwersytet, dwa budynki Politechniki, park i asfaltowy pumptrack (na razie płaski, bez górek).
- Duże modele są pocięte na kwadraty 250 m (`batch.js`), więc gra rysuje tylko tę część miasta, na którą patrzysz.
- Dookoła wszystkich dzielnic stoi **szary mur**. Jego przebieg jest przybliżony.
- Start: chodnik przed wejściem **Orzepowicka 18A**, twarzą do bloku i rzędów hulajnóg (`SPAWN` w `marokoMap.js`). Powrót do menu: F5.
- **M** (pieszo) otwiera mapę dzielnicy z nazwami ulic (kółko myszy przybliża, przeciąganie przesuwa). Na górze ekranu widać nazwę ulicy, przy której stoisz.
- **Hulajnoga Joyor T10:** stoi obok startu. **F** = wsiądź/zsiądź, **W** gaz, **S** hamulec, **A D** skręt, **M** = tryb Single/Dual, **N** = mapa w czasie jazdy. **Dual** (na start): najwyżej **84 km/h** na liczniku, rozpędza się ok. 7 s, świat ucieka 1,7 raza szybciej, a widok się rozszerza i drży. **Single**: najwyżej **50 km/h**, bez tych efektów. Liczby trybów: `MODES` w `scooter.js`, im szybciej, tym szerzej skręca. Widok z oczu: kierownica, ręce i licznik, który pokazuje prędkość i przejechane kilometry. Na mapie to niebieska kropka.
- **Inne hulajnogi:** 40 prawdziwych modeli stoi w dwóch rzędach przed blokiem **Orzepowicka 18** (od strony ulicy): Dualtron Thunder 3 (200 km/h celowo szybciej, prawdziwy ok. 100), KuKirin G2 Max (55), G3 Pro (65) i G4 Max (86), Kaabo Wolf King GTR (105), VSETT 10+ (80), NAMI Burn-E 2 Max (96), InMotion RS (110), Segway Ninebot Max G2 (25) i Xiaomi 4 Pro (25). Podejdź i wciśnij **F**. Pozostałe prędkości podaje producent, wygląd jest ze zdjęć i uproszczony. Modele z jednym silnikiem nie mają Dual. Nowy model dopisujesz w `scooterTypes.js`, miejsce rzędu to `PARKING` w `scooterFleet.js`, a rysuje je `scooterFrame.js`.
- **E-crossy:** Sur-Ron Light Bee X (75 km/h), KuKirin X1 (50) i Yozma IN10 (64) stoją na końcu rzędu, blisko startu. KuKirin nie ma modelu M1, jego e-cross to X1. Jeżdżą na tych samych zasadach co hulajnogi (F, tricki, VESC), ale siedzi się niżej. W studiu mają osobną listę i **6 kolorów**: rama, boki, widelec, siedzenie, błotniki, felgi. Dane: `scooterTypes.js` (`ecross: true`), wygląd: `ecrossFrame.js`, miejsca naklejek i LED-ów: `ecrossExtras.js`. Moc i barwa dźwięku są częściowo zgadnięte.
- **Studio (przerabianie hulajnóg):** różowe drzwi z szyldem STUDIO w bloku **Orzepowicka 18**, ok. 25 m na lewo od startu. Wejdź w nie pieszo: drzwi się rozsuwają i świeci napis STUDIO. Po lewej wybierasz hulajnogę, po prawej są zakładki. **Kolory:** 1 (rama i podest), 2 (dodatki) i 3 (kolumna kierownicy), z gotowych albo własny. **Naklejki:** 10 wzorów, te same dla każdej hulajnogi, w 3 miejscach (kolumna, boki podestu, podest z góry). **LED:** osobny kolor pod podestem, na kolumnie, kołach i kierownicy. **VESC:** hulajnoga jedzie 3 razy szybciej (żadna powyżej 300 km/h) i mocniej rusza, a trzymając **S** na postoju, jedziesz tyłem do 30 km/h (policja też to widzi). Wyjście: zielony przycisk albo Esc. Przeróbki widać potem na ulicy i w czasie jazdy, ale **znikają po odświeżeniu strony**. Drzwi, czas animacji i lista kolorów: `studio.js`, wygląd pokoju: `studioRoom.js`, działanie: `studioFlow.js`, zakładki: `studioPanel.js`, rysunki naklejek: `stickers.js`, gdzie są na hulajnodze: `scooterExtras.js`, liczby VESC: `VESC` w `scooter.js`.
- **Tor (Shift + J):** osobna trasa na łące: ok. 6 km w kółko, długie proste i 7 łagodnych zakrętów (84 km/h bez hamowania), bariery (czerwono-białe = zakręt). Nie ma tam aut, ludzi ani policji. Zawsze zaczynasz na hulajnodze: tej, na której jedziesz, albo najbliższej, albo ostatnio używanej. Drugi raz **Shift + J** = powrót dokładnie w to samo miejsce. Wejście kończy pościg policji. Zakręty wpisuje się w `CORNERS` w `track.js`, wygląd: `trackModel.js`.
- **Druga dostawa (30 modeli):** Dualtron X Limited (101), New Storm Limited (100), Victor Luxury+ (80), Achilleus (72), Togo (40); Kaabo Mantis King GT (70), Mantis X Plus (50), Wolf Warrior X Pro (70); KuKirin G4 (70), G3 (50), G2 Pro (45), S1 Max (25); VSETT 9+ (53) i 8 (40); InMotion Climber (38) i S1 (30); Segway GT3 Pro (80), GT2 (70), GT1 (60), ZT3 Pro (40); Teverun Fighter Supreme (120); Apollo Pro (70), Phantom V3 (66), Go (44); Motus PRO 10 GT (74) i Scooty 10 (20); Joyor S10-S (65), NIU KQi3 Max (35), Varla Eagle One Pro (65), Unagi Voyager (32). Prędkości są od producentów i ze sklepów (źródła czasem się różnią), a kolory, kształty i liczniki nowych marek są uproszczone, **bez sprawdzania na zdjęciach**. Miejsca na więcej modeli: trzeba dopisać rząd w `PARKING.rows`.
- **Oryginalne liczniki** (`scooterDisplays.js`, rysowane ze zdjęć): Dualtron ma Minimotors EY4, KuKiriny sześciokątny ekran, Kaabo ekran z głową wilka, VSETT dwa zegary, NAMI kolorowy pierścień, InMotion łuk i 2WD, Segway i Xiaomi wąski panel, Joyor ekran z numerem biegu. Bateria jest zawsze pełna, bo w grze jej nie ma.
- **Widok z trzeciej osoby (V):** pieszo, na hulajnodze i e-crossie widać całe ciało, drugi raz V = widok z oczu. Myszka obraca kamerę dookoła, a przy ścianie kamera się przybliża (liczby: `CHASE` w `chaseCamera.js`). Pozy kierowcy przy jeździe i trickach: `riderPose.js`, rysowanie: `riderModel.js`. Postać to własny rider, bez plików z internetu. Ubiera się go w studiu (opis niżej). W tym widoku nie widać licznika.
- **Moja postać (w STUDIU, pierwsza na liście po lewej):** zakładki Kask, Twarz, Góra, Napis, Dół, Buty i Dodatki, przycisk „Losuj strój” i powrót do stroju na start. Kolory z gotowych albo dowolne, 14 wzorów, własny napis na plecach. Strój **zapamiętuje się w przeglądarce** (localStorage), więc nie znika po F5. Rękawy, rękawiczki i spodnie w widoku z oczu zmieniają się razem z nim. Lista rzeczy, strój na start i zapis: `outfit.js`, wzory: `patterns.js`, materiały: `riderCloth.js`, ciało i ubrania: `riderBody.js`, głowa i włosy: `riderHead.js`, czapki: `riderHats.js`, kaski: `riderHelmet.js`, plecak, łańcuch, peleryna i skrzydła: `riderExtras.js`, widok z oczu: `riderHands.js`, szafa w studiu: `dressingRoom.js` i `wardrobePanel.js` (wspólne klocki paneli: `studioPages.js`).
- **Tricki na hulajnodze** (liczby w `scooterTricks.js`, napis i pasek w `trickHud.js`):
  - **Wheelie:** jedź i stuknij **Ctrl**. Za wysoko = **lewy klik**, za nisko = **prawy klik**. Biała kreska ma być na zielonym. Przechylisz za mocno: upadek, po 2 s sam wstajesz.
  - **Wobbling:** gdy koło jest za nisko albo opadnie, jest szansa, że kierownica zacznie drgać. Puść gaz, to minie. Z gazem kończy się upadkiem.
  - **Zderzenia** (liczby: `CRASH` w `scooterCrash.js`): uderzenie w ścianę albo auto szybciej niż 15 km/h = wywrotka i przez chwilę biały ekran. Otarcie bokiem nie przewraca.
  - **Stoppie:** trzymaj **Shift + W** (jadąc szybciej niż ok. 15 km/h).
  - **Tricki w czasie wheelie:** trzymaj **F1** = jedna ręka, **F2** = noga za ramę (można razem, noga tylko na hulajnodze).
  - **Tricki tylko na e-crossie** (liczby w `ecrossTricks.js`, nogi i iskry w `ecrossRider.js`): **F2** = podskakiwanie na siedzeniu (też bez wheelie), **spacja** = bunny hop (z podskakiwania wyższy), a w czasie wheelie trzymaj **Q** = bez rąk, **R** = stanie na siedzeniu, **C** = 12 o'clock (prawie pion i iskry z błotnika). Można je łączyć. Skok nie przelatuje nad autami.
  - Ctrl + W zamyka kartę w przeglądarce, dlatego W wciskamy pierwsze, a Ctrl tylko stukamy. Na wszelki wypadek przeglądarka pyta przed zamknięciem.
- **Policja** (liczby: `POLICE` w `marokoPolice.js`, wygląd i syrena w `marokoPoliceFlow.js`): 4 radiowozy jeżdżą w ruchu ulicznym. Gonią, gdy zobaczą wheelie albo ponad 25 km/h na liczniku. Widzą do 55 m przed sobą, ale nie przez budynki. Zgubisz ich, gdy nie widzą Cię przez 5 s. Dual jest od nich szybszy, Single wolniejszy (trzeba się schować za budynkami). Kto stanie przy radiowozie na ok. 2 s, dostaje mandat (3,5 s postoju), potem przez 10 s jest spokój.
- **Przyciski na górze** (`marokoSwitches.js`): włączają i wyłączają **policję**, **przechodniów** i **auta**. W czasie jazdy klawisze **1**, **2**, **3**, w pauzie (Esc) można kliknąć myszką. Wyłączenie policji kończy też pościg.
- **Auta i przechodnie:** 34 auta jeżdżą prawą stroną po prawdziwych ulicach (na rondach w dobrą stronę), łączą się „na suwak” i hamują przed Tobą i przed ludźmi. 26 przechodniów chodzi chodnikami, omija Cię, a przed jadącym autem czeka. Przez auta i ludzi nie da się przejść, ale nikomu nic się nie dzieje. Kto zostanie daleko, pojawia się znowu bliżej gracza. Liczby: `CARS` i `WALKERS` w `marokoLife.js`.
- **Grafika**: obrazki z Higgsfield (GPT Image 2.6) w `assets/textures`: ściany z oknami i balkonami, domy, sklepy, garaże, dachówki, trawa, asfalt, kostka, mur, drzewo i niebo. Tynk jest na nich jaskrawozielony, a gra zamienia go na kolor budynku.
- **Prawdziwe kolory i piętra bloków** są w `tools/marokoColors.js` (spisane ze zdjęć ulic i z OpenStreetMap). Chcesz zmienić kolor bloku? Popraw go tam i uruchom `node tools/buildMaroko.js`. Kominka 37 i 39 nie miały zdjęcia (zgadnięte), a budynki bez danych dostają pasujący kolor.
- Dane mapy: © współtwórcy OpenStreetMap (podpis musi zostać, jest pod Esc i w `assets/maps/CREDITS.txt`).
- Pliki: `marokoMap.js` (chodzenie i ściany), `marokoModel.js` (wygląd), `scooter.js` (jazda), `scooterModel.js` (wygląd hulajnogi i licznik), `marokoStreets.js` (nazwy ulic, liczby mapy), `marokoMapScreen.js` (okno mapy), `marokoRoutes.js` (trasy po ulicach), `marokoLife.js` (jazda aut i chodzenie ludzi), `marokoLifeModel.js` (ich wygląd), `escooterFlow.js` (tryb), `tools/buildMaroko.js` (robi plik mapy).

## Intro (tryb Fabuła)

1. Stoisz z bratem za kasynem, obok jest czarny motor. Rozmawiacie.
2. Kopiesz kratkę wentylacyjną i wchodzicie do skarbca. Brat strzela do ochrony, ty zbierasz pieniądze.
3. Uciekacie motorem: brat prowadzi, a ty strzelasz do radiowozów.
4. Tuż przed miastem jest wypadek w zwolnionym tempie. Brat ginie.
5. Czołgasz się do niego, pojawia się napis „NIE, WSTAWAJ”, a SWAT kopie cię w twarz.
6. Budzisz się przed szpitalem: „Ehh...”.

## Świat

- **Miasto** (220 × 220 m) z ulicami i blokami. Do części bloków można wejść klatką schodową i wyjść na dach.
- **Do środka można wejść:** bank, jubiler, sklep, sklep z bronią i **muzeum** (posągi, obrazy i złota maska w gablocie). Są też komisariat, szpital, kawiarnia i pizzeria (tylko z zewnątrz).
- **Parking z furgonetką z pieniędzmi** między blokami w zachodniej części miasta.
- **Wieżowiec:** najwyższy budynek w mieście (60 m, niebieskie szkło), za kawiarnią, w zachodniej części miasta. Teleport: `tp wiezowiec`.
  - Na parterze jest **hol** z recepcją i **windą**. Stań przy drzwiach windy i naciśnij **F**: ekran ciemnieje, liczą się piętra (0 → 18) i jesteś na górze. Tak samo zjeżdżasz na dół.
  - Na **18. piętrze** (przedostatnim) jest **kantor**: lada z szybą, napis KANTOR, tablica z kursami walut i sejf.
- **Willa = twoja baza:** basen, sypialnia i salon. Regał przesuwa się klawiszem F i odsłania tajną piwnicę. W piwnicy stoi stół z planem, który gubi policję.
- **Za murem:** przejście graniczne, długa autostrada przez pustynię (z kaktusami i latarniami) i drugie miasto, **Fortuna** (200 × 200 m, z dzielnicami na północy i południu), z ogromnym **kasynem**, **hotelem** i **złotym skarbcem**.
  - **Hotel:** w holu jest winda (F), która wwozi na **dach**. Na dachu jest murek (nie da się spaść) i **apartament milionera** z sejfem.
  - **Złoty skarbiec:** budynek w północnej dzielnicy, w środku palety ze sztabkami złota.
- **Więzienie** stoi przy autostradzie, zaraz za granicą: mur, brama z napisem, cela z kratą, łóżko i kibel.
- Prawdziwe **tekstury** (asfalt, cegła, beton itd.) i postacie z animacjami (chodzenie, cios, strzał).

## Ludzie i policja

- **Przechodnie:** spokojni oraz agresywni (czerwone koszulki), którzy sami nie zaczepiają, ale jak ich uderzysz, gonią i oddają. W kasynie są gracze i uzbrojona ochrona.
- **Gwiazdki (0–4):**
  - za przestępstwa przyjeżdża policja;
  - od 2 gwiazdek jeżdżą radiowozy, które taranują i wypuszczają policjantów;
  - przy 4 gwiazdkach przyjeżdża **SWAT** z czarnymi furgonetkami.
- **Jak zgubić policję:** uciec daleko albo kliknąć stół z planem w bazie.
- **Kiedy cię złapią albo pobiją:** budzisz się w łóżku, a łup przepada.
- **Poddanie się (trzymaj G):** trafiasz do celi na 10 s za każdą gwiazdkę. Potem krata się otwiera i wychodzisz przez bramę. Łup przepada.

## Napady i pieniądze

- **Napad = trzymaj E przy znaku $:**
  - sklep: 300 $;
  - jubiler: 1500 $;
  - bank: 5000 $;
  - kasyno: 20 000 $;
  - **nowe w mieście:** kawiarnia 400 $ i pizzeria 600 $ (przy okienku przed wejściem, 1 gwiazdka), apteka przed szpitalem 2500 $ (2 gwiazdki), **furgonetka z pieniędzmi** 10 000 $ (od tyłu auta) i **muzeum** (złota maska) 12 000 $ (po 3 gwiazdki);
  - **nowe w Fortunie:** **apartament na dachu hotelu** 35 000 $ (4 gwiazdki i helikoptery) i **złoty skarbiec** 50 000 $ (20 s, od razu 4 gwiazdki, czyli SWAT);
  - **kantor** w wieżowcu: 8000 $, 3 gwiazdki. **Tylko razem z Lucią** (w Misji 2 albo po Misji 3, gdy weźmiesz ją na napad). Bez niej podpowiedź mówi „tylko razem z Lucią”.
  - **Napad z Lucią** (O → „Chodź zrobić napad”) daje **o połowę więcej** łupu, jeśli Lucia jest blisko ciebie. Z **Franklinem** tak samo, a z obojgiem jeszcze więcej (×2,25).
- **Helikoptery policji:** po alarmie w kantorze z komisariatu startują 2 granatowe helikoptery z reflektorem i krążą nad tobą. Dopóki są blisko, policja cię widzi i gwiazdki nie znikają. Motorem przed nimi nie uciekniesz, szybkim autem już tak. Pomaga też stół z planem w bazie. Kiedy zgubisz policję, odlatują.
- **Tylne wejście do kasyna:** 3 kopnięcia w kratkę dają alarm na 4 gwiazdki.
- **Łup** w torbie zamienia się w pieniądze dopiero w tajnej bazie.
- **Sklep z bronią:** 32 bronie z modelami 3D, od noża i patelni po minigun. Na start masz 200 $, pięści, nóż i pistolet z 200 nabojami.

## Pojazdy

- **Motor:** stoi obok startu, na chodniku.
- **Salon pojazdów (telefon → Salon):** drogie pojazdy, każdy szybszy od motoru i od kradzionego auta. Kupione trafiają do **garażu**.

  | Pojazd | Cena | Najszybciej |
  |---|---|---|
  | 🏍️ Ścigacz | 30 000 $ | 115 km/h |
  | 🚗 Mały sportowiec | 45 000 $ | 108 km/h |
  | 🏍️ Złoty motor | 75 000 $ | 137 km/h |
  | 🚗 Sportowy sedan | 90 000 $ | 122 km/h |
  | 🚗 Luksusowy SUV | 120 000 $ | 108 km/h |
  | 🚗 Wyścigówka | 250 000 $ | 158 km/h |
  | 🚗 Bolid przyszłości | 500 000 $ | 187 km/h |

- **Garaż (telefon → Garaż):** wybierasz pojazd i klikasz **Przywieź**: staje obok ciebie (F = wsiądź). Jeździsz zawsze jednym pojazdem. W aucie z salonu kamera jest za autem. Lucia też wsiada (w aucie jej nie widać).
- Modele aut 3D: paczka „Car Kit” od Kenneya (`assets/cars`, licencja CC0, darmowa).
- Auta na ulicach (sedan, taksówka, sportowe, pickup, furgonetka) i radiowozy też są 3D z tej paczki. SWAT jeździ czarną furgonetką z napisem SWAT. Gdyby plik auta się nie wczytał, w grze pojawia się stare auto z klocków.
- **Auta jeżdżą po mieście** prawym pasem dookoła kwartałów i zatrzymują się przed tobą i przed ludźmi.
  - Jest 5 rodzajów aut: sedan, hatchback, sportowe, pickup i van.
- **Kradzież auta (trzymaj K):**
  - otwierasz drzwi, wyciągasz kierowcę (przewraca się i ucieka) i wsiadasz;
  - dostajesz 1 gwiazdkę.
- W aucie kamera jest **za autem** (widok trzecioosobowy). F to wysiadanie.

## Dźwięki

Wszystkie dźwięki są darmowe (licencja CC0), a ich źródła są w `assets/sounds/CREDITS.txt`.

- strzały (bliżej głośniej, dalej ciszej);
- ptaki i wiatr;
- głosy ludzi w mieście;
- syrena policji w Escooter Life (wcześniej mogła być niema, bo dźwięk zostawał wyciszony po menu);
- silnik motoru (im szybciej, tym wyżej);
- hulajnogi w Escooter Life: każda z 41 ma swój dźwięk silnika i hamowania, robiony przez grę bez plików (`scooterSounds.js` = liczby, `scooterVoice.js` = granie). Moce i rodzaje hamulców są głównie ze scooterrank.com i instrukcji. Rodzaj sterownika jest potwierdzony tylko dla Thundera 3, Wolf King GTR, Mantis King GT i NAMI, reszta jest zgadnięta. Barwa (`tone`) też jest dobrana przez nas. **Dualtrony strzelają** po puszczeniu gazu (`CRACKLE`), najmocniej zaraz po puszczeniu W i przy dużej prędkości;
- krzyki: tylko w środku kasyna w czasie napadu i na ulicy, gdy ktoś usłyszy strzał.

## Mapa (klawisz M)

Okno ma trzy zakładki:
- **🗺️ Mapa:** cały świat, ulice, budynki i podpisane miejsca w kolorach, a czerwona strzałka pokazuje, gdzie jesteś.
- **⭐ Misje:** lista misji z przyciskiem **▶ Start** (w trakcie misji: **↺ Od nowa**, po ukończeniu: **Ukończona ✔**). Misje robi się **po kolei**: następna jest zamknięta (🔒), dopóki nie ukończysz poprzedniej.
- **💻 Komendy:** lista wszystkich komend z opisem.

## Misje

### Misja 1: Spotkanie z Lucią

Lucia to dziewczyna bohatera. Właśnie wychodzi z więzienia.

1. Naciśnij **M**, otwórz zakładkę **⭐ Misje** i kliknij **▶ Start**.
2. Jedź pod **więzienie** (za granicą, przy autostradzie). Na mapie Lucia to różowa kropka.
3. Kiedy podjedziesz blisko, zaczyna się **rozmowa**: o więzieniu, o bracie i o powrocie do domu.
4. Podjedź **motorem** do Lucii. Ona siada **za tobą**, a ty prowadzisz.
   - Jeśli zsiądziesz po drodze, Lucia staje obok i czeka, aż znowu wsiądziesz.
5. Zawieź ją do **ogrodu willi**. Tam jest krótka rozmowa na koniec i napis **MISJA UKOŃCZONA!**
- Jeśli złapie cię policja, ktoś cię pobije albo trafisz do celi, misja się nie udaje i trzeba ją zacząć od nowa.
- Lucia wygląda inaczej niż wszyscy inni ludzie w grze.

### Misja 2: Napad na kantor (otwiera się po Misji 1)

1. Start w zakładce **⭐ Misje**. Lucia czeka w **ogrodzie willi**.
2. Podjedź do niej **motorem**: siada za tobą. Krótka rozmowa o planie.
3. Jedź pod **wieżowiec** i zsiądź przed wejściem. Lucia **idzie za tobą**.
4. Wjedźcie **windą** na 18. piętro. Lucia **pilnuje windy**, a ty rabujesz **sejf** (trzymaj **E**).
5. Alarm i **helikoptery**! Lucia: „Do windy, szybko!”. Zjedźcie na dół, wsiądźcie na motor i uciekajcie do **ogrodu willi**.
6. Rozmowa na koniec i **MISJA UKOŃCZONA!** Łup schowaj w piwnicy, a policję zgub przy stole z planem.
- Jeśli zsiądziesz z motoru po drodze, Lucia schodzi i czeka (albo idzie za tobą w czasie ucieczki).

### Misja 3: Daj Lucii broń (otwiera się po Misji 2)

1. Start w zakładce **⭐ Misje**. Podjedź **motorem** do Lucii: siada za tobą.
2. Jedź pod **sklep z bronią** (BROŃ) i zsiądź przed wejściem. Lucia wchodzi za tobą.
3. Kup broń palną (albo weź do ręki taką, którą masz).
4. Stań tuż przy Lucii (w sklepie albo gdziekolwiek) i naciśnij **O** → „Daj broń: …”. Broń znika z twojego ekwipunku, Lucia ją ma.
5. Wsiądźcie na motor i wróćcie do **ogrodu willi**. Rozmowa i **MISJA UKOŃCZONA!**

### Lucia po misjach (klawisz O)

Po Misji 1 Lucia zostaje tam, gdzie skończyła się misja. Podejdź do niej i naciśnij **O**:
- **Chodź za mną:** idzie za tobą, a kiedy podjedziesz do niej motorem, siada za tobą.
- **Chodź zrobić napad:** to samo, ale kiedy jest alarm, **strzela** do policji, antyterrorystów i ochrony. Napad z nią daje **+50% łupu**. Działa dopiero po Misji 3 (wtedy Lucia ma broń).
- **Zostań tutaj:** stoi i czeka.
- **Nic, na razie:** zamyka rozmowę.
- Kolejna misja zaczyna się tam, gdzie Lucia akurat stoi.

## Telefon (strzałka w górę)

- **📇 Kontakty:**
  - **Lucia:** przychodzi do ciebie i idzie za tobą (dopiero po Misji 1; w trakcie misji mówi, że już jest z tobą).
  - **Franklin** (zielona koszulka): kolega na napady. Przyjeżdża swoim autem (szary SUV), wysiada obok ciebie i od razu idzie z tobą na napad: ma broń, strzela do policji i daje **+50% łupu**. Pod **O** rozmawiasz z nim tak jak z Lucią (Chodź za mną / Chodź zrobić napad / Zostań tutaj). Jeśli stoisz wysoko albo między ścianami, mówi, żebyś wyszedł na ulicę.
- **🏎️ Salon** i **🔑 Garaż:** opis wyżej, w „Pojazdy”.
- Telefon chowasz strzałką w górę albo Esc. Kiedy telefon jest otwarty, gra stoi.

## Komendy w trybie Sandbox (34)

| Rodzaj | Komendy |
|---|---|
| Kasa i bronie | `kasa <ile>`, `dodajkase <ile>`, `lup <ile>`, `bron <nazwa>`, `wszystkiebronie`, `naboje <ile>` |
| Zdrowie i policja | `ulecz`, `niesmiertelnosc`, `gwiazdki <0-4>`, `bezpolicji`, `alarm`, `helikoptery`, `wiezienie` |
| Miejsca i pojazdy | `tp <miejsce>`, `tpxz <x> <z>`, `pozycja`, `motor`, `auto`, `ruch` |
| Fizyka i czas | `szybkosc <1-5>`, `skok <1-5>`, `ksiezyc`, `czas <0.2-3>`, `noc`, `dzien` |
| Ludzie | `nokaut`, `strach` |
| Misje | `misja <1-3>` (zaczyna misję, wcześniejsze są zaliczone), `pominmisje` (kończy misję, która trwa) |
| Inne | `kratka`, `intro`, `reset`, `pomoc`, `wyczysc` |

Miejsca do `tp`: lozko, bank, jubiler, sklep, bron, muzeum, policja, kawiarnia, pizza, szpital, wiezowiec, baza, kasyno, hotel, skarbiec, wiezienie.

## Co usunęliśmy

- Stare misje (Pierwszy skok, Wielki skok, Gorąca dostawa), razem z panelem misji i żółtym słupem. Zrobimy nowe.

## Do zrobienia

- [ ] **Nowe misje.** Pojawią się w zakładce ⭐ Misje w oknie mapy.
  - [x] Misja 1 „Spotkanie z Lucią”.
  - [x] Misja 2 „Napad na kantor” (z Lucią, helikoptery).
  - [x] Misja 3 „Daj Lucii broń” i rozmowa z Lucią pod klawiszem O.
  - [ ] Misja 4: jeszcze nie wiemy jaka.
- [ ] Może: Lucia trzyma w ręce broń, którą jej dałeś (na razie jej nie widać).
- [ ] Ustawienia w menu.
- [ ] Może: przybliżanie mapy kółkiem myszy (miasto jest na mapie dość małe).

## Uwagi dla programisty

- Każdy plik ma najwyżej ok. 300 linii. `src/main.js` ma 300, więc **przed kolejną zmianą w main.js trzeba coś z niego wydzielić** (np. jazdę pojazdem do osobnego pliku).
- Telefon: wygląd w `phone.js`, strony i przyciski w `phoneFlow.js`. Pojazdy: lista i kupno w `garage.js`, liczby jazdy w `bike.js` (`specOf`), wygląd w `vehicleModel.js`. Franklin: zasady w `franklin.js`, wygląd w `franklinFlow.js`; strzały kolegów z ekipy w `companionShots.js`.
- Napady: lista w `heist.js`. Hotel: liczby w `hotel.js`, budowa i winda w `towerFlow.js` (ta sama winda co w wieżowcu). Skarbiec: `farLand.js`, muzeum i furgonetka: `city.js`.
- Misje: zasady w `missionLucia.js`, `missionKantor.js` i `missionWeapon.js`, Lucia po misjach (O, strzelanie, premia za napad) w `luciaCompanion.js`, okienko rozmowy w `luciaTalk.js`, wspólne zachowania Lucii (motor, chodzenie za graczem) w `lucia.js`, kolejność misji w `missionOrder.js`, a postać Lucii, napisy i podpowiedzi w `missionFlow.js`. Nowa misja = nowy plik z zasadami + wpis w `MISSIONS` (missionFlow.js), `MISSION_IDS` i karta w `index.html`.
- Wieżowiec: liczby w `tower.js`, grafika i winda w `towerFlow.js`. Helikoptery: `helicopter.js` (lot) i `helicopterFlow.js` (wygląd).
- Postęp misji nie zapisuje się po zamknięciu gry: po odświeżeniu strony znowu otwarta jest tylko Misja 1.
- Liczby i zasady są w osobnych plikach bez grafiki (np. `traffic.js`, `prison.js`, `commands.js`), żeby dało się je testować. Grafika i sterowanie są w plikach `...Flow.js`.
- Gra działa na three.js 0.170 (wczytywany z internetu).
