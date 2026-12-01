// Beredskap: hva husstanden bør ha, hva dere faktisk har, og notatene som
// må være lesbare når strømmen er borte.
//
// Standardlista følger DSBs råd: en husstand bør klare seg selv i én uke,
// og regne minst tre liter vann per person i døgnet.
//
// Lagring: varene ligger i samlingen `shopping` med listId 'beredskap'.
// Det er med vilje – da trengs verken ny Firestore-samling eller ny regel,
// og lista dukker ikke opp blant handlelistene, fordi allLists() bare leser
// state.lists. Notatene ligger på husstandsdokumentet.

import { state, upsert, remove, saveHousehold } from './store.js';
import { today, addDays, uid } from './util.js';

export const LISTE_ID = 'beredskap';

/** DSB: én uke, minst tre liter vann per person i døgnet. */
export const DAGER = 7;
export const LITER_PER_PERSON_PER_DOGN = 3;

export const KATEGORIER = [
  { id: 'vann', navn: 'Vann', emoji: '💧' },
  { id: 'mat', navn: 'Mat', emoji: '🥫' },
  { id: 'varme', navn: 'Varme og lys', emoji: '🔦' },
  { id: 'helse', navn: 'Legemidler og førstehjelp', emoji: '💊' },
  { id: 'hygiene', navn: 'Hygiene', emoji: '🧼' },
  { id: 'info', navn: 'Informasjon', emoji: '📻' },
  { id: 'betaling', navn: 'Betaling', emoji: '💳' },
];

export const katById = (id) => KATEGORIER.find((k) => k.id === id) || KATEGORIER[KATEGORIER.length - 1];

/**
 * Standardlista. `std` er den stabile nøkkelen – navnet kan endres uten at
 * koblingen til det som er lagret ryker.
 *
 * Ingenting av dette skrives til databasen før du tar på det. Lista vises
 * som forslag, og først når du haker av eller fyller ut noe, lagres raden.
 */
export const STANDARD = [
  { std: 'vann-drikke', navn: 'Drikkevann på kanner eller flasker', emoji: '💧', kat: 'vann', regnes: 'vann' },
  { std: 'vann-ekstra', navn: 'Ekstra vann til matlaging og vask', emoji: '🚿', kat: 'vann' },

  { std: 'mat-hermetikk', navn: 'Hermetikk – middager, fisk, bønner', emoji: '🥫', kat: 'mat' },
  { std: 'mat-knekkebrod', navn: 'Knekkebrød og kjeks', emoji: '🍘', kat: 'mat' },
  { std: 'mat-torrvarer', navn: 'Havregryn, ris, pasta', emoji: '🌾', kat: 'mat' },
  { std: 'mat-palegg', navn: 'Pålegg med lang holdbarhet', emoji: '🥜', kat: 'mat' },
  { std: 'mat-energi', navn: 'Tørket frukt, nøtter, sjokolade', emoji: '🍫', kat: 'mat' },
  { std: 'mat-diett', navn: 'Mat til spesialdiett i husstanden', emoji: '🥗', kat: 'mat' },
  { std: 'mat-dyr', navn: 'Mat og vann til dyra', emoji: '🐾', kat: 'mat' },

  { std: 'varme-brensel', navn: 'Ved, gass eller parafin til oppvarming', emoji: '🪵', kat: 'varme', merk: 'Gass- og parafinovner må være godkjent for innendørs bruk.' },
  { std: 'varme-klar', navn: 'Varme klær, pledd og soveposer', emoji: '🧥', kat: 'varme' },
  { std: 'varme-lys', navn: 'Stearinlys og fyrstikker', emoji: '🕯️', kat: 'varme' },
  { std: 'varme-lykt', navn: 'Lommelykt eller hodelykt', emoji: '🔦', kat: 'varme' },
  { std: 'varme-batteri', navn: 'Ekstra batterier', emoji: '🔋', kat: 'varme' },
  { std: 'varme-kokeapparat', navn: 'Stormkjøkken eller gassbrenner', emoji: '🔥', kat: 'varme', merk: 'Bruk det utendørs eller godt ventilert.' },

  { std: 'helse-forstehjelp', navn: 'Førstehjelpsutstyr', emoji: '🩹', kat: 'helse' },
  { std: 'helse-faste', navn: 'Faste medisiner for minst en uke', emoji: '💊', kat: 'helse' },
  { std: 'helse-reseptfritt', navn: 'Febernedsettende og smertestillende', emoji: '🌡️', kat: 'helse' },
  { std: 'helse-jod', navn: 'Jodtabletter', emoji: '🧪', kat: 'helse', merk: 'Anbefalt for barn og unge under 18, gravide, ammende og voksne under 40. Tas kun når myndighetene sier fra.' },

  { std: 'hyg-vatservietter', navn: 'Våtservietter', emoji: '🧻', kat: 'hygiene' },
  { std: 'hyg-handsprit', navn: 'Håndsprit', emoji: '🧴', kat: 'hygiene' },
  { std: 'hyg-toalettpapir', navn: 'Toalettpapir', emoji: '🧻', kat: 'hygiene' },
  { std: 'hyg-bleier', navn: 'Bleier, bind og tamponger', emoji: '🧷', kat: 'hygiene' },
  { std: 'hyg-sekker', navn: 'Søppelsekker', emoji: '🗑️', kat: 'hygiene', merk: 'Tenk gjennom hva dere gjør hvis toalettet ikke kan brukes.' },

  { std: 'info-radio', navn: 'DAB-radio på batteri, sveiv eller sol', emoji: '📻', kat: 'info' },
  { std: 'info-powerbank', navn: 'Ladet powerbank', emoji: '🔌', kat: 'info' },
  { std: 'info-numre', navn: 'Viktige telefonnumre på papir', emoji: '📄', kat: 'info', merk: 'Nød, legevakt, veterinær, familie og naboer.' },

  { std: 'bet-kontanter', navn: 'Kontanter i små sedler', emoji: '💵', kat: 'betaling' },
  { std: 'bet-kort', navn: 'Flere betalingskort', emoji: '💳', kat: 'betaling' },
];

