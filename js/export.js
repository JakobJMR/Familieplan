// Eksport til frittstående HTML-filer: handleliste, gjøremål og kalender.
//
// Filene skal virke uten nett, uten appen og uten innlogging: alt – stil,
// skript og innhold – ligger inni den ene fila. Der det gir mening huskes
// avhakingen i nettleseren som åpner den, slik at du kan legge fila bort
// midt i butikken, eller midt i en lørdagsrydding, og ta den opp igjen.

import { esc, fmtLong, fmtShort, fmtWeekday, today, addDays, toast, openModal } from './util.js';
import { eventsBetween, yearsSince, sortTasks } from './logic.js';

// ───────────────────────── felles skall ─────────────────────────

/** Stilen alle de eksporterte filene deler. Hver fil legger sitt eget på toppen. */
const STIL_BASIS = `
  :root {
    --bg: #f6f7f9; --kort: #fff; --blekk: #17212c; --dempet: #68747f;
    --strek: #e2e7ec; --merke: #0e5c6b; --ok: #1b6240; --varsel: #9a3412;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #11171d; --kort: #19222b; --blekk: #e9eef3; --dempet: #9fadb9;
            --strek: #2a3742; --merke: #5fc6d8; --ok: #7fcfa4; --varsel: #f0a579;
            color-scheme: dark; }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--blekk);
    font: 17px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
    padding: max(16px, env(safe-area-inset-left)) max(16px, env(safe-area-inset-right))
             calc(28px + env(safe-area-inset-bottom)) ;
    padding-top: calc(20px + env(safe-area-inset-top));
    -webkit-text-size-adjust: 100%;
  }
  .ark { max-width: 560px; margin: 0 auto; }
  h1 { font-size: 1.6rem; margin: 0 0 2px; letter-spacing: -.02em; }
  .dato { color: var(--dempet); font-size: .9rem; margin: 0 0 16px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { background: var(--kort); border: 1px solid var(--strek); border-radius: 12px; }
  .knapp {
    margin-top: 22px; width: 100%; padding: 13px; font: inherit; font-weight: 600;
    background: none; color: var(--dempet); border: 1px solid var(--strek);
    border-radius: 12px; cursor: pointer; touch-action: manipulation;
  }
  footer { margin-top: 18px; color: var(--dempet); font-size: .82rem; text-align: center; }
  @media print {
    body { background: #fff; padding: 0; }
    .knapp, .teller { display: none; }
    li { break-inside: avoid; border-color: #ccc; }
  }`;

/** Setter sammen et komplett HTML-dokument. */
function skall({ tittel, stil = '', kropp, skript = '' }) {
  return `<!DOCTYPE html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(tittel)}</title>
<style>${STIL_BASIS}${stil}
</style>
</head>
<body>
<div class="ark">
${kropp}
  <footer>Laget i Familiens dashbord. Fungerer uten nett.</footer>
</div>${skript ? `\n<script>\n${skript}\n</script>` : ''}
</body>
</html>`;
}

/** Skriptet som husker avhaking. Brukes av handleliste og gjøremål. */
function huskeSkript(nokkel, ferdigTekst, igjenTekst) {
  return `(function () {
  var NOKKEL = ${JSON.stringify(nokkel)};
  var bokser = Array.prototype.slice.call(document.querySelectorAll('input[type=checkbox]'));
  var teller = document.getElementById('teller');

  function les() {
    try { return JSON.parse(localStorage.getItem(NOKKEL) || '[]'); } catch (e) { return []; }
  }
  function skriv() {
    try {
      var av = [];
      bokser.forEach(function (b, i) { if (b.checked) av.push(i); });
      localStorage.setItem(NOKKEL, JSON.stringify(av));
    } catch (e) { /* privat vindu – lista virker likevel */ }
  }
  function tegn() {
    var igjen = 0;
    bokser.forEach(function (b) {
      b.closest('li').classList.toggle('av', b.checked);
      if (!b.checked) igjen++;
    });
    teller.textContent = igjen ? igjen + ${JSON.stringify(igjenTekst)} : ${JSON.stringify(ferdigTekst)};
    teller.classList.toggle('ferdig', !igjen);
  }

  les().forEach(function (i) { if (bokser[i]) bokser[i].checked = true; });
  bokser.forEach(function (b) { b.addEventListener('change', function () { skriv(); tegn(); }); });
  var n = document.getElementById('nullstill');
  if (n) n.addEventListener('click', function () {
    bokser.forEach(function (b) { b.checked = false; });
    skriv(); tegn();
  });
  tegn();
})();`;
}

