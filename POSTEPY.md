# Robbery World: co już zrobiliśmy

## Przejazd między blokami Orzepowicka 20 i 22 (27 grudnia 2026)

Miejsce przerobione na wzór zdjęcia od użytkownika. Mapa z OpenStreetMap zostaje bez zmian: `withPassage` w `orzepowickaPassage.js` poprawia ją po wczytaniu (`marokoLoad.js`).

- **Budynki:** szara stacja transformatorowa przy bloku 22 (było: domek), stary budynek ze stromym dachem przy bloku 20 (było: płaski dach), nowe kolory i balkony bloków 20, 22 i żółtego za nimi (wygląd `estate` w `drawnFacades.js`).
- **Podwórko:** jezdnia i chodnik z kostki, krawężniki, schody z balustradą do obu klatek bloku 20, słupki, barierki, donice, stojak z rowerem, skrzynka gazowa, lustro i plac zabaw. Po schodach i podeście się chodzi (`entryHeight`), a balustrady, słupki i donice zatrzymują gracza.
- **Pliki:** `orzepowickaPassage.js` (liczby), `orzepowickaPassageModel.js` (podwórko), `orzepowickaHouses.js` (stacja, stary budynek, napis i okienka piwnic). Testy: `tests/passage.test.js`.
- Parter bloku 20 jest o 1,25 m wyżej (`lift`), bo na zdjęciu do drzwi prowadzą schody. Dach został na swojej wysokości.
- **Wymyślone:** strony, których nie widać na zdjęciu (podwórko za stacją, tył starego budynku, druga klatka bloku 20), i dokładne ustawienie placu zabaw.
- **Uproszczenie:** w grafice Niskiej i Oryginalnej bloki mają proste elewacje, reszta jest taka sama.

### Poprawki burzenia (27 grudnia 2026)

- **Wnęki balkonów** po trafieniu nie tracą koloru. Beton ze środka domu stał tuż za ścianą i zasłaniał głębsze miejsca, a teraz cofa się za nie: `createNiches` w `fellPlan.js` mierzy głębokość elewacji na każdym polu ściany.
- **Nic nie zostaje w powietrzu.** Wcześniej gra zgadywała po położeniu, do którego domu należy rura, szyld albo osobny model, i na styku dwóch domów się myliła. Teraz każdy taki element pamięta swój dom (`userData.houses` w `districtModel.js`, `userData.house` w `marokoBuildings.js`), a `fellCut.js` z tego korzysta.
- **Stropy** leżą równo ze ścianami. Wcześniej w domach stojących ukosem wystawały przez elewację jako ciemne trójkąty.
- Testy: `tests/felling.test.js`.

## Poprawki po nocnych zmianach (27 grudnia 2026)

- **Bazooka i radiowóz:** trafienie radiowozu w czasie pościgu zawieszało grę. Goniący radiowóz nie ma trasy (`route`), a zwykłe auto obok wraku o nią pytało (`roomBehind` w `marokoLife.js`). Teraz taki wrak to zwykła przeszkoda.
- **Kominy i chłodnie elektrowni:** bazooka burzy prawdziwy model z `powerPlant.js`, a nie betonową bryłę z mapy, która wcześniej wyrastała wokół komina. Potrzeba 3 trafień, na dowolnej wysokości w zasięgu 260 m. Komin przewraca się cały (największy przez ok. 9 s), nigdy na gracza i tam, gdzie jest najmniej budynków. Zostaje kikut i pas gruzu. Chłodnia siada w miejscu, a para znika. „Napraw świat” stawia wszystko z powrotem.
  - `towerPlan.js` (liczby: kształt, trafienie, kierunek, kawałki), `fellTower.js` (składa wieżę z kawałków), `fellShader.js` (`fellTip` = przewracanie). Resztę robi `fellFlow.js`, tak jak przy domach. Testy: `tests/towers.test.js`.
  - Uproszczenie: budynki, na które spadnie komin, zostają całe (gruz leży na ich dachach).

## Praca nocna (24 grudnia 2026)

Lista od użytkownika, robiona po kolei. Wysłane na GitHub i na stronę gry 24 grudnia 2026. Serwera w Cloudflare nie trzeba było wysyłać: jego kod po złożeniu jest taki sam jak poprzednio. Folder `podglad/` (zrzuty ekranu do porównań, 35 MB) jest tylko na komputerze.

1. **Woda – gotowe.** `lake.js` (liczby), `waterFlow.js`. W Zalewie, stawach i rzece wjeżdża się pod wodę: dno opada łagodnie do 4,5 m, hulajnoga zwalnia z 57 km/h do ok. 10 km/h. Pieszo Spacja wypływa na powierzchnię. Powódź z panelu świata działa tak samo. Na mostach jest sucho. Przy okazji zniknęła ciemna plama na Zalewie: puste kwadraty miasta nie trafiały na mapę odbić (`wholeCity` w `rybnikCity.js`).
2. **Trafienia i wybuchy – gotowe.** Człowiek pada bezwładnie w stronę lotu pocisku, inaczej po trafieniu w nogi, tułów i głowę, bez krwi (`ragdoll.js`, `ragdollModel.js`, `fallen.js`). Rowerzyście przewraca się rower. Auto po 35% obrażeń dymi, po 75% staje i się pali, po 5 s wybucha: podskakuje, rozrzuca blachy i koła i zostaje spalonym wrakiem (`carWreck.js`, `wreckFlow.js`, `burnt.js`, `debris.js`, `fireSmoke.js`, `blastSound.js`). Wrak i zabity znikają dopiero, gdy gracz odejdzie. Ludzie uciekają przed strzałami. „Napraw świat” wszystko cofa. Boty na hulajnogach dalej tylko się przewracają.
3. **Kolej – gotowe.** Stara linia po ulicach zniknęła. `tools/buildRails.js` zrobił z OpenStreetMap plik `assets/maps/rybnik-rails.json`: 274 km prawdziwych torów (linie 140, 148, 149, 158, 173, bocznice), 16 peronów, przejazdy i 10 tras. Wysokości są z modelu terenu, więc są nasypy, wykopy i wiadukty.
   - `railway.js` (sieć i wysokość podsypki), `train.js` (jazda i blokada torów, żeby pociągi się nie zderzały), `timetable.js` (rozkład i rogatki), `railwayModel.js`, `platformModel.js`, `crossingModel.js` (rysowanie blisko gracza), `trainModel.js`, `trainSound.js`.
   - Wagony z Blendera: `tools/buildTrains.py` → `assets/trains/rybnik.glb` (skład w barwach Kolei Śląskich, elektrowóz ET22, węglarki).
   - Pociągi jeżdżą same. `spawntrain` albo przycisk w panelu wzywa pociąg na najbliższą stację, F = na dach, `removetrain` wyłącza i włącza ruch. Auta czekają przed zamkniętym przejazdem.
   - Wymyślone: rozkład jazdy, nazwy kierunków, miejsca słupów trakcyjnych i wygląd wiat. Tunel pod Towarowym ma betonowe wjazdy, a w środku jest tylko ciemność (`tunnelMouths` w `railway.js`).
4. **Bloki z wnętrzem – gotowe.** Do ok. 900 wysokich budynków (od 4 pięter) da się wejść przez drzwi klatki: hol, schody, winda z guzikami, na części pięter otwarte mieszkania albo biura, widok z okien na miasto i wyjście na dach. Z dachu można skoczyć (powyżej 6 m boli).
   - Kształty i światło z Blendera: `tools/buildInteriors.py` i `tools/interiors/` → `assets/interiors/`. Komenda: `blender --background --factory-startup --python-exit-code 1 --python tools/buildInteriors.py -- <katalog na png> [nazwy modułów | zadne]`. Po zmianie kształtu trzeba wypalić światło tego modułu od nowa.
   - `blockPlan.js` (które domy i gdzie klatki), `blockLift.js` (winda i guziki), `blockInside.js` (chodzenie), `blockModel.js` (wygląd), `blockDoors.js` (drzwi i nadbudówki w mieście), `blockFlow.js` (sterowanie).
   - Płaskie dachy bloków mają papę zamiast dachówki. Jazda hulajnogą przeszła z `escooterFlow.js` do `rideStep.js`.
   - Wymyślone: układ klatek i mieszkań (wszędzie ten sam moduł), liczba klatek i które mieszkanie jest otwarte. Inni gracze nie widzą wnętrza. Bazylika, sklepy, uczelnia i urząd zostały jak były.
5. **Elewacje na wzór zdjęć – gotowe.** Zdjęcia z Mapillary (wiosna 2025) były tylko wzorem, w grze nie ma ani jednego ich piksela. `drawnFacades.js` opisuje układ ściany krótkim tekstem (okna, loggie, rury, kolory), a `drawnWalls.js` buduje z tego prawdziwe wnęki i balustrady.
   - **Ze zdjęć:** wieżowce Nowin przy Kominka i Budowlanych (loggie, okna klatki, pas małych okien pod dachem, gładkie szczyty), długie bloki przy Budowlanych i Zebrzydowickiej (pary wąskich okien, nieregularne zielone prostokąty), bloki przy Bohaterów Westerplatte (różowe pola, kremowe pasy, okienka na półpiętrach), stary szereg domów przy Zebrzydowickiej (beżowe tynki, ceglane dachy).
   - **Przez analogię:** strony, których nie widać z ulicy, i bloki tego samego typu poza zdjęciami (np. pomarańczowe i żółte). Dokładny układ kolorowych prostokątów jest losowy.
   - Rynek i centrum bez zmian: na Mapillary nie znalazłem tam widocznych zdjęć. Osiedle Dworek na zdjęciach zasłaniają drzewa.
   - **Znalezione przy okazji:** ok. 200 wysokich budynków jest w OpenStreetMap zwykłym „domem” bez liczby pięter. Teraz decyduje zmierzona wysokość: mają płaskie dachy, nowe elewacje i wejścia do środka.
