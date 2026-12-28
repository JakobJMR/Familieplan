// Flere handlelister + læring av handlevaner.
// Hver liste har en «type» (Norge, Sverige, annet). Appen husker hva som kjøpes på
// hver type liste, så nye lister av samme type får gode forslag med en gang.

import { state, upsert, mergeDoc } from './store.js';
import { guessEmoji } from './emoji.js';

export const KINDS = {
  norge: { flag: '🇳🇴', label: 'Dagligvare i Norge' },
  sverige: { flag: '🇸🇪', label: 'Handel i Sverige' },
  annet: { flag: '🛍️', label: 'Annen butikk' },
};

// Utgangspunkt før appen har lært noe
const PRESETS = {
  norge: ['Melk', 'Brød', 'Egg', 'Smør', 'Ost', 'Pålegg', 'Bananer', 'Epler', 'Agurk', 'Tomater', 'Yoghurt', 'Kaffe', 'Dopapir', 'Kjøttdeig', 'Pasta'],
  sverige: ['Kjøttdeig', 'Kyllingfilet', 'Bacon', 'Pølser', 'Ost', 'Smør', 'Kaffe', 'Brus', 'Godteri', 'Sjokolade', 'Chips', 'Juice', 'Vaskemiddel', 'Tørkerull', 'Dopapir'],
  annet: [],
};

export const DEFAULT_LIST = { id: 'main', name: 'Handleliste', emoji: '🛒', kind: 'norge', toPantry: true, reusable: false, order: 0, type: 'mat' };

/** Hvor lista hører hjemme: matlistene i «Mat», resten under «Mer → Lister». */
export const listType = (l) => l?.type || 'mat';

/**
 * Uten argument: alle listene, slik assistenten og resolveList trenger dem.
 * Med 'mat' eller 'annet': bare de som hører til den modulen. Lister uten
 * type regnes som matlister, så ingenting flytter seg av seg selv.
 */
export function allLists(type = null) {
  const lists = [...state.lists];
  if (!lists.some((l) => l.id === 'main')) lists.unshift(DEFAULT_LIST);
  const sortert = lists.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  return type ? sortert.filter((l) => listType(l) === type) : sortert;
}
export const listById = (id) => allLists().find((l) => l.id === id) || DEFAULT_LIST;
export const itemsIn = (listId) => state.shopping.filter((x) => (x.listId || 'main') === listId);
export const openCount = (listId) => itemsIn(listId).filter((x) => !x.done).length;

/** Finner liste ut fra navn/type («svensk», «Sverige», «norsk») */
export function resolveList(name) {
  if (!name) return null;
  const n = String(name).toLowerCase();
  const lists = allLists();
  return (
    lists.find((l) => l.name.toLowerCase() === n) ||
    lists.find((l) => l.name.toLowerCase().includes(n) || n.includes(l.name.toLowerCase())) ||
    (/svensk|sverige|swe/.test(n) && lists.find((l) => l.kind === 'sverige')) ||
    (/norsk|norge/.test(n) && lists.find((l) => l.kind === 'norge')) ||
    null
  );
}

const statKey = (name) => name.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 60);

function learn(kind, name, emoji) {
  const key = statKey(name);
  if (!key) return;
  const prev = state.stats?.[kind]?.[key];
  const entry = { name, emoji, n: (prev?.n || 0) + 1, last: new Date().toISOString().slice(0, 10) };
  state.stats = { ...state.stats, [kind]: { ...(state.stats?.[kind] || {}), [key]: entry } };
  mergeDoc('stats/shopping', { [kind]: { [key]: entry } });
}

/** Legger en vare på en liste (eller henter den fram igjen hvis den er avhaket). */
export function addItem(listId, rawName, emoji) {
  const name = String(rawName || '').trim();
  if (!name) return;
  const nice = name.charAt(0).toUpperCase() + name.slice(1);
  const list = listById(listId);
  const existing = itemsIn(list.id).find((x) => x.name.toLowerCase() === nice.toLowerCase());
  if (existing) {
    if (existing.done) upsert('shopping', { ...existing, done: false });
    return existing;
  }
  const e = emoji || guessEmoji(nice);
  learn(list.kind || 'annet', nice, e);
  return upsert('shopping', { name: nice, emoji: e, done: false, listId: list.id });
}

/**
 * Nullstiller avhakingen på en gjenbrukbar liste. Varene blir stående, slik at
 * den samme lista kan brukes om igjen uke etter uke.
 * Returnerer antallet som ble hentet fram igjen.
 */
export function resetList(listId) {
  const done = itemsIn(listById(listId).id).filter((x) => x.done);
  done.forEach((x) => upsert('shopping', { ...x, done: false }));
  return done.length;
}

/** Forslag for en liste: det familien pleier å kjøpe på denne typen liste, ellers standardforslag. */
export function suggestions(listId, max = 14) {
  const list = listById(listId);
  const kind = list.kind || 'annet';
  const have = new Set(itemsIn(list.id).filter((x) => !x.done).map((x) => x.name.toLowerCase()));
  const learned = Object.values(state.stats?.[kind] || {})
    .sort((a, b) => b.n - a.n || (b.last || '').localeCompare(a.last || ''))
    .map((s) => ({ name: s.name, emoji: s.emoji, learned: true }));
  const presets = (PRESETS[kind] || []).map((name) => ({ name, emoji: guessEmoji(name) }));
  const out = [];
  const seen = new Set();
  for (const s of [...learned, ...presets]) {
    const k = s.name.toLowerCase();
    if (seen.has(k) || have.has(k)) continue;
    seen.add(k);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

// ───────────────────────── kode på liste ─────────────────────────
//
// En valgfri firesifret kode som skjuler innholdet i en liste for andre som
// bruker appen – typisk en ønskeliste du ikke vil at resten av familien skal
// bla i. Som familie-PIN-en lagres bare en saltet hash, aldri koden.
//
// Dette er en skjuling, ikke en sikkerhetslås: alle som har tilgang til
// familiens database kan fortsatt se innholdet der. Den holder nysgjerrige
// øyne ute av appen, ikke noen som leter.

async function sha256(tekst) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tekst));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const harKode = (l) => !!l?.kodeHash;

/** Lager salt og hash for en ny kode. Tom kode fjerner låsen. */
export async function lagKode(kode) {
  if (!kode) return { kodeHash: null, kodeSalt: null };
  const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
  return { kodeSalt: salt, kodeHash: await sha256(`${salt}:${kode}`) };
}

export async function sjekkKode(l, kode) {
  if (!harKode(l)) return true;
  return (await sha256(`${l.kodeSalt}:${kode}`)) === l.kodeHash;
}

// Opplåsingen varer så lenge fanen er åpen, og forsvinner når appen lukkes
const APNE = 'fd.listerApnet';
const apnede = () => {
  try {
    return JSON.parse(sessionStorage.getItem(APNE) || '[]');
  } catch {
    return [];
  }
};
export const erApen = (l) => !harKode(l) || apnede().includes(l.id);
export function apne(listId) {
  try {
    const a = apnede();
    if (!a.includes(listId)) sessionStorage.setItem(APNE, JSON.stringify([...a, listId]));
  } catch {
    /* privat vindu – da må koden tastes hver gang */
  }
}
export function lukk(listId) {
  try {
    sessionStorage.setItem(APNE, JSON.stringify(apnede().filter((x) => x !== listId)));
  } catch {
    /* ignorer */
  }
}
