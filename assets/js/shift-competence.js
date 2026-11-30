// Ore/pasto/imbarco/diaria per ogni codice turno, con possibilita' di far
// decorrere valori diversi da una data (es. il turno del 05/10/2026 accorcia
// gli orari a Desenzano/Riva/Peschiera). Un solo posto per app.js,
// navidistinta-app.js, day-popup.js, navidiaria-*.js, naviturni.html e
// cambi_turno.html, cosi' non restano piu' copie disallineate della stessa
// tabella.
(function (root) {
  const hm = (hours, minutes = 0) => hours + minutes / 60;

  const DEFAULT_SHIFTS = [
    { code: 'D1', hours: hm(13), allowance: true, allowanceRate: 24, meal: true },
    { code: 'D2', hours: hm(11, 25), allowance: true, allowanceRate: 24, meal: true },
    { code: 'D3', hours: hm(13, 20), allowance: true, allowanceRate: 24, meal: true },
    { code: 'D4', hours: hm(13, 15), allowance: true, allowanceRate: 24, meal: true },
    { code: 'T1', hours: hm(13, 35), allowance: true, allowanceRate: 24, meal: true },
    { code: 'T2', hours: hm(12, 29), allowance: true, allowanceRate: 24, meal: true },
    { code: 'M1', hours: hm(13, 30), allowance: true, allowanceRate: 24, meal: true },
    { code: 'R1', hours: hm(13, 15), allowance: true, allowanceRate: 24, meal: true },
    { code: 'R2', hours: hm(13, 15), allowance: true, allowanceRate: 24, meal: true },
    { code: 'R3', hours: hm(12, 20), allowance: true, allowanceRate: 24, meal: true },
    { code: 'R4', hours: hm(12, 40), allowance: true, allowanceRate: 24, meal: true },
    { code: 'CAR1', hours: hm(12, 10), allowance: true, allowanceRate: 24, meal: true },
    { code: 'P1', hours: hm(12, 45), allowance: true, allowanceRate: 24, meal: true },
    { code: 'P2', hours: hm(13, 5), allowance: true, allowanceRate: 24, meal: true },
    { code: 'P3', hours: hm(12, 55), allowance: true, allowanceRate: 24, meal: true },
    { code: 'CAP1', hours: hm(12, 55), allowance: true, allowanceRate: 24, meal: true },
    { code: 'CAP', hours: hm(12, 55), allowance: true, allowanceRate: 24, meal: true },
    { code: 'SR1', hours: hm(12, 15), allowance: true, allowanceRate: 24, meal: true },
    { code: 'SR2', hours: hm(11, 15), allowance: true, allowanceRate: 24, meal: true },
    { code: 'IE', hours: 0, allowance: false, allowanceRate: 24, meal: true },
    { code: 'BIS', hours: hm(12, 15), allowance: true, allowanceRate: 24, meal: true },
    // Servizi speciali (S.S. / SS): corse ed eventi speciali da O.d.S. (es. Andromeda 19/10/2026).
    // Di base 8h 30' / 1 BP / imbarco (il ticket puo' essere dovuto o meno a seconda dell'O.d.S.).
    // Nelle giornate delle Crociere di Babbo Natale (O.d.S. 46/2026): 10h / 1 BP / imbarco.
    { code: 'S.S.', hours: hm(8, 30), allowance: false, allowanceRate: 24, meal: true, embark: true },
    // Corsette di Natale (O.d.S. n. 46/2026): distinte per residenza cosi' equipaggi e ore restano separati
    // anche quando il foglio turni riporta il codice unico C.S. (Desenzano 11h, Peschiera 10h 55', diaria 9%, 1 BP).
    { code: 'C.S.D', hours: hm(11, 0), allowance: true, allowanceRate: 9, meal: true, embark: true },
    { code: 'C.S.P', hours: hm(10, 55), allowance: true, allowanceRate: 9, meal: true, embark: true },
    { code: 'AgB', hours: hm(10, 25), allowance: false, allowanceRate: 24, meal: false },
    { code: 'PonD', hours: hm(9, 25), allowance: false, allowanceRate: 24, meal: false },
    { code: 'DT', hours: hm(9, 25), allowance: false, allowanceRate: 24, meal: false },
    { code: 'PT', hours: hm(9, 30), allowance: false, allowanceRate: 24, meal: false },
    { code: 'AgM', hours: hm(9, 45), allowance: false, allowanceRate: 24, meal: false },
    { code: 'AgT', hours: hm(11, 10), allowance: false, allowanceRate: 24, meal: false },
    // Due turni AgT a Maderno dall'orario invernale 2026/27 (ODS 39/2026):
    // stesse ore di AgT.
    { code: 'AgT1', hours: hm(11, 10), allowance: false, allowanceRate: 24, meal: true, embark: false },
    { code: 'AgT2', hours: hm(11, 10), allowance: false, allowanceRate: 24, meal: true, embark: false },
    { code: 'PonM', hours: hm(10, 25), allowance: false, allowanceRate: 24, meal: false },
    { code: 'LD', hours: hm(8), allowance: false, allowanceRate: 24, meal: false },
    { code: 'F.P.', hours: hm(8), allowance: false, allowanceRate: 24, meal: false },
    { code: 'LAV', hours: hm(8), allowance: false, allowanceRate: 24, meal: true },
    // Congedo: come Lavori e L.D. (8 ore, 7 il venerdi': FRIDAY_HOURS).
    { code: 'CON', hours: hm(8), allowance: false, allowanceRate: 24, meal: false, embark: false },
    { code: 'RF', hours: 0, allowance: false, allowanceRate: 24, meal: false },
    { code: 'Malattia', hours: 0, allowance: false, allowanceRate: 24, meal: false },
    { code: 'Riposo', hours: 0, allowance: false, allowanceRate: 24, meal: false }
  ];

  // Orario invernale dal 05/10/2026 al 25/03/2027: tassazione dell'O.d.S.
  // n. 39/2026 (ods/O.d.S. n. 39-2026 INVERNO.pdf, pag. 18-19). D3, D4, R4,
  // CAR, P3 e CAP non sono piu' in servizio; SR1 e SR2 solo fino all'11/10 e
  // dal 20/03/2027. Lavori, L.D. e congedo
  // non cambiano (FRIDAY_HOURS).
  const SHIFTS_FROM_2026_10_05 = [
    // Desenzano
    { code: 'D1', hours: hm(12, 5) },
    { code: 'D2', hours: hm(11, 10) },
    { code: 'BIS', hours: hm(12, 10) },
    { code: 'AgB', hours: hm(8, 30) },
    { code: 'PonD', hours: hm(8, 55) },
    // Maderno
    { code: 'T1', hours: hm(11, 30) },
    { code: 'T2', hours: hm(11, 33) },
    { code: 'M1', hours: hm(11, 25) },
    { code: 'AgM', hours: hm(9, 30) },
    { code: 'AgT', hours: hm(9, 30) },
    { code: 'AgT1', hours: hm(9, 30) },
    { code: 'AgT2', hours: hm(9, 30) },
    // Riva
    { code: 'R1', hours: hm(12, 40) },
    { code: 'R2', hours: hm(12) },
    { code: 'R3', hours: hm(9, 30), allowanceRate: 9 },
    // Peschiera
    { code: 'P1', hours: hm(12, 20) },
    { code: 'P2', hours: hm(11, 40) },
    { code: 'SR1', hours: hm(11, 10), allowanceRate: 9 },
    { code: 'SR2', hours: hm(11, 15) }
  ];

  // Dal 02/11/2026 al 12/03/2027 gira solo il traghetto T1 Maderno-Torri:
  // chi non ha corse fa LAV. AgT 7.55-12.15 / 13.15-18.50.
  const SHIFTS_FROM_2026_11_02 = [
    { code: 'AgT', hours: hm(9, 55) },
    { code: 'AgT1', hours: hm(9, 55) },
    { code: 'AgT2', hours: hm(9, 55) }
  ];

  // Dal 13/03/2027 tornano le corse e gli orari di terra di ottobre.
  const SHIFTS_FROM_2027_03_13 = [
    { code: 'AgT', hours: hm(9, 30) },
    { code: 'AgT1', hours: hm(9, 30) },
    { code: 'AgT2', hours: hm(9, 30) }
  ];

  // Elenco ordinato per data di decorrenza (vuota = sempre valida, e' la base).
  // stagione: 'estivo' oppure 'invernale' (autunno, inverno e primavera): le competenze modificate
  // dall'admin per una stagione (shift.stagioni[stagione]) valgono in tutti i giorni di quella stagione.
  const COMPETENCE_SETS = [
    { from: '', stagione: 'estivo', shifts: DEFAULT_SHIFTS },
    { from: '2026-10-05', stagione: 'invernale', shifts: SHIFTS_FROM_2026_10_05 },
    { from: '2026-11-02', stagione: 'invernale', shifts: SHIFTS_FROM_2026_11_02 },
    { from: '2027-03-13', stagione: 'invernale', shifts: SHIFTS_FROM_2027_03_13 }
  ];
  const STAGIONI = { estivo: 'Estivo', invernale: 'Autunno · Inverno · Primavera' };
  function stagioneDi(dateIso) {
    const date = String(dateIso || todayIsoLocal()).slice(0, 10);
    return COMPETENCE_SETS.filter(set => !set.from || date >= set.from).pop()?.stagione || 'estivo';
  }

  function todayIsoLocal() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  // Lavori, L.D. e congedo: 8 ore, 7 tutti i venerdi' (festivi compresi), da
  // sempre e in ogni orario. Fuori dalla tabella di base perche' questa puo'
  // essere la copia personalizzata salvata sul dispositivo.
  const FRIDAY_HOURS = { LAV: hm(7), LD: hm(7), CON: hm(7) };

  function isFriday(dateIso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || ''));
    if (!match) return false;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12).getDay() === 5;
  }

  // Calendario servizi natalizi (O.d.S. n. 46/2026):
  // - Corsette di Natale (C.S. Desenzano e C.S. Peschiera): 5-8 dic 2026 e 19 dic 2026 - 6 gen 2027 (escluso 25/12).
  // - Crociere di Babbo Natale (S.S. M/n Andromeda da Desenzano): 5-8 dic e 12-13 dic 2026.
  // - Orari AgB: 9:30-13:00 / 13:50-19:20 (9h) nei giorni C.S.; 9:00-12:30 / 13:30-18:00 (8h) il 12-13 dic.
  function isNataleCsDay(dateIso) {
    const d = String(dateIso || '').slice(0, 10);
    if (!d || d === '2026-12-25') return false;
    return (d >= '2026-12-05' && d <= '2026-12-08') || (d >= '2026-12-19' && d <= '2027-01-06');
  }
  function isBabboNataleDay(dateIso) {
    const d = String(dateIso || '').slice(0, 10);
    return (d >= '2026-12-05' && d <= '2026-12-08') || (d >= '2026-12-12' && d <= '2026-12-13');
  }
  function isAgbNataleRidottoDay(dateIso) {
    const d = String(dateIso || '').slice(0, 10);
    return d === '2026-12-12' || d === '2026-12-13';
  }
  function nataleNaviFor(dateIso) {
    const d = String(dateIso || '').slice(0, 10);
    if (d >= '2026-12-05' && d <= '2026-12-08') {
      return {
        'C.S.D': { nave: 'Peler', scorta: 'Mantova' },
        'C.S.P': { nave: 'S. Marco', scorta: 'Solferino' },
        'S.S.': { nave: 'Andromeda' }
      };
    }
    if (d >= '2026-12-12' && d <= '2026-12-13') {
      return { 'S.S.': { nave: 'Andromeda' } };
    }
    if (d >= '2026-12-19' && d <= '2026-12-20') {
      return {
        'C.S.D': { nave: 'Peler', scorta: 'Mantova' },
        'C.S.P': { nave: 'Ander', scorta: 'S. Marco' }
      };
    }
    return {};
  }
  function serviceResidenceFor(code, dateIso) {
    const c = canonicalCode(code);
    if (c === 'C.S.D') return 'DESENZANO';
    if (c === 'C.S.P') return 'PESCHIERA';
    if (c === 'S.S.') return isBabboNataleDay(dateIso) ? 'DESENZANO' : 'PESCHIERA';
    return '';
  }

  // Applica sopra baseShifts (di norma la tabella eventualmente personalizzata
  // salvata sul dispositivo) le sole variazioni dei set con decorrenza <= data,
  // in ordine: un codice non toccato da nessun set resta con i suoi valori.
  function shiftsFor(dateIso, baseShifts) {
    const date = String(dateIso || todayIsoLocal()).slice(0, 10);
    const base = Array.isArray(baseShifts) && baseShifts.length ? baseShifts : DEFAULT_SHIFTS;
    const merged = new Map(base.map(shift => [shift.code, { ...shift }]));
    COMPETENCE_SETS.forEach(set => {
      if (!set.from || date < set.from) return;
      set.shifts.forEach(override => {
        merged.set(override.code, { ...(merged.get(override.code) || {}), ...override });
      });
    });
    // competenze della stagione modificate dall'admin (sopra ai valori dell'O.d.S.)
    const stagione = stagioneDi(date);
    base.forEach(shift => {
      const mod = shift?.stagioni?.[stagione];
      if (mod && typeof mod === 'object') merged.set(shift.code, { ...(merged.get(shift.code) || {}), ...mod });
    });
    // Disposizioni natalizie O.d.S. n. 46/2026:
    // - S.S. (Crociere di Babbo Natale, 5-8 dic e 12-13 dic): 10h / 1 BP / imbarco.
    // - AgB: 9h nei giorni C.S. (5-8 dic e 19 dic - 6 gen escl. 25/12), 8h il 12-13 dic.
    if (isBabboNataleDay(date) && merged.has('S.S.')) {
      merged.set('S.S.', { ...merged.get('S.S.'), hours: hm(10, 0), allowance: false, meal: true, embark: true });
    }
    if (isNataleCsDay(date) && merged.has('AgB')) {
      merged.set('AgB', { ...merged.get('AgB'), hours: hm(9, 0) });
    } else if (isAgbNataleRidottoDay(date) && merged.has('AgB')) {
      merged.set('AgB', { ...merged.get('AgB'), hours: hm(8, 0) });
    }
    if (isFriday(date)) {
      merged.forEach(shift => { if (shift.code in FRIDAY_HOURS) shift.hours = FRIDAY_HOURS[shift.code]; });
    }
    return [...merged.values()];
  }

  // Il foglio turni scrive Lavori, L.D. e congedo in piu' modi (TERRA, L.D.,
  // CONG., CON;...): li riporta al codice della tabella. Per C.S. (uguale per
  // Desenzano e Peschiera sul foglio turni) distingue C.S.D e C.S.P dalla residenza.
  function canonicalCode(code, residence, options) {
    const raw = String(code ?? '').trim();
    const upper = raw.toUpperCase();
    const compact = upper.replace(/\s+/g, '').replace(/\*+$/, '');
    const isTravel = Boolean(options?.travel) || (/^C.+C$/.test(compact) && !/^C\.?S\.?[DP]?\.?$/.test(compact));
    const inner = /^C.+C$/.test(compact) && !/^C\.?S\.?[DP]?\.?$/.test(compact) ? compact.slice(1, -1) : compact;
    if (/^(?:LAV[.;]?|TERRA)$/.test(upper)) return 'LAV';
    if (/^L\.?D[.;\/]?$/.test(upper)) return 'LD';
    if (/^(?:CONG?\.?|CON[;/]|CONC\.?|CONGEDO)$/.test(upper)) return 'CON';
    if (/^S\.?S\.?$/.test(inner)) return 'S.S.';
    if (/^(?:C\.?S\.?D\.?|C\.?S\.?DESENZANO)$/.test(inner)) return 'C.S.D';
    if (/^(?:C\.?S\.?P\.?|C\.?S\.?PESCHIERA)$/.test(inner)) return 'C.S.P';
    if (/^C\.?S\.?$/.test(inner)) {
      const res = String(residence || '').trim().toUpperCase();
      if (isTravel) return res === 'DESENZANO' ? 'C.S.P' : 'C.S.D';
      return res === 'PESCHIERA' ? 'C.S.P' : 'C.S.D';
    }
    if (/^(?:MAL(?:ATTIA)?\.?)$/i.test(upper)) return 'Malattia';
    if (/^(?:RIP(?:OSO)?\.?)$/i.test(upper)) return 'Riposo';
    if (/^(?:F\.?P\.?|FP)$/i.test(upper)) return 'F.P.';
    return raw;
  }

  function shiftForCode(code, dateIso, baseShifts, residence) {
    const list = shiftsFor(dateIso, baseShifts);
    const wanted = canonicalCode(code, residence);
    const wantedUpper = wanted.toUpperCase();
    const upperCode = String(code ?? '').trim().toUpperCase();
    return list.find(shift => shift.code === code)
      || list.find(shift => shift.code === wanted)
      || list.find(shift => String(shift.code).toUpperCase() === wantedUpper)
      || list.find(shift => String(shift.code).toUpperCase() === upperCode)
      || list.at(-1);
  }

  // Indennita' aliscafo: dalla competenza del servizio (di base solo SR1)
  function aliscafo(code, dateIso, baseShifts) {
    const s = shiftForCode(code, dateIso, baseShifts);
    if (s && s.code === canonicalCode(code) && s.hydrofoil !== undefined) return !!s.hydrofoil;
    return String(code || '').toUpperCase() === 'SR1';
  }

  const api = {
    DEFAULT_SHIFTS, COMPETENCE_SETS, STAGIONI, stagioneDi, shiftsFor, shiftForCode, canonicalCode, todayIsoLocal, isFriday, aliscafo,
    isNataleCsDay, isBabboNataleDay, isAgbNataleRidottoDay, nataleNaviFor, serviceResidenceFor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NaviShiftCompetence = api;
})(typeof window !== 'undefined' ? window : globalThis);
