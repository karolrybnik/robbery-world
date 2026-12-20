// Prawdziwe kolory i piętra bloków, spisane ze zdjęć ulic (grudzień 2026). Używa tego tools/buildMaroko.js.
// street + numbers (albo at = środek budynku w grze, gdy w danych nie ma adresu), wall = ściana, accent = kolorowe pasy.
const GREY = '#b3b5b4';
const BRICK = '#b5694f';
const CAMPUS = '#a5523f'; // ciemniejsza cegła
// Osiedle Dworek: ulica, numer, ściana, jasne prostokąty na przedzie.
const DWOREK = [
  ['Dworek', '5', '#dcc07c', '#cbc8ba'], ['Dworek', '5A', '#d9ab52', '#cfcbb4'], ['Dworek', '7', '#dedfe0', '#b9ae98'],
  ['Dworek', '17', '#e6cb7c', '#f0e3b4'], ['Dworek', '19', '#dad6a8', '#ebe8cf'], ['Dworek', '21', '#e8d06c', '#f2e7b8'],
  ['Świętego Józefa', '18', '#efe6bc', '#e6b24e'], ['Świętego Józefa', '20', '#e2d3a2', '#e6b24e'], ['Świętego Józefa', '20A', '#e2d3a2', '#e6b24e'],
];
const BLOCKS = [
  { street: 'Budowlanych', numbers: ['41', '43', '45'], wall: GREY, accent: '#97c653', floors: 11 },
  { street: 'Orzepowicka', numbers: ['22'], wall: GREY, accent: '#8fb573', floors: 11 },
  { at: [-132, -153], wall: GREY, accent: '#8fc98a', floors: 11 }, // Orzepowicka 20
  { street: 'Orzepowicka', numbers: ['18'], wall: '#eee9d8', accent: '#ead26a', floors: 11, front: [-0.98, -0.22], design: 'orzepowicka18' },
  { at: [-156, -30], wall: '#c9cacb', accent: '#d9b13b', floors: 11 }, // Orzepowicka 16
  { street: 'Orzepowicka', numbers: ['14'], wall: '#c3c6cd', accent: '#eadf9c', floors: 11 },
  { street: 'Orzepowicka', numbers: ['4', '6a'], wall: '#a9adb2', accent: '#ecc445', floors: 11 },
  { street: 'Kardynała Bolesława Kominka', numbers: ['21', '23'], wall: '#a7afb3', accent: '#f0a045', floors: 11 },
  { street: 'Kardynała Bolesława Kominka', numbers: ['37', '39'], wall: GREY, floors: 11 }, // brak zdjęcia: kolor jak u sąsiadów
  { street: 'Floriańska', numbers: ['32', '34', '36', '38'], wall: '#f0f0ec', floors: 11 },
  { street: 'Wawelska', numbers: ['39', '41', '43', '45', '33', '35'], wall: '#cbc8c3', accent: '#b5aea4', floors: 11 },
  { street: 'Wawelska', numbers: ['19', '21', '23', '25', '27'], wall: '#dcc0a0', floors: 11 },
  { street: 'Wawelska', numbers: ['7', '9', '11', '13', '15', '17'], wall: '#d3a680', floors: 11 },
  { street: 'Wandy', numbers: ['13', '15', '17', '19', '21', '23'], wall: '#f1ece2', accent: '#e9cdb2', floors: 11 },
  { street: 'Władysława Broniewskiego', numbers: ['25', '27'], wall: '#b9b9b6', accent: '#ee8a3c', floors: 4 },
  { street: 'Świętego Józefa', numbers: ['31'], wall: '#dcdde0', accent: '#f2cf7c', floors: 11 },
  { street: 'Świętego Józefa', numbers: ['33a', '33b', '33c', '33d'], wall: '#f0d794', accent: '#dfe0e2', floors: 11 },
  { at: [-87, 348], wall: '#e8bd8c', floors: 11 }, // Dąbrówki
  { street: 'Generała Zygmunta Janke Waltera', wall: '#d2cabb', floors: 4 },
  { street: 'Marokanów', wall: '#efe9cf', accent: '#e3d596', floors: 4 },
  { street: 'Bohaterów Westerplatte', wall: '#d8b3a4', accent: '#e0cfa6', floors: 4 },
  { street: 'Zielona', numbers: ['2', '4'], wall: '#e8d6ca', floors: 4 },
  { street: 'Księdza Henryka Jośki', numbers: ['23', '27', '40', '44'], wall: '#efe0b4', accent: '#d9c79b', floors: 4 },
  // Przy Orzepowickiej: Lidl (wejście od parkingu), zaraz za nim niski kolorowy żłobek, dalej szkoła z białą halą.
  { street: 'Orzepowicka', numbers: ['29a'], wall: '#e9eaec', front: [0.2, -0.98] },
  { street: 'Orzepowicka', numbers: ['23'], kind: 'stripes', height: 4, front: [0.98, 0.2], stripes: ['#f2c230', '#3f8f3f', '#f08a2c', '#9cc43c'] },
  { at: [-386, -97], kind: 'plain', height: 8, wall: '#f4f4f2' },
  // Smolna: wieżowce przy Kilińskiego i Reymonta, szkoła 34, kościół Franciszkanów.
  { street: 'Jana Kilińskiego', numbers: ['28'], wall: '#b9bcc1', accent: '#e3b09a', floors: 11 },
  { at: [295, 1276], wall: '#b9bcc1', accent: '#e3b09a', floors: 11 },
  { street: 'Jana Kilińskiego', numbers: ['33a', '33b', '33c', '33d'], wall: '#dddcd4', accent: '#7fa9bd', floors: 11 },
  { street: 'Jana Kilińskiego', numbers: ['34a', '34b', '34c', '34d', '34e'], wall: '#c9c4bc', accent: '#dd8a5c', floors: 11 },
  { at: [338, 1353], wall: '#c9ccd2', accent: '#e2917c', floors: 4 },
  { street: 'Jana Kilińskiego', numbers: ['21a', '21b'], wall: '#b5b3ac', accent: '#a8503c', floors: 11 },
  { street: 'Władysława Stanisława Reymonta', numbers: ['63a', '63b', '63c', '63d'], wall: '#c4c2c0', accent: '#8dbb55', floors: 11 },
  { street: 'Władysława Stanisława Reymonta', numbers: ['61a', '61b', '61c', '61d'], wall: '#a9adb0', accent: '#86b84a', floors: 4 },
  { street: 'Władysława Stanisława Reymonta', numbers: ['65a', '65b', '65c'], wall: '#8f8a82', accent: '#a9cdb4', floors: 8 },
  { at: [271, 1018], wall: '#efe9d8', accent: '#d99a90', floors: 3 },
  { at: [1057, 625], wall: '#e8cdbb' },
  { at: [25, 998], wall: '#cfc8be', floors: 2 }, // domy szeregowe przy Lektorskiej
  { at: [0, 1105], wall: '#dad9d2', floors: 2 },
  { at: [788, 977], wall: '#bdb9b0', floors: 2 },
  // Centrum: Rynek (house = kamienica ze spadzistym dachem), potem znane budynki i wieżowce.
  { at: [1413, 395], kind: 'house', height: 8, wall: '#ecd79c', front: [1, 0], towers: [{ at: [1434.2, 397.5], size: 6, h: 24, spire: 6, roof: '#5f8f7c' }] },
  { street: 'Rynek', numbers: ['1'], kind: 'house', height: 9.9, wall: '#f3f3ef' },
  { street: 'Rynek', numbers: ['2'], kind: 'house', height: 9.9, wall: '#ebdf94' },
  { street: 'Rynek', numbers: ['3'], kind: 'house', height: 9.9, wall: '#f5f5f5' },
  { street: 'Rynek', numbers: ['4'], kind: 'house', height: 9.9, wall: '#ead3c0' },
  { street: 'Rynek', numbers: ['5'], kind: 'house', height: 9.9, wall: '#d9dde0' },
  { street: 'Rynek', numbers: ['6'], kind: 'house', height: 9.9, wall: '#efdb95' },
  { street: 'Rynek', numbers: ['7'], kind: 'house', height: 6.6, wall: '#f1f1ee' },
  { street: 'Rynek', numbers: ['8'], kind: 'house', height: 9.9, wall: '#c9dcd2' },
  { street: 'Rynek', numbers: ['9'], kind: 'house', height: 9.9, wall: '#efd980' },
  { street: 'Rynek', numbers: ['10'], kind: 'house', height: 9.9, wall: '#e3ebe8' },
  { street: 'Rynkowa', numbers: ['1'], kind: 'house', height: 9.9, wall: '#d7a7a5' },
  { street: 'Rynek', numbers: ['11'], kind: 'house', height: 12.8, wall: '#c9b28c', front: [0.12, -0.99], photo: 'notariusz' },
  { at: [1484.8, 496.2], kind: 'house', height: 14, wall: '#aab14a', front: [0.12, -0.99], photo: 'lili' },
  { street: 'Rynek', numbers: ['12'], kind: 'house', height: 7.7, wall: '#b9bba6', front: [0.12, -0.99], photo: 'lody' },
  { street: 'Rynek', numbers: ['13'], kind: 'house', height: 13.8, wall: '#b8ab8c', front: [0.12, -0.99], photo: 'degustacja' },
  { street: 'Rynek', numbers: ['14', '15'], kind: 'house', height: 6.6, wall: '#ecd79c' },
  { street: 'Raciborska', numbers: ['2'], wall: '#dcaa62', floors: 4 },
  { at: [2022, 166], height: 20, wall: BRICK, front: [-1, 0], towers: [
    { at: [2003.5, 156.5], size: 8, h: 55, spire: 38, roof: '#9dbcab' }, { at: [2009, 182], size: 8, h: 55, spire: 38, roof: '#9dbcab' },
  ] },
  { at: [1474, 212], height: 12, wall: '#b9a48c', towers: [{ at: [1463, 231], size: 5, h: 19, spire: 8, roof: '#5f7f74' }] },
  { street: 'Cmentarna', numbers: ['1'], wall: BRICK, floors: 4 },
  { street: 'Bolesława Chrobrego', numbers: ['1'], kind: 'shop', height: 20, wall: '#a3a5a6', front: [1, 0] }, // Focus Park
  { street: 'Bolesława Chrobrego', numbers: ['6'], kind: 'shop', height: 18, wall: '#ab9488', front: [0, -1] }, // Hermes
  { street: 'Raciborska', numbers: ['16'], kind: 'shop', height: 18, wall: '#b0b4b7' }, // Rybnik Plaza
  { at: [1743, 447], kind: 'plain', height: 11, wall: '#e6e3da' }, // teatr
  { at: [1362, 730], kind: 'house', height: 7, wall: '#ecd9a6' }, // zamek
  { street: 'Dworcowa', numbers: ['2'], kind: 'house', height: 9.9, wall: '#cfc1a8', front: [-0.56, -0.83] },
  { street: '3 Maja', numbers: ['30'], wall: '#4f7fa6', floors: 12 },
  { street: 'Józefa Piłsudskiego', numbers: ['33'], wall: '#d6d2bd', accent: '#8f4a3d', floors: 4 },
  { street: 'Dworcowa', numbers: ['3', '3A', '5', '7'], wall: '#ecebe6', accent: '#dc5466', floors: 11 },
  // Kampus przy Rudzkiej: dawny szpital z czerwonej cegły.
  { at: [1264, 78], kind: 'house', height: 12, wall: CAMPUS, front: [1, -0.3], sign: 'UNIWERSYTET' },
  { at: [1295, 76], kind: 'house', height: 9.9, wall: '#ebe4d3', front: [1, -0.3], sign: 'POLITECHNIKA' },
  { at: [1174, 140], kind: 'block', height: 4.5, wall: '#ddd5c2', front: [0.8, -0.5], sign: 'POLITECHNIKA' },
  { at: [1214, 145], kind: 'house', height: 6.6, wall: CAMPUS },
  { at: [1281, 158], wall: CAMPUS, floors: 3 }, // brak zdjęcia: cegła jak u sąsiadów
  { at: [1308, 151], wall: '#e9e8e3', accent: '#aeb3b8', floors: 3 },
  { at: [1254, 0], kind: 'house', height: 6.6, wall: '#eae6dc' },
  { at: [1247, -77], kind: 'house', height: 6.6, wall: '#e8dcc4', front: [1, -0.2], sign: 'KRWIODAWSTWO' },
  ...DWOREK.map(([street, number, wall, accent]) => ({
    street, numbers: [number], kind: 'highrise', height: 33.5, wall, accent, front: [-0.26, -0.97], sign: `${street === 'Dworek' ? 'DWOREK' : 'ŚW. JÓZEFA'} ${number}`,
  })),
];

