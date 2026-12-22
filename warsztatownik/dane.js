'use strict';
// Wiedza ogólna, niezależna od modelu auta. Momentów dokręcania celowo tu nie ma: wpisuje się je z dokumentacji.
const FUSES = [
  ['2', '#8d9499', 'szary'], ['3', '#7b4fa3', 'fioletowy'], ['4', '#e79ab5', 'różowy'], ['5', '#d3ab7d', 'jasnobrązowy'],
  ['7.5', '#7a4a2b', 'brązowy'], ['10', '#cf2e2e', 'czerwony'], ['15', '#2673c9', 'niebieski'], ['20', '#f2c61f', 'żółty'],
  ['25', '#f4f6f7', 'bezbarwny'], ['30', '#2f9a4b', 'zielony'], ['35', '#1f9c9c', 'niebieskozielony'], ['40', '#ef8a1d', 'pomarańczowy']
];
const DIN = [
  ['1', 'Cewka zapłonowa, strona sterowania (minus)'], ['4', 'Wysokie napięcie z cewki'], ['15', 'Plus po zapłonie'],
  ['15a', 'Plus po zapłonie za rezystorem'], ['30', 'Stały plus z akumulatora'], ['31', 'Masa'],
  ['31b', 'Masa przez wyłącznik'], ['49', 'Wejście przerywacza kierunkowskazów'], ['49a', 'Wyjście przerywacza kierunkowskazów'],
  ['50', 'Sterowanie rozrusznikiem'], ['53', 'Silnik wycieraczek, zasilanie'], ['53a', 'Wycieraczki, położenie końcowe'],
  ['54', 'Światła stop'], ['55', 'Światła przeciwmgłowe'], ['56', 'Zasilanie świateł głównych'], ['56a', 'Światła drogowe'],
  ['56b', 'Światła mijania'], ['58', 'Światła pozycyjne'], ['85', 'Przekaźnik: cewka, zwykle masa'], ['86', 'Przekaźnik: cewka, zwykle plus'],
  ['87', 'Przekaźnik: styk zwierny'], ['87a', 'Przekaźnik: styk rozwierny'], ['B+', 'Plus akumulatora na alternatorze'],
  ['D+', 'Kontrolka ładowania, wzbudzenie alternatora'], ['L', 'Kierunkowskazy lewe'], ['R', 'Kierunkowskazy prawe']
];
const BATT = [['12,7 V i więcej', 'naładowany'], ['około 12,5 V', 'mniej więcej 3/4'], ['około 12,2 V', 'mniej więcej połowa'], ['około 12,0 V', 'mniej więcej 1/4'], ['poniżej 11,8 V', 'rozładowany']];
const OBD = [
  ['P0010', 'Ustawienie wałka rozrządu A, rząd 1: usterka obwodu sterowania'], ['P0011', 'Wałek rozrządu A, rząd 1: kąt zbyt wczesny'],
  ['P0014', 'Wałek rozrządu B, rząd 1: kąt zbyt wczesny'], ['P0016', 'Położenie wału i wałka A, rząd 1: brak zgodności'],
  ['P0030', 'Grzałka sondy lambda, rząd 1, czujnik 1: obwód sterowania'], ['P0036', 'Grzałka sondy lambda, rząd 1, czujnik 2: obwód sterowania'],
  ['P0087', 'Ciśnienie paliwa w listwie zbyt niskie'], ['P0088', 'Ciśnienie paliwa w listwie zbyt wysokie'],
  ['P0100', 'Przepływomierz powietrza: usterka obwodu'], ['P0101', 'Przepływomierz powietrza: wartość poza zakresem'],
  ['P0102', 'Przepływomierz powietrza: sygnał zbyt niski'], ['P0103', 'Przepływomierz powietrza: sygnał zbyt wysoki'],
  ['P0106', 'Czujnik ciśnienia w kolektorze: wartość poza zakresem'], ['P0107', 'Czujnik ciśnienia w kolektorze: sygnał zbyt niski'],
  ['P0108', 'Czujnik ciśnienia w kolektorze: sygnał zbyt wysoki'], ['P0112', 'Czujnik temperatury dolotu: sygnał zbyt niski'],
  ['P0113', 'Czujnik temperatury dolotu: sygnał zbyt wysoki'], ['P0115', 'Czujnik temperatury płynu chłodzącego: usterka obwodu'],
  ['P0116', 'Czujnik temperatury płynu: wartość poza zakresem'], ['P0117', 'Czujnik temperatury płynu: sygnał zbyt niski'],
  ['P0118', 'Czujnik temperatury płynu: sygnał zbyt wysoki'], ['P0120', 'Czujnik położenia przepustnicy lub pedału A: usterka obwodu'],
  ['P0121', 'Czujnik położenia przepustnicy lub pedału A: wartość poza zakresem'], ['P0128', 'Temperatura płynu poniżej progu otwarcia termostatu'],
  ['P0130', 'Sonda lambda, rząd 1, czujnik 1: usterka obwodu'], ['P0133', 'Sonda lambda, rząd 1, czujnik 1: wolna reakcja'],
  ['P0135', 'Grzałka sondy lambda, rząd 1, czujnik 1: usterka'], ['P0136', 'Sonda lambda, rząd 1, czujnik 2: usterka obwodu'],
  ['P0141', 'Grzałka sondy lambda, rząd 1, czujnik 2: usterka'], ['P0171', 'Mieszanka zbyt uboga, rząd 1'], ['P0172', 'Mieszanka zbyt bogata, rząd 1'],
  ['P0174', 'Mieszanka zbyt uboga, rząd 2'], ['P0175', 'Mieszanka zbyt bogata, rząd 2'], ['P0190', 'Czujnik ciśnienia w listwie paliwowej: usterka obwodu'],
  ['P0201', 'Wtryskiwacz, cylinder 1: usterka obwodu'], ['P0202', 'Wtryskiwacz, cylinder 2: usterka obwodu'],
  ['P0203', 'Wtryskiwacz, cylinder 3: usterka obwodu'], ['P0204', 'Wtryskiwacz, cylinder 4: usterka obwodu'],
  ['P0234', 'Turbosprężarka: zbyt wysokie doładowanie'], ['P0299', 'Turbosprężarka: zbyt niskie doładowanie'],
  ['P0300', 'Wypadanie zapłonów w różnych cylindrach'], ['P0301', 'Wypadanie zapłonów, cylinder 1'], ['P0302', 'Wypadanie zapłonów, cylinder 2'],
  ['P0303', 'Wypadanie zapłonów, cylinder 3'], ['P0304', 'Wypadanie zapłonów, cylinder 4'], ['P0305', 'Wypadanie zapłonów, cylinder 5'], ['P0306', 'Wypadanie zapłonów, cylinder 6'],
  ['P0325', 'Czujnik spalania stukowego 1: usterka obwodu'], ['P0335', 'Czujnik położenia wału korbowego A: usterka obwodu'],
  ['P0336', 'Czujnik położenia wału korbowego A: wartość poza zakresem'], ['P0340', 'Czujnik położenia wałka rozrządu A: usterka obwodu'],
  ['P0341', 'Czujnik położenia wałka rozrządu A: wartość poza zakresem'], ['P0351', 'Cewka zapłonowa A: usterka obwodu'],
  ['P0352', 'Cewka zapłonowa B: usterka obwodu'], ['P0380', 'Świece żarowe, obwód A: usterka'], ['P0400', 'Recyrkulacja spalin EGR: nieprawidłowy przepływ'],
  ['P0401', 'EGR: zbyt mały przepływ'], ['P0402', 'EGR: zbyt duży przepływ'], ['P0403', 'EGR: usterka obwodu sterowania'],
  ['P0420', 'Katalizator, rząd 1: skuteczność poniżej progu'], ['P0430', 'Katalizator, rząd 2: skuteczność poniżej progu'],
  ['P0440', 'Układ odprowadzania par paliwa EVAP: usterka'], ['P0442', 'EVAP: wykryto małą nieszczelność'], ['P0455', 'EVAP: wykryto dużą nieszczelność'],
  ['P0480', 'Wentylator chłodnicy 1: usterka obwodu sterowania'], ['P0500', 'Czujnik prędkości pojazdu A: usterka'],
  ['P0505', 'Regulacja biegu jałowego: usterka'], ['P0506', 'Obroty biegu jałowego zbyt niskie'], ['P0507', 'Obroty biegu jałowego zbyt wysokie'],
  ['P0520', 'Czujnik ciśnienia oleju: usterka obwodu'], ['P0524', 'Ciśnienie oleju zbyt niskie'], ['P0560', 'Napięcie instalacji: usterka'],
  ['P0562', 'Napięcie instalacji zbyt niskie'], ['P0563', 'Napięcie instalacji zbyt wysokie'], ['P0571', 'Włącznik świateł stop A: usterka obwodu'],
  ['P0600', 'Komunikacja szeregowa: usterka'], ['P0601', 'Sterownik: błąd sumy kontrolnej pamięci'], ['P0606', 'Sterownik: usterka procesora'],
  ['P0700', 'Skrzynia biegów: sterownik zgłasza usterkę'], ['P0715', 'Czujnik obrotów wejściowych skrzyni A: usterka obwodu'],
  ['P0720', 'Czujnik obrotów wyjściowych skrzyni: usterka obwodu'], ['P2002', 'Filtr cząstek stałych, rząd 1: skuteczność poniżej progu'],
  ['P2263', 'Turbosprężarka: nieprawidłowe działanie układu doładowania'], ['U0100', 'Brak komunikacji ze sterownikiem silnika'],
  ['U0101', 'Brak komunikacji ze sterownikiem skrzyni biegów'], ['U0121', 'Brak komunikacji ze sterownikiem ABS'], ['U0140', 'Brak komunikacji ze sterownikiem nadwozia']
];
const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 1200 1500"><rect width="1200" height="1500" fill="#fff"/>
<g fill="none" stroke="#1b2329" stroke-width="7" stroke-linejoin="round"><path d="M150 180 L240 70 H960 L1050 180 V1180 L930 1390 H270 L150 1180 Z" stroke-width="5" stroke="#8c989f"/>
<path d="M412 356 L441 1105 Q600 1300 748 1120 L770 850 L735 690 L788 356 Q600 90 412 356 Z" stroke-width="30"/><path d="M412 356 L441 1105 Q600 1300 748 1120 L770 850 L735 690 L788 356 Q600 90 412 356 Z" stroke="#fff" stroke-width="16" stroke-dasharray="9 11"/>
<g fill="#eef1f3"><circle cx="600" cy="350" r="185"/><circle cx="600" cy="1110" r="125"/><circle cx="840" cy="700" r="92"/><circle cx="335" cy="760" r="78"/></g>
<g fill="#fff"><circle cx="600" cy="350" r="125"/><circle cx="600" cy="350" r="34"/><circle cx="600" cy="1110" r="78"/><circle cx="600" cy="1110" r="36"/><circle cx="840" cy="700" r="32"/><circle cx="335" cy="760" r="30"/><circle cx="600" cy="262" r="19"/><circle cx="600" cy="438" r="19"/><circle cx="512" cy="350" r="19"/><circle cx="688" cy="350" r="19"/></g>
<path d="M600 130 v52 M600 958 v50" stroke-width="10"/></g>
<text x="600" y="1465" text-anchor="middle" font-family="sans-serif" font-size="38" fill="#59666e">Rysunek pokazowy, nie z prawdziwego auta</text></svg>`;