/** Notatforslag en husstand som regel trenger, men sjelden har skrevet ned. */
export const NOTAT_FORSLAG = [
  { tittel: 'Møteplass', tekst: 'Hvor møtes vi hvis vi ikke får tak i hverandre?' },
  { tittel: 'Stoppekran og sikringsskap', tekst: 'Hvor er hovedstoppekrana, sikringsskapet og hovedbryteren?' },
  { tittel: 'Viktige telefonnumre', tekst: 'Legevakt, fastlege, veterinær, naboer, nærmeste familie.' },
  { tittel: 'Hvis vi må dra hjemmefra', tekst: 'Hvem henter hvem, hva tar vi med, hvor drar vi?' },
];

// ───────────────────────── varer ─────────────────────────

/** Det som faktisk er lagret. */
export const lagrede = () => state.shopping.filter((x) => x.listId === LISTE_ID);

const lagretFor = (std) => lagrede().find((x) => x.std === std);

/**
 * Standardlista og egne varer slått sammen til det skjermen viser.
 * En standardvare uten lagret rad er med som forslag, uten at noe er skrevet.
 */
export function linjer(kat = null) {
  const standard = STANDARD.map((s) => {
    const d = lagretFor(s.std);
    return { ...s, ...(d || {}), navn: d?.name || s.navn, id: d?.id || null, har: !!d?.done, standard: true };
  });
  const egne = lagrede()
    .filter((x) => !x.std)
    .map((x) => ({
      std: null,
      navn: x.name,
      emoji: x.emoji || '📦',
      kat: x.kat || 'annet',
      ...x,
      id: x.id,
      har: !!x.done,
      standard: false,
    }));
  const alle = [...standard, ...egne];
  return kat ? alle.filter((l) => l.kat === kat) : alle;
}

/** Hvor mye vann husstanden bør ha: 3 liter per person per døgn i 7 dager. */
export function vannbehov(members = state.household?.members || []) {
  const personer = Math.max(1, members.length);
  return { personer, liter: personer * LITER_PER_PERSON_PER_DOGN * DAGER };
}

