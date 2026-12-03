// Beredskapsskjermen: sjekklista, hva dere har, og notatene.
//
// Ligger under handlelistemodulen fordi det er samme håndbevegelse – hake av
// en liste – og fordi det som mangler skal kunne skyves rett over på handlelista.

import { esc, openModal, confirmDialog, toast, fmtShort, today } from '../util.js';
import { state } from '../store.js';
import { pickEmoji } from '../components.js';
import { exportBeredskap } from '../export.js';
import {
  KATEGORIER,
  katById,
  NOTAT_FORSLAG,
  linjer,
  status,
  utloper,
  erUtgatt,
  anbefaltTekst,
  settHar,
  lagreVare,
  fjernVare,
  manglendePaHandleliste,
  kostnader,
  notater,
  lagreNotat,
  slettNotat,
  vannbehov,
} from '../beredskap.js';

let filter = null;

/** «1 250» – norske tusenskiller. */
const kr = (n) => Math.round(n).toLocaleString('nb-NO');

export function renderBeredskap() {
  const st = status();
  const snart = utloper(60);
  const utgatt = snart.filter(erUtgatt);
  const members = state.household?.members || [];
  const { personer, liter } = vannbehov(members);

  const valgte = linjer(filter);
  const grupper = KATEGORIER.filter((k) => valgte.some((l) => l.kat === k.id)).map((k) => ({
    kat: k,
    liste: valgte.filter((l) => l.kat === k.id),
  }));
  const egneUtenKat = valgte.filter((l) => !KATEGORIER.some((k) => k.id === l.kat));

  return `
  <section class="card pad bered-status">
    <div class="bs-topp">
      <div>
        <h2 class="card-title">🧯 Beredskap</h2>
        <p class="muted">Myndighetenes råd er at husstanden klarer seg selv i én uke.</p>
      </div>
      <div class="bs-tall"><b>${st.har}</b><span>av ${st.totalt}</span></div>
    </div>
    <div class="bs-bar"><i style="width:${st.prosent}%"></i></div>
    <p class="hint">${
      st.mangler
        ? `${st.mangler} ${st.mangler === 1 ? 'ting mangler' : 'ting mangler'} · vannbehov for ${personer} ${personer === 1 ? 'person' : 'personer'}: ${liter} liter`
        : `✅ Alt på lista er på plass. Vannbehovet deres er ${liter} liter.`
    }</p>
  </section>

  ${
    snart.length
      ? `<section class="card pad bered-varsel ${utgatt.length ? 'er-utgatt' : ''}">
          <h2 class="card-title">${utgatt.length ? '⚠️ Noe er gått ut på dato' : '📅 Noe går ut snart'}</h2>
          <ul class="bs-utlop">
            ${snart
              .slice(0, 6)
              .map(
                (l) =>
                  `<li><span class="pe">${esc(l.emoji)}</span><span class="pt">${esc(l.navn)}</span><span class="dato ${erUtgatt(l) ? 'over' : ''}">${erUtgatt(l) ? 'gikk ut ' : ''}${esc(fmtShort(l.utlop))}</span></li>`,
              )
              .join('')}
          </ul>
          ${snart.length > 6 ? `<p class="hint">… og ${snart.length - 6} til.</p>` : ''}
        </section>`
      : ''
  }

  <div class="list-tabs">
    <button class="chip ${filter ? '' : 'on'}" data-kat="">Alle</button>
    ${KATEGORIER.map((k) => {
      const n = linjer(k.id).filter((l) => !l.har).length;
      return `<button class="chip ${filter === k.id ? 'on' : ''}" data-kat="${k.id}">${k.emoji} ${esc(k.navn)}${n ? ` <span class="chip-count">${n}</span>` : ''}</button>`;
    }).join('')}
  </div>

  ${grupper.map((g) => gruppe(g.kat, g.liste, members)).join('')}
  ${egneUtenKat.length ? gruppe({ emoji: '📦', navn: 'Annet' }, egneUtenKat, members) : ''}

  ${kostnadKort()}

  <div class="row-btns" style="margin-top:14px">
    <button class="btn ghost small" data-ny-vare>＋ Egen vare</button>
    <button class="btn ghost small" data-eksport>⬇️ Skriv ut / HTML</button>
    ${status().mangler ? '<button class="btn ghost small" data-til-handleliste>🛒 Legg manglende på handlelista</button>' : ''}
  </div>

  <div class="done-head" style="margin-top:26px">
    <h2 class="section-title">Notater <span class="count">${notater().length}</span></h2>
    <button class="btn ghost small" data-nytt-notat>＋ Nytt</button>
  </div>
  <p class="hint">Det som må være lesbart når strømmen er borte. Husk at dette bare finnes i appen – skriv det viktigste på papir også.</p>
  ${
    notater().length
      ? `<ul class="bs-notater">${notater()
          .map(
            (n) => `<li data-notat="${esc(n.id)}">
              <b>${esc(n.tittel || 'Uten tittel')}</b>
              ${n.tekst ? `<span>${esc(n.tekst)}</span>` : ''}
            </li>`,
          )
          .join('')}</ul>`
      : `<div class="bs-forslag">
          ${NOTAT_FORSLAG.map((f) => `<button class="chip" data-forslag="${esc(f.tittel)}">＋ ${esc(f.tittel)}</button>`).join('')}
        </div>`
  }`;
}