/** Stil for sticky-telleren og avhakede rader. */
const STIL_AVHAKING = `
  .teller {
    position: sticky; top: calc(env(safe-area-inset-top)); z-index: 2;
    background: var(--bg); padding: 8px 0 10px; margin-bottom: 4px;
    font-weight: 600; font-variant-numeric: tabular-nums;
  }
  .teller.ferdig { color: var(--ok); }
  label {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 16px; cursor: pointer;
    touch-action: manipulation; -webkit-tap-highlight-color: transparent;
  }
  input { width: 24px; height: 24px; accent-color: var(--merke); flex: 0 0 auto; margin: 0; }
  .e { font-size: 1.25rem; }
  .n { flex: 1; overflow-wrap: anywhere; }
  li.av { opacity: .45; }
  li.av .n { text-decoration: line-through; }`;

/** Unik nøkkel per fil, så to eksporter aldri deler avhaking. */
const filNokkel = (prefiks) => `${prefiks}-${Date.now().toString(36)}`;

/** Hvem-merkelapper: «👧 Emma». */
function hvem(ids, members) {
  if (!ids?.length || !members?.length) return '';
  const navn = ids
    .map((id) => members.find((m) => m.id === id))
    .filter(Boolean)
    .map((m) => `${m.emoji || ''} ${m.name}`.trim());
  return navn.length ? `<span class="hvem">${navn.map(esc).join(' · ')}</span>` : '';
}

// ───────────────────────── handleliste ─────────────────────────

/** Bygger HTML-dokumentet for én handleliste. */
export function listToHtml(list, items) {
  const navn = list.name || 'Handleliste';
  const emoji = list.emoji || '🛒';
  const rader = items
    .map(
      (x, i) => `<li><label><input type="checkbox" data-i="${i}">
      <span class="e">${esc(x.emoji || '')}</span><span class="n">${esc(x.name)}</span></label></li>`,
    )
    .join('\n    ');

  // Nøkkelen holder avhakingen atskilt per liste, så flere eksporter ikke blander seg
  const lagerNokkel = `handleliste-${String(list.id || 'main').replace(/[^a-z0-9_-]/gi, '')}-${items.length}`;

  return skall({
    tittel: `${emoji} ${navn}`,
    stil: STIL_AVHAKING,
    kropp: `  <h1>${esc(emoji)} ${esc(navn)}</h1>
  <p class="dato">${items.length} ${items.length === 1 ? 'vare' : 'varer'} · ${esc(fmtLong(today()))}</p>
  <p class="teller" id="teller"></p>
  <ul id="liste">
    ${rader || '<li><label><span class="n">Lista er tom.</span></label></li>'}
  </ul>
  <button class="knapp" id="nullstill">↺ Nullstill avhakingen</button>`,
    skript: huskeSkript(lagerNokkel, '✅ Alt er handlet', ' igjen å handle'),
  });
}

// ───────────────────────── gjøremål ─────────────────────────

const STIL_GJOREMAL = `
  label { align-items: flex-start; }
  input { margin-top: 2px; }
  h2 {
    font-size: .85rem; text-transform: uppercase; letter-spacing: .06em;
    color: var(--dempet); margin: 22px 0 8px;
  }
  h2.forfalt { color: var(--varsel); }
  .tittel { font-weight: 600; display: block; }
  .frist { font-size: .84rem; color: var(--dempet); }
  .frist.over { color: var(--varsel); font-weight: 600; }
  .hvem { font-size: .84rem; color: var(--dempet); }
  .merker { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; }
  .merke {
    font-size: .76rem; padding: 2px 8px; border-radius: 999px;
    border: 1px solid var(--strek); color: var(--dempet);
  }
  .notat {
    display: block; margin-top: 5px; font-size: .88rem; color: var(--dempet);
    white-space: pre-wrap; overflow-wrap: anywhere;
  }
  .notater li { padding: 14px 16px; }
  .notater .tittel { margin-bottom: 2px; }`;