/** Teksten som står under vann-raden, og som skalerer med familien. */
export function anbefaltTekst(linje, members) {
  if (linje.regnes !== 'vann') return linje.merk || '';
  const { personer, liter } = vannbehov(members);
  return `Anbefalt: ${liter} liter – ${LITER_PER_PERSON_PER_DOGN} liter per person per døgn i ${DAGER} dager (${personer} ${personer === 1 ? 'person' : 'personer'}).`;
}

/** Hak av eller på. Raden opprettes først her, ikke når lista vises. */
export function settHar(linje, har) {
  if (linje.id) {
    const d = state.shopping.find((x) => x.id === linje.id);
    if (d) upsert('shopping', { ...d, done: har });
    return;
  }
  upsert('shopping', {
    listId: LISTE_ID,
    std: linje.std,
    name: linje.navn,
    emoji: linje.emoji,
    kat: linje.kat,
    done: har,
  });
}

/** Lagrer mengde, plassering og utløpsdato. */
export function lagreVare(linje, felter) {
  const grunn = linje.id ? state.shopping.find((x) => x.id === linje.id) : null;
  upsert('shopping', {
    ...(grunn || {}),
    listId: LISTE_ID,
    ...(linje.std ? { std: linje.std } : {}),
    name: felter.navn ?? linje.navn,
    emoji: felter.emoji ?? linje.emoji,
    kat: felter.kat ?? linje.kat,
    mengde: felter.mengde || '',
    hvor: felter.hvor || '',
    utlop: felter.utlop || '',
    done: felter.har ?? linje.har,
  });
}

/** Egne varer kan slettes. Standardvarer nullstilles i stedet. */
export function fjernVare(linje) {
  if (!linje.id) return;
  if (linje.standard) {
    const d = state.shopping.find((x) => x.id === linje.id);
    if (d) upsert('shopping', { ...d, done: false, mengde: '', hvor: '', utlop: '' });
    return;
  }
  remove('shopping', linje.id);
}

// ───────────────────────── status ─────────────────────────

export function status() {
  const alle = linjer();
  const har = alle.filter((l) => l.har).length;
  return { har, totalt: alle.length, mangler: alle.length - har, prosent: Math.round((har / alle.length) * 100) };
}

/** Varer med utløpsdato innen `dager`, de som alt er gått ut først. */
export function utloper(dager = 60) {
  const grense = addDays(today(), dager);
  return linjer()
    .filter((l) => l.utlop && l.utlop <= grense)
    .sort((a, b) => a.utlop.localeCompare(b.utlop));
}

export const erUtgatt = (linje) => !!linje.utlop && linje.utlop < today();

// ───────────────────────── handleliste ─────────────────────────

/**
 * Legger det som mangler på en vanlig handleliste, slik at beredskapen kan
 * fylles opp i samme tur som resten av handelen.
 */
export function manglendePaHandleliste(listId = 'main') {
  const mangler = linjer().filter((l) => !l.har);
  const finnes = new Set(
    state.shopping.filter((x) => (x.listId || 'main') === listId && !x.done).map((x) => x.name.toLowerCase()),
  );
  let lagt = 0;
  for (const l of mangler) {
    if (finnes.has(l.navn.toLowerCase())) continue;
    upsert('shopping', { listId, name: l.navn, emoji: l.emoji, done: false, createdAt: new Date().toISOString() });
    lagt++;
  }
  return lagt;
}

// ───────────────────────── notater ─────────────────────────

export const notater = () => state.household?.beredskap?.notater || [];

export function lagreNotat(notat) {
  const liste = [...notater()];
  const i = liste.findIndex((n) => n.id === notat.id);
  if (i >= 0) liste[i] = { ...liste[i], ...notat };
  else liste.push({ ...notat, id: notat.id || uid() });
  return saveHousehold({ ...state.household, beredskap: { ...(state.household?.beredskap || {}), notater: liste } });
}

export function slettNotat(id) {
  const liste = notater().filter((n) => n.id !== id);
  return saveHousehold({ ...state.household, beredskap: { ...(state.household?.beredskap || {}), notater: liste } });
}