// Nazwy kolorów z OpenStreetMap → kolor w grze.
const NAMES = { yellow: '#f2d25c', green: '#93c47d', pink: '#e8b4b4', white: '#f2f2ee', gray: GREY, blue: '#8fb0d0', red: BRICK, orange: '#e8a866', brown: '#9c7a5e', black: '#4a4a4c' };
const hex = (value) => NAMES[value] ?? value;

// front = w którą stronę patrzy wejście i szyld [x, z], kind i height = gdy rodzaj lub wysokość zgadlibyśmy źle.
// towers = wieże: at = środek, size = szerokość, h = do daszku, spire = wysokość daszku, roof = jego kolor.
// photo = nazwa kamienicy ze zdjęcia (PHOTOS w src/marokoFacades.js), wtedy front jest obowiązkowy.
// design = własny układ okien i kolorów (src/orzepowicka18.js), też wymaga front.
// Zwraca { wall, accent, floors, kind, height, front, stripes, towers, photo, design, sign } albo to, co wiadomo. center = środek budynku [x, z].
export function knownLook(tags, center) {
  const real = BLOCKS.find((b) => (b.at
    ? Math.hypot(center[0] - b.at[0], center[1] - b.at[1]) < 8
    : b.street === tags['addr:street'] && (!b.numbers || b.numbers.includes(tags['addr:housenumber']))));
  return { ...real, wall: real?.wall ?? hex(tags['building:colour']) };
}