/** Én gjøremålsrad. */
function gjoremalRad(x, members, iDag) {
  const over = x.due && x.due < iDag;
  const frist = x.due
    ? `<span class="frist ${over ? 'over' : ''}">${over ? '⚠️ ' : ''}${esc(fmtShort(x.due))}</span>`
    : '';
  const merker = x.tags?.length
    ? `<span class="merker">${x.tags.map((t) => `<span class="merke">${esc(t)}</span>`).join('')}</span>`
    : '';
  const notat = x.note ? `<span class="notat">${esc(x.note)}</span>` : '';
  const under = [frist, hvem(x.members, members)].filter(Boolean).join(' · ');

  return `<li><label><input type="checkbox">
      <span class="n"><span class="tittel">${esc(x.title || '')}</span>${under ? `<span class="frist">${under}</span>` : ''}${merker}${notat}</span></label></li>`;
}

/**
 * Bygger HTML for gjøremålene, gruppert slik appen gjør det.
 * Notater (kind: 'notat') er oppslag og havner i sin egen bolk nederst.
 */
export function tasksToHtml(tasks, members = []) {
  const iDag = today();
  const apne = tasks.filter((x) => !x.done && x.kind !== 'notat');
  const notater = tasks.filter((x) => x.kind === 'notat');

  const grupper = [
    ['Over fristen', sortTasks(apne.filter((x) => x.due && x.due < iDag)), 'forfalt'],
    ['I dag', sortTasks(apne.filter((x) => x.due === iDag)), ''],
    ['Senere', sortTasks(apne.filter((x) => x.due && x.due > iDag)), ''],
    ['Uten frist', sortTasks(apne.filter((x) => !x.due)), ''],
  ].filter(([, liste]) => liste.length);

  const kropp = grupper
    .map(
      ([navn, liste, klasse]) =>
        `  <h2 class="${klasse}">${esc(navn)} <span style="font-weight:400">(${liste.length})</span></h2>
  <ul>
    ${liste.map((x) => gjoremalRad(x, members, iDag)).join('\n    ')}
  </ul>`,
    )
    .join('\n');

  const notatBolk = notater.length
    ? `\n  <h2>Notater</h2>
  <ul class="notater">
    ${notater
      .map(
        (x) =>
          `<li><span class="tittel">${esc(x.title || '')}</span>${x.note ? `<span class="notat">${esc(x.note)}</span>` : ''}${
            x.tags?.length ? `<span class="merker">${x.tags.map((t) => `<span class="merke">${esc(t)}</span>`).join('')}</span>` : ''
          }</li>`,
      )
      .join('\n    ')}
  </ul>`
    : '';

  return skall({
    tittel: '✅ Gjøremål',
    stil: STIL_AVHAKING + STIL_GJOREMAL,
    kropp: `  <h1>✅ Gjøremål</h1>
  <p class="dato">${apne.length} ${apne.length === 1 ? 'åpen oppgave' : 'åpne oppgaver'} · ${esc(fmtLong(iDag))}</p>
  <p class="teller" id="teller"></p>
${kropp || '  <ul><li><label><span class="n">Ingenting står åpent. 🎉</span></label></li></ul>'}${notatBolk}
  <button class="knapp" id="nullstill">↺ Nullstill avhakingen</button>`,
    skript: huskeSkript(filNokkel('gjoremal'), '✅ Alt er gjort', ' igjen å gjøre'),
  });
}

// ───────────────────────── beredskap ─────────────────────────