/** Hva beredskapen har kostet, hva som gjenstår, og summen. */
function kostnadKort() {
  const k = kostnader();
  const forbehold = [
    k.anslag ? `${k.anslag} ${k.anslag === 1 ? 'pris er anslag' : 'priser er anslag'}` : '',
    k.manglerPris ? `${k.manglerPris} mangler pris` : '',
  ].filter(Boolean);

  return `<section class="card pad bs-kostnad">
    <h2 class="card-title">💰 Kostnad</h2>
    <table class="bs-sum">
      <tr><th>Brukt</th><td>${kr(k.brukt)} kr</td></tr>
      <tr class="gjenstar"><th>Gjenstår</th><td>${kr(k.gjenstaaende)} kr</td></tr>
      <tr class="total"><th>Totalt</th><td>${kr(k.total)} kr</td></tr>
    </table>
    ${
      forbehold.length
        ? `<p class="hint">${forbehold.join(' · ')}. Tallene er omtrentlige til dere legger inn deres egne – trykk på en vare for å rette prisen.${
            k.manglerPrisGjenstar ? ` «Gjenstår» er derfor i underkant.` : ''
          }</p>`
        : '<p class="hint">Alle prisene er deres egne.</p>'
    }
  </section>`;
}

function gruppe(kat, liste, members) {
  return `<h2 class="section-title bs-kat">${kat.emoji} ${esc(kat.navn)}</h2>
  <ul class="shop-list bs-liste">
    ${liste.map((l) => rad(l, members)).join('')}
  </ul>`;
}

/**
 * «14 bokser × 50 kr = 700 kr». Enhetsprisen er det som står oppgitt;
 * totalen er utregnet. Er det bare én, sløyfes regnestykket.
 */
function prisLinje(l) {
  if (l.enhetspris == null) return '<span class="bs-pris mangler">pris?</span>';
  const a = l.erAnslag ? 'anslag' : '';
  const enhet = l.enhet ? ` ${esc(l.enhet)}` : '';
  if (l.antall === 1) {
    return `<span class="bs-pris ${a}">${l.erAnslag ? '~' : ''}${kr(l.enhetspris)} kr</span>`;
  }
  return `<span class="bs-pris ${a}">${kr(l.antall)}${enhet} × ${l.erAnslag ? '~' : ''}${kr(l.enhetspris)} kr</span>
    <span class="bs-sum-rad ${a}">= ${kr(l.kostnad)} kr</span>`;
}

function rad(l, members) {
  const n = l.std ? `std:${l.std}` : `id:${l.id}`;
  const notis = anbefaltTekst(l, members);
  const detaljer = [
    prisLinje(l),
    // Mengde som fritekst fra før antall og enhetspris kom – vises så det
    // ikke forsvinner, men skjemaet bruker de nye feltene
    !l.antall && l.mengde ? `<span class="bs-mengde">${esc(l.mengde)}</span>` : '',
    l.hvor ? `<span class="bs-hvor">📍 ${esc(l.hvor)}</span>` : '',
    l.utlop ? `<span class="bs-utl ${erUtgatt(l) ? 'over' : ''}">${erUtgatt(l) ? '⚠️ gikk ut ' : 'til '}${esc(fmtShort(l.utlop))}</span>` : '',
  ]
    .filter(Boolean)
    .join('');

  return `<li class="shop-item bs-item ${l.har ? 'done' : ''} ${erUtgatt(l) ? 'utgatt' : ''}">
    <button class="check ${l.har ? 'on' : ''}" data-hak="${esc(n)}" aria-label="${l.har ? 'Vi har ikke dette likevel' : 'Vi har dette'}"></button>
    <button class="shop-name" data-apne="${esc(n)}">
      <span class="pe">${esc(l.emoji)}</span>
      <span class="pt">${esc(l.navn)}${detaljer ? `<small class="bs-detaljer">${detaljer}</small>` : ''}${
        notis && !l.har ? `<small class="bs-notis">${esc(notis)}</small>` : ''
      }</span>
    </button>
    <button class="icon-btn subtle" data-apne="${esc(n)}" aria-label="Endre">✎</button>
  </li>`;
}

