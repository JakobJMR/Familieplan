# Familieplan – endringer å laste opp

Denne pakken inneholder **alt som ikke er lastet opp ennå**: de nye
HTML-eksportene fra i dag, og endringene fra 27. november som fortsatt
ligger og venter. Last opp hele mappa under ett, så er du à jour.

Legg filene i `jakobjmr/Familieplan` med samme mappestruktur som her
(`js/`, `js/views/`, `css/`) og trykk **Commit changes**.

## Nytt i dag: eksport av gjøremål og kalender

To nye HTML-eksporter, i samme stil som handlelista du har fra før.
Filene er frittstående: de virker uten nett, uten appen og uten
innlogging, og henter ingenting utenfra.

**Gjøremål** ligger under **Innstillinger → 📤 Eksport til HTML**.
Fila grupperer oppgavene slik appen gjør det – over fristen, i dag,
senere, uten frist – med stikkord, notater og hvem det gjelder.
Oppgavene kan hakes av i fila, og avhakingen huskes i nettleseren som
åpnet den. Notatene dine følger med i egen bolk nederst. Fullførte
oppgaver tas ikke med.

**Kalender** har knapp to steder: nedlastingsikonet i kalenderhodet, og
samme sted i Innstillinger. Begge åpner en dialog som spør om:

- **fra dato** – står på i dag, men kan settes bakover for å hente ut en
  periode som alt har vært
- **til dato** – står på tre måneder fram, med hurtigvalg for 1, 3 og 6
  måneder og 1 år
- **hvem** – alle, eller ett familiemedlem

Gjentakende hendelser regnes ut til konkrete datoer i perioden, bursdager
får årstallet sitt, og hendelser hentet fra Google beholder G-merket.
Perioden er begrenset til fem år, fordi fila bygges dag for dag.

Begge filene har utskriftsstil, så `Ctrl/Cmd + P` gir et ryddig ark.

## Fra 27. november, hvis det ikke er lastet opp

- **QR-lesing** i produkter: leser nå i flere forsøk og har fått en
  direkte kameraskanner i stedet for bare bildeopplasting
- **AI-en gir seg ikke** på 503 fra Gemini – den venter og prøver igjen
- **Gjenbrukbare handlelister** – en liste kan merkes gjenbrukbar og
  nullstilles i stedet for å tømmes
- **Ingen dobbelttrykk-zoom** på PIN-skjermen
- **Kalenderimport fra Google** – innstillingene i appen
- **G-merke** på hendelser hentet fra Google

## Filer i pakken

```
sw.js                     versjon v7 – uten denne får ingen den nye koden
css/app.css
js/export.js              utvidet med gjøremål og kalender
js/ai.js
js/logic.js
js/media.js
js/shoplists.js
js/views/assistant.js
js/views/calendar.js
js/views/editors.js
js/views/house.js
js/views/products.js
js/views/settings.js
js/views/shopping.js
```

`sw.js` er den viktigste: versjonsnummeret er det som gjør at telefonene
henter ny kode i stedet for å vise den gamle fra hurtiglageret.

## Kontrollert før sending

- begge filtypene åpnet i ekte nettleser: gruppering, avhaking, teller,
  nullstilling og minne over omlasting virker
- ingen forespørsler ut av fila – den fungerer uten nett
- ingen JavaScript-feil
- handlelisteeksporten oppfører seg som før, etter at de tre byggerne
  fikk felles stil
- dialogen målt på 390 piksler: ingenting stikker utenfor kanten