const STIL_BEREDSKAP = `
  label { align-items: flex-start; }
  input { margin-top: 2px; }
  h2 {
    font-size: .85rem; text-transform: uppercase; letter-spacing: .06em;
    color: var(--dempet); margin: 22px 0 8px;
  }
  .status {
    background: var(--kort); border: 1px solid var(--strek); border-radius: 12px;
    padding: 14px 16px; margin-bottom: 14px;
  }
  .bar { height: 8px; border-radius: 999px; background: var(--strek); overflow: hidden; margin: 10px 0 8px; }
  .bar i { display: block; height: 100%; background: var(--ok); border-radius: 999px; }
  .vann { font-size: .88rem; color: var(--dempet); }
  .advarsel {
    background: var(--kort); border: 1px solid var(--varsel); border-radius: 12px;
    padding: 12px 16px; margin-bottom: 14px;
  }
  .advarsel b { color: var(--varsel); display: block; margin-bottom: 6px; font-size: .9rem; }
  .advarsel ul { gap: 4px; }
  .advarsel li { border: 0; background: none; font-size: .9rem; display: flex; gap: 8px; }
  .advarsel .d { margin-left: auto; color: var(--varsel); font-weight: 600; white-space: nowrap; }
  .tittel { font-weight: 600; display: block; }
  .meta { font-size: .84rem; color: var(--dempet); display: flex; flex-wrap: wrap; gap: 3px 10px; margin-top: 3px; }
  .meta .over { color: var(--varsel); font-weight: 600; }
  .merk {
    display: block; margin-top: 4px; font-size: .84rem; color: var(--dempet);
    line-height: 1.35; overflow-wrap: anywhere;
  }
  /* Overstrykingen males av .n, og text-decoration kan ikke avlyses av et
     barn – den må tas bort der den settes. Avhaket betyr «dette har vi». */
  li.av .n, li.av .tittel, li.av .meta { text-decoration: none; }
  li.av { opacity: 1; border-color: var(--ok); }
  li.av .e { opacity: 1; }
  .notat { padding: 14px 16px; }
  .notat b { display: block; margin-bottom: 3px; }
  .notat span { font-size: .92rem; color: var(--dempet); white-space: pre-wrap; overflow-wrap: anywhere; }
  .papir {
    margin-top: 16px; padding: 12px 14px; border: 1px dashed var(--strek);
    border-radius: 12px; font-size: .86rem; color: var(--dempet);
  }
  @media print {
    .status, .advarsel, .notat, li { background: #fff; }
    .papir { display: none; }
    h2 { break-after: avoid; }
    .notat { break-inside: avoid; }
  }`;

/**
 * Bygger beredskapsarket. Dette er den av de tre eksportene som faktisk er
 * ment å havne på papir: en beredskapsliste på en telefon uten strøm hjelper
 * lite. Avhakingen her er en lagertelling – gå gjennom huset og kryss av.
 *
 * `grupper` er [{ emoji, navn, liste }] slik skjermen alt har delt dem opp,
 * så denne fila slipper å vite noe om kategoriene.
 */