const finnLinje = (nokkel) =>
  linjer().find((l) => (nokkel.startsWith('std:') ? l.std === nokkel.slice(4) : l.id === nokkel.slice(3)));

export function bindBeredskap(root, rerender) {
  root.querySelectorAll('[data-kat]').forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.kat || null;
      rerender();
    };
  });

  root.querySelectorAll('[data-hak]').forEach((b) => {
    b.onclick = () => {
      const l = finnLinje(b.dataset.hak);
      if (l) settHar(l, !l.har);
    };
  });

  root.querySelectorAll('[data-apne]').forEach((b) => {
    b.onclick = () => {
      const l = finnLinje(b.dataset.apne);
      if (l) vareModal(l);
    };
  });

  root.querySelector('[data-ny-vare]').onclick = () =>
    vareModal({ std: null, navn: '', emoji: '📦', kat: filter || 'mat', har: true, standard: false, id: null });

  // Arket skal ha hele lista, ikke bare kategorien som er valgt på skjermen
  root.querySelector('[data-eksport]').onclick = () => {
    const alle = linjer();
    const grupper = KATEGORIER.map((k) => ({ emoji: k.emoji, navn: k.navn, liste: alle.filter((l) => l.kat === k.id) }));
    const annet = alle.filter((l) => !KATEGORIER.some((k) => k.id === l.kat));
    if (annet.length) grupper.push({ emoji: '📦', navn: 'Annet', liste: annet });
    exportBeredskap({
      grupper,
      notater: notater(),
      status: status(),
      vann: vannbehov(),
      utloper: utloper(60),
      kostnad: kostnader(),
    });
  };

  root.querySelector('[data-til-handleliste]')?.addEventListener('click', async () => {
    const n = manglendePaHandleliste('main');
    toast(n ? `🛒 ${n} ${n === 1 ? 'vare' : 'varer'} lagt på handlelista` : 'Alt som mangler står der allerede.', 'ok');
  });

  root.querySelectorAll('[data-notat]').forEach((el) => {
    el.onclick = () => notatModal(notater().find((n) => n.id === el.dataset.notat));
  });
  root.querySelector('[data-nytt-notat]')?.addEventListener('click', () => notatModal({}));
  root.querySelectorAll('[data-forslag]').forEach((b) => {
    b.onclick = () => {
      const f = NOTAT_FORSLAG.find((x) => x.tittel === b.dataset.forslag);
      notatModal({ tittel: f.tittel, tekst: '', hjelp: f.tekst });
    };
  });
}

