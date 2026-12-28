// «Lister»: beredskap og alle lister som ikke handler om mat.
//
// Matlistene ligger under Mat-fanen med forslag, «Hjemme»-lager og alt det
// andre som bare gir mening for dagligvarer. Her er det enklere med vilje:
// et navn, varer, avhaking og eksport. Pakkelister, utstyr, ting å gjøre på
// hytta – lister som skal være lette å lage og lette å lese.

import { esc, openModal, confirmDialog, toast, uid } from '../util.js';
import { state, upsert, remove } from '../store.js';
import { emptyState, pickEmoji, laastListe, bindLaastListe } from '../components.js';
import { allLists, listById, itemsIn, openCount, resetList,
         harKode, lagKode, sjekkKode, erApen, apne } from '../shoplists.js';
import { delListe } from '../export.js';
import { renderBeredskap, bindBeredskap } from './beredskap.js';
import { status as beredskapStatus } from '../beredskap.js';

const BEREDSKAP = '__beredskap';

let valgt = BEREDSKAP;
try {
  valgt = sessionStorage.getItem('fd.liste') || BEREDSKAP;
} catch {
  /* ignorer */
}
const settValgt = (id) => {
  valgt = id;
  try {
    sessionStorage.setItem('fd.liste', id);
  } catch {
    /* ignorer */
  }
};

const egneLister = () => allLists('annet');

// ───────────────────────── skjerm ─────────────────────────

function faner() {
  const mangler = beredskapStatus().mangler;
  return `<div class="list-tabs">
    <button class="chip ${valgt === BEREDSKAP ? 'on' : ''}" data-liste="${BEREDSKAP}">🧯 Beredskap${
      mangler ? ` <span class="chip-count">${mangler}</span>` : ''
    }</button>
    ${egneLister()
      .map(
        (l) =>
          `<button class="chip ${l.id === valgt ? 'on' : ''}" data-liste="${esc(l.id)}">${esc(l.emoji || '📋')} ${esc(l.name)}${
            harKode(l) && !erApen(l) ? ' 🔒' : openCount(l.id) ? ` <span class="chip-count">${openCount(l.id)}</span>` : ''
          }</button>`,
      )
      .join('')}
    <button class="chip ghost-chip" data-ny-liste>＋ Ny liste</button>
  </div>`;
}

export function renderLister() {
  const hode = `<header class="view-head"><h1>📋 Lister</h1></header>${faner()}`;

  if (valgt === BEREDSKAP) return hode + renderBeredskap();

  const lister = egneLister();
  if (!lister.some((l) => l.id === valgt)) {
    // Lista er slettet eller flyttet til Mat
    valgt = lister[0]?.id || BEREDSKAP;
    return hode + (valgt === BEREDSKAP ? renderBeredskap() : listeSkjerm(listById(valgt)));
  }
  const l = listById(valgt);
  if (harKode(l) && !erApen(l)) return hode + laastListe(l);
  return hode + listeSkjerm(l);
}

function listeSkjerm(list) {
  const varer = itemsIn(list.id);
  const apne = varer.filter((x) => !x.done).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  const gjort = varer.filter((x) => x.done);

  return `
  <form class="quick-add" data-add>
    <input id="liste-input" name="name" placeholder="Legg til på «${esc(list.name)}» …" maxlength="80" autocomplete="off" enterkeyhint="enter">
    <button class="btn primary" type="submit" aria-label="Legg til">＋</button>
  </form>
  ${
    apne.length
      ? `<ul class="shop-list">${apne.map(rad).join('')}</ul>`
      : gjort.length
        ? emptyState('✅', 'Alt er haket av!', list.reusable ? 'Trykk «Nullstill» når lista skal brukes på nytt.' : '')
        : emptyState(list.emoji || '📋', `«${list.name}» er tom`, 'Skriv inn det første punktet.')
  }
  ${
    gjort.length
      ? `<div class="done-head">
          <h2 class="section-title">Ferdig <span class="count">${gjort.length}</span></h2>
          <button class="btn ghost small" data-tom>${list.reusable ? '↺ Nullstill lista' : '🧹 Fjern avhakede'}</button>
        </div>
        <ul class="shop-list done">${gjort.map(rad).join('')}</ul>`
      : ''
  }
  ${
    list.reusable && !gjort.length && apne.length
      ? '<p class="hint">↺ Gjenbrukbar liste: punktene blir stående når du nullstiller, så lista er klar til neste gang.</p>'
      : ''
  }
  <div class="row-btns" style="margin-top:14px">
    <button class="btn ghost small" data-innstillinger>⚙️ Innstillinger for «${esc(list.name)}»</button>
    ${varer.length ? '<button class="btn ghost small" data-eksport>⬇️ Eksporter som HTML</button>' : ''}
  </div>`;
}