export function beredskapToHtml({ grupper, notater = [], status, vann, utloper = [], kostnad = null }) {
  const iDag = today();
  const utgatt = (l) => l.utlop && l.utlop < iDag;
  const nok = (n) => Math.round(n).toLocaleString('nb-NO');

  const rad = (l) => {
    const meta = [
      l.enhetspris == null
        ? ''
        : l.antall > 1
          ? `<span>${nok(l.antall)}${l.enhet ? ' ' + esc(l.enhet) : ''} × ${l.erAnslag ? '~' : ''}${nok(l.enhetspris)} kr</span><span><b>${nok(l.kostnad)} kr</b></span>`
          : `<span>${l.erAnslag ? '~' : ''}${nok(l.enhetspris)} kr</span>`,
      !l.antall && l.mengde ? `<span>${esc(l.mengde)}</span>` : '',
      l.hvor ? `<span>📍 ${esc(l.hvor)}</span>` : '',
      l.utlop ? `<span class="${utgatt(l) ? 'over' : ''}">${utgatt(l) ? '⚠️ gikk ut ' : 'til '}${esc(fmtShort(l.utlop))}</span>` : '',
    ]
      .filter(Boolean)
      .join('');
    return `<li><label><input type="checkbox"${l.har ? ' checked' : ''}>
      <span class="e">${esc(l.emoji || '📦')}</span>
      <span class="n"><span class="tittel">${esc(l.navn)}</span>${meta ? `<span class="meta">${meta}</span>` : ''}${
        l.merk && !l.har ? `<span class="merk">${esc(l.merk)}</span>` : ''
      }</span></label></li>`;
  };

  const liste = grupper
    .filter((g) => g.liste.length)
    .map(
      (g) => `  <h2>${esc(g.emoji)} ${esc(g.navn)}</h2>
  <ul>
    ${g.liste.map(rad).join('\n    ')}
  </ul>`,
    )
    .join('\n');

  const varsel = utloper.length
    ? `  <div class="advarsel">
    <b>${utloper.some(utgatt) ? '⚠️ Noe er gått ut på dato' : '📅 Noe går ut snart'}</b>
    <ul>
      ${utloper
        .map(
          (l) =>
            `<li><span>${esc(l.emoji || '📦')}</span><span>${esc(l.navn)}</span><span class="d">${
              utgatt(l) ? 'gikk ut ' : ''
            }${esc(fmtShort(l.utlop))}</span></li>`,
        )
        .join('\n      ')}
    </ul>
  </div>`
    : '';

  const notatBolk = notater.length
    ? `\n  <h2>Notater</h2>
  <ul>
    ${notater
      .map(
        (n) =>
          `<li class="notat"><b>${esc(n.tittel || 'Uten tittel')}</b>${n.tekst ? `<span>${esc(n.tekst)}</span>` : ''}</li>`,
      )
      .join('\n    ')}
  </ul>`
    : '';

  return skall({
    tittel: '🧯 Beredskap',
    stil: STIL_AVHAKING + STIL_BEREDSKAP,
    kropp: `  <h1>🧯 Beredskap</h1>
  <p class="dato">${esc(fmtLong(iDag))}</p>
  <div class="status">
    <b>${status.har} av ${status.totalt} på plass</b>
    <div class="bar"><i style="width:${status.prosent}%"></i></div>
    <p class="vann">Vannbehov for ${vann.personer} ${vann.personer === 1 ? 'person' : 'personer'}: <b>${vann.liter} liter</b> – 3 liter per person per døgn i 7 dager.</p>
  </div>
${varsel}
  <p class="teller" id="teller"></p>
${liste}
${
  kostnad
    ? `  <h2>💰 Kostnad</h2>
  <div class="status kost">
    <table>
      <tr><th>Brukt</th><td>${nok(kostnad.brukt)} kr</td></tr>
      <tr><th>Gjenstår</th><td>${nok(kostnad.gjenstaaende)} kr</td></tr>
      <tr class="sum"><th>Totalt</th><td>${nok(kostnad.total)} kr</td></tr>
    </table>
    ${
      kostnad.anslag || kostnad.manglerPris
        ? `<p class="vann">${[
            kostnad.anslag ? `${kostnad.anslag} av prisene er anslag` : '',
            kostnad.manglerPris ? `${kostnad.manglerPris} mangler pris` : '',
          ]
            .filter(Boolean)
            .join(' · ')}.</p>`
        : '<p class="vann">Alle prisene er deres egne.</p>'
    }
  </div>`
    : ''
}${notatBolk}
  <button class="knapp" id="nullstill">↺ Nullstill avhakingen</button>
  <p class="papir">💡 Skriv ut dette arket og legg det der beredskapen er. En liste på en telefon uten strøm hjelper lite.</p>`,
    skript: huskeSkript(filNokkel('beredskap'), '✅ Alt er på plass', ' mangler'),
  });
}

// ───────────────────────── kalender ─────────────────────────

const STIL_KALENDER = `
  .dag { margin: 20px 0 0; }
  .dag-hode {
    display: flex; align-items: baseline; gap: 8px;
    padding: 0 2px 6px; border-bottom: 1px solid var(--strek); margin-bottom: 8px;
  }
  .dag-hode b { font-size: 1.02rem; }
  .dag-hode span { color: var(--dempet); font-size: .88rem; }
  .dag.idag .dag-hode b { color: var(--merke); }
  .naa {
    font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em;
    color: var(--merke); border: 1px solid var(--merke); border-radius: 999px; padding: 1px 7px;
  }
  .rad { display: flex; gap: 12px; padding: 12px 14px; align-items: flex-start; }
  .tid {
    flex: 0 0 auto; min-width: 54px; font-variant-numeric: tabular-nums;
    font-weight: 600; font-size: .92rem; color: var(--merke);
  }
  .tid.heldag { color: var(--dempet); font-weight: 500; }
  .e { font-size: 1.15rem; flex: 0 0 auto; }
  .n { flex: 1; overflow-wrap: anywhere; }
  .tittel { font-weight: 600; }
  .hvem { display: block; font-size: .84rem; color: var(--dempet); }
  .notat {
    display: block; margin-top: 3px; font-size: .88rem; color: var(--dempet);
    white-space: pre-wrap; overflow-wrap: anywhere;
  }
  .g {
    font-size: .64rem; font-weight: 700; vertical-align: 2px; margin-left: 5px;
    color: var(--dempet); border: 1px solid var(--strek); border-radius: 4px; padding: 0 3px;
  }
  .tom { color: var(--dempet); padding: 24px 2px; }`;

