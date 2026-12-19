# Robbery World: co już zrobiliśmy

Stan na 19 grudnia 2026. Gra przechodzi wszystkie testy (448 testów).

## Jak uruchomić grę

1. W folderze gry wpisz `npm start`.
2. Otwórz w Chrome adres **http://localhost:8080**.
3. Testy uruchamiasz komendą `npm test`.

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

- **Menu startowe:** Graj, 🛴 Escooter Life i Ustawienia (Ustawienia są jeszcze puste).
- Po kliknięciu **Graj** wybierasz tryb:
  - **📖 Fabuła:** zaczyna się od intra (opis niżej).
  - **🧪 Sandbox:** budzisz się w łóżku w willi, a klawisz **~** otwiera okienko komend.
- Zanim gra wystartuje, jest **ekran wczytywania** ze zdjęciami z gry.

## 🛴 Escooter Life

- Osobny tryb z menu startowego: **chodzenie** (WASD, myszka, Shift, spacja) i **jazda hulajnogą**. Nie ma walki, misji ani telefonu.
- Mapa jest wzorowana na trzech dzielnicach Rybnika: **Maroko-Nowiny**, **Smolna** i **Śródmieście** (centrum miasta), w prawdziwej wielkości: prawdziwy układ ulic, rond i ok. 4400 budynków. Między dzielnicami nie ma muru, do centrum dojeżdża się np. ulicą Raciborską. Na znanych miejscach są szyldy (np. C.H. Wanda, Bushido, kościół, szkoły).
- **Śródmieście:** Rynek z ratuszem i kolorowymi kamienicami, bazylika z dwiema wieżami, Focus Park, Rybnik Plaza, teatr, zamek, dworzec PKP, sąd, policja. Wieże wpisuje się w `tools/marokoColors.js` (`towers`). Kamienice bez danych dookoła Rynku mają zgadnięte 3 piętra.
- **Osiedle Dworek** (między Świętego Józefa a ulicą Dworek): 9 wieżowców z prawdziwymi kolorami, balkonami, budką windy na dachu, tabliczką z numerem i drzewami dookoła. Lista kolorów: `DWOREK` w `tools/marokoColors.js`, wygląd ścian: `highriseWall` w `marokoFacades.js`.
- **Kampus** przy ulicy Rudzkiej: ceglany Uniwersytet, dwa budynki Politechniki, park i asfaltowy pumptrack (na razie płaski, bez górek).
- Duże modele są pocięte na kwadraty 250 m (`batch.js`), więc gra rysuje tylko tę część miasta, na którą patrzysz.
- Dookoła wszystkich dzielnic stoi **szary mur**. Jego przebieg jest przybliżony.
- Start: ulica Budowlanych, naprzeciwko C.H. Wanda. Powrót do menu: F5.
- **M** (pieszo) otwiera mapę dzielnicy z nazwami ulic (kółko myszy przybliża, przeciąganie przesuwa). Na górze ekranu widać nazwę ulicy, przy której stoisz.
- **Hulajnoga Joyor T10:** stoi obok startu. **F** = wsiądź/zsiądź, **W** gaz, **S** hamulec, **A D** skręt, **M** = tryb Single/Dual, **N** = mapa w czasie jazdy. **Dual** (na start): najwyżej **84 km/h** na liczniku, rozpędza się ok. 7 s, świat ucieka 1,7 raza szybciej, a widok się rozszerza i drży. **Single**: najwyżej **50 km/h**, bez tych efektów. Liczby trybów: `MODES` w `scooter.js`, im szybciej, tym szerzej skręca. Widok z oczu: kierownica, ręce i licznik, który pokazuje prędkość i przejechane kilometry. Na mapie to niebieska kropka.
- **Inne hulajnogi:** 10 prawdziwych modeli stoi w rzędzie przed blokiem **Orzepowicka 18** (od strony ulicy): Dualtron Thunder 3 (200 km/h celowo szybciej, prawdziwy ok. 100), KuKirin G2 Max (55), G3 Pro (65) i G4 Max (86), Kaabo Wolf King GTR (105), VSETT 10+ (80), NAMI Burn-E 2 Max (96), InMotion RS (110), Segway Ninebot Max G2 (25) i Xiaomi 4 Pro (25). Podejdź i wciśnij **F**. Pozostałe prędkości podaje producent, wygląd jest ze zdjęć i uproszczony. Modele z jednym silnikiem nie mają Dual. Nowy model dopisujesz w `scooterTypes.js`, miejsce rzędu to `PARKING` w `scooterFleet.js`, a rysuje je `scooterFrame.js`.
- **Oryginalne liczniki** (`scooterDisplays.js`, rysowane ze zdjęć): Dualtron ma Minimotors EY4, KuKiriny sześciokątny ekran, Kaabo ekran z głową wilka, VSETT dwa zegary, NAMI kolorowy pierścień, InMotion łuk i 2WD, Segway i Xiaomi wąski panel, Joyor ekran z numerem biegu. Bateria jest zawsze pełna, bo w grze jej nie ma.
- **Tricki na hulajnodze** (liczby w `scooterTricks.js`, napis i pasek w `trickHud.js`):
  - **Wheelie:** jedź i stuknij **Ctrl**. Za wysoko = **lewy klik**, za nisko = **prawy klik**. Biała kreska ma być na zielonym. Przechylisz za mocno: upadek, po 2 s sam wstajesz.
  - **Wobbling:** gdy koło jest za nisko albo opadnie, jest szansa, że kierownica zacznie drgać. Puść gaz, to minie. Z gazem kończy się upadkiem.
  - **Zderzenia** (liczby: `CRASH` w `scooterCrash.js`): uderzenie w ścianę albo auto szybciej niż 15 km/h = wywrotka i przez chwilę biały ekran. Otarcie bokiem nie przewraca.
  - **Stoppie:** trzymaj **Shift + W** (jadąc szybciej niż ok. 15 km/h).
  - **Tricki w czasie wheelie:** trzymaj **F1** = jedna ręka, **F2** = noga za ramę (można razem).
  - Ctrl + W zamyka kartę w przeglądarce, dlatego W wciskamy pierwsze, a Ctrl tylko stukamy. Na wszelki wypadek przeglądarka pyta przed zamknięciem.
- **Policja** (liczby: `POLICE` w `marokoPolice.js`, wygląd i syrena w `marokoPoliceFlow.js`): 4 radiowozy jeżdżą w ruchu ulicznym. Gonią, gdy zobaczą wheelie albo ponad 25 km/h na liczniku. Widzą do 55 m przed sobą, ale nie przez budynki. Zgubisz ich, gdy nie widzą Cię przez 5 s. Dual jest od nich szybszy, Single wolniejszy (trzeba się schować za budynkami). Kto stanie przy radiowozie na ok. 2 s, dostaje mandat (3,5 s postoju), potem przez 10 s jest spokój.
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
- silnik motoru (im szybciej, tym wyżej);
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
