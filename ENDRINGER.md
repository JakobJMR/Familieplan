# Familieplan – endringer å laste opp

Alt som ikke er lastet opp ennå, samlet. Legg filene i `jakobjmr/Familieplan`
med samme mappestruktur som her (`js/`, `js/views/`, `css/`) og trykk
**Commit changes**.

Før du bekrefter viser GitHub hvilke filer som faktisk endrer seg. Står det
noe i den lista du ikke kjenner igjen, si fra før du trykker.


## Nytt: kostnad i beredskapen

Hver vare har fått en pris, og nederst på lista står **Brukt / Gjenstår /
Totalt**.

Standardlista har grove **anslag** i norske kroner, så du ser med én gang hva
det koster å bli ferdig – rundt 10 500 kr fra null. Anslagene vises med
tilde (`~150 kr`) og i lysere skrift; prisen du selv legger inn vises uten, og
gjelder foran anslaget. Fire varer har ingen anslag i det hele tatt, fordi de
avhenger helt av husstanden: spesialdiett, dyrefôr, faste medisiner og bleier.
De står som «pris?» til du fyller dem ut.

Kortet nederst sier hvor mange av tallene som fortsatt er gjetning, og at
«Gjenstår» er i underkant når noe mangler pris. En sum som så sikrere ut enn
den er, ville vært verre enn ingen sum.

Egne varer får prisfelt på lik linje. Null kroner teller som en reell pris –
det er ikke det samme som å la feltet stå tomt.

**To nye kategorier:** 🎣 Jakt og fiske (med fiskeutstyr og kniv som
startpunkt) og 📦 Annet, som står tom til du bruker den.

Eksportarket viser det samme: pris på hver linje og kostnadssammendraget
nederst.

---

## Nytt: Norgespris i strømvisningen

**Denne er ikke ferdig koblet inn – se nederst.**

Et kort som viser Norgespris ved siden av spotprisen, og hva ordningen ville
spart husstanden i måneden.

### Tallene

Norgespris er **40 øre/kWh uten mva, 50 med**, og dekker forbruk opp til
5 000 kWh i måneden. Alternativet – spotpris med strømstøtte – betyr at staten
dekker **90 % av det som overstiger 77 øre/kWh uten mva**, regnet **time for
time**.

Satsen ligger i en datert tabell i `js/norgespris.js`. Regjeringen har
foreslått 45 øre fra 1. januar 2027, men **det er et forslag, ikke et vedtak**
– budsjettet avgjøres denne måneden, og flere av budsjettpartnerne vil beholde
40. Derfor står 2027-satsen ikke i koden ennå. Når den er vedtatt, legger du
til én linje i `SATSER`, så finner resten av koden den selv.

### Hva kortet gjør

Viser tre linjer – Norgespris, spot med strømstøtte, og spotpris uten støtte –
med hake ved den som er billigst akkurat nå. Under står besparelsen i kroner.

**Det sier også fra når Norgespris taper.** Om sommeren, når spotprisen ligger
under 50 øre, koster ordningen deg penger, og da står det hva prisen må over
før det snur. Et tall som bare kunne vise gevinst ville vært et dårlig tall.

Støtten regnes time for time, slik den faktisk gjør. Bruker man månedssnittet
i stedet, blir Norgespris omtrent 4 % bedre enn den er – en jevn pris gir
mindre støtte enn en pris som svinger rundt det samme snittet.

**Nord-Norge:** er prisområdet NO4, regnes det uten mva på strøm, og kortet
sier fra om det.

### Nye felter i innstillingene

**Innstillinger → Vær og strøm** har fått *Forbruk per måned (kWh)* og
*Påslag (øre/kWh)*. Uten forbruk viser kortet satsene, men ikke kronene.
Påslaget forsvinner med Norgespris, så det er en reell del av besparelsen –
det står til 0 som standard, så tallet aldri blir for pent.

### Det som gjenstår

`js/views/economy.js` er strømvisningen, og den fila har jeg ikke. Kortet er
bygget og testet, men ikke satt inn. To linjer skal til:

```js
import { norgesprisKort } from './norgespris.js';   // øverst
${norgesprisKort(state.household, state.power)}     // der strømkortet vises
```

Send meg `js/views/economy.js`, så setter jeg det inn på riktig sted selv.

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

### Skriv ut / HTML

Samme eksport som gjøremål og kalender, men denne er den som faktisk hører
hjemme på papir – en beredskapsliste på en telefon uten strøm hjelper lite.
Arket har status, vannbehovet, utløpsvarselet, hele lista med mengde og
plassering, og notatene. Rundt tre A4-sider.

Avkryssingen er en lagertelling: ta med arket rundt i huset og kryss av det du
finner. Den huskes i nettleseren som åpnet fila. Ved utskrift faller telleren,
nullstillingsknappen og papirtipset bort av seg selv.

Hele lista blir med, også når du har filtrert på en kategori på skjermen.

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
sw.js                      versjon v10 – uten denne får ingen den nye koden
css/app.css
js/beredskap.js            NY – DSB-lista og logikken
js/norgespris.js           NY – satser og regnestykket
js/views/norgespris.js     NY – kortet (må kobles inn, se over)
js/views/editors.js        felter for forbruk og påslag
js/views/beredskap.js      NY – skjermen
js/views/shopping.js       fanen som bytter mellom handel og beredskap
js/export.js
js/ai.js
js/logic.js
js/media.js
js/shoplists.js
js/views/assistant.js
js/views/calendar.js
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
- beredskapsarket åpnet i nettleser og skrevet ut til PDF: avhaking huskes,
  avhakede rader er ikke overstreket, og knappene faller bort ved utskrift
- ingen forespørsler ut av de eksporterte filene – de virker uten nett
- Norgespris: 24 sjekker på regnestykket, blant annet taket på 5 000 kWh,
  vippepunktet, mva-fritaket i NO4, og at en billig måned gir negativt tall
- prisuttrekket tåler elleve ulike former på dataene, også hull og søppel
- kortet rendret i ekte nettleser i fire tilstander