/**
 * Bygger HTML for kalenderen i perioden.
 * `rader` er utdata fra eventsBetween: hendelser med feltet `on` = datoen.
 */
export function eventsToHtml(rader, members = [], { from, to } = {}) {
  const iDag = today();

  const dager = new Map();
  for (const r of rader) {
    if (!dager.has(r.on)) dager.set(r.on, []);
    dager.get(r.on).push(r);
  }

  const kropp = [...dager.entries()]
    .map(([d, liste]) => {
      const rad = liste
        .map((e) => {
          const ar = yearsSince(e, d);
          return `<li class="rad">
        <span class="tid ${e.start ? '' : 'heldag'}">${e.start ? esc(e.start) : 'Hele dagen'}</span>
        <span class="e">${esc(e.emoji || '📅')}</span>
        <span class="n"><span class="tittel">${esc(e.title || '')}${ar ? ` (${ar} år)` : ''}${
          e.source === 'google' ? '<span class="g" title="Fra Google Kalender">G</span>' : ''
        }</span>${hvem(e.members, members)}${e.note ? `<span class="notat">${esc(e.note)}</span>` : ''}</span>
      </li>`;
        })
        .join('\n      ');

      return `  <section class="dag ${d === iDag ? 'idag' : ''}">
    <div class="dag-hode"><b>${esc(fmtWeekday(d))}</b><span>${esc(fmtShort(d))}</span>${
      d === iDag ? '<span class="naa">I dag</span>' : ''
    }</div>
    <ul>
      ${rad}
    </ul>
  </section>`;
    })
    .join('\n');

  const antall = rader.length;
  return skall({
    tittel: '📅 Kalender',
    stil: STIL_KALENDER,
    kropp: `  <h1>📅 Kalender</h1>
  <p class="dato">${esc(fmtLong(from))} – ${esc(fmtLong(to))} · ${antall} ${antall === 1 ? 'hendelse' : 'hendelser'}</p>
${kropp || '  <p class="tom">Ingen hendelser i perioden.</p>'}`,
  });
}

// ───────────────────────── levering ─────────────────────────

const filnavnAv = (s) =>
  `${s.toLowerCase().replace(/[^a-z0-9æøå]+/gi, '-').replace(/^-|-$/g, '')}.html`;

/**
 * Lager fila og gir den til brukeren. Prøver deling først på telefon (det er
 * den eneste måten som er til å stole på i en app lagt til hjemskjermen på
 * iPhone), og faller tilbake til vanlig nedlasting.
 */
async function lever(html, filnavn, tittel) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });

  const fil = new File([blob], filnavn, { type: 'text/html' });
  if (navigator.canShare?.({ files: [fil] })) {
    try {
      await navigator.share({ files: [fil], title: tittel });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return; // brukeren ombestemte seg
      /* ellers: prøv nedlasting i stedet */
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filnavn;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`⬇️ ${filnavn} er lastet ned`, 'ok');
}

export async function exportList(list, items) {
  const navn = list.name || 'handleliste';
  await lever(listToHtml(list, items), filnavnAv(navn), navn);
}

export async function exportTasks(tasks, members = []) {
  await lever(tasksToHtml(tasks, members), filnavnAv(`gjoremal-${today()}`), 'Gjøremål');
}

export async function exportBeredskap(data) {
  await lever(beredskapToHtml(data), filnavnAv(`beredskap-${today()}`), 'Beredskap');
}

export async function exportEvents(events, members = [], from, to, memberId = null) {
  const rader = eventsBetween(from, to, events, memberId);
  await lever(eventsToHtml(rader, members, { from, to }), filnavnAv(`kalender-${from}`), 'Kalender');
}

// ───────────────────────── fra/til-dialog ─────────────────────────

const HURTIG = [
  ['1 måned', 30],
  ['3 måneder', 91],
  ['6 måneder', 182],
  ['1 år', 365],
];

