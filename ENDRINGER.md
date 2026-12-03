# Familieplan – endringer å laste opp

Legg filene i `jakobjmr/Familieplan` med samme mappestruktur som her
(`js/`, `js/views/`, `css/`) og trykk **Commit changes**.

Denne pakken inneholder **alt som ikke er lastet opp ennå** – repoet ditt sto
på v8, denne står på v11.

---

## 1. Rydd først: det ligger 40 døde filer i rota

Repoet har en kopi av hver eneste js-fil liggende **rett i rota**, ved siden av
`js/`-mappa: `app.js`, `shopping.js`, `store.js`, `app.css` og resten. De er
rester fra den aller første opplastingen, før mappestrukturen kom på plass.

**De brukes ikke.** `index.html` laster `./js/app.js` og `./css/app.css`, og
`sw.js` cacher bare `./js/…`. Filene i rota er gamle: `app.css` der er 722
linjer mot 932 i `css/`.

De er ikke farlige, men de er en felle. Åpner du `shopping.js` i rota og retter
noe der, skjer det ingenting – akkurat slik `send.js` havnet i feil repo i
november. **Slett dem**: marker hver fil i GitHub → papirkurv-ikonet → Commit.
Alt som skal bort er js-filene i rota pluss `app.css` og `EKSPORT.md`. Rør ikke
`index.html`, `sw.js`, `manifest.webmanifest`, `firestore.rules`, ikonene eller
mappene `js/`, `css/` og `icons/`.

---

## 2. «Mat» er nå bare mat

Beredskapsfanen er ute av handlelistemodulen. Mat-fanen har de fire
matsegmentene og ingenting annet: Handleliste, Ukemeny, Hjemme, Oppskrifter.

## 3. Ny modul: 📋 Lister, under «Mer»

Beredskap ligger her nå, sammen med alle lister som ikke handler om mat.
Modulen er enklere enn handlelistene med vilje – navn, punkter, avhaking og
eksport. Ingen varehistorikk, ingen «Hjemme»-lager, ingen norsk/svensk-forslag.
Pakkeliste til hytta, verktøy, vårrydding.

Nye lister her er **gjenbrukbare** som standard: punktene blir stående når du
nullstiller, så lista er klar til neste tur.

### Du merker listene selv

Listeskjemaet i Mat har fått **«Hvor hører lista hjemme?»**. Velger du
«📋 Lister», flytter lista seg, og du får beskjed om hvor den ble av. I
Lister-modulen går det andre veien.

**Ingenting flytter seg av seg selv.** Lister uten merking regnes som
matlister, så alt står der det står til du bestemmer noe annet.

Hovedhandlelista kan ikke flyttes. Det oppdaget jeg under testing: flytter du
den, står Mat igjen uten en eneste liste og viser likevel innholdet i den
flyttede – forvirrende, og ingen åpenbar vei tilbake. Valget er fjernet for
den ene lista.

## 4. Eksport til HTML, fra begge modulene

Hver liste i Lister har **⬇️ Eksporter som HTML**, samme frittstående fil som
handlelistene: virker uten nett, uten appen og uten innlogging. Beredskapen har
sin egen, med kostnadssammendrag og utskriftsstil.

Gjøremål har også fått knappen, oppe i hjørnet ved siden av overskriften.

## 5. Kostnad i beredskapen

Hver vare har pris, og nederst står **Brukt / Gjenstår / Totalt**. Standardlista
har grove anslag, så du ser med én gang at det koster rundt 10 500 kr å bli
ferdig fra null. Anslag vises med tilde (`~250 kr`) og lysere skrift; din egen
pris vises uten, og gjelder foran.

Fire varer har ingen anslag – spesialdiett, dyrefôr, faste medisiner, bleier –
fordi de avhenger helt av husstanden. De står som «pris?», og kortet sier fra
at «Gjenstår» da er i underkant.

**To nye kategorier:** 🎣 Jakt og fiske og 📦 Annet.

## 6. Norgespris på dashbordet

Kortet ligger rett under strømwidgeten, der strømprisen faktisk vises – ikke i
Økonomi, som jeg antok før jeg hadde sett koden.

Norgespris er 40 øre/kWh uten mva, 50 med, opp til 5 000 kWh i måneden.
Alternativet er spot med strømstøtte, der staten dekker 90 % av det som
overstiger 77 øre/kWh uten mva, regnet time for time. Kortet viser begge og
hva du ville spart.

**Fyll ut Innstillinger → Vær og strøm → Forbruk per måned.** Uten det vises
satsene, men ikke kronene. Påslag-feltet er valgfritt og står til 0.

Kortet sier også fra når Norgespris **taper** – om sommeren, med spot under
50 øre, koster ordningen penger, og da står det hva prisen må over før det
snur.

2027-satsen står ikke i koden. Regjeringen har foreslått 45 øre fra nyttår, men
det er et forslag, ikke et vedtak. Satsene ligger i en datert tabell i
`js/norgespris.js` – når det er avklart er det én linje å legge til.

---

## Filer

```
sw.js                      v11 – uten denne får ingen den nye koden
css/app.css
js/app.js                  Lister registrert i navigasjonen
js/shoplists.js            type-felt på lister
js/beredskap.js            kostnad, jakt/fiske, annet
js/norgespris.js           NY
js/export.js
js/views/lister.js         NY – den nye modulen
js/views/beredskap.js
js/views/norgespris.js     NY
js/views/more.js           Lister-flis i Mer-menyen
js/views/shopping.js       bare mat, pluss type-velgeren
js/views/tasks.js          eksportknapp
js/views/widgets.js        Norgespris under strømwidgeten
js/views/editors.js        forbruk og påslag
```

## Kontrollert før sending

Appen ble kjørt i ekte nettleser i demomodus, med onboarding og klikking:

- alle tolv modulene åpner, ingen JavaScript-feil noe sted
- Mat viser bare de fire matsegmentene, beredskap er borte derfra
- Lister viser beredskap, kostnadskortet og begge de nye kategoriene
- ny liste opprettet, punkter lagt inn, haket av, nullstilt
- eksport lastet ned og kontrollert: punktene er med, ingenting hentes utenfra
- en matliste flyttet til Lister og dukket opp der; hovedlista lar seg ikke flytte
- Norgespris-kortet rendret mot det ekte prisløpet med mockede priser:
  50 øre mot 105 øre, 766 kr spart – altså ingen dobbelt mva
- alle importer i hele appen peker på filer som finnes
- alle nye filer er med i `sw.js`
