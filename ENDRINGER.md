# Familieplan – endringer å laste opp

Alt som ikke er lastet opp ennå, samlet. Legg filene i `jakobjmr/Familieplan`
med samme mappestruktur som her (`js/`, `js/views/`, `css/`) og trykk
**Commit changes**.

Før du bekrefter viser GitHub hvilke filer som faktisk endrer seg. Står det
noe i den lista du ikke kjenner igjen, si fra før du trykker.

---

## Nytt: beredskapsmodul

Ligger som en fane øverst i handlelistemodulen: **🛒 Handlelister · 🧯 Beredskap**.
Den havnet der fordi det er samme håndbevegelse – hake av en liste – og fordi
det som mangler skal kunne skyves rett over på handlelista.

### Sjekklista

Standardlista følger DSBs råd: en husstand bør klare seg selv i **én uke**, og
regne **minst tre liter vann per person i døgnet**. Vannlinja regner det ut
for seg selv ut fra hvor mange dere er – for fire personer blir det 84 liter.

29 varer fordelt på sju kategorier: vann, mat, varme og lys, legemidler og
førstehjelp, hygiene, informasjon og betaling. Jodtabletter har med merknaden
om hvem de gjelder for, og at de bare tas når myndighetene sier fra.

**Ingenting skrives til databasen før du tar på det.** Lista vises som
forslag; først når du haker av eller fyller ut noe, lagres den raden.

### Hva dere har

Hver vare kan få **mengde**, **hvor det ligger** og **utløpsdato**. Det siste
er poenget med å ha lista i appen i det hele tatt: et eget kort øverst varsler
om det som går ut innen to måneder, og det som alt er gått ut står først og i
rødt. Egne varer legges til med ＋ Egen vare.

Avhaket betyr «dette har vi». Det er derfor radene *ikke* strykes ut slik de
gjør på handlelista – her er avhaket noe bekreftet, ikke noe avlyst.

### Notater

Møteplass, stoppekran, telefonnumre, hva dere gjør hvis dere må dra hjemmefra.
Er det tomt, foreslår appen de fire de fleste trenger.

En ærlig advarsel står også i skjermen: notatene finnes bare i appen, og en
app på en telefon uten strøm er til liten hjelp. Skriv det viktigste på papir
også.

### Legg manglende på handlelista

Én knapp flytter alt som mangler over på den vanlige handlelista, uten å lage
dubletter av det som alt står der.

### Hvor det lagres

Varene ligger i samlingen `shopping` med `listId: 'beredskap'`, og notatene på
husstandsdokumentet. Det er med vilje: **du slipper å endre
`firestore.rules`**, og beredskapen dukker ikke opp blant handlelistefanene,
fordi `allLists()` bare leser `state.lists`. Ingen ny samling, ingen ny regel,
ingen endring i `store.js`.

---

## Fra tidligere, hvis det ikke er lastet opp

**Eksport til HTML** av gjøremål og kalender. Gjøremål under Innstillinger →
📤 Eksport; kalender også fra nedlastingsikonet i kalenderhodet, med fra- og
til-dato.

**QR-lesing** i produkter leser i flere forsøk og har fått kameraskanner.
**AI-en gir seg ikke** på 503 fra Gemini. **Gjenbrukbare handlelister** kan
nullstilles i stedet for å tømmes. **Ingen dobbelttrykk-zoom** på PIN-skjermen.
**Kalenderimport fra Google** med innstillinger i appen og G-merke på
hendelsene.

---

## Filer

```
sw.js                      versjon v8 – uten denne får ingen den nye koden
css/app.css
js/beredskap.js            NY – DSB-lista og logikken
js/views/beredskap.js      NY – skjermen
js/views/shopping.js       fanen som bytter mellom handel og beredskap
js/export.js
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
```

## Kontrollert før sending

- lista skriver ingenting til databasen før noe hakes av
- vannutregningen: 4 personer → 84 liter
- utløpsvarsel sorterer utgåtte først
- «legg manglende på handlelista» lager ikke dubletter ved gjentatt trykk
- beredskapen lekker ikke inn i handlelistefanene, `openCount` eller forslagene
- notater kan legges til, endres og slettes uten at resten av husstanden rører seg
- skjermen rendret i ekte nettleser med appens CSS: ingenting stikker utenfor
  kanten på 390 piksler
