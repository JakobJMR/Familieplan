// Kortet som viser Norgespris ved siden av spotprisen, og hva ordningen
// ville spart husstanden denne måneden.
//
// Regnestykket ligger i ../norgespris.js. Her er bare visningen.

import { esc } from '../util.js';
import { sammenlign, vippepunktOre, harMva, TAK_KWH_MND, kr } from '../norgespris.js';

/**
 * Plukker spotpriser ut av det strømkortet allerede har hentet, i øre/kWh
 * uten mva. Formen varierer med hvor prisene kommer fra, så denne tåler
 * flere varianter i stedet for å låse seg til én.
 */
export function prisListeFra(power, priceArea = null) {
  if (!power) return [];
  // Kan være nøklet på prisområde – {NO1: [...]} – eller ligge rett ut
  const nivå = (!Array.isArray(power) && priceArea && power[priceArea]) || power;
  const rå = Array.isArray(nivå)
    ? nivå
    : nivå.prices || nivå.today || nivå.hours || nivå.priser || nivå.list || [];
  if (!Array.isArray(rå)) return [];

  return rå
    .map((p) => {
      if (typeof p === 'number') return p > 10 ? p : p * 100; // øre eller kroner
      if (!p || typeof p !== 'object') return NaN;
      const v = p.NOK_per_kWh ?? p.nokPerKwh ?? p.price ?? p.value ?? p.ore;
      if (!Number.isFinite(v)) return NaN;
      return Math.abs(v) > 10 ? v : v * 100; // kr/kWh → øre/kWh
    })
    .filter((x) => Number.isFinite(x));
}

/**
 * @param hh     husstandsdokumentet (priceArea, stromForbruk, stromPaslag)
 * @param kilde  helst en ferdig liste med spotpriser i øre/kWh **uten mva**.
 *               Strømwidgeten ganger opp med mva når den henter, så den må
 *               dele det ut igjen før den sender dem hit – ellers regnes mva
 *               to ganger. Sendes noe annet, forsøker prisListeFra å finne
 *               tallene selv.
 */
export function norgesprisKort(hh = {}, kilde = null) {
  const priser = Array.isArray(kilde) ? kilde.filter((p) => Number.isFinite(p)) : prisListeFra(kilde, hh.priceArea);
  const mva = harMva(hh.priceArea);
  const paslag = Number(hh.stromPaslag) || 0;
  const forbruk = Number(hh.stromForbruk) || 0;

  const r = sammenlign({ priser, kwhPerMnd: forbruk, mva, paslagOre: paslag });
  const enhet = mva ? 'inkl. mva' : 'uten mva';

  if (!r.harPriser) {
    return `<section class="card pad np-kort">
      <h2 class="card-title">⚡ Norgespris</h2>
      <p class="np-sats">${kr(r.norgesprisOre, 0)} øre/kWh <small>${enhet}</small></p>
      <p class="hint">Venter på strømprisene før vi kan regne ut hva dere ville spart.</p>
    </section>`;
  }

  const vippe = vippepunktOre(undefined, paslag, mva);

  // Uten forbruk kan vi vise satsene, men ikke kronene
  const bunn = !forbruk
    ? `<p class="hint">Legg inn forbruket deres under <b>Innstillinger → Vær og strøm</b>, så regner vi ut hva Norgespris ville betydd i kroner.</p>`
    : r.lonnerSeg
      ? `<div class="np-spar">
          <b>≈ ${kr(r.sparKrPerMnd)} kr spart i måneden</b>
          <span>med ${kr(Math.min(forbruk, TAK_KWH_MND))} kWh og prisene ${r.pretimes ? `de siste ${r.timer} timene` : 'vi har nå'}</span>
        </div>`
      : `<div class="np-spar taper">
          <b>Norgespris ville kostet ${kr(Math.abs(r.sparKrPerMnd))} kr mer</b>
          <span>så billig som strømmen er nå, lønner det seg ikke. Spotprisen må over ${kr(vippe, 0)} øre/kWh før det snur.</span>
        </div>`;

  return `<section class="card pad np-kort ${forbruk && !r.lonnerSeg ? 'er-dyrere' : ''}">
    <h2 class="card-title">⚡ Norgespris</h2>
    <table class="np-tabell">
      <tr class="${r.lonnerSeg ? 'best' : ''}">
        <th>Norgespris</th>
        <td>${kr(r.norgesprisOre, 0)} øre</td>
      </tr>
      <tr class="${r.lonnerSeg ? '' : 'best'}">
        <th>Spot med strømstøtte</th>
        <td>${kr(r.spotEffektivOre, 0)} øre</td>
      </tr>
      <tr class="dempet">
        <th>Spotpris uten støtte</th>
        <td>${kr(r.spotSnittOre, 0)} øre</td>
      </tr>
    </table>
    <p class="np-enhet">Alle tall er øre/kWh ${enhet}${paslag ? `, påslag ${kr(paslag, 0)} øre regnet med` : ''}.</p>
    ${bunn}
    ${r.overTaket ? `<p class="hint">Begge ordningene dekker bare 5 000 kWh i måneden. De siste ${kr(r.overTaket)} kWh betaler dere full pris for uansett.</p>` : ''}
    <details class="np-mer">
      <summary>Hva dette ikke sier</summary>
      <p>Nettleia kommer i tillegg, og den er den samme med begge ordningene. Tallene gjelder bare selve strømprisen.</p>
      <p>Anslaget bygger på prisene ${r.pretimes ? 'time for time' : 'vi har akkurat nå'} og forbruket dere har lagt inn – ikke på regninga deres. En kald måned drar begge veier: dere bruker mer, og prisen pleier å være høyere.</p>
      <p>Norgespris kommer ikke av seg selv. Den må velges på <b>norgespris.no</b>, og den gjelder fra måneden etter.</p>
      ${
        !mva
          ? '<p>Prisområdet deres er NO4, så det er regnet uten mva på strøm. Stemmer ikke det, blir tallene 25 % for lave.</p>'
          : ''
      }
    </details>
  </section>`;
}