function rad(x) {
  return `<li class="shop-item ${x.done ? 'done' : ''}">
    <button class="check ${x.done ? 'on' : ''}" data-hak="${esc(x.id)}" aria-label="${x.done ? 'Angre' : 'Hak av'}"></button>
    <button class="shop-name" data-hak="${esc(x.id)}"><span class="pe">${esc(x.emoji || '')}</span><span class="pt">${esc(x.name)}</span></button>
    <button class="icon-btn subtle" data-endre="${esc(x.id)}" aria-label="Endre">✎</button>
  </li>`;
}

// ───────────────────────── oppførsel ─────────────────────────

export function bindLister(root, rerender) {
  root.querySelectorAll('[data-liste]').forEach((b) => {
    b.onclick = () => {
      settValgt(b.dataset.liste);
      rerender();
    };
  });
  root.querySelector('[data-ny-liste]').onclick = () => listeModal({}, rerender);

  if (valgt === BEREDSKAP) return bindBeredskap(root, rerender);

  const list = listById(valgt);
  if (harKode(list) && !erApen(list)) {
    return bindLaastListe(root, list, sjekkKode, () => {
      apne(list.id);
      rerender();
    });
  }

  root.querySelector('[data-add]').onsubmit = (e) => {
    e.preventDefault();
    const felt = e.target.elements.name;
    const navn = felt.value.trim();
    if (!navn) return;
    upsert('shopping', { listId: list.id, name: navn, emoji: '', done: false, createdAt: new Date().toISOString() });
    felt.value = '';
    felt.focus();
  };

  root.querySelectorAll('[data-hak]').forEach((b) => {
    b.onclick = () => {
      const x = state.shopping.find((v) => v.id === b.dataset.hak);
      if (x) upsert('shopping', { ...x, done: !x.done });
    };
  });

  root.querySelectorAll('[data-endre]').forEach((b) => {
    b.onclick = () => vareModal(state.shopping.find((v) => v.id === b.dataset.endre));
  });

  root.querySelector('[data-tom]')?.addEventListener('click', async () => {
    if (list.reusable) {
      const n = resetList(list.id);
      return toast(`↺ ${n} ${n === 1 ? 'punkt' : 'punkter'} nullstilt`, 'ok');
    }
    const gjort = itemsIn(list.id).filter((x) => x.done);
    if (await confirmDialog(`Fjerne ${gjort.length} avhakede punkter fra «${list.name}»?`, 'Fjern')) {
      gjort.forEach((x) => remove('shopping', x.id));
    }
  });

  root.querySelector('[data-innstillinger]')?.addEventListener('click', () => listeModal(list, rerender));
  root.querySelector('[data-eksport]')?.addEventListener('click', () => delListe(list, itemsIn(list.id)));
}

function vareModal(x) {
  if (!x) return;
  let emoji = x.emoji || '';
  openModal(
    `<form class="form" novalidate>
      <h2 class="modal-title">Endre punkt</h2>
      <div class="title-row">
        <button type="button" class="emoji-btn big" data-emoji>${esc(emoji || '📋')}</button>
        <input name="name" class="grow" value="${esc(x.name)}" maxlength="80" required>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn danger ghost" data-slett>Slett</button>
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Avbryt</button>
        <button type="submit" class="btn primary">Lagre</button>
      </div>
    </form>`,
    (rot, close) => {
      const form = rot.querySelector('form');
      const eb = rot.querySelector('[data-emoji]');
      eb.onclick = () =>
        pickEmoji(['📋', '🎒', '🧳', '🏕️', '🔨', '🧰', '🚗', '⛷️', '🎣', '🧹', '🎁', '📦'], emoji, (e) => ((emoji = e), (eb.textContent = e)));
      form.onsubmit = (e) => {
        e.preventDefault();
        const navn = form.elements.name.value.trim();
        if (!navn) return toast('Skriv inn et navn.', 'error');
        close();
        upsert('shopping', { ...x, name: navn, emoji: eb.textContent.trim() === '📋' && !emoji ? '' : eb.textContent.trim() });
      };
      rot.querySelector('[data-slett]').onclick = () => {
        close();
        remove('shopping', x.id);
      };
    },
  );
}

