// Eksport av en handleliste til én frittstående HTML-fil.
//
// Fila skal virke uten nett, uten appen og uten innlogging: alt – stil, skript
// og varer – ligger inni den ene fila. Avhakingen huskes i nettleseren som
// åpner den, slik at du kan legge den bort midt i butikken og ta den opp igjen.

import { esc, fmtLong, today, toast } from './util.js';

/** Bygger HTML-dokumentet som tekst. */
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

  return `<!DOCTYPE html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(emoji)} ${esc(navn)}</title>
<style>
  :root {
    --bg: #f6f7f9; --kort: #fff; --blekk: #17212c; --dempet: #68747f;
    --strek: #e2e7ec; --merke: #0e5c6b; --ok: #1b6240;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #11171d; --kort: #19222b; --blekk: #e9eef3; --dempet: #9fadb9;
            --strek: #2a3742; --merke: #5fc6d8; --ok: #7fcfa4; color-scheme: dark; }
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
  .teller {
    position: sticky; top: calc(env(safe-area-inset-top)); z-index: 2;
    background: var(--bg); padding: 8px 0 10px; margin-bottom: 4px;
    font-weight: 600; font-variant-numeric: tabular-nums;
  }
  .teller.ferdig { color: var(--ok); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { background: var(--kort); border: 1px solid var(--strek); border-radius: 12px; }
  label {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 16px; cursor: pointer;
    touch-action: manipulation; -webkit-tap-highlight-color: transparent;
  }
  input { width: 24px; height: 24px; accent-color: var(--merke); flex: 0 0 auto; margin: 0; }
  .e { font-size: 1.25rem; }
  .n { flex: 1; overflow-wrap: anywhere; }
  li.av { opacity: .45; }
  li.av .n { text-decoration: line-through; }
  .knapp {
    margin-top: 22px; width: 100%; padding: 13px; font: inherit; font-weight: 600;
    background: none; color: var(--dempet); border: 1px solid var(--strek);
    border-radius: 12px; cursor: pointer; touch-action: manipulation;
  }
  footer { margin-top: 18px; color: var(--dempet); font-size: .82rem; text-align: center; }
</style>
</head>
<body>
<div class="ark">
  <h1>${esc(emoji)} ${esc(navn)}</h1>
  <p class="dato">${items.length} ${items.length === 1 ? 'vare' : 'varer'} · ${esc(fmtLong(today()))}</p>
  <p class="teller" id="teller"></p>
  <ul id="liste">
    ${rader || '<li><label><span class="n">Lista er tom.</span></label></li>'}
  </ul>
  <button class="knapp" id="nullstill">↺ Nullstill avhakingen</button>
  <footer>Laget i Familiens dashbord. Fungerer uten nett.</footer>
</div>
<script>
(function () {
  var NOKKEL = ${JSON.stringify(lagerNokkel)};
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
    teller.textContent = igjen ? igjen + ' igjen å handle' : '✅ Alt er handlet';
    teller.classList.toggle('ferdig', !igjen);
  }

  les().forEach(function (i) { if (bokser[i]) bokser[i].checked = true; });
  bokser.forEach(function (b) { b.addEventListener('change', function () { skriv(); tegn(); }); });
  document.getElementById('nullstill').addEventListener('click', function () {
    bokser.forEach(function (b) { b.checked = false; });
    skriv(); tegn();
  });
  tegn();
})();
</script>
</body>
</html>`;
}

/**
 * Lager fila og gir den til brukeren. Prøver deling først på telefon (det er
 * den eneste måten som er til å stole på i en app lagt til hjemskjermen på
 * iPhone), og faller tilbake til vanlig nedlasting.
 */
export async function exportList(list, items) {
  const html = listToHtml(list, items);
  const filnavn = `${(list.name || 'handleliste').toLowerCase().replace(/[^a-z0-9æøå]+/gi, '-').replace(/^-|-$/g, '')}.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });

  const fil = new File([blob], filnavn, { type: 'text/html' });
  if (navigator.canShare?.({ files: [fil] })) {
    try {
      await navigator.share({ files: [fil], title: list.name || 'Handleliste' });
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
