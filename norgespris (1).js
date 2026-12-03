// Norgespris mot spotpris med strømstøtte.
//
// Regnestykket gjøres i øre/kWh uten mva, fordi det er slik både Norgespris
// og strømstøtten er fastsatt. Mva legges på til slutt.
//
// Kilder: Norgespris er 40 øre/kWh uten mva (50 med) og gjelder forbruk opp
// til 5000 kWh i måneden. Strømstøtten dekker 90 % av spotprisen over
// 77 øre/kWh uten mva, og regnes ut time for time.

/**
 * Satsen har endret seg før og kommer til å endre seg igjen. Legg til en ny
 * linje når noe vedtas, så finner koden riktig sats selv.
 *
 * For 2027 har regjeringen foreslått 45 øre uten mva, men det er et forslag,
 * ikke et vedtak – budsjettet avgjøres i desember, og flere av
 * budsjettpartnerne vil beholde 40. Derfor står det ikke her ennå.
 */
export const SATSER = [{ fra: '2025-10-01', oreEksMva: 40 }];

/** Strømstøtten, slik den er fra 1. januar 2026. */
export const STOTTE = { terskelOreEksMva: 77, andel: 0.9 };

/** Begge ordningene dekker forbruk opp hit. Over taket betaler du full pris. */
export const TAK_KWH_MND = 5000;

export const MVA = 0.25;

/**
 * Nord-Norge betaler ikke mva på strøm. Prisområdet er ikke helt det samme
 * som fylkesgrensa, men NO4 treffer Nordland, Troms og Finnmark godt nok til
 * å være riktig utgangspunkt – brukeren kan overstyre det.
 */
export const harMva = (priceArea) => priceArea !== 'NO4';

export function satsFor(dato = new Date().toISOString().slice(0, 10)) {
  const treff = SATSER.filter((s) => s.fra <= dato).sort((a, b) => b.fra.localeCompare(a.fra))[0];
  return treff ? treff.oreEksMva : SATSER[0].oreEksMva;
}

/** Hva du betaler per kWh denne timen med spotpris og strømstøtte. */
export function medStotte(spotOreEksMva) {
  const over = Math.max(0, spotOreEksMva - STOTTE.terskelOreEksMva);
  return spotOreEksMva - STOTTE.andel * over;
}

const snitt = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

/**
 * Sammenligner Norgespris med spotpris og strømstøtte.
 *
 * `priser` er spotpriser i øre/kWh uten mva – helst én per time. Støtten
 * regnes ut time for time, slik den faktisk gjør. Sender du bare ett
 * gjennomsnitt, blir svaret litt for gunstig for Norgespris, fordi en jevn
 * pris gir mindre støtte enn en pris som svinger rundt det samme snittet.
 * Derfor sier `pretimes` fra om hva slags grunnlag svaret hviler på.
 *
 * `paslagOre` er påslaget strømleverandøren tar per kWh. Det forsvinner med
 * Norgespris, så det er en reell del av besparelsen – men det står til 0 som
 * standard, så vi aldri lover mer enn vi vet.
 */
export function sammenlign({
  priser = [],
  kwhPerMnd = 0,
  dato,
  mva = true,
  paslagOre = 0,
  takst = null,
} = {}) {
  const np = takst ?? satsFor(dato);
  const gyldige = priser.filter((p) => Number.isFinite(p));
  const spotSnitt = snitt(gyldige);
  const stotteSnitt = snitt(gyldige.map(medStotte));

  // Med Norgespris betaler du satsen, uten påslag. Med spot betaler du det
  // støtten lar stå igjen, pluss påslaget.
  const spotEffektiv = stotteSnitt + paslagOre;
  const sparOre = spotEffektiv - np;

  const dekket = Math.min(kwhPerMnd, TAK_KWH_MND);
  const faktor = mva ? 1 + MVA : 1;
  const sparKr = (sparOre * dekket * faktor) / 100;

  return {
    harPriser: gyldige.length > 0,
    pretimes: gyldige.length > 1,
    timer: gyldige.length,

    norgesprisOre: np * faktor,
    spotSnittOre: spotSnitt * faktor,
    spotEffektivOre: spotEffektiv * faktor,
    sparOrePerKwh: sparOre * faktor,

    kwhPerMnd,
    overTaket: Math.max(0, kwhPerMnd - TAK_KWH_MND),
    sparKrPerMnd: sparKr,
    lonnerSeg: sparOre > 0,
    mva,
  };
}

/**
 * Spotprisen der de to ordningene koster det samme. Under dette punktet
 * taper du på Norgespris. Nyttig å kunne si rett ut, i stedet for bare å
 * vise et negativt tall.
 */
export function vippepunktOre(dato, paslagOre = 0, mva = true) {
  // Under terskelen betaler du full spot, så vippepunktet ligger der
  // spot + påslag = satsen – med mindre satsen er så høy at den først
  // nås over terskelen.
  const np = satsFor(dato);
  const faktor = mva ? 1 + MVA : 1;
  const lavt = np - paslagOre;
  if (lavt <= STOTTE.terskelOreEksMva) return lavt * faktor;
  // Over terskelen stiger regninga bare med 10 øre per krone
  const t = STOTTE.terskelOreEksMva;
  return (t + (np - paslagOre - t) / (1 - STOTTE.andel)) * faktor;
}

/** «1 234 kr» / «0,50 kr» – norske tall uten å dra inn et bibliotek. */
export const kr = (n, des = 0) =>
  n.toLocaleString('nb-NO', { minimumFractionDigits: des, maximumFractionDigits: des });