6. **Burzenie bazooką – gotowe.** Bazooka wisi na ścianie z bronią w ciężarówce (grupa „Ciężkie”). Niski dom pada po 1 trafieniu, do 22 m po 2, wyższy po 3. Zostaje dziura z osmaleniem, potem dom zapada się w sobie: kawałki ścian, stropów i zbrojenia, tuman pyłu i sterta gruzu.
   - `rocketFlow.js` (lot rakiety), `fellPlan.js` (liczby: ile trafień, dokąd spada kawałek, zasięg gruzu), `soup.js` i `fellCut.js` (wycięcie domu z miasta i pocięcie na kawałki), `fellShader.js` (ruch kawałków na karcie graficznej), `fellFlow.js` (przebieg).
   - Domów **nie** trzeba było budować z klocków w Blenderze: na kawałki dzieli się tylko ten dom, w który leci rakieta, więc reszta miasta nic nie kosztuje.
   - Gruz przygniata ludzi, auta i gracza (4,5 m od domku, do 9,5 m od wieżowca). Kto jest w środku, wylatuje drzwiami, kto na dachu, spada. „Napraw świat” stawia domy z powrotem.
   - Nie da się zburzyć: kościołów, Orzepowickiej 18, ciężarówki i opuszczonych budynków.
   - Uproszczenia: sterta gruzu jest przeszkodą nie do przejścia, a inni gracze nie widzą burzenia.
   - Pomiar (Wysoka, 1600 × 900): wzięcie bazooki 160 ms jednorazowo, trafienie 48–79 ms, zapadanie średnio 16,8 ms na klatkę, przy gruzach 22 ms (przed strzałem ok. 20).
7. **Służby ratunkowe – gotowe (pomysł własny).** Po wybuchu auta albo zawaleniu domu przyjeżdża straż pożarna, a do postrzelonego człowieka karetka. Jadą na sygnale po prawdziwych ulicach (zwykle 18–32 s), omijają wraki i trąbią, gdy gracz stoi na drodze.
   - Strażacy rozwijają węże i gaszą, ratownicy klękają przy rannym i niosą go na noszach do karetki. Naraz jeżdżą najwyżej dwa wozy każdego rodzaju, a załoga sama idzie do następnego zdarzenia, jeśli jest obok.
   - Zwykłe auta robią korytarz życia. Przy okazji nauczyły się omijać wraki, za którymi dotąd stały w korku.
   - `rescueRoute.js` (najkrótsza trasa), `rescue.js` (wezwania i etapy pracy), `rescueCrew.js` (załoga), `giveWay.js` (korytarz życia i omijanie wraków), `rescueModel.js` i `rescueFlow.js` (wygląd, woda, syreny).
   - Blender: `tools/buildRescue.py` z `tools/cars/rescue.py` → `assets/cars/rescue.glb`; ludzie `strazak`, `ratownik`, `ratowniczka` z `tools/buildPeople.py` (ruchy w `tools/people/duty.py`).
   - Nie przyjeżdżają: na Niskiej i Oryginalnej (tam nie ma tych modeli), po bombie, w czasie powodzi i przy wyłączonych autach.
   - Uproszczenia: wozów i załogi nie da się uszkodzić, kule przez nie przelatują, a inni gracze ich nie widzą. Wygląd wozów, napisy i tablice są wymyślone na wzór polskich.
   - Pomiar (Wysoka): 13,7 ms na klatkę bez służb i 13,5–13,8 ms, gdy pracują.

Nowe, dokładne elewacje widać od Średniej wzwyż. Niska i Oryginalna mają prostsze ściany bez wnęk.

**Naprawione przy końcowej kontroli:** gdy inny gracz wychodził z gry albo zmieniał hulajnogę, u pozostałych gra stawała (w `multiplayer.js` brakowało importu `freeMemory`). Pilnuje tego test.

**Sprawdzone w grze:** wszystkie poziomy grafiki oprócz Ultra, dzień i noc, powódź, pociąg towarowy, 40 przycisków panelu świata, ciężarówka z bronią i gra w dwóch kartach naraz. **Niesprawdzone:** dźwięki na słuch, dwa osobne komputery, strzał z okna mieszkania.

## Stadion Miejski w Rybniku (24 grudnia 2026)

Stoi przy ul. Gliwickiej, na północ od Żużlowej. Widać go na wszystkich poziomach grafiki i na mapie (M). Trzy zdjęcia od użytkownika były tylko wzorem: model jest zrobiony od zera, bez kopiowania obrazów. Położenie i wymiary pochodzą z mapy gry i wysokości terenu.

- **Liczby** (`src/stadium.js`): tor żużlowy ok. 358 m, bieżnia ok. 400 m, trybuny, bramy, ściany i wysokość, po której się chodzi i jeździ. Zmiana liczby zmienia od razu wygląd i kolizje.
- **Wygląd:** `stadiumModel.js` (tor, murawa, bandy, boisko z bieżnią), `stadiumStands.js` (trybuny, dach, maszty), `stadiumBuildings.js` (budynek klubu, wieża z ekranem, namioty), `stadiumShapes.js` (wspólne kształty i światło masztów).
- **Wjazd:** otwarta brama w północno-wschodnim łuku, od drogi dojazdowej. Po torze da się jeździć, a na trybuny wejść i wjechać.
- **Bomba** burzy trybuny, maszty i budynki, a noc zapala reflektory i ekran.
- Stare bloki z mapy w tym miejscu znikają przy wczytaniu (`isStadium`), a pliki map są bez zmian.

**Wymyślone lub przybliżone:** wysokości budynków i masztów, reklamy na bandach, obraz na ekranie, namioty i maszyna startowa. Las po drugiej stronie Gliwickiej jest rzadszy niż naprawdę.

**Sprawdzone:** 726 testów. W przeglądarce: dzień i noc, wszystkie poziomy grafiki, mapa, okrążenie toru, wejście i wjazd na trybunę oraz wygląd ruin (włączonych ręcznie, bez zrzucania bomby).

**Czas klatki** (1600 × 900, z murawy, w nawiasie bez stadionu): Średnia 10,0 ms (7,8), Wysoka 12,5 (9,9), Ultra 14,3 (10,9). Zbudowanie stadionu przy dojeżdżaniu trwa ok. 30 ms.

**Nie sprawdzono:** stadionu w multiplayerze i na słabszym komputerze.

## Gracz, autobusy, sklepy i drobne życie (23 grudnia 2026)

Wszystko działa od jakości Średniej wzwyż. Niska i „Oryginalna grafika” wyglądają jak dawniej, z jednym wyjątkiem: koła kręcą się teraz wszędzie.

- **Gracz, boty i inni gracze** (`assets/people/rider/`, `src/realRider*.js`): prawdziwe ciało ze szkieletem i wszystkie ubrania ze studia. Skrypty: `tools/buildRider.py` i `tools/rider/` (szafa: `wear.py`, krojenie siatek: `sewing.py`).
- **Hulajnogi i e-crossy** (`rideKit.js`, `realRide.js`, `realScooterFrame.js`, `realEcrossFrame.js`, `rideWheels.js`): nowe ramy, opony z bieżnikiem, szprychy, tarcze i łańcuch. **Koła kręcą się zgodnie z przejechaną drogą** (`wheelSpin.js`).
- **Autobusy** (`buses.js`, `streetBus.js`): stają na przystankach, otwierają drzwi, a czekający wsiadają (`waiters.js`, `busStops.js`). Ludzie siedzą też na ławkach i przy stolikach.
- **Sklepy** (`shopPlan.js`, `shopFronts.js`, `shopWindows.js`): 230 ścian z witrynami, szyldami i markizami, w nocy podświetlone. Do tego 53 stoliki kawiarni, 17 słupów ogłoszeniowych i 35 billboardów (`streetGarden.js`). Miejsca liczy `tools/buildStreets.js`.
- **Przechodnie:** jest ich 22 różnych, a powtórzona osoba dostaje inne ubranie i włosy (`peopleColors.js`).
- **Rowerzyści** (`cyclists.js`, `streetBike.js`): pięcioro na ścieżkach, omijają ludzi i zwalniają w zakrętach.
- **Psy na smyczy** (`streetDogs.js`, lista właścicieli: `OWNERS`): labrador, owczarek i terier. Gdy właściciel upadnie, pies czeka przy nim.
- **Gołębie** (`pigeons.js`) dziobią przy stolikach i ławkach. Płoszy je hulajnoga, auto, rower, człowiek i strzał.
- **Liście** (`leaves.js`): spadają z drzew, niesie je wiatr, a przejeżdżający je porywa. Gołębie i liście rysuje `streetWildlife.js`.
- **Zwierzęta z Blendera** (`assets/animals/`): `blender --background --python-exit-code 1 --python tools/buildAnimals.py`, po `--` można podać nazwy.
- **Poprawka kamery z 3. osoby (V):** na ulicach niżej niż start spojrzenie w górę odrzucało kamerę setki metrów od gracza i zostawało samo niebo. Kamera liczy teraz wysokość od ziemi pod graczem (`ground` w `chaseCamera.js`).
- **Poprawka:** w studiu nie było widać hulajnóg i e-crossów. Ruch na ulicy przeszedł z `escooterFlow.js` do `liveStreet.js`, żeby plik nie miał ponad 300 linii.