/** Ny liste, eller innstillinger for en som finnes. */
function listeModal(l, rerender) {
  const endrer = !!l.id;
  let emoji = l.emoji || '📋';

  openModal(
    `<form class="form" novalidate>
      <h2 class="modal-title">${endrer ? 'Innstillinger for lista' : 'Ny liste'}</h2>
      <div class="title-row">
        <button type="button" class="emoji-btn big" data-emoji>${esc(emoji)}</button>
        <input name="name" class="grow" placeholder="F.eks. Hyttetur, Pakkeliste, Verktøy" value="${esc(l.name || '')}" maxlength="30" required>
      </div>
      <label class="toggle-line"><input type="checkbox" name="reusable" ${l.reusable ?? true ? 'checked' : ''}> ↺ Gjenbrukbar – punktene blir stående, bare avhakingen nullstilles</label>
      <label class="toggle-line"><input type="checkbox" name="minnOm" ${l.minnOm ? 'checked' : ''}> 🔔 Minn meg på det som ikke er haket av</label>
      <p class="hint">Tas med i kveldsvarselet hver kveld, til alt er haket av eller lista slettes.</p>
      <label class="field"><span>Kode (valgfritt)</span>
        <input type="password" inputmode="numeric" name="kode" maxlength="4" autocomplete="off"
               placeholder="${harKode(l) ? 'satt – skriv ny for å endre' : 'fire siffer'}"></label>
      <p class="hint">${
        harKode(l)
          ? 'Lista er skjult bak en kode. Skriv <b>0</b> for å fjerne den.'
          : 'Fire siffer skjuler innholdet for andre som bruker appen. Fin til ønskelister.'
      }</p>
      <p class="hint">Passer for lister dere bruker om igjen: pakkeliste til hytta, utstyr til skituren, vårrydding.</p>
      ${
        endrer
          ? `<label class="field"><span>Hvor hører lista hjemme?</span>
              <select name="type">
                <option value="annet" selected>📋 Lister – her</option>
                <option value="mat">🍽️ Mat – sammen med handlelistene</option>
              </select></label>`
          : ''
      }
      <div class="modal-actions">
        ${endrer ? '<button type="button" class="btn danger ghost" data-slett>Slett lista</button>' : ''}
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-close>Avbryt</button>
        <button type="submit" class="btn primary">Lagre</button>
      </div>
    </form>`,
    (rot, close) => {
      const form = rot.querySelector('form');
      const f = form.elements;
      const eb = rot.querySelector('[data-emoji]');
      eb.onclick = () =>
        pickEmoji(['📋', '🎒', '🧳', '🏕️', '🔨', '🧰', '🚗', '⛷️', '🎣', '🧹', '🎁', '📦', '🐶', '🌱'], emoji, (e) => ((emoji = e), (eb.textContent = e)));

      form.onsubmit = async (e) => {
        e.preventDefault();
        const navn = f.name.value.trim();
        if (!navn) return toast('Gi lista et navn.', 'error');
        const type = endrer ? f.type.value : 'annet';

        // Tomt felt lar koden stå. «0» fjerner den.
        const tastet = f.kode.value.trim();
        let kodeFelt = {};
        if (tastet === '0') kodeFelt = await lagKode(null);
        else if (tastet) {
          if (!/^\d{4}$/.test(tastet)) return toast('Koden må være fire siffer.', 'error');
          kodeFelt = await lagKode(tastet);
        }

        const lagret = upsert('lists', {
          ...l,
          ...kodeFelt,
          id: l.id || uid(),
          name: navn,
          emoji,
          type,
          minnOm: f.minnOm.checked,
          reusable: f.reusable.checked,
          toPantry: false,
          order: l.order ?? allLists().length,
          createdAt: l.createdAt || new Date().toISOString(),
        });
        close();
        if (tastet && tastet !== '0') {
          apne(lagret.id);
          toast('🔒 Lista er skjult bak koden. Den skjuler for andre i appen, men beskytter ikke dataene.', 'ok');
        }
        if (type === 'mat') {
          settValgt(BEREDSKAP);
          toast(`🍽️ «${navn}» ligger nå under Mat.`, 'ok');
        } else {
          settValgt(lagret.id);
        }
        rerender();
      };

      rot.querySelector('[data-slett]')?.addEventListener('click', async () => {
        const n = itemsIn(l.id).length;
        if (await confirmDialog(`Slette «${l.name}»${n ? ` med ${n} ${n === 1 ? 'punkt' : 'punkter'}` : ''}?`, 'Slett')) {
          close();
          itemsIn(l.id).forEach((x) => remove('shopping', x.id));
          remove('lists', l.id);
          settValgt(BEREDSKAP);
          rerender();
        }
      });
    },
  );
}