/**
 * Spør om perioden før kalenderen eksporteres. Fra-datoen er det viktige:
 * som regel vil du ha «fra i dag og framover», men en fast startdato gjør
 * det mulig å hente ut en periode som alt har vært.
 */
export function exportEventsDialog(events, members = []) {
  const start = today();
  openModal(
    `<form class="form" novalidate>
      <h2 class="modal-title">📅 Eksporter kalender</h2>
      <p class="muted" style="margin:-4px 0 12px">Lager en HTML-fil du kan dele, skrive ut eller åpne uten nett.</p>
      <div class="row2">
        <label class="field"><span>Fra dato</span><input type="date" name="from" value="${esc(start)}" required></label>
        <label class="field"><span>Til dato</span><input type="date" name="to" value="${esc(addDays(start, 91))}" required></label>
      </div>
      <div class="tag-bar" style="margin-bottom:12px;flex-wrap:wrap;overflow:visible">
        ${HURTIG.map(([navn, d]) => `<button type="button" class="chip" data-dager="${d}">${navn}</button>`).join('')}
      </div>
      <label class="field"><span>Hvem</span>
        <select name="who">
          <option value="">Alle i familien</option>
          ${members.map((m) => `<option value="${esc(m.id)}">${esc(`${m.emoji || ''} ${m.name}`.trim())}</option>`).join('')}
        </select></label>
      <div class="modal-actions">
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Avbryt</button>
        <button type="submit" class="btn primary">Lag fil</button>
      </div>
    </form>`,
    (root, close) => {
      const form = root.querySelector('form');
      const f = form.elements;

      // Hurtigvalgene flytter til-datoen, og lar fra-datoen stå slik du satte den
      root.querySelectorAll('[data-dager]').forEach((b) => {
        b.onclick = () => {
          f.to.value = addDays(f.from.value || start, Number(b.dataset.dager));
        };
      });

      form.onsubmit = async (e) => {
        e.preventDefault();
        const fra = f.from.value;
        const til = f.to.value;
        if (!fra || !til) return toast('Velg både fra- og til-dato.', 'error');
        if (til < fra) return toast('Til-datoen kan ikke være før fra-datoen.', 'error');
        // Perioden regnes ut dag for dag, så et åpent sluttpunkt ville tatt evigheter
        if (Number(til.slice(0, 4)) - Number(fra.slice(0, 4)) > 5) {
          return toast('Velg en periode på høyst fem år.', 'error');
        }
        close();
        await exportEvents(events, members, fra, til, f.who.value || null);
      };
    },
  );
}

// ───────────────────────── dele som tekst ─────────────────────────

/**
 * Lista som ren tekst.
 *
 * SMS kan ikke bære en fil – det er en ren tekstkanal – så en HTML-fil kan
 * bare sendes gjennom apper som flytter data, som iMessage og Messenger.
 * Skal lista kunne sendes til hvem som helst, må den være tekst.
 *
 * Punktene står uten emoji, rett og slett fordi en liste er lettere å lese
 * slik. Listenavnet beholder sin, selv om en emoji gjør at en ekte SMS deles
 * i kortere biter – det koster ingenting på et norsk abonnement, og navnet
 * er verdt å kjenne igjen.
 */
export function listToText(list, items) {
  const apne = items.filter((x) => !x.done);
  const gjort = items.filter((x) => x.done);
  const linjer = [`${list.emoji || ''} ${list.name || 'Liste'}`.trim()];

  if (apne.length) linjer.push('', ...apne.map((x) => `- ${x.name}`));
  if (gjort.length) linjer.push('', `Allerede tatt (${gjort.length}):`, ...gjort.map((x) => `- ${x.name}`));
  if (!items.length) linjer.push('', '(tom)');
  return linjer.join('\n');
}

/** Legger teksten på utklippstavla. Virker også der deling ikke gjør det. */
async function tilUtklipp(tekst) {
  try {
    await navigator.clipboard.writeText(tekst);
    toast('📋 Kopiert', 'ok');
  } catch {
    toast('Fikk ikke kopiert. Marker teksten og kopier selv.', 'error');
  }
}

/**
 * Spør hvordan lista skal deles. Tekst først, fordi det er det som virker
 * overalt – fila er for den som vil ha avkryssing og utskrift.
 */