**Wymyślone:** nazwy sklepów, plakaty i reklamy, kolory, numery linii i rejestracje autobusów. Na prawdziwe potrzebne są zdjęcia.

**Sprawdzone:** 713 testów. W przeglądarce: dzień i noc, wszystkie poziomy grafiki, wyłączniki 2 i 3, słaba i mocna bomba, salto na rampie, upadek po uderzeniu w ścianę, boty oraz multiplayer z dwoma udawanymi graczami na tym samym komputerze.

**Czas klatki na Rynku** (1600 × 900, nieruchoma kamera): Niska 4,0 ms, Oryginalna 6,8, Średnia 9,7, Wysoka 12,3. Najwięcej kosztują drzewa i budynki ze zdjęć.

**Nie sprawdzono:** jak trzepot skrzydeł brzmi na słuch, gry na słabszym komputerze i multiplayera przez internet.

## Samochody i przechodnie z Blendera (23 grudnia 2026)

Nowe modele działają w Escooter Life od jakości Średniej wzwyż. Niska, „Oryginalna grafika” i tryb napadów wyglądają jak dawniej i nic nowego nie pobierają.

- **Samochody** (`assets/cars/rybnik.glb`, `src/streetCars.js`): sedan, hatchback, SUV, sportowy, van, kombi, taksówka i radiowóz, w ruchu, na parkingach i w policji. Koła się kręcą, w nocy świecą lampy. Wymiary: `tools/cars/designs.py`.
- **Przechodnie** (`assets/people/rybnik/`, `src/streetPeople.js`): 14 osób (teraz 22, opis wyżej) w różnym wieku, z chodem i staniem. Krok jest dopasowany do prędkości, starsi chodzą wolniej (`STREET_PEOPLE` w `src/characterLooks.js`). Wygląd: `tools/people/looks.py`, ruch: `tools/people/motion.py`.
- **Odtworzenie modeli** (Blender 5.3, w katalogu gry): `blender --background --factory-startup --python-exit-code 1 --python tools/buildCars.py` oraz `blender --background --python-exit-code 1 --python tools/buildPeople.py`. Po `--` można podać imiona, np. `-- anna jan`. Ludzie wymagają dodatku MPFB z paczką „MakeHuman system assets”.
- **Sprawdzone:** 685 testów. W przeglądarce: dzień, noc, taniec, olbrzymy, bomba, jakość Niska, Średnia i Wysoka.
- **Czas klatki** (Wysoka, 1920 × 1080, start): przechodnie i auta w ruchu razem +0,6 ms (18,4 → 19,0). Parkingi przy starcie ok. +2 ms, mierzone w mniejszym oknie. Liczb nie można porównać z tabelą etapów 11–15, bo tam pomiar był inny.
- **Uproszczenia:** auta tego samego rodzaju mają tę samą rejestrację.
- **Nie sprawdzono:** pościgu policji z nowym radiowozem (sam patrol tak).

## Etapy 11–15 – jazda po górkach, światło, przyroda, elewacje i miejsca (22 grudnia 2026)

