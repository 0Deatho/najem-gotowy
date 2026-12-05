# leadsmichalak.pl

Strona wizytówka: pozyskiwanie klientów (Meta Ads, Google Ads, landing page, automatyzacja leadów).

Statyczna, bez kroku budowania: `index.html`, `style.css`, `main.js` oraz Three.js w `vendor/` (r170, licencja MIT w `vendor/THREE-LICENSE`).

## Podgląd lokalny

```bash
cd leadsmichalak
python3 -m http.server 8000   # potem http://localhost:8000
```

Nie otwieraj `index.html` bezpośrednio z dysku (`file://`): przeglądarka zablokuje moduły JS.

## Scena 3D

Jedna historia sterowana scrollem: **zasięg** (sfera) → **lejek** → **klient** (rdzeń z orbitami).

- Etap kształtu ustawia atrybut `data-stage` na sekcjach (0, 1, 2 i wartości pośrednie).
- Położenie obiektu wynika z układu sekcji: `.split` (tekst po lewej), `.split.right` (tekst po prawej), `.wide`, `.hero`, `.contact` (patrz `layoutFor()` w `main.js`).
- Paralaksa za kursorem z `MathUtils.damp`, limit pixel ratio (2, na telefonie 1.5), pauza w tle karty.
- `prefers-reduced-motion`: bez paralaksy i obrotu. Brak WebGL: zostaje statyczne tło (`.poster`).

## Wdrożenie

Wrzuć zawartość folderu na dowolny hosting statyczny (Netlify drag-and-drop, Cloudflare Pages, Vercel, GitHub Pages) i podepnij domenę leadsmichalak.pl.

## Do uzupełnienia przed startem

- Treści (zasady współpracy, FAQ, branże) są propozycją: sprawdź, czy zgadzają się z Twoją ofertą.
- Formularz otwiera program pocztowy (`mailto:`). Żeby zgłoszenia trafiały prosto do skrzynki lub arkusza, podepnij np. Formspree / Netlify Forms.
- Obraz Open Graph (zrzut sceny) i, jeśli zbierasz dane przez formularz zewnętrzny, polityka prywatności.
