// Måned for måned: hva Norgespris ville spart, med ekte priser.
//
// Forbruket legger du inn selv – det står på strømregninga. Prisene hentes
// fra hvakosterstrommen.no, én dag om gangen, og mellomlagres på samme form
// og med samme nøkler som strømwidgeten bruker. Har widgeten alt hentet en
// dag, brukes den; en dag som har vært endrer seg aldri, så den hentes bare
// én gang.
//
// En måned hentes først når du faktisk legger inn et forbrukstall for den.
// Ellers ville ett blikk på historikken utløst flere hundre forespørsler.

import { saveHousehold } from './store.js';
import { sammenlign, harMva } from './norgespris.js';

const pad = (n) => String(n).padStart(2, '0');

export const manedNokkel = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export function manedNavn(nokkel) {
  const [y, m] = nokkel.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('nb-NO', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** De siste `antall` månedene, nyeste først. */
export function manederBakover(antall = 12, fra = new Date()) {
  const ut = [];
  const d = new Date(fra.getFullYear(), fra.getMonth(), 1);
  for (let i = 0; i < antall; i++) {
    ut.push(manedNokkel(d));
    d.setMonth(d.getMonth() - 1);
  }
  return ut;
}

/** Datoene i måneden, men aldri fram i tid. */
export function dageneI(nokkel, iDag = new Date()) {
  const [y, m] = nokkel.split('-').map(Number);
  const sisteIMnd = new Date(y, m, 0).getDate();
  const siste =
    y === iDag.getFullYear() && m === iDag.getMonth() + 1 ? Math.min(sisteIMnd, iDag.getDate()) : sisteIMnd;
  if (y > iDag.getFullYear() || (y === iDag.getFullYear() && m > iDag.getMonth() + 1)) return [];
  return Array.from({ length: siste }, (_, i) => `${y}-${pad(m)}-${pad(i + 1)}`);
}

// ───────────────────────── priser ─────────────────────────

// Samme nøkkel og form som strømwidgeten, så de deler mellomlager
const nokkelFor = (dato, area) => `fd.p.${dato}_${area}`;

function fraLager(dato, area) {
  try {
    const c = JSON.parse(localStorage.getItem(nokkelFor(dato, area)) || 'null');
    return c?.v ?? undefined;
  } catch {
    return undefined;
  }
}
function tilLager(dato, area, v) {
  try {
    localStorage.setItem(nokkelFor(dato, area), JSON.stringify({ t: Date.now(), v }));
  } catch {
    /* fullt lager – da henter vi på nytt neste gang */
  }
}

async function hentDag(dato, area) {
  const hit = fraLager(dato, area);
  if (hit) return hit;
  const [y, m, d] = dato.split('-');
  const res = await fetch(`https://www.hvakosterstrommen.no/api/v1/prices/${y}/${m}-${d}_${area}.json`);
  if (res.status === 404) return null; // dagen finnes ikke (ennå)
  if (!res.ok) throw new Error('strøm ' + res.status);
  const rå = await res.json();
  const vat = area === 'NO4' ? 1 : 1.25; // API-et svarer uten mva
  const v = {
    area,
    date: dato,
    vatIncluded: vat !== 1,
    prices: (Array.isArray(rå) ? rå : []).map((p) => ({
      start: p.time_start,
      end: p.time_end,
      ore: Math.round(p.NOK_per_kWh * vat * 1000) / 10,
    })),
  };
  if (v.prices.length) tilLager(dato, area, v);
  return v;
}

/**
 * Alle timeprisene i måneden, i øre/kWh **uten mva** – som er der både
 * Norgespris og strømstøtten er fastsatt.
 *
 * Dagene hentes noen av gangen, så vi ikke åpner tretti forbindelser
 * samtidig. En dag som feiler hopper vi over i stedet for å miste måneden.
 */
export async function manedsPriser(nokkel, area, iDag = new Date()) {
  const dager = dageneI(nokkel, iDag);
  const priser = [];
  let hoppet = 0;
  for (let i = 0; i < dager.length; i += 5) {
    const bolk = await Promise.all(
      dager.slice(i, i + 5).map((d) => hentDag(d, area).catch(() => null)),
    );
    for (const dag of bolk) {
      if (!dag?.prices?.length) {
        hoppet++;
        continue;
      }
      const vat = dag.vatIncluded ? 1.25 : 1;
      for (const p of dag.prices) if (Number.isFinite(p.ore)) priser.push(p.ore / vat);
    }
  }
  return { priser, dager: dager.length - hoppet, hoppet };
}

// ───────────────────────── lagring ─────────────────────────

export const historikk = (hh) => hh?.strom?.maneder || {};

export const forMaaned = (hh, nokkel) => historikk(hh)[nokkel] || null;

/** Lagrer forbruket og det utregnede resultatet, så det slipper å hentes igjen. */
export function lagreMaaned(hh, nokkel, data) {
  const maneder = { ...historikk(hh), [nokkel]: data };
  return saveHousehold({ ...hh, strom: { ...(hh.strom || {}), maneder } });
}

export function slettMaaned(hh, nokkel) {
  const maneder = { ...historikk(hh) };
  delete maneder[nokkel];
  return saveHousehold({ ...hh, strom: { ...(hh.strom || {}), maneder } });
}

/**
 * Henter månedens priser og regner ut hva Norgespris ville betydd.
 * Resultatet lagres, så en måned som har vært bare hentes én gang.
 */
export async function regnUtMaaned(hh, nokkel, kwh, iDag = new Date()) {
  const area = hh.priceArea;
  if (!area) throw new Error('Velg strømprisområde under Innstillinger først.');

  const { priser, dager, hoppet } = await manedsPriser(nokkel, area, iDag);
  if (!priser.length) throw new Error('Fant ingen priser for denne måneden.');

  const r = sammenlign({
    priser,
    kwhPerMnd: kwh,
    mva: harMva(area),
    paslagOre: Number(hh.stromPaslag) || 0,
  });

  const paagaar = nokkel === manedNokkel(iDag);
  const data = {
    kwh,
    spart: Math.round(r.sparKrPerMnd),
    snittOre: Math.round(r.spotSnittOre),
    effektivOre: Math.round(r.spotEffektivOre),
    norgesprisOre: Math.round(r.norgesprisOre),
    dager,
    hoppet,
    paagaar,
    beregnet: new Date().toISOString().slice(0, 10),
  };
  await lagreMaaned(hh, nokkel, data);
  return data;
}

/** Summen for et kalenderår – bare måneder som er regnet ut. */
export function aarsSum(hh, aar = new Date().getFullYear()) {
  const h = historikk(hh);
  const rader = Object.entries(h).filter(([k, v]) => k.startsWith(String(aar)) && Number.isFinite(v?.spart));
  return {
    spart: rader.reduce((s, [, v]) => s + v.spart, 0),
    kwh: rader.reduce((s, [, v]) => s + (v.kwh || 0), 0),
    maneder: rader.length,
  };
}