/** Mengde, plassering og utløpsdato. Egne varer kan også få navn og emoji. */
function vareModal(l) {
  const ny = !l.std && !l.id;
  let emoji = l.emoji || '📦';

  openModal(
    `<form class="form" novalidate>
      <h2 class="modal-title">${ny ? 'Egen beredskapsvare' : esc(l.navn)}</h2>
      ${
        l.standard && l.merk
          ? `<p class="muted" style="margin:-4px 0 12px">${esc(l.merk)}</p>`
          : ''
      }
      ${
        l.standard
          ? ''
          : `<div class="title-row">
              <button type="button" class="emoji-btn big" data-emoji>${esc(emoji)}</button>
              <input name="navn" class="grow" placeholder="Hva er det?" value="${esc(l.navn || '')}" maxlength="80" required>
            </div>
            <label class="field"><span>Kategori</span>
              <select name="kat">
                ${KATEGORIER.map((k) => `<option value="${k.id}" ${l.kat === k.id ? 'selected' : ''}>${k.emoji} ${esc(k.navn)}</option>`).join('')}
              </select></label>`
      }
      <label class="toggle-line"><input type="checkbox" name="har" ${l.har ? 'checked' : ''}> Dette har vi</label>
      <div class="row3">
        <label class="field"><span>Antall</span><input inputmode="numeric" name="antall" value="${esc(String(l.antall ?? 1))}"></label>
        <label class="field"><span>Enhet</span><input name="enhet" placeholder="stk" value="${esc(l.enhet || '')}" maxlength="20"></label>
        <label class="field"><span>Pris per enhet</span><input inputmode="numeric" name="pris" placeholder="${l.estimat != null ? `anslag ${l.estimat}` : 'kr'}" value="${l.pris != null ? esc(String(l.pris)) : ''}"></label>
      </div>
      <p class="bs-regnestykke" data-sum></p>
      <label class="field"><span>Utløper</span><input type="date" name="utlop" value="${esc(l.utlop || '')}"></label>
      <label class="field"><span>Hvor ligger det?</span><input name="hvor" placeholder="f.eks. boden, nederste hylle" value="${esc(l.hvor || '')}" maxlength="60"></label>
      <div class="modal-actions">
        ${l.id ? `<button type="button" class="btn danger ghost" data-slett>${l.standard ? 'Nullstill' : 'Slett'}</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Avbryt</button>
        <button type="submit" class="btn primary">Lagre</button>
      </div>
    </form>`,
    (rot, close) => {
      const form = rot.querySelector('form');
      const f = form.elements;
      // Vis regnestykket mens de skriver, så totalen aldri er en overraskelse
      const sumFelt = rot.querySelector('[data-sum]');
      const visSum = () => {
        const a = Number(String(f.antall.value).replace(',', '.'));
        const p = f.pris.value.trim() === '' ? l.estimat : Number(String(f.pris.value).replace(',', '.'));
        if (!Number.isFinite(a) || !Number.isFinite(p)) {
          sumFelt.textContent = p == null ? 'Legg inn pris per enhet for å få en sum.' : '';
          return;
        }
        const enhet = f.enhet.value.trim() || 'stk';
        const anslag = f.pris.value.trim() === '' ? ' (anslag)' : '';
        sumFelt.innerHTML = `${kr(a)} ${esc(enhet)} × ${kr(p)} kr${anslag} = <b>${kr(a * p)} kr</b>`;
      };
      ['antall', 'enhet', 'pris'].forEach((n) => f[n].addEventListener('input', visSum));
      visSum();

      const knapp = rot.querySelector('[data-emoji]');
      knapp?.addEventListener('click', () =>
        pickEmoji(['📦', '💧', '🥫', '🔦', '🔋', '🕯️', '💊', '🩹', '🧼', '🧻', '📻', '💵', '🔥', '🧥', '🐾'], emoji, (e) => {
          emoji = e;
          knapp.textContent = e;
        }),
      );

      form.onsubmit = (e) => {
        e.preventDefault();
        const navn = l.standard ? l.navn : f.navn.value.trim();
        if (!navn) return toast('Skriv hva det er.', 'error');
        close();
        lagreVare(l, {
          navn,
          emoji: l.standard ? l.emoji : knapp.textContent.trim() || emoji,
          kat: l.standard ? l.kat : f.kat.value,
          antall: f.antall.value.trim().replace(',', '.'),
          enhet: f.enhet.value.trim(),
          hvor: f.hvor.value.trim(),
          pris: f.pris.value.trim().replace(',', '.'),
          utlop: f.utlop.value,
          har: f.har.checked,
        });
      };

      rot.querySelector('[data-slett]')?.addEventListener('click', async () => {
        const tekst = l.standard ? `Nullstille «${l.navn}»?` : `Slette «${l.navn}»?`;
        if (await confirmDialog(tekst, l.standard ? 'Nullstill' : 'Slett')) {
          close();
          fjernVare(l);
        }
      });
    },
  );
}

function notatModal(n = {}) {
  const endrer = !!n.id;
  openModal(
    `<form class="form" novalidate>
      <h2 class="modal-title">${endrer ? 'Endre notat' : 'Nytt beredskapsnotat'}</h2>
      <label class="field"><span>Tittel</span><input name="tittel" value="${esc(n.tittel || '')}" placeholder="f.eks. Møteplass" maxlength="60" required></label>
      <label class="field"><span>Innhold</span><textarea name="tekst" rows="6" maxlength="2000" placeholder="${esc(n.hjelp || '')}">${esc(n.tekst || '')}</textarea></label>
      <div class="modal-actions">
        ${endrer ? '<button type="button" class="btn danger ghost" data-slett>Slett</button>' : ''}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Avbryt</button>
        <button type="submit" class="btn primary">Lagre</button>
      </div>
    </form>`,
    (rot, close) => {
      const form = rot.querySelector('form');
      const f = form.elements;
      form.onsubmit = async (e) => {
        e.preventDefault();
        const tittel = f.tittel.value.trim();
        if (!tittel) return toast('Gi notatet en tittel.', 'error');
        close();
        await lagreNotat({ id: n.id, tittel, tekst: f.tekst.value.trim(), endretAt: today() });
      };
      rot.querySelector('[data-slett]')?.addEventListener('click', async () => {
        if (await confirmDialog(`Slette «${n.tittel}»?`)) {
          close();
          await slettNotat(n.id);
        }
      });
    },
  );
}
