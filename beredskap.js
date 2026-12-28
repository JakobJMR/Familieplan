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
  { id: 'dok', navn: 'Bøker og dokumenter', emoji: '📚' },
  { id: 'betaling', navn: 'Betaling', emoji: '💳' },
  { id: 'jakt', navn: 'Jakt og fiske', emoji: '🎣' },
  { id: 'annet', navn: 'Annet', emoji: '📦' },
];

export const katById = (id) => KATEGORIER.find((k) => k.id === id) || KATEGORIER[KATEGORIER.length - 1];

/**
 * Standardlista. `std` er den stabile nøkkelen – navnet kan endres uten at
 * koblingen til det som er lagret ryker.
 *
 * `estimat` er **prisen per enhet**, ikke totalen. Hva det koster å ha varen
 * er `antall × enhetspris`, slik at du kan endre hvor mange dere trenger uten
 * å regne om prisen. `antall` og `enhet` er forslag du kan overstyre.
 *
 * Ingenting av dette skrives til databasen før du tar på det. Lista vises
 * som forslag, og først når du haker av eller fyller ut noe, lagres raden.
 */
export const STANDARD = [
  { std: 'vann-drikke', antall: 20, enhet: 'liter', navn: 'Drikkevann på kanner eller flasker', emoji: '💧', kat: 'vann', regnes: 'vann', estimat: 3 },
  { std: 'vann-ekstra', antall: 30, enhet: 'liter', navn: 'Ekstra vann til matlaging og vask', emoji: '🚿', kat: 'vann', estimat: 5 },

  { std: 'mat-hermetikk', antall: 14, enhet: 'bokser', navn: 'Hermetikk – middager, fisk, bønner', emoji: '🥫', kat: 'mat', estimat: 50 },
  { std: 'mat-knekkebrod', antall: 5, enhet: 'pakker', navn: 'Knekkebrød og kjeks', emoji: '🍘', kat: 'mat', estimat: 30 },
  { std: 'mat-torrvarer', antall: 5, enhet: 'pakker', navn: 'Havregryn, ris, pasta', emoji: '🌾', kat: 'mat', estimat: 50 },
  { std: 'mat-palegg', antall: 5, enhet: 'glass', navn: 'Pålegg med lang holdbarhet', emoji: '🥜', kat: 'mat', estimat: 50 },
  { std: 'mat-energi', antall: 5, enhet: 'poser', navn: 'Tørket frukt, nøtter, sjokolade', emoji: '🍫', kat: 'mat', estimat: 50 },
  { std: 'mat-diett', antall: 1, navn: 'Mat til spesialdiett i husstanden', emoji: '🥗', kat: 'mat', estimat: null },
  { std: 'mat-dyr', antall: 1, navn: 'Mat og vann til dyra', emoji: '🐾', kat: 'mat', estimat: null },

  { std: 'varme-brensel', antall: 10, enhet: 'sekker ved', navn: 'Ved, gass eller parafin til oppvarming', emoji: '🪵', kat: 'varme', estimat: 150, merk: 'Gass- og parafinovner må være godkjent for innendørs bruk.' },
  { std: 'varme-klar', antall: 2, enhet: 'soveposer', navn: 'Varme klær, pledd og soveposer', emoji: '🧥', kat: 'varme', estimat: 200 },
  { std: 'varme-lys', antall: 10, enhet: 'lys', navn: 'Stearinlys og fyrstikker', emoji: '🕯️', kat: 'varme', estimat: 15 },
  { std: 'varme-lykt', antall: 2, enhet: 'lykter', navn: 'Lommelykt eller hodelykt', emoji: '🔦', kat: 'varme', estimat: 175 },
  { std: 'varme-batteri', antall: 10, enhet: 'batterier', navn: 'Ekstra batterier', emoji: '🔋', kat: 'varme', estimat: 25 },
  { std: 'varme-kokeapparat', antall: 1, navn: 'Stormkjøkken eller gassbrenner', emoji: '🔥', kat: 'varme', estimat: 700, merk: 'Bruk det utendørs eller godt ventilert.' },

  { std: 'helse-forstehjelp', antall: 1, enhet: 'sett', navn: 'Førstehjelpsutstyr', emoji: '🩹', kat: 'helse', estimat: 450 },
  { std: 'helse-faste', antall: 1, navn: 'Faste medisiner for minst en uke', emoji: '💊', kat: 'helse', estimat: null },
  { std: 'helse-reseptfritt', antall: 2, enhet: 'pakker', navn: 'Febernedsettende og smertestillende', emoji: '🌡️', kat: 'helse', estimat: 100 },
  { std: 'helse-jod', antall: 1, enhet: 'pakke', navn: 'Jodtabletter', emoji: '🧪', kat: 'helse', estimat: 100, merk: 'Anbefalt for barn og unge under 18, gravide, ammende og voksne under 40. Tas kun når myndighetene sier fra.' },

  { std: 'hyg-vatservietter', antall: 4, enhet: 'pakker', navn: 'Våtservietter', emoji: '🧻', kat: 'hygiene', estimat: 25 },
  { std: 'hyg-handsprit', antall: 2, enhet: 'flasker', navn: 'Håndsprit', emoji: '🧴', kat: 'hygiene', estimat: 40 },
  { std: 'hyg-toalettpapir', antall: 2, enhet: 'pakker', navn: 'Toalettpapir', emoji: '🧻', kat: 'hygiene', estimat: 100 },
  { std: 'hyg-bleier', antall: 1, navn: 'Bleier, bind og tamponger', emoji: '🧷', kat: 'hygiene', estimat: null },
  { std: 'hyg-sekker', antall: 2, enhet: 'ruller', navn: 'Søppelsekker', emoji: '🗑️', kat: 'hygiene', estimat: 50, merk: 'Tenk gjennom hva dere gjør hvis toalettet ikke kan brukes.' },

  { std: 'info-radio', antall: 1, navn: 'DAB-radio på batteri, sveiv eller sol', emoji: '📻', kat: 'info', estimat: 600 },
  { std: 'info-powerbank', antall: 1, navn: 'Ladet powerbank', emoji: '🔌', kat: 'info', estimat: 400 },
  { std: 'info-numre', antall: 1, navn: 'Viktige telefonnumre på papir', emoji: '📄', kat: 'info', estimat: 0, merk: 'Nød, legevakt, veterinær, familie og naboer.' },

  { std: 'dok-papirer', antall: 1, enhet: 'mappe', navn: 'Kopi av viktige papirer', emoji: '📄', kat: 'dok', estimat: 250, merk: 'Pass, fødselsattester, forsikringspapirer og kontonumre, på papir i en vanntett mappe. Skannet inn i appen hjelper ikke når strømmen og telefonen er borte.' },
  { std: 'dok-kart', antall: 1, navn: 'Papirkart over nærområdet', emoji: '🗺️', kat: 'dok', estimat: 150, merk: 'Veien til legevakt, hytta eller familie – uten mobildekning.' },
  { std: 'dok-bruksanvisning', antall: 1, navn: 'Bruksanvisninger på papir', emoji: '📘', kat: 'dok', estimat: 0, merk: 'Vedovn, aggregat, vannfilter. Skriv ut de du vil trenge i mørket.' },
  { std: 'dok-boker', antall: 1, navn: 'Bøker, spill og kortstokk', emoji: '📚', kat: 'dok', estimat: 0, merk: 'Noe å gjøre når skjermene er døde. Særlig med barn i huset.' },

  { std: 'bet-kontanter', antall: 1, navn: 'Kontanter i små sedler', emoji: '💵', kat: 'betaling', estimat: 2000, merk: 'Dette er penger dere fortsatt eier – men de er bundet opp, så de teller med i summen.' },
  { std: 'bet-kort', antall: 2, enhet: 'kort', navn: 'Flere betalingskort', emoji: '💳', kat: 'betaling', estimat: 0 },

  { std: 'jakt-fiskeutstyr', antall: 1, enhet: 'sett', navn: 'Fiskeutstyr – stang, snøre, kroker', emoji: '🎣', kat: 'jakt', estimat: 600 },
  { std: 'jakt-kniv', antall: 1, navn: 'Kniv og slipestein', emoji: '🔪', kat: 'jakt', estimat: 400 },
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
/**
 * Prisen du har lagt inn gjelder foran anslaget. Har vi ingen av delene,
 * sier linja fra om det, i stedet for å telle som null kroner og gjøre
 * summen nederst for pen.
 */
const tall = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

function medKostnad(l) {
  // Enhetsprisen er det som lagres og vises. Totalen regnes ut.
  const pris = tall(l.pris);
  const estimat = l.estimat ?? null;
  const enhetspris = pris ?? estimat;

  const antall = tall(l.antall) ?? 1;
  return {
    ...l,
    antall,
    enhet: l.enhet || '',
    pris,
    estimat,
    enhetspris,
    kostnad: enhetspris == null ? null : enhetspris * antall,
    erAnslag: pris == null && estimat != null,
    manglerPris: enhetspris == null,
  };
}

export function linjer(kat = null) {
  const standard = STANDARD.map((s) => {
    const d = lagretFor(s.std);
    // Vannmengden er husstandsavhengig, så antallet følger utregningen til
    // noen setter sitt eget tall
    const forslag = s.regnes === 'vann' && !Number.isFinite(Number(d?.antall)) ? { antall: vannbehov().liter } : {};
    return medKostnad({ ...s, ...forslag, ...(d || {}), navn: d?.name || s.navn, id: d?.id || null, har: !!d?.done, standard: true });
  });
  const egne = lagrede()
    .filter((x) => !x.std)
    .map((x) =>
      medKostnad({
        ...x,
        std: null,
        navn: x.name,
        emoji: x.emoji || '📦',
        kat: x.kat || 'annet',
        id: x.id,
        har: !!x.done,
        standard: false,
        estimat: null,
      }),
    );
  const alle = [...standard, ...egne];
  return kat ? alle.filter((l) => l.kat === kat) : alle;
}

/**
 * Hva beredskapen koster: det som alt er kjøpt, det som gjenstår, og summen.
 * `anslag` og `manglerPris` sier hvor mye av tallet som er gjetning, slik at
 * summen ikke framstår sikrere enn den er.
 */
export function kostnader() {
  const alle = linjer();
  const sum = (f) => alle.filter(f).reduce((s, l) => s + (l.kostnad || 0), 0);
  return {
    brukt: sum((l) => l.har),
    gjenstaaende: sum((l) => !l.har),
    total: sum(() => true),
    anslag: alle.filter((l) => l.erAnslag).length,
    manglerPris: alle.filter((l) => l.manglerPris).length,
    manglerPrisGjenstar: alle.filter((l) => l.manglerPris && !l.har).length,
  };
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

/** Lagrer antall, enhetspris, plassering og utløpsdato. */
export function lagreVare(linje, felter) {
  const grunn = linje.id ? state.shopping.find((x) => x.id === linje.id) : null;
  upsert('shopping', {
    ...(grunn || {}),
    listId: LISTE_ID,
    ...(linje.std ? { std: linje.std } : {}),
    name: felter.navn ?? linje.navn,
    emoji: felter.emoji ?? linje.emoji,
    kat: felter.kat ?? linje.kat,
    antall: felter.antall === '' || felter.antall == null ? '' : Number(felter.antall),
    enhet: felter.enhet || '',
    hvor: felter.hvor || '',
    utlop: felter.utlop || '',
    // Tom streng betyr «ingen enhetspris lagt inn», og da faller linja tilbake
    // på anslaget. Null kroner må skrives som 0 for å telle som null.
    pris: felter.pris === '' || felter.pris == null ? '' : Number(felter.pris),
    done: felter.har ?? linje.har,
  });
}

/** Egne varer kan slettes. Standardvarer nullstilles i stedet. */
export function fjernVare(linje) {
  if (!linje.id) return;
  if (linje.standard) {
    const d = state.shopping.find((x) => x.id === linje.id);
    if (d) upsert('shopping', { ...d, done: false, antall: '', enhet: '', hvor: '', utlop: '', pris: '' });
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