export function delListe(list, items) {
  const tekst = listToText(list, items);
  const antall = items.filter((x) => !x.done).length;
  // En lenke bærer hele lista i seg. Da ville koden på en skjult liste ikke
  // vært verdt noe, så den deles ikke slik.
  const skjult = !!list.kodeHash;

  openModal(
    `<div class="del-ark">
      <h2 class="modal-title">Del «${esc(list.name || 'liste')}»</h2>
      ${
        skjult
          ? ''
          : `<button class="del-valg" data-del="lenke">
        <span class="de">🔗</span>
        <span class="dt"><b>Som lenke</b><small>Åpnes i nettleseren, med avkryssing. Virker i SMS. Mottakeren trenger ikke appen.</small></span>
      </button>`
      }
      <button class="del-valg" data-del="tekst">
        <span class="de">💬</span>
        <span class="dt"><b>Som tekst</b><small>Virker i SMS, og i alle andre apper. ${antall} ${antall === 1 ? 'punkt' : 'punkter'}.</small></span>
      </button>
      <button class="del-valg" data-del="fil">
        <span class="de">📄</span>
        <span class="dt"><b>Som HTML-fil</b><small>Kan hakes av og skrives ut, men kan ikke sendes på SMS.</small></span>
      </button>
      <button class="del-valg" data-del="kopi">
        <span class="de">📋</span>
        <span class="dt"><b>Kopier teksten</b><small>Lim inn der du vil.</small></span>
      </button>
      ${skjult ? '<p class="hint">🔒 Lista er skjult bak en kode, så den kan ikke deles som lenke – lenka ville båret innholdet med seg.</p>' : ''}
      <div class="modal-actions"><span class="spacer"></span><button class="btn ghost" data-close>Avbryt</button></div>
    </div>`,
    (rot, close) => {
      rot.querySelector('[data-del=lenke]')?.addEventListener('click', async () => {
        close();
        let url;
        try {
          url = await lagLenke(list, items);
        } catch {
          return toast('Klarte ikke lage lenka.', 'error');
        }
        if (url.length > 2000) {
          toast('Lista er lang, så lenka blir det også. Noen apper kan kutte den.', 'error');
        }
        if (navigator.share) {
          try {
            await navigator.share({ text: `${list.emoji || '📋'} ${list.name}\n${url}` });
            return;
          } catch (e) {
            if (e?.name === 'AbortError') return;
          }
        }
        await tilUtklipp(url);
      });

      rot.querySelector('[data-del=tekst]').onclick = async () => {
        close();
        // Ingen files og ingen url: da tilbyr telefonen også SMS
        if (navigator.share) {
          try {
            await navigator.share({ text: tekst });
            return;
          } catch (e) {
            if (e?.name === 'AbortError') return;
          }
        }
        await tilUtklipp(tekst);
      };
      rot.querySelector('[data-del=fil]').onclick = () => {
        close();
        exportList(list, items);
      };
      rot.querySelector('[data-del=kopi]').onclick = async () => {
        close();
        await tilUtklipp(tekst);
      };
    },
  );
}

// ───────────────────────── dele som lenke ─────────────────────────

const tilB64 = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/**
 * Pakker lista inn i selve adressen, etter firkanttegnet.
 *
 * Det som står etter # sendes aldri til noen tjener – heller ikke GitHub, som
 * er vert for siden. Lista går derfor bare mellom deg og den som åpner lenka,
 * og mottakeren trenger verken appen eller innlogging.
 *
 * Komprimeres med deflate der nettleseren kan det, ellers bare base64. Første
 * tegn sier hvilken av delene det er, så `liste.html` vet hva den får.
 */
export async function lagLenke(list, items) {
  const nyttelast = {
    n: list.name || 'Liste',
    e: list.emoji || '',
    d: new Date().toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' }),
    i: items.map((x) => ({ n: x.name, ...(x.done ? { d: 1 } : {}) })),
  };
  const data = new TextEncoder().encode(JSON.stringify(nyttelast));

  let kode;
  if (typeof CompressionStream === 'function') {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(data);
    w.close();
    kode = '1' + tilB64(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
  } else {
    kode = '0' + tilB64(data);
  }

  // Bygges ut fra der appen faktisk ligger, så den virker også lokalt
  const rot = location.href.replace(/[^/]*$/, '').replace(/#.*$/, '');
  return `${rot}liste.html#${kode}`;
}