[14 porównań „przed i po”](podglad/index.html#zalew) z tych samych miejsc, w jakości Ultra. Nowy wygląd działa od jakości Średniej wzwyż. Niska i „Oryginalna grafika” wyglądają jak dawniej. Jazda po górkach (etap 11) działa wszędzie tak samo.

### Etap 11 – jazda i chodzenie po terenie

- Ciężar ciągnie w dół: hulajnoga pod górę zwalnia, z góry się rozpędza. Auta, boty, radiowozy i piesi też zwalniają pod górę. Liczby: `src/slopes.js`.

### Etap 12 – światło i atmosfera

- Dzień, zachód i noc mają własne słońce albo księżyc, kolor dali i odbicia w szybach. W deszczu niebo jest szare. Liczby: `src/daytime.js`, wspólne dla shaderów: `src/atmosphere.js`.

### Etap 13 – nawierzchnie, roślinność i woda

- Zalew, rzeki i powódź mają fale, odbicia i jaśniejszy brzeg (`src/waterShader.js`).
- Przy jezdniach są krawężniki, kratki ściekowe, studzienki, łaty na asfalcie i chwasty (`src/roadside.js`, `src/roadsideModel.js`).
- Trawa blisko gracza to prawdziwe źdźbła poruszane wiatrem (`src/grassModel.js`). Zdjęcia łąki `meadow*.jpg` nie są już używane, ale zostały w katalogu.
- Mapa okolicy do odbić i trawy działa teraz w całym Rybniku, a nie tylko przy starcie (`src/landscapeMap.js`, `src/landscapeGrid.js`).

### Etap 14 – elewacje

- Okna mają wnęki i pokoje za szybą, ściany kurz i zacieki, a po zmroku świeci część okien (`src/facadeShader.js`, `src/facadeCells.js`).

### Etap 15 – żyjące miasto i znane miejsca

- **Sygnalizacja:** 58 sygnalizatorów z OpenStreetMap. Auta stają na czerwonym (`src/trafficLights.js`, `tools/trafficSignals.js`). Trzy punkty pominięto, bo nie było tam miejsca na słup.
- **Deszcz i noc:** ulice mokną i schną, są kałuże (`src/wetStreet.js`). Latarnie oświetlają ziemię i ściany, auta i nasza hulajnoga mają światła (`src/nightLights.js`, `src/lampLight.js`). Zniknęły płaskie plamy pod latarniami, które na pochyłej ulicy wyglądały jak jasny pas z prostą krawędzią.
- **Dźwięki ulicy:** ptaki, szum aut, deszcz i głosy przechodniów (`src/streetSounds.js`).
- **Bazylika** (`src/basilica.js`, `src/basilicaInside.js`, `src/church.js`): nowy model i wnętrze, do którego można wejść.
- **Ratusz i dworzec** (`src/townHall.js`), **galerie, markety i ok. 40 hal** (`src/mallModel.js`, `src/mallPlan.js`).
- **Elektrownia i wieże bazyliki** są widoczne z daleka (`src/powerPlant.js`, `src/skyline.js`).
- Nowe znane miejsce dopisuje się w `src/cityPlaces.js`, a wspólne części modeli są w `src/placeParts.js`.

### Decyzje podjęte bez pytania (do oceny)

- Bazylika jest otwarta od jakości Średniej. W Niskiej i oryginalnej grafice zostaje zamknięta.
- W nocy jest jaśniej niż naprawdę, żeby dało się jeździć bez latarni.
- Deszcz nie pada pod dachem miejsc, do których można wejść.
- Kominy i chłodnie widać z całego miasta, choć zwykłe domy znikają po 600 m.

### Uproszczenia i braki

- **Stadion** wtedy nie powstał, bo w danych mapy nie ma jego nazwy ani obrysu. Zrobiony 24 grudnia według zdjęć (opis na górze).
- Wysokości kominów i chłodni oraz detale bazyliki, ratusza, dworca i galerii są przybliżone. Obrysy są z mapy.
- Modele aut i ludzi się nie zmieniły. Ceglane budynki kampusu dalej nie walą się po bombie.
- Nie sprawdzono: jak dźwięki ulicy brzmią na słuch, trybu Boga z nowym horyzontem i reflektora w multiplayerze (inni gracze go nie mają).

### Sprawdzone

- 683 testy. W przeglądarce: jazda, światła, noc, deszcz, burza, panel ciężarówki, zwykła bomba i bomba o mocy 500 000 oraz wszystkie poziomy grafiki.
- Czas rysowania klatki w ms, przed etapem 11 → po etapie 15 (Wysoka, 1920 × 1080, nieruchoma kamera, bez aut i ludzi): start 14,6 → 15,4; Rynek 13,7 → 15,2; Rynek nocą 14,8 → 16,6; Chrobrego 15,7 → 17,8; kampus z góry 21,6 → 23,7; wzgórze 9,8 → 11,1; bazylika 10,2 → 12,1.
- Zużycie Higgsfield: 0 kredytów. Blender 5.3 działa z wiersza poleceń, ale nie był potrzebny.

### Poprawki z 23 grudnia 2026

- **Bazylika:** drzwi było widać otwarte, ale stała w nich niewidzialna ściana. `joinCity` trzymał osobne kopie budynków do rysowania i do kolizji. Teraz to te same obiekty, więc oznaczenia budynku (np. `church`) działają w obu miejscach. Sprawdzono w grze przejście od drzwi pod ołtarz.
- **Menu:** opcje grafiki są tylko w Ustawieniach. Wcześniej było je widać także na ekranie głównym.

## Etap 10 – ukształtowanie terenu Rybnika

[Siedem porównań z włączonym i wyłączonym terenem](podglad/index.html#ascent) w Escooter Life. Ujęcia mają ten sam kierunek i wysokość nad ziemią. Najlepiej zacząć od podjazdu na Malinowej, gdzie różnica wynosi ok. 14 m na odcinku 119 m.

- Źródłem wysokości jest [Numeryczny Model Terenu GUGiK](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/). Z usługi WCS pobrano 20 arkuszy z próbkowaniem co 2 m w układzie PL-KRON86-NH. Po przeliczeniu i wygładzeniu wysokości w granicach opracowania wynoszą ok. 205–330 m n.p.m. Poziom startowy przy Orzepowickiej odpowiada ok. 247 m n.p.m.
- Gra korzysta z lokalnego pliku `assets/maps/rybnik-terrain.bin` (21,4 MB). Ten plik należy dołączyć również przy przenoszeniu gry na inny serwer. Dane rozpakowuje gra. Przy braku pliku lub błędzie odczytu gra przechodzi na płaską mapę. Wysokości fizyki są niezależne od jakości grafiki. W oddali maleje szczegółowość siatki gruntu.
- Ulice i place dopasowano do gruntu, a budynki otrzymały poziome podstawy i fundamenty. Nachylenie wpływa na kamerę, pochylenie i prędkość hulajnogi. Przy starcie, na dwóch parkingach, przy Praktikerze, na boisku, placu zabaw, pumptracku, w skateparku i przy moście nad Nacyną lokalnie wyrównano teren. Pumptrack zachował profil górek.
- Model gruntu nie określa wysokości jezdni na wiaduktach. Zwykłe skrzyżowania wielopoziomowe i tory nadal korzystają z przybliżonego profilu. Wyrównano lustro Zalewu Rybnickiego. Mniejsze zbiorniki i cieki podążają za siatką terenu. Przy stromych skarpach lokalne połączenia nawierzchni z budynkami mogą wymagać korekt.
- Sprawdzono 257 testów automatycznych oraz w Chrome m.in. jazdę, wejście do klatki i studia, ponowne wczytanie dzielnicy, pogodę, tryb awaryjny bez pliku NMT oraz 57 par zdjęć w galerii.

Odtworzenie danych z katalogu gry wymaga Pythona z Pillow, NumPy, Shapely i pyproj oraz curl.exe. Uruchom kolejno `python -B tools/fetchTerrain.py` i `python -B tools/buildTerrain.py`. Pliki źródłowe w `node_modules/.rybnik/nmt` są potrzebne tylko do przebudowy.

### Poprawka po etapie 10 – broń, wybuchy i powódź na wzniesieniach (22 grudnia 2026)

- Po dodaniu terenu kamera stała na prawdziwej wysokości, a cele, ziemia i wybuchy były liczone od poziomu startu. Strzały chybiały prawie wszędzie poza okolicą startu.
- Strzały, wybuchy, meteoryty, bomby i fajerwerki korzystają teraz z wysokości gruntu. Tak samo w trybie Boga: pioruny, olbrzymy, chmura, obrazki zamiast ludzi i aut oraz celowanie wzrokiem. Pocisk zatrzymuje się też na zboczu.
- Nowe rzeczy na mapie stawiaj przez `aboveGround(miejsce, metry)` z `src/pumptrack.js`. Promień do ziemi liczy `groundDistance`.
- Przechodzi 635 testów. W przeglądarce sprawdzono prawdziwe moduły broni i bomb przy ciężarówce, na starcie i na Malinowej.
- Powódź zalewa doliny, a wzniesienia zostają suche (decyzja autora gry). Woda ma w całym mieście jeden poziom, jak jezioro. Głębokość liczymy przy ciężarówce w dolinie Nacyny (`floodLevel` w `src/powers.js`), więc niżej jest głębiej. Zwykła powódź (0,7 m) obejmuje ok. 18% punktów dróg, boskie 25 m ok. 72%, a 40 m ok. 89%. Pod wodą widać na 32 m. Woda jest tylko widokiem: nie spowalnia hulajnogi i nie rusza aut ani ludzi.
- Burzenie miasta i boskie zmiany domów (wysokość, kształt) też liczą wysokość od ziemi w danym miejscu. Wcześniej w dolinach domy stały dalej, a na wzgórzach zapadał się sam teren. Shader dostaje mapę wysokości okolicy gracza (`src/cityGround.js`, 2 km co 4 m). Odświeża się co 200 m i tylko wtedy, gdy miasto leży albo jest wygięte.
- Trawa, ulice i woda zmieniają po bombie tylko kolor. Latarnie, znaki i przystanki zostają całe, bo mają oznaczenie `strong`.
- Po poprawce burzenia przechodzi 637 testów. W przeglądarce obejrzano ruiny na wzgórzu, w dolinie i na starcie, falę w połowie drogi oraz odbudowę. Bombę i powódź z panelu w ciężarówce sprawdzono później, przy etapie 15.

## Etap 9 – dane Geoportalu w całym Rybniku

[Osiem porównań z tym samym ustawieniem kamery](podglad/index.html#dense) pokazuje różnice względem etapu 8. Wymagana jest jakość Średnia, Wysoka lub Ultra.

- Spośród 42 533 obrysów z gry dopasowano 32 547 (76,5%). W tej liczbie jest 19 563 dachów skośnych po triangulacji w Blenderze, 2 458 płaskich z LoD2 i 10 526 budynków z wysokością LoD1 oraz przybliżonym dachem. W 151 przypadkach Blender odrzucił niepewną siatkę i pozostała wysokość LoD1.
- Pozostałe 9 986 obiektów zachowuje dotychczasowe modele, w tym obszary kampusu, Praktikera, Rynku i obiekty indywidualne. Budynki wciąż korzystają z obrysów i kolizji gry. Kształty dachów pochodzą z 2017 r., nowsze dane wysokościowe z 2024 r. Elewacje i otoczenie generowane automatycznie są przybliżone. Dodatkowe drzewa z pomiaru nadal obejmują rejon startowy.
- Plik `assets/maps/rybnik-pilot.json` zawiera 1000 obiektów przy starcie, części fasad, drzewa i spis sektorów. Dołącz do niego katalog `assets/maps/districts` z 144 plikami o łącznym rozmiarze 14,7 MB. Gra pobiera do czterech sektorów jednocześnie w promieniu 810 m i zwalnia ich dane po oddaleniu o 1200 m. Błąd pobierania pozostawia podstawowy wygląd i pozwala ponowić próbę po 30 sekundach.
- Sprawdzono 232 testy, odczyt każdego sektora przez lokalny serwer, 50 par w galerii oraz teleportację i powrót w Chrome. Na RTX 5080 Laptop GPU w trybie Ultra przy oknie 1280 × 800 w krótkich próbach po wczytaniu terenu uzyskano 108 kl./s przy Emilii Plater, 122 przy Kościuszki i 236 przy Pawła Semana. To pomiary z nieruchomą kamerą przez 120 klatek. Nie obejmują doczytywania po teleportacji.
- Zużycie Higgsfield w etapie 9 wyniosło 0 kredytów.

## Etap 8 – kampus nad Nacyną i opuszczony Praktiker

[12 porównań z gry na Ultra](podglad/index.html#campus) obejmuje [boisko](podglad/index.html#pitch), [uczelnię](podglad/index.html#college), [wejście do Praktikera](podglad/index.html#tower) oraz [wnętrze hali](podglad/index.html#sky).

- Zrzuty przekazane przez użytkownika posłużyły do określenia proporcji, palety i układu obiektów. Obrysy i ścieżki pochodzą z mapy gry. Wysokości dachów, detale elewacji, zieleń i wyposażenie parku są przybliżone.
- Kampus ma siedem indywidualnie opracowanych budynków, boisko z przejazdem przez dwie furtki, okrągłe place, ogrody i Most Zakochanych z barierkami. Gra zachowuje powiększoną pętlę pumptracku. Cały skatepark z rampami przeniesiono około 470 m na wschód od boiska, żeby go nie zasłaniał. To lokalizacja w grze.
- W Praktikerze wejście znajduje się po stronie parkingu pod trójkątnym szyldem. Zrzuty nie pokazywały środka. Wnętrze jest interpretacją opuszczonego marketu z uszkodzonymi świetlikami i dwoma przejezdnymi ciągami między regałami. Drobne rekwizyty są dekoracją.
- W panelu świata w sekcji „Pojazdy i miejsca” są skróty „Kampus nad Nacyną”, „Skatepark” i „Do Praktikera”. Na mapie po przybliżeniu oznaczono też boisko.
- Przeszło 228 testów. W Chrome sprawdzono 42 pary ujęć w galerii. W etapie 8 zużyto 0 kredytów Higgsfield.

## Etap 7 – samochody i wyposażenie ulic

[Sześć par ujęć przed i po zmianach](podglad/index.html#autos) pokazuje samochody, przejścia, wiaty oraz zieleń przy ławkach. [Orzepowicka nocą](podglad/stage7-night.jpg) pokazuje oświetlenie latarni. Wszystkie ujęcia wykonano w grze na Ultra.

- Wysoka i Ultra włączają nowe modele zwykłych aut w ruchu i 46 samochodów na dwóch parkingach. Nadwozia, szyby, felgi, opony, lusterka, reflektory i tablice powstają z geometrii współdzielonej przez pojazdy. Odbicia korzystają z uproszczonej mapy wysokości. Radiowozy zachowały poprzednie modele.
- Od jakości Średniej wczytuje się 1035 przejść, 1609 znaków przejścia, 576 znaków ustąpienia pierwszeństwa i 115 znaków STOP. Z 363 przystanków 207 ma wiaty, pozostałe mają słupki. Na mapie dodano również 346 ławek, 125 koszy i 1769 latarni. Nocą pod oprawami pojawia się symulowane światło.
- Dane pochodzą z OpenStreetMap. Dopasowanie do uproszczonych ulic, ustawienie znaków i 76 uzupełniających latarni koło startu są przybliżone. Wiaty mają wspólny wzór, a tablice rozkładowe są dekoracyjne. Nowe obiekty nie zmieniają kolizji, tras aut ani zachowania pieszych. Przystanki nie uruchamiają komunikacji autobusowej.
- Do odtworzenia warstwy z lokalnych danych służy `node tools/buildStreets.js`. Opcjonalnie `node --use-system-ca tools/streetData.js` odświeża wcześniej plik punktów OSM. Źródła i licencję opisuje `assets/maps/CREDITS.txt`.
- Przeszło 218 testów. W Chrome sprawdzono tryby Średnia, Wysoka i Ultra, wejścia do budynku, hulajnogę, powrót po wyładowaniu terenu, pogodę i noc oraz 30 par w podglądzie.
- W etapie 7 zużyto 0 kredytów Higgsfield. Limit dla całego projektu pozostaje równy 100 kredytów.

## Etap 6 – światło dzienne, cienie i materiały

[Sześć nowych porównań z tych samych punktów na mapie](podglad/index.html#light). Zrzuty z Escooter Life wykonano w jakości Ultra. Ruch uliczny i przechodnie różnią się między ujęciami.

- Od jakości Średniej zmienia się oświetlenie całej mapy Rybnika, zasięg cieni, wygląd nieba przy horyzoncie, asfalt, kostka, pasy, lakier i szyby aut. Cienie przesuwają się o pełne piksele mapy cienia. Zużycie asfaltu zależy od osi i szerokości drogi. Parkingi mają osobny wariant bez kolein.
- Wysoka i Ultra dodają cieniowanie miejsc styku z bufora głębokości i łagodne przejście świateł do bieli. Wymaga to obsługi EXT_color_buffer_float. Przy jej braku oraz we wnętrzach gra rysuje scenę bez tego efektu.
- W obszarze pilotażowym trawniki mają zróżnicowaną barwę i ślady przy chodnikach. Zmieniono też kształty koron oraz nasadzenia przy Orzepowickiej. Układ ulic, zasady jazdy, kolizje i obszar 1000 szczegółowych budynków pozostały bez zmian. Ślady opon, wygląd zieleni i odbicia na autach są symulowane.
- Testy obejmowały 214 przypadków oraz podgląd w Chrome w ustawieniach od Niskiej do Ultra. Sprawdzono zmianę rozmiaru okna, dzień, noc, deszcz, mgłę, hulajnogę, klatkę schodową, studio i ponowne wczytanie osiedla. Wszystkie 24 pary w podglądzie działają.
- Higgsfield w etapie 6 zużył 0 kredytów. Limit 100 kredytów nadal dotyczy całego projektu.

## Etapy 4–5 – budynki i zieleń na Maroku-Nowinach

[Pięć nowych porównań z etapu 3 i etapów 4–5](podglad/index.html#garden) pokazuje te same miejsca w jakości Ultra. W Escooter Life szczegóły działają od jakości Średniej. Wysoka i Ultra zwiększają ich zasięg i włączają dodatkową fakturę powierzchni.

- Generator nadal obejmuje 1000 budynków wokół Orzepowickiej. Blender przygotowuje wspólne elementy, a gra rozmieszcza je w okolicy gracza. W tej próbie wyznaczono miejsca na 621 kominów i 185 anten. Dodano rynny, ślady zużycia elewacji, donice i krzesła na balkonach.
- Szyby odbijają niebo i przybliżony układ budynków oraz zieleni. Odbicia pomijają ruchome obiekty. Zasłony i widoczne za szkłem wyposażenie są dekoracją. Nie dodano nowych dostępnych wnętrz.
- Automat rozmieścił odcinki ogrodzeń przy 432 domach oraz 263 podjazdy. Kształt działek, położenie płotów, okna i dodatki na dachach są przybliżone. Nowe płoty i rośliny nie mają kolizji.
- W pobliżu gracza drzewa mają przestrzenne korony, pnie i gałęzie. Dalej gra wyświetla uproszczone modele. Krzewy, kępy trawy i liście korzystają z tekstur Poly Haven. Źródła podano w `assets/textures/CREDITS.txt`.
- Sprawdzono 187 testów związanych z grą, powrót na osiedle po wyładowaniu terenu, oba wejścia przy Orzepowickiej 18A i 18 par zdjęć w podglądzie.

**Higgsfield** – limit użytkownika wynosi 100 kredytów łącznie na cały projekt. W etapach 4–5 zużyto 0 kredytów. Wcześniejsze zużycie pozostaje nieustalone. Przed płatnym generowaniem należy je uwzględnić w bilansie projektu.

## Kopia lokalna – generator, próba 1000 budynków

[Pięć par ujęć przed i po zmianie](podglad/index.html#balcony) pokazuje wyniki automatycznej generacji wokół punktu startowego. Jakość Średnia, Wysoka lub Ultra w Escooter Life włącza warstwę. Niska i Oryginalna oraz brak pliku `assets/maps/rybnik-pilot.json` pozostawiają poprzednią zabudowę.

- Spośród 42 533 obrysów gry automat dobrał 32 547 par z Geoportalem (co najmniej 63% stosunku powierzchni przecięcia do sumy, z wykluczeniami). Do gry trafia pierwsze 1000 według odległości od startu. 698 domów, 108 bloków, 18 garaży, 8 sklepów i 168 pozostałych obiektów według klasyfikacji gry.
- Zgodne obrysy i wysokości z dwóch roczników pozwoliły odtworzyć 498 dachów skośnych i 78 płaskich z LoD2. Pozostałe 424 budynki korzystają z wysokości LoD1 oraz dachu przybliżonego. Gra zachowuje obrysy OSM i dotychczasowe kolizje. Widoczna wysokość może odbiegać od pierwotnej wysokości używanej przez mechanikę.
- Blender eksportuje dachy i wspólne moduły. Gra składa ściany z jednego atlasu proceduralnego, dobiera kolory, piętra, okna, balkony i wejścia. To dekoracje, bez wnętrz. Parapety, balkony i daszki pojawiają się w pobliżu gracza, listwy i cokoły do ok. 300 m. Szczegóły przełączają się grupami. Wczytywanie miasta nadal odbywa się kwadratami o boku 250 m.
- Automat wyznaczył 749 dojść i 2666 krzewów. Z czterech arkuszy GUGiK wybrano 3584 drzewa w promieniu ok. 820 m. Miejsca i wysokości pochodzą z pomiaru, korony są przybliżone. Nowa zieleń jest dekoracyjna. Źródła i przekształcenia opisuje `assets/maps/CREDITS.txt`.

### Obiekty do indywidualnego wykonania

1. **Kampus wraz z pumptrackiem**. W pierwszej kolejności sprawdzić położenie zakrętów, profile górek, dojazdy i nawierzchnie względem aktualnych materiałów. Zachować możliwość przejazdu całej pętli. Współrzędne strefy ochronnej gry X 1080–1400 m, Z od −230 do 240 m.
2. **Praktiker przy Żorskiej**. Osobno odwzorować zewnętrzną bryłę, otoczenie, wjazd oraz wnętrze na podstawie dostępnych materiałów. Sprawdzać szerokość przejazdu hulajnogi i zgodność ścian z kolizjami. Strefa X 2690–2990 m, Z 680–905 m.
3. Rynek z ratuszem, bazylika, Focus Park, Plaza, stadion (gotowy, opis na górze), elektrownia, dworzec i inne miejsca z indywidualnymi wnętrzami. Przed rozszerzeniem zasięgu zweryfikować granice tych miejsc. Obecny generator pomija Rynek, strefy 1 i 2, bryły z szyldami i ręcznie przygotowane modele.

### Powtórzenie generacji

Z katalogu projektu w PowerShell uruchomić `& .\tools\buildDistrict.ps1`. Od etapu 9 skrypt domyślnie odtwarza dane dla całego miasta. Potrzebne są Python, Blender 5.2 oraz Node.js. Parametr `-Blender` przyjmuje ścieżkę do programu. Źródła i zależności narzędzi są w ignorowanym `node_modules/.rybnik`. Po przeniesieniu gry bez tego katalogu opcja `-Prepare` pobiera brakujące pliki tylko na potrzeby ponownej generacji. Gra w przeglądarce korzysta z gotowych plików JSON.

Opcjonalny parametr `-Limit 1000` ogranicza wynik do obszaru pilota i zastępuje aktywny indeks. Uruchomienie bez limitu przywraca pełny zestaw. Przy aktualizacji źródeł GUGiK trzeba ponownie sprawdzić rozmiary paczek, zakresy bajtów czterech arkuszy i liczbę dopasowań w teście `districtStream.test.js`.

## Kopia lokalna – Orzepowicka 4 i 6A, etap 2

- [Porównanie etapów](podglad/index.html#six) obejmuje cztery nowe pary ujęć w jakości Ultra. Pierwsze cztery widoki bloku 18A nadal są dostępne w sekcji „Etap 1”.
- Trzy ściany dwóch bloków korzystają ze [zdjęcia Kamila Czaińskiego z 2022 r.](https://commons.wikimedia.org/wiki/File:Rybnik,_Maroko-Nowiny,_bloki_ulica_Orzepowicka.jpg). Na ścianie bloku 6A widać napis „Orzepowicka 6”. Plik `src/orzepowickaPhotos.js` dopasowuje fragmenty zdjęcia do obrysów OSM 35553219 i 35553225. W miejscach zasłoniętych przez drzewa i samochody powtarzają się inne okna. Pozostałe ściany są generowane. Wejścia są dekoracyjne.
- Dwa parkingi mają 46 nieruchomych samochodów z dotychczasowych modeli Kenney. Ich obrysy działają na każdym poziomie grafiki, również przy teleportacji. Rozmieszczenie aut, oznakowanie, wiata, zieleń i detale jezdni są przybliżone. Krawężniki i nowe drzewa nie blokują ruchu.
- Zdjęcie i krawężniki pojawiają się przy jakości od Średniej wzwyż. Brak pliku zdjęcia przywraca zwykłe elewacje. Sprawdzono to w Chrome, podobnie jak jazdę, wejścia do studia i klatki 18A, powrót na osiedle i lokalne połączenie z grą. Przeszło 181 wybranych testów, w tym 4 w `tests/estateStreet.test.js`. Bez próby z drugim komputerem.

## Kopia lokalna – Orzepowicka 18A (21 grudnia 2026)

Pierwszy obszar z dokładniejszą grafiką w Escooter Life. Zmiany tylko w tej kopii, bez publikacji.

- W menu Ustawienia są cztery poziomy jakości i opcja „Oryginalna grafika”. Domyślnie działa Wysoka. Wybór zapisuje się po kliknięciu Gotowe. Poziom Niska korzysta ze starszej bryły.
- Porównanie czterech ujęć z Chrome jest w [podglad/index.html](podglad/index.html). Można otworzyć ten plik bez serwera. Lokalną grę uruchamia polecenie `node server.js --local` (domyślny port 8080).
- Nowy model GLB obejmuje blok nr 18 z wejściem 18A. Elewacja balkonowa wykorzystuje [zdjęcie Kamila Czaińskiego](https://commons.wikimedia.org/wiki/File:Rybnik,_Maroko-Nowiny,_blok_Orzepowicka_18.jpg) z 2022 r. Zasłonięte loggie wykorzystują fragmenty innych pięter. Front od ulicy korzysta z istniejącego schematu kolorów i okien gry. Wejście, dach i nasadzenia są przybliżone. Nowa zieleń i latarnie są dekoracją, bez dodatkowych kolizji.
- Po zmianie układu w `src/orzepowicka18.js`, obrysu lub położenia wejść trzeba odtworzyć GLB z katalogu gry poleceniem `blender --background --factory-startup --offline-mode --python-exit-code 1 --python tools/buildOrzepowicka18.py` (Blender 5.2, Node.js). Model i oddzielne tekstury łączy `src/districtGraphics.js`. Źródła i licencje są w `assets/textures/CREDITS.txt`.
- Podczas testów w Chrome sprawdzono zmianę poziomu szczegółów z odległością, brak pliku GLB, wejścia do studia i klatki, wsiadanie na hulajnogę, wyładowanie i ponowne wczytanie kwadratu oraz lokalne połączenie z serwerem. Przeszło 177 wybranych testów, w tym trzy nowe w `tests/estate.test.js`. Gra nie była testowana z drugim komputerem.

## Wcześniejszy stan projektu

Stan na 20 grudnia 2026. Gra przechodziła wszystkie testy (602 testy).

## 📌 Na czym skończyliśmy (20 grudnia 2026)

Ostatnio robiliśmy tryb **Escooter Life** (opis niżej). Na GitHubie i na stronie https://karolrybnik.github.io/robbery-world/ jest **wszystko, co opisane niżej** (gra i serwer wysłane 20 grudnia 2026, commit `ccb70de`).

**Guzik ▶ Graj jest ukryty** (20 grudnia 2026, decyzja autora gry): z menu można wejść tylko do Escooter Life. Fabuła i Sandbox są dalej w kodzie, nic nie usunęliśmy. Żeby guzik wrócił, usuń klasę `hidden` przy `menu-play` w `index.html`.

**Multiplayer w Escooter Life działa** (20 grudnia 2026, opis niżej w „Multiplayer”). Serwer jest już w internecie: https://escooter-life.karolrybnik.workers.dev (Cloudflare).

**Następny krok:**
- [ ] Wejść na stronę w internecie (Ctrl + F5) i sprawdzić, czy wszystko działa. Samej rozgrywki tam jeszcze nie sprawdzaliśmy, tylko serwer i czy są wszystkie pliki.
- [ ] Zagrać z kolegą z innego domu (tego jeszcze nie sprawdzaliśmy).
- [ ] Wybrać, co robimy dalej.

Po każdej zmianie w `src/room.js` i plikach, których używa, trzeba wysłać na nowo także serwer (`npm run wyslij-serwer`).

**Ustalone zasady online:** bomby, tryb Boga i cały panel świata działają **tylko u gracza, który ich używa**. Strzały trafiają innych graczy.

**20 grudnia 2026 doszło** (szczegóły niżej, w Escooter Life):
- **Duży pumptrack** na kampusie z górkami, hopkami i skokami.
- **30 botów** na hulajnogach pod Shift + B.
- **Cały Rybnik**: wszystkie 27 dzielnic zamiast trzech, ok. 42 500 budynków.
- **Opuszczony Praktiker** na Żorskiej 16, do którego da się wejść.
- **Tajna ciężarówka** na kod przy pumptracku: panel zarządzania światem, broń i latający motocykl.
- **Bomby z mocą (do 9999999) i ilością (do 100):** od mocy 1000 walą całe miasto, które po 45 s się odbudowuje.
- **Tryb Boga:** latanie w chmurach, panel z 450 opcjami i naprawa świata.
- **Skatepark** na kampusie obok pumptracka: 12 ramp, od małych po wieżę 4,5 m.
- **Pociąg i 5 stacji PKP:** komenda `spawntrain`, jazda na dachu.
- **Klatka Orzepowicka 18A:** mapa z wyborem miejsca i teleport na wybranej hulajnodze albo e-crossie.
- **Wielka rampa** pod Shift + K z **saltami i obrotami**, a **stanie w powietrzu** w całej grze.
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
- [ ] Szybsze rysowanie przechodniów w Escooter Life: to większość rysowań w klatce (w miejscu startu ok. 5700 z ludźmi, ok. 325 bez nich), bo gra rysuje ich też za plecami gracza (`frustumCulled = false` w `characterModels.js`).

**Czego nie sprawdziliśmy:**
- Trybu Boga: opcji „Zejdź na ziemię tam, gdzie patrzysz” i większości boskich bomb (odpalaliśmy tylko najmocniejszą).
- Jak brzmią na słuch bomby, broń, silniki motoru i pioruny.
- Każdej rzeczy z szafy w każdej pozie i tricku (oglądaliśmy tylko wybrane stroje).
- Bloku Orzepowicka 18 w czasie chodzenia po grze (oglądaliśmy go na podglądzie mapy).
- Toru po złagodzeniu zakrętów: czy są już dość łagodne (w grze dojechaliśmy tylko do pierwszego, całe okrążenie sprawdza test).
- Naklejek i LED-ów na wszystkich 41 modelach (oglądaliśmy KuKirina G3 Pro i VSETT 8).
- Dźwięku silnika i płynności gry z VESC oraz tego, czy w zwykłym Chrome myszka działa od razu po wyjściu ze studia.
- Jak brzmią hulajnogi i strzały Dualtrona na słuch, i czy tempo kliknięć jest już dobre.
- Wyłączania policji przyciskiem w czasie pościgu (w samej grze).
- Wyglądu 30 nowych hulajnóg na zdjęciach. Z nowych jeździliśmy w grze tylko KuKirinem G3.
- Płynności gry na powiększonej mapie i przy rzędach hulajnóg (na oko, w zwykłym oknie Chrome).
- Jazdy 200 km/h w samej grze (w grze było 46 km/h, resztę sprawdzają testy).
- Pumptracku: jazdy na e-crossie, w trybie Dual i z VESC, pościgu policji po górkach i tego, jak górki wyglądają u innych graczy.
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
- Nick jest zajęty **tylko wtedy, gdy ktoś nim gra** (decyzja autora gry). Po zamknięciu karty od razu jest wolny. „Turbo” i „TURBO” to ten sam nick. Gdy komuś zniknie internet bez zamknięcia karty, nick zwalnia się najpóźniej po 2,5 minuty.
- Widać innych graczy: postać w ich stroju, hulajnogę z przeróbkami ze studia (kolory, naklejki, LED-y, VESC), tricki i **nick nad głową**. Swój nick widać pod **V**.
- Na dole po lewej: nasz nick, liczba graczy i czy działa połączenie. Po zerwaniu gra sama łączy się znowu.
- Gdy serwer nie odpowiada, pojawia się przycisk **Gram sam**.
- **Próba:** `npm start`, potem gra w dwóch osobnych oknach Chrome (schowana karta się nie rusza).
- **Czego nie ma:** wspólnych aut, przechodniów i policji (każdy ma swoje), zderzeń między graczami, czatu.
- **Boty (Shift + B):** 30 kierowców z imionami nad głową (jeden to **Wimek**), każdy na innej hulajnodze i w losowym stroju. Jeszcze raz Shift + B = znikają. W mieście jeżdżą prawą stroną ulic w pobliżu gracza, a gdy jest przy pumptracku, jeżdżą po nim w kółko i skaczą. Na torze (Shift + J) ich nie ma. Każdy gracz ma swoje boty, inni ich nie widzą, a policja ich nie goni. Imiona i liczby: `bots.js`, wygląd: `botsFlow.js`. Części ciała innych graczy i botów są sklejone (`merged` w `riderModel.js`), żeby gra się nie cięła. Z botami klatka liczy się ok. 7 ms dłużej; gdy gra zwalnia, wyłącz przechodniów (klawisz 2).
- **Pliki:** zasady nicków `nick.js`, pokój na serwerze `room.js` (nie zna sieci, więc przyda się też w internecie), połączenie `online.js`, dane o ruchu `netState.js`, okienko `nickMenu.js`, rysowanie `multiplayer.js` i `nickTag.js`. Sieć podłącza `server.js`.
- **Serwer w internecie (Cloudflare):** kod w `cloud/worker.js`, ustawienia w `wrangler.jsonc`, wysyłanie: `npm run wyslij-serwer`. Logowanie: `npx wrangler login`. Adres serwera jest w `INTERNET_SERVER` (`online.js`). Próba na komputerze: `npx wrangler dev`. Gdy wyskoczy błąd `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (Norton sprawdza połączenia), najpierw wpisz w tym samym terminalu `$env:NODE_OPTIONS='--use-system-ca'`.
- **Zabezpieczenia:** do serwera w internecie wpuszcza tylko nasza strona (`ORIGINS`), najwyżej 40 wiadomości na sekundę od jednej osoby (`FLOOD` w `room.js`), a kto w 10 s nie poda nicku, zostaje rozłączony.

## 🛴 Escooter Life

- Osobny tryb z menu startowego: **chodzenie** (WASD, myszka, Shift, spacja) i **jazda hulajnogą**. Nie ma walki, misji ani telefonu.
- **Cały Rybnik:** 27 dzielnic, ok. 42 500 budynków i 230 tysięcy drzew. Plik `assets/maps/rybnik.json` (8,7 MB) robi `tools/buildRybnik.js`, a dane pobiera `tools/downloadMap.js`. Gra buduje tylko kwadraty 250 x 250 m w pobliżu gracza, a dalekie usuwa (`rybnikCity.js` dzieli miasto, `rybnikModel.js` buduje, `grid.js` szybko szuka). Poza środkiem kolory i część wysokości domów są zgadnięte, a woda to tylko niebieski kształt, po którym da się jeździć. Do Kamienia ulica biegnie za murem, więc jedzie się przez las albo teleportem. Tor i rampa są teraz dalej na zachód.
- **Tajna ciężarówka** (przy pumptracku, zamiast szarego klocka): drzwi na kod. Kodu celowo nigdzie nie zapisujemy, w `truck.js` jest tylko jego odcisk. W środku parter (panel świata, latający motocykl) i piętro (broń). Pliki: `truck.js`, `truckModel.js`, `truckRoom.js`, `truckFlow.js`.
- **Panel świata**: NUKE ALL, NAPRAWA ŚWIATA i ponad 30 innych rzeczy (pogoda, pora dnia, moce, latanie, tempo, taniec, teleporty...). Lista: `powers.js`, działanie: `powersFlow.js`, `weather.js`, `blasts.js`, `nukeCloud.js`, `nukeFlow.js`, `nuke.js`, `jets.js`. Suwaki obok NUKE ALL: moc 1–9999999 (5 = zwykła) i ilość 1–100. Od mocy 1000 fala burzy całe miasto (`ruins.js`), wyrzuca wszystkich w powietrze, a po 45 s domy same się odbudowują. Wszystko z panelu, także bomby, zmienia tylko naszą grę: inni gracze nic nie widzą.
- **Tryb Boga** (przycisk w panelu ciężarówki): latanie w chmurach i panel z 450 opcjami pod F, z wyszukiwarką i naprawą świata. Lista: `god.js`, działanie: `godFlow.js`, wygląd: `godModel.js`, wyginanie i malowanie miasta: `cityShader.js`, okno z przyciskami: `truckPanel.js`. Zmiany Boga widać tylko u niego.
- **Broń** w Escooter Life: `gunFlow.js`, `gunTargets.js`, `knock.js`. Trafieni przewracają się i wstają. Trafienia innych graczy idą przez serwer (`room.js`), więc po wysłaniu gry trzeba też wysłać serwer (`npm run wyslij-serwer`).
- **Opuszczony Praktiker** (Żorska 16, prawdziwe miejsce i kształt budynku): żółto-niebieski, z szybami (kilka wybitych), krzywym szyldem, graffiti i wózkami. Przez otwarte wejście wchodzi się i wjeżdża do środka: puste regały, kasy, lampy i tablice działów. Układ i ściany: `praktiker.js`, wygląd: `praktikerModel.js`. Wnętrze jest wymyślone, a przez wózki się przechodzi.
- Środek miasta jest zrobiony dokładniej. To trzy dzielnice: **Maroko-Nowiny**, **Smolna** i **Śródmieście** (centrum miasta), w prawdziwej wielkości: prawdziwy układ ulic, rond i ok. 4400 budynków. Między dzielnicami nie ma muru, do centrum dojeżdża się np. ulicą Raciborską. Na znanych miejscach są szyldy (np. C.H. Wanda, Bushido, kościół, szkoły).
- **Śródmieście:** Rynek z ratuszem i kolorowymi kamienicami, bazylika z dwiema wieżami, Focus Park, Rybnik Plaza, teatr, zamek, dworzec PKP, sąd, policja. Wieże wpisuje się w `tools/marokoColors.js` (`towers`). Kamienice bez danych dookoła Rynku mają zgadnięte 3 piętra.
- **Blok Orzepowicka 18** ma układ kolorów i okien jak prawdziwy: od ulicy żółty i zielony pas, dwie klatki z wejściami, a z boków żółty prostokąt z adresem. Jest narysowany od nowa, bez zdjęć bloku (Street View nie wolno kopiować), z tego samego obrazka okna co inne bloki. Układ: `orzepowicka18.js`, wejścia, napis i rynna: `orzepowicka18Model.js`, włącza go `design` w `tools/marokoColors.js`. Od podwórka są zwykłe balkony.
- **Bryły z Geoportalu: odrzucone** (20 grudnia 2026). Próbny dom przy Lektorskiej usunięty, bo różnicy prawie nie było widać.
- **Prawdziwe fasady (próba):** cztery kamienice na południu Rynku (Lili, notariusz, LODY, De'Gustacja) mają ściany ze zdjęcia z Mapillary. Obrazek `assets/textures/rynek.jpg` robi `tools/cutFacades.py`, miejsca na obrazku są w `PHOTOS` (`src/marokoFacades.js`), a budynek dostaje zdjęcie przez `photo` w `tools/marokoColors.js`. Autor zdjęcia i licencja: `assets/textures/CREDITS.txt`.
- **Osiedle Dworek** (między Świętego Józefa a ulicą Dworek): 9 wieżowców z prawdziwymi kolorami, balkonami, budką windy na dachu, tabliczką z numerem i drzewami dookoła. Lista kolorów: `DWOREK` w `tools/marokoColors.js`, wygląd ścian: `highriseWall` w `marokoFacades.js`.
- **Kampus** przy ulicy Rudzkiej: ceglany Uniwersytet, dwa budynki Politechniki, park i duży pumptrack.
- **Duży pumptrack** (zamiast małego, w tym samym miejscu): ok. 800 m w kółko, dwa razy dłuższy niż prawdziwy. Ma górki, hopki ze stołem na długich prostych i wysokie bandy w zakrętach, na których hulajnoga lepiej się trzyma. Szybko wjedziesz na górkę = **skok** (najmocniej 5,5 m/s w górę, `MAX_LAUNCH`). Wejście: ścieżka w parku obok tablicy PUMPTRACK. Policja działa tu normalnie (wyłącza ją klawisz 1). Trasa, wysokości i przyczepność: `pumptrack.js`, skoki i pochylenie: `hillJump.js`, wygląd: `pumptrackModel.js`. Wysokość zależy tylko od miejsca (`groundAt`), więc serwera nie trzeba wysyłać na nowo. Reszta mapy jest płaska.
- Duże modele są pocięte na kwadraty 250 m (`batch.js`), więc gra rysuje tylko tę część miasta, na którą patrzysz.
- **Szary mur** stoi na granicy Rybnika (uproszczonej).
- Start: chodnik przed wejściem **Orzepowicka 18A**, twarzą do bloku i rzędów hulajnóg (`SPAWN` w `marokoMap.js`). Powrót do menu: F5.
- **M** (pieszo) otwiera mapę miasta z nazwami ulic (kółko myszy przybliża, przeciąganie przesuwa). Na górze ekranu widać nazwę ulicy, przy której stoisz.
- **Hulajnoga Joyor T10:** stoi obok startu. **F** = wsiądź/zsiądź, **W** gaz, **S** hamulec, **A D** skręt, **M** = tryb Single/Dual, **N** = mapa w czasie jazdy. **Dual** (na start): najwyżej **84 km/h** na liczniku, rozpędza się ok. 7 s, świat ucieka 1,7 raza szybciej, a widok się rozszerza i drży. **Single**: najwyżej **50 km/h**, bez tych efektów. Liczby trybów: `MODES` w `scooter.js`, im szybciej, tym szerzej skręca. Widok z oczu: kierownica, ręce i licznik, który pokazuje prędkość i przejechane kilometry. Na mapie to niebieska kropka.
- **Inne hulajnogi:** 40 prawdziwych modeli stoi w dwóch rzędach przed blokiem **Orzepowicka 18** (od strony ulicy): Dualtron Thunder 3 (200 km/h celowo szybciej, prawdziwy ok. 100), KuKirin G2 Max (55), G3 Pro (65) i G4 Max (86), Kaabo Wolf King GTR (105), VSETT 10+ (80), NAMI Burn-E 2 Max (96), InMotion RS (110), Segway Ninebot Max G2 (25) i Xiaomi 4 Pro (25). Podejdź i wciśnij **F**. Pozostałe prędkości podaje producent, wygląd jest ze zdjęć i uproszczony. Modele z jednym silnikiem nie mają Dual. Nowy model dopisujesz w `scooterTypes.js`, miejsce rzędu to `PARKING` w `scooterFleet.js`, a rysuje je `scooterFrame.js`.
- **E-crossy:** Sur-Ron Light Bee X (75 km/h), KuKirin X1 (50) i Yozma IN10 (64) stoją na końcu rzędu, blisko startu. KuKirin nie ma modelu M1, jego e-cross to X1. Jeżdżą na tych samych zasadach co hulajnogi (F, tricki, VESC), ale siedzi się niżej. W studiu mają osobną listę i **6 kolorów**: rama, boki, widelec, siedzenie, błotniki, felgi. Dane: `scooterTypes.js` (`ecross: true`), wygląd: `ecrossFrame.js`, miejsca naklejek i LED-ów: `ecrossExtras.js`. Moc i barwa dźwięku są częściowo zgadnięte.
- **Skatepark** (kampus, obok pumptracka, 100 x 40 m): czerwone rampy są duże (wieża 4,5 m, skocznia 2,6 m, quarter 3 m), niebieskie średnie (quarter, stół, spine, miska), zielone małe. Najmocniejsze wybicie to 7,5 m/s (`PARK.launch`). Strzałki tylko przechylają, jak w całym mieście. Chodniki, które tędy szły, kończą się przy brzegu. Lista ramp, wysokości i miejsce: `skatepark.js` (żeby dodać rampę, dopisz ją do `RAMPS`), wygląd: `skateparkModel.js`. Serwera nie trzeba wysyłać na nowo.
- **Pociąg:** klawisz ` otwiera komendy: `spawntrain` (przyjeżdża na najbliższą stację), `removetrain`, `pomoc`. Tor ma ok. 6 km i biegnie wzdłuż muru od północnego zachodu przez południe na wschód, tam i z powrotem (pełne kółko się nie mieści, bo na północy domy stoją przy murze). F przy pociągu = na dach, po dachu można chodzić i skakać. Pociągu nie widzą inni gracze. Tor i stacje: `railway.js`, jazda i dach: `train.js`, komendy: `trainFlow.js`, wygląd: `trainModel.js`.
- **Klatka 18A (teleport):** drzwi z szyldem „18A · MAPA” na wprost startu. Wchodzi się pieszo. Najpierw mapa z napisem MIEJSCE: klik zaznacza punkt (w dachu albo drzewie gra szuka wolnego miejsca obok), potem Potwierdź, potem lista e-crossów i hulajnóg. Klik na pojazd = jesteśmy w tym miejscu i już na nim jedziemy, a pościg się kończy. Esc albo „Wyjdź z klatki” = wyjście na ulicę. Liczby: `hall18.js`, przebieg: `hall18Flow.js`, wygląd: `hall18Room.js`. Rysunek mapy (`marokoMapCanvas.js`) jest wspólny z mapą pod M.
- **Studio (przerabianie hulajnóg):** różowe drzwi z szyldem STUDIO w bloku **Orzepowicka 18**, ok. 25 m na lewo od startu. Wejdź w nie pieszo: drzwi się rozsuwają i świeci napis STUDIO. Po lewej wybierasz hulajnogę, po prawej są zakładki. **Kolory:** 1 (rama i podest), 2 (dodatki) i 3 (kolumna kierownicy), z gotowych albo własny. **Naklejki:** 10 wzorów, te same dla każdej hulajnogi, w 3 miejscach (kolumna, boki podestu, podest z góry). **LED:** osobny kolor pod podestem, na kolumnie, kołach i kierownicy. **VESC:** hulajnoga jedzie 3 razy szybciej (żadna powyżej 300 km/h) i mocniej rusza, a trzymając **S** na postoju, jedziesz tyłem do 30 km/h (policja też to widzi). Wyjście: zielony przycisk albo Esc. Przeróbki widać potem na ulicy i w czasie jazdy, ale **znikają po odświeżeniu strony**. Drzwi, czas animacji i lista kolorów: `studio.js`, wygląd pokoju: `studioRoom.js`, działanie: `studioFlow.js`, zakładki: `studioPanel.js`, rysunki naklejek: `stickers.js`, gdzie są na hulajnodze: `scooterExtras.js`, liczby VESC: `VESC` w `scooter.js`.
- **Tor (Shift + J):** osobna trasa na łące: ok. 6 km w kółko, długie proste i 7 łagodnych zakrętów (84 km/h bez hamowania), bariery (czerwono-białe = zakręt). Nie ma tam aut, ludzi ani policji. Zawsze zaczynasz na hulajnodze: tej, na której jedziesz, albo najbliższej, albo ostatnio używanej. Drugi raz **Shift + J** = powrót dokładnie w to samo miejsce. Wejście kończy pościg policji. Zakręty wpisuje się w `CORNERS` w `track.js`, wygląd: `trackModel.js`.
- **Wielka rampa (Shift + K):** osobne miejsce na łące: zjazd z wieży (26 m), wybicie i długi zeskok. Rampa rozpędza wolne hulajnogi do ok. 108 km/h, a szybsze jadą bez limitu i lecą dużo dalej (zeskok ma ponad 1 km). Na końcu gra stawia nas z powrotem na górze. Wejście kończy pościg policji, a drugie Shift + K wraca w to samo miejsce w mieście. Liczby i kształt: `ramp.js`, wygląd: `rampModel.js`, wejście (razem z torem): `ARENAS` w `escooterFlow.js`.
- **Tricki w powietrzu:** na rampie strzałki ↑ salto do przodu, ↓ backflip, ← → obrót 360. W zwykłym świecie strzałki tylko lekko przechylają (do ok. 30 stopni), bo pełne obroty były tam za mocne. Wszędzie: **R** stanie w powietrzu, **Q** bez rąk. Po puszczeniu strzałki hulajnoga sama wraca kołami w dół, a złe lądowanie na rampie = upadek. **Spacja** podskakuje teraz też na zwykłej hulajnodze. Liczby: `AIR` w `airTricks.js`. Żeby inni gracze widzieli salta, trzeba wysłać na nowo serwer (`npm run wyslij-serwer`).
- **Druga dostawa (30 modeli):** Dualtron X Limited (101), New Storm Limited (100), Victor Luxury+ (80), Achilleus (72), Togo (40); Kaabo Mantis King GT (70), Mantis X Plus (50), Wolf Warrior X Pro (70); KuKirin G4 (70), G3 (50), G2 Pro (45), S1 Max (25); VSETT 9+ (53) i 8 (40); InMotion Climber (38) i S1 (30); Segway GT3 Pro (80), GT2 (70), GT1 (60), ZT3 Pro (40); Teverun Fighter Supreme (120); Apollo Pro (70), Phantom V3 (66), Go (44); Motus PRO 10 GT (74) i Scooty 10 (20); Joyor S10-S (65), NIU KQi3 Max (35), Varla Eagle One Pro (65), Unagi Voyager (32). Prędkości są od producentów i ze sklepów (źródła czasem się różnią), a kolory, kształty i liczniki nowych marek są uproszczone, **bez sprawdzania na zdjęciach**. Miejsca na więcej modeli: trzeba dopisać rząd w `PARKING.rows`.
- **Oryginalne liczniki** (`scooterDisplays.js`, rysowane ze zdjęć): Dualtron ma Minimotors EY4, KuKiriny sześciokątny ekran, Kaabo ekran z głową wilka, VSETT dwa zegary, NAMI kolorowy pierścień, InMotion łuk i 2WD, Segway i Xiaomi wąski panel, Joyor ekran z numerem biegu. Bateria jest zawsze pełna, bo w grze jej nie ma.
- **Widok z trzeciej osoby (V):** pieszo, na hulajnodze i e-crossie widać całe ciało, drugi raz V = widok z oczu. Myszka obraca kamerę dookoła, a przy ścianie kamera się przybliża (liczby: `CHASE` w `chaseCamera.js`). Pozy kierowcy przy jeździe i trickach: `riderPose.js`, rysowanie: `riderModel.js`. Na Niskiej i w Oryginalnej grafice postać jest z prostych brył, wyżej jest nowa z Blendera. Ubiera się go w studiu (opis niżej). W tym widoku nie widać licznika.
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
