/*
 * Veste Natalizia & Invernale NaviSuite (stagione festiva: 1 dicembre - 6 gennaio incluso).
 *
 * - Si attiva automaticamente dal 1° dicembre fino all'Epifania (6 gennaio incluso)
 *   e si disattiva da sola dal 7 gennaio in poi.
 * - Include:
 *     • Ghirlanda luminosa natalizia con lucine colorate soffuse e agrifoglio in alto
 *     • Nevicata stratificata su canvas con fiocchi cristallini e pulviscolo dorato
 *     • Manto di neve soffice in fondo alla pagina con abeti innevati e sciatore animato
 *     • Accumuli di neve morbidi sui bordi delle intestazioni, sul badge OGGI,
 *       su alcune icone e sul pulsante menu ☰
 *     • Cappellino di Babbo Natale sull'icona "N" di NaviSuite
 * - Rispetta la data simulata di NaviDate (per prove admin da Impostazioni)
 *   e la preferenza di sistema prefers-reduced-motion.
 * - Consente a ogni utente di scegliere tra:
 *     'auto'  -> veste natalizia completa con neve, lucine e sciatore animato
 *     'frost' -> solo veste natalizia (luci e sciatore fermi, senza neve animata)
 *     'off'   -> aspetto normale
 * - Non interferisce con click/tap (pointer-events: none), con i colori operativi
 *   di turni/gradi o con la stampa (@media print).
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'navisuite.winterTheme';
  const STYLE_ID = 'navisuite-winter-style';
  const FROST_ID = 'navisuite-winter-frost';
  const GROUND_ID = 'navisuite-snow-ground';
  const CANVAS_ID = 'navisuite-snow-canvas';
  const SETTINGS_CARD_ID = 'winter-theme-preference';
  const MENU_TOGGLE_ID = 'ns-winter-toggle';

  const VALID_MODES = ['auto', 'frost', 'off'];

  // Cappellino di Babbo Natale vettoriale (inline SVG data URI) per il badge "N"
  const SANTA_HAT_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 30'%3E" +
    "%3Cpath d='M5 22 C8 8 20 3 31 11 C25 11 21 15 21 22 Z' fill='%23dc2626' stroke='%23991b1b' stroke-width='1.1' stroke-linejoin='round'/%3E" +
    "%3Cpath d='M9 19 C11 11 19 7 27 11 C22 10 17 14 16 19 Z' fill='%23ef4444' opacity='.75'/%3E" +
    "%3Crect x='3' y='19.5' width='20' height='5.2' rx='2.6' fill='%23f8fafc' stroke='%23cbd5e1' stroke-width='.8'/%3E" +
    "%3Ccircle cx='31.5' cy='11.8' r='3.2' fill='%23ffffff' stroke='%23cbd5e1' stroke-width='.8'/%3E" +
    "%3C/svg%3E\")";

  // Accumulo soffice e paffuto ripetibile in orizzontale (260x24 senza stiramenti!)
  // Perfetto lungo il bordo inferiore delle intestazioni (es. sotto "Prova ora") e sul tetto delle card principali.
  const SNOW_LEDGE_TILE_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 260 24'%3E" +
    "%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E" +
    "%3Cstop offset='0%25' stop-color='%23ffffff'/%3E" +
    "%3Cstop offset='72%25' stop-color='%23edf7ff'/%3E" +
    "%3Cstop offset='100%25' stop-color='%23cfe8fb'/%3E" +
    "%3C/linearGradient%3E%3C/defs%3E" +
    "%3Cpath d='M0,14 C16,3 42,2 64,10 C82,16 102,4 130,3 C158,2 178,15 202,9 C224,3 244,6 260,14 L260,18 C246,15 236,22 222,19 C206,16 196,21 180,18 C164,15 152,22 134,19 C116,16 104,21 88,18 C72,15 58,22 40,18 C24,15 12,21 0,18 Z' fill='url(%23g)'/%3E" +
    "%3Cpath d='M18,9 C34,5 50,7 60,11 M110,7 C126,5 142,6 154,10 M214,8 C228,6 242,8 252,12' fill='none' stroke='%23ffffff' stroke-width='1.8' stroke-linecap='round' opacity='.95'/%3E" +
    "%3C/svg%3E\")";

  // Cumulo di neve paffuto per piccole icone quadrate, pulsante ☰ e badge OGGI (proporzioni fisse, mai schiacciato)
  const SNOW_ICON_CAP_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 20'%3E" +
    "%3Cdefs%3E%3ClinearGradient id='ic' x1='0' y1='0' x2='0' y2='1'%3E" +
    "%3Cstop offset='0%25' stop-color='%23ffffff'/%3E" +
    "%3Cstop offset='75%25' stop-color='%23eaf6ff'/%3E" +
    "%3Cstop offset='100%25' stop-color='%23c4e2f8'/%3E" +
    "%3C/linearGradient%3E%3C/defs%3E" +
    "%3Cpath d='M3,13 C5,4 16,1 27,4 C36,6 44,2 51,8 C54,11 54,15 50,16 C45,17 43,13 38,14 C33,15 31,19 25,18 C19,17 17,13 12,15 C7,17 2,16 3,13 Z' fill='url(%23ic)'/%3E" +
    "%3Cpath d='M11,7 C18,4 24,5 29,7 M38,6 C43,5 47,7 49,9' fill='none' stroke='%23ffffff' stroke-width='1.5' stroke-linecap='round' opacity='.95'/%3E" +
    "%3C/svg%3E\")";

  let rafId = null;
  let resizeHandler = null;
  let visibilityHandler = null;
  let snowFlakes = [];
  let lastFrameTime = 0;
  let windTime = 0;
  let canvasEl = null;
  let ctx = null;
  let viewportW = 0;
  let viewportH = 0;

  function parseIsoDate(iso) {
    if (typeof iso !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year, month, day };
  }

  function datePartsFromDate(d) {
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate()
    };
  }

  function isHolidayParts(parts) {
    return Boolean(parts && (parts.month === 12 || (parts.month === 1 && parts.day <= 6)));
  }

  /**
   * Restituisce true dal 1 dicembre al 6 gennaio (Epifania) inclusi.
   * - Se viene passata una data esplicita (es. nei test), valuta quella data.
   * - Altrimenti usa la data reale del calendario (così una "Data simulata" estiva
   *   impostata dagli admin per testare i turni non spegne il tema natalizio).
   * - Fuori stagione, una data simulata nel periodo festivo permette comunque l'anteprima.
   */
  function isHolidayDate(dateInput) {
    if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
      return isHolidayParts(datePartsFromDate(dateInput));
    }
    if (typeof dateInput === 'string') {
      const parsed = parseIsoDate(dateInput);
      if (parsed) return isHolidayParts(parsed);
    }
    if (isHolidayParts(datePartsFromDate(new Date()))) {
      return true;
    }
    try {
      const simIso = root.NaviDate && typeof root.NaviDate.getSimulatedDate === 'function'
        ? root.NaviDate.getSimulatedDate()
        : (root.NaviDate && typeof root.NaviDate.todayIso === 'function' ? root.NaviDate.todayIso() : null);
      const parsedSim = parseIsoDate(simIso);
      if (parsedSim) return isHolidayParts(parsedSim);
    } catch (_) {}
    return false;
  }

  function getQueryOverride() {
    try {
      const search = root.location && root.location.search ? root.location.search : '';
      if (!search) return null;
      const params = new URLSearchParams(search);
      const val = params.get('winter');
      if (val === '1' || val === 'true' || val === 'on') return 'force-on';
      if (val === '0' || val === 'false' || val === 'off') return 'force-off';
      if (val === 'frost') return 'force-frost';
    } catch (_) {}
    return null;
  }

  function getMode() {
    try {
      const saved = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
      if (saved && VALID_MODES.includes(saved)) return saved;
    } catch (_) {}
    return 'auto';
  }

  function setMode(mode) {
    const next = VALID_MODES.includes(mode) ? mode : 'auto';
    try {
      if (root.localStorage) {
        if (next === 'auto') root.localStorage.removeItem(STORAGE_KEY);
        else root.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch (_) {}
    apply();
    return next;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  function computeState(dateInput) {
    const override = getQueryOverride();
    if (override === 'force-off') {
      return { inSeason: false, themeActive: false, snowActive: false, mode: 'off' };
    }
    if (override === 'force-on') {
      return { inSeason: true, themeActive: true, snowActive: true, mode: 'auto' };
    }
    if (override === 'force-frost') {
      return { inSeason: true, themeActive: true, snowActive: false, mode: 'frost' };
    }

    const inSeason = isHolidayDate(dateInput);
    const mode = getMode();
    if (!inSeason || mode === 'off') {
      return { inSeason, themeActive: false, snowActive: false, mode };
    }
    const snowActive = mode === 'auto';
    return { inSeason, themeActive: true, snowActive, mode };
  }

  function isLightMode() {
    if (typeof document === 'undefined') return false;
    const html = document.documentElement;
    const body = document.body;
    return Boolean(
      (html && (html.classList.contains('navisuite-light') || html.dataset.theme === 'light')) ||
      (body && body.classList.contains('navisuite-light'))
    );
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* ===== NaviSuite Veste Natalizia & Invernale (1 dic - 6 gen) ===== */
      html.navisuite-winter {
        --winter-ice: #bae6fd;
        --winter-gold: #fde68a;
        --winter-gold-deep: #f59e0b;
        --winter-red: #f87171;
        --winter-pine: #34d399;
      }

      /* Sfondo notte di Natale sul Lago di Garda (tema scuro predefinito) */
      html.navisuite-winter:not(.navisuite-light) body,
      html.navisuite-winter:not(.navisuite-light) body.turni-page::before {
        background-color: #05101e !important;
        background-image:
          radial-gradient(920px 440px at 14% -6%, rgba(251, 191, 36, 0.12), transparent 58%),
          radial-gradient(960px 500px at 88% -8%, rgba(220, 38, 38, 0.11), transparent 56%),
          radial-gradient(840px 460px at 50% 6%, rgba(125, 211, 252, 0.12), transparent 60%),
          radial-gradient(760px 420px at 50% 108%, rgba(16, 185, 129, 0.11), transparent 62%),
          linear-gradient(164deg, #050f1d 0%, #091c2e 48%, #0c2638 100%) !important;
        background-attachment: fixed;
      }

      /* Sfondo festivo neve e oro (tema chiaro) */
      html.navisuite-winter.navisuite-light body,
      html.navisuite-winter.navisuite-light body.turni-page::before {
        background-color: #f3f7fc !important;
        background-image:
          radial-gradient(820px 380px at 12% -10%, rgba(251, 191, 36, 0.14), transparent 58%),
          radial-gradient(860px 420px at 90% -6%, rgba(248, 113, 113, 0.1), transparent 56%),
          radial-gradient(760px 420px at 50% 0%, rgba(186, 230, 253, 0.28), transparent 60%),
          linear-gradient(158deg, #f3f7fc 0%, #e9f2f9 54%, #eef5f8 100%) !important;
      }

      /* Ghirlanda superiore con filo di pino e lucine natalizie soffuse */
      #navisuite-winter-frost {
        position: fixed;
        top: env(safe-area-inset-top, 0px);
        left: 0;
        right: 0;
        height: 36px;
        z-index: 9989;
        pointer-events: none;
        overflow: hidden;
      }
      #navisuite-winter-frost svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      #navisuite-winter-frost .xmas-snow-cap {
        fill: rgba(224, 242, 254, 0.13);
      }
      #navisuite-winter-frost .xmas-wire {
        fill: none;
        stroke: rgba(34, 92, 68, 0.82);
        stroke-width: 2.2;
        stroke-linecap: round;
      }
      #navisuite-winter-frost .xmas-wire-highlight {
        fill: none;
        stroke: rgba(167, 243, 208, 0.28);
        stroke-width: 0.9;
        stroke-dasharray: 4 7;
      }
      #navisuite-winter-frost .xmas-socket {
        fill: #14532d;
      }
      #navisuite-winter-frost .xmas-holly-leaf {
        fill: #15803d;
        opacity: 0.85;
      }
      #navisuite-winter-frost .xmas-holly-berry {
        fill: #ef4444;
      }
      #navisuite-winter-frost .xmas-bulb {
        transform-box: fill-box;
        transform-origin: center;
      }
      #navisuite-winter-frost .xmas-halo {
        opacity: 0.34;
      }

      @keyframes ns-xmas-twinkle-a {
        0%, 100% { opacity: 0.96; }
        50% { opacity: 0.48; }
      }
      @keyframes ns-xmas-twinkle-b {
        0%, 100% { opacity: 0.52; }
        50% { opacity: 0.98; }
      }
      @keyframes ns-xmas-twinkle-c {
        0%, 100% { opacity: 0.85; }
        35% { opacity: 0.42; }
        70% { opacity: 1; }
      }

      html.navisuite-winter-snow #navisuite-winter-frost .xmas-twinkle-1 {
        animation: ns-xmas-twinkle-a 2.9s ease-in-out infinite !important;
        animation-duration: 2.9s !important;
        animation-iteration-count: infinite !important;
      }
      html.navisuite-winter-snow #navisuite-winter-frost .xmas-twinkle-2 {
        animation: ns-xmas-twinkle-b 3.4s ease-in-out infinite !important;
        animation-duration: 3.4s !important;
        animation-iteration-count: infinite !important;
      }
      html.navisuite-winter-snow #navisuite-winter-frost .xmas-twinkle-3 {
        animation: ns-xmas-twinkle-c 4.1s ease-in-out infinite !important;
        animation-duration: 4.1s !important;
        animation-iteration-count: infinite !important;
      }

      html.navisuite-light #navisuite-winter-frost .xmas-snow-cap {
        fill: rgba(147, 197, 253, 0.18);
      }
      html.navisuite-light #navisuite-winter-frost .xmas-wire {
        stroke: rgba(22, 101, 52, 0.72);
      }
      html.navisuite-light #navisuite-winter-frost .xmas-halo {
        opacity: 0.24;
      }

      /* Tela neve + pulviscolo dorato */
      #navisuite-snow-canvas {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 9990;
        pointer-events: none;
        display: block;
      }

      /* ===== Manto di neve soffice in fondo alla pagina + Abeti + Sciatore ===== */
      #navisuite-snow-ground {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: calc(66px + env(safe-area-inset-bottom, 0px));
        z-index: 9988;
        pointer-events: none;
        overflow: hidden;
      }
      #navisuite-snow-ground .snow-ground-hills {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 100%;
        display: block;
        filter: drop-shadow(0 -3px 10px rgba(186, 230, 253, 0.14));
      }
      #navisuite-snow-ground .snow-hill-back {
        fill: rgba(186, 230, 253, 0.16);
      }
      #navisuite-snow-ground .snow-hill-mid {
        fill: rgba(226, 243, 255, 0.34);
      }
      #navisuite-snow-ground .snow-hill-front {
        fill: rgba(248, 252, 255, 0.52);
      }
      #navisuite-snow-ground .snow-crest {
        fill: none;
        stroke: rgba(214, 240, 255, 0.62);
        stroke-width: 1.5;
      }
      #navisuite-snow-ground .snow-glint {
        fill: #ffffff;
        opacity: 0.72;
      }

      /* Abeti innevati a proporzioni fisse (mai schiacciati su mobile) */
      #navisuite-snow-ground .snow-pines {
        position: absolute;
        bottom: calc(13px + env(safe-area-inset-bottom, 0px));
        width: 64px;
        height: 50px;
        display: block;
        pointer-events: none;
        opacity: 0.78;
      }
      #navisuite-snow-ground .snow-pines-left {
        left: 8px;
      }
      #navisuite-snow-ground .snow-pines-right {
        right: 8px;
        transform: scaleX(-1);
      }
      #navisuite-snow-ground .snow-pine-body {
        fill: #0f513c;
      }
      #navisuite-snow-ground .snow-pine-body-alt {
        fill: #15674c;
      }
      #navisuite-snow-ground .snow-pine-cap {
        fill: #f0f9ff;
      }

      /* Sciatore natalizio che scia sul pendio di neve in fondo */
      #navisuite-skier {
        position: absolute;
        left: 16%;
        bottom: calc(17px + env(safe-area-inset-bottom, 0px));
        width: 44px;
        height: 38px;
        z-index: 3;
        pointer-events: none;
        filter: drop-shadow(0 3px 4px rgba(5, 22, 42, 0.34));
        will-change: left, transform;
      }
      #navisuite-skier svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      #navisuite-skier .skier-spray {
        opacity: 0;
      }

      @keyframes ns-skier-glide {
        0% {
          left: -58px;
          transform: translateY(-10px) rotate(10deg);
          opacity: 0;
        }
        5% {
          opacity: 1;
        }
        20% {
          left: 18%;
          transform: translateY(2px) rotate(6deg);
        }
        38% {
          left: 40%;
          transform: translateY(-2px) rotate(-4deg);
        }
        55% {
          left: 64%;
          transform: translateY(3px) rotate(8deg);
        }
        72% {
          left: 88%;
          transform: translateY(-5px) rotate(-5deg);
          opacity: 1;
        }
        82% {
          left: calc(100% + 56px);
          transform: translateY(-11px) rotate(4deg);
          opacity: 0;
        }
        100% {
          left: calc(100% + 56px);
          transform: translateY(-11px) rotate(4deg);
          opacity: 0;
        }
      }

      @keyframes ns-skier-spray {
        0%, 100% { opacity: 0.25; transform: translate(0, 0) scale(0.85); }
        50% { opacity: 0.9; transform: translate(-4px, -2px) scale(1.15); }
      }

      html.navisuite-winter-snow #navisuite-skier {
        animation: ns-skier-glide 13.5s linear infinite !important;
        animation-duration: 13.5s !important;
        animation-iteration-count: infinite !important;
      }
      html.navisuite-winter-snow #navisuite-skier .skier-spray {
        opacity: 0.78;
        animation: ns-skier-spray 0.55s ease-in-out infinite !important;
        animation-duration: 0.55s !important;
        animation-iteration-count: infinite !important;
      }

      html.navisuite-light #navisuite-snow-ground .snow-ground-hills {
        filter: drop-shadow(0 -3px 10px rgba(37, 99, 175, 0.2));
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-back {
        fill: rgba(125, 185, 240, 0.28);
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-mid {
        fill: rgba(186, 222, 248, 0.48);
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-front {
        fill: rgba(235, 246, 255, 0.72);
      }
      html.navisuite-light #navisuite-snow-ground .snow-crest {
        stroke: rgba(56, 139, 205, 0.62);
      }

      @media (max-width: 640px) {
        #navisuite-snow-ground {
          height: calc(50px + env(safe-area-inset-bottom, 0px));
        }
        #navisuite-snow-ground .snow-pines {
          bottom: calc(9px + env(safe-area-inset-bottom, 0px));
          width: 50px;
          height: 40px;
        }
        #navisuite-skier {
          bottom: calc(10px + env(safe-area-inset-bottom, 0px));
          width: 36px;
          height: 31px;
        }
      }

      /* Spazio extra sotto il footer per lasciare libero il manto innevato e lo sciatore */
      html.navisuite-winter #navisuite-support-footer {
        margin-bottom: calc(76px + env(safe-area-inset-bottom, 0px)) !important;
      }

      /* ===== Accumuli di neve soffici e paffuti ===== */

      /* 1. Bordo inferiore delle intestazioni (es. sotto "Prova ora" in Il mio turno):
            accumulo di neve soffice e ripetuto senza stiramenti */
      html.navisuite-winter .page-header,
      html.navisuite-winter .oggi-header,
      html.navisuite-winter .archive-header {
        position: relative;
        overflow: visible !important;
      }
      html.navisuite-winter .page-header::after,
      html.navisuite-winter .oggi-header::after,
      html.navisuite-winter .archive-header::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: -11px;
        height: 22px;
        background-image: ${SNOW_LEDGE_TILE_SVG_URI};
        background-repeat: repeat-x;
        background-size: 250px 22px;
        background-position: left bottom;
        pointer-events: none;
        z-index: 6;
        filter: drop-shadow(0 3px 5px rgba(4, 16, 32, 0.34));
      }
      html.navisuite-winter.navisuite-light .page-header::after,
      html.navisuite-winter.navisuite-light .oggi-header::after,
      html.navisuite-winter.navisuite-light .archive-header::after {
        filter: drop-shadow(0 2px 4px rgba(56, 122, 182, 0.24));
      }

      /* 2. Tetto innevato soffice sulle card principali di Login e Home */
      html.navisuite-winter .access-card,
      html.navisuite-winter .choice-card {
        position: relative;
      }
      html.navisuite-winter .access-card::before,
      html.navisuite-winter .choice-card::before {
        content: "";
        position: absolute;
        top: -11px;
        left: 16px;
        right: 16px;
        height: 20px;
        background-image: ${SNOW_LEDGE_TILE_SVG_URI};
        background-repeat: repeat-x;
        background-size: 240px 20px;
        background-position: center bottom;
        pointer-events: none;
        z-index: 4;
        filter: drop-shadow(0 3px 5px rgba(4, 16, 32, 0.32));
      }

      /* 3. Cumulo di neve paffuto sopra la pastiglia "OGGI" in Il mio turno */
      html.navisuite-winter .mt-oggi {
        overflow: visible !important;
      }
      html.navisuite-winter .mt-oggi::before {
        content: "";
        position: absolute;
        top: -7px;
        left: 50%;
        width: 36px;
        height: 12px;
        transform: translateX(-50%);
        background-image: ${SNOW_ICON_CAP_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 4;
        filter: drop-shadow(0 2px 2px rgba(4, 18, 32, 0.36));
      }

      /* 4. Piccoli cumuli di neve posati sopra alcune icone quadrate del menu e della Home
            (mai strisce piatte sopra i testi o i bordi dei riquadri) */
      html.navisuite-winter #navisuite-popup .ns-grid-main .ns-tile:nth-child(odd) > span,
      html.navisuite-winter #navisuite-popup .ns-grid-main .ns-tile:nth-child(4) > span,
      html.navisuite-winter #navisuite-popup .ns-grid-small .ns-tile:nth-child(3n+1) > span,
      html.navisuite-winter #appChoice .app-card.primo .app-icon,
      html.navisuite-winter #appChoice .app-card:nth-child(3n+2) .app-icon {
        position: relative !important;
        overflow: visible !important;
      }
      html.navisuite-winter #navisuite-popup .ns-grid-main .ns-tile:nth-child(odd) > span::before,
      html.navisuite-winter #navisuite-popup .ns-grid-main .ns-tile:nth-child(4) > span::before,
      html.navisuite-winter #navisuite-popup .ns-grid-small .ns-tile:nth-child(3n+1) > span::before,
      html.navisuite-winter #appChoice .app-card.primo .app-icon::before,
      html.navisuite-winter #appChoice .app-card:nth-child(3n+2) .app-icon::before {
        content: "";
        position: absolute;
        top: -7px;
        left: -3px;
        right: -3px;
        height: 13px;
        background-image: ${SNOW_ICON_CAP_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 3;
        filter: drop-shadow(0 2px 3px rgba(4, 16, 32, 0.36));
      }
      html.navisuite-winter #navisuite-popup .ns-grid-main .ns-tile:nth-child(4) > span::before,
      html.navisuite-winter #appChoice .app-card:nth-child(6n+2) .app-icon::before {
        transform: scaleX(-1);
      }

      /* 5. Cappuccetto di neve paffuto sul pulsante menu ☰ */
      html.navisuite-winter #navisuite-header-menu {
        overflow: visible !important;
      }
      html.navisuite-winter #navisuite-header-menu::before {
        content: "";
        position: absolute;
        top: -8px;
        left: -1px;
        right: -1px;
        height: 14px;
        background-image: ${SNOW_ICON_CAP_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 2;
        filter: drop-shadow(0 2px 3px rgba(4, 16, 32, 0.42));
      }

      /* Riflesso oro e brina sulle card principali e intestazioni (senza toccare colori operativi) */
      html.navisuite-winter:not(.navisuite-light) .access-card,
      html.navisuite-winter:not(.navisuite-light) .choice-card,
      html.navisuite-winter:not(.navisuite-light) .oggi-header,
      html.navisuite-winter:not(.navisuite-light) .page-header,
      html.navisuite-winter:not(.navisuite-light) .archive-header,
      html.navisuite-winter:not(.navisuite-light) .ns-menu-dialog {
        border-color: rgba(253, 224, 130, 0.28) !important;
        box-shadow:
          0 22px 48px rgba(2, 10, 22, 0.52),
          inset 0 1px 0 rgba(254, 243, 199, 0.28) !important;
      }

      html.navisuite-winter.navisuite-light .access-card,
      html.navisuite-winter.navisuite-light .choice-card,
      html.navisuite-winter.navisuite-light .oggi-header,
      html.navisuite-winter.navisuite-light .page-header,
      html.navisuite-winter.navisuite-light .archive-header,
      html.navisuite-winter.navisuite-light .ns-menu-dialog {
        border-color: rgba(217, 119, 6, 0.34) !important;
        box-shadow:
          0 14px 32px rgba(25, 65, 105, 0.1),
          inset 0 2px 0 rgba(255, 255, 255, 0.94) !important;
      }

      /* Cappellino di Babbo Natale sull'icona "N" di NaviSuite */
      html.navisuite-winter .login-brand span,
      html.navisuite-winter .portal-brand span,
      html.navisuite-winter .shared-brand-mark {
        position: relative !important;
        overflow: visible !important;
      }
      html.navisuite-winter .login-brand span::before,
      html.navisuite-winter .portal-brand span::before,
      html.navisuite-winter .shared-brand-mark::before {
        content: "";
        position: absolute;
        top: -13px;
        left: -6px;
        width: 26px;
        height: 22px;
        background-image: ${SANTA_HAT_SVG_URI};
        background-size: contain;
        background-repeat: no-repeat;
        transform: rotate(-14deg);
        pointer-events: none;
        filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35));
        z-index: 2;
      }

      /* Accenti festivi su brand, saluto Home, pulsante menu e footer */
      html.navisuite-winter .login-brand::after,
      html.navisuite-winter .portal-brand::after {
        content: "🎄";
        margin-left: 4px;
        font-size: 0.98em;
        filter: drop-shadow(0 0 8px rgba(253, 224, 130, 0.45));
      }
      html.navisuite-winter #appChoice .eyebrow::after {
        content: "  ·  🎄 BUONE FESTE ✨";
        color: #fde68a;
        letter-spacing: 0.13em;
        text-shadow: 0 0 12px rgba(251, 191, 36, 0.35);
      }
      html.navisuite-winter.navisuite-light #appChoice .eyebrow::after {
        color: #b45309;
        text-shadow: none;
      }

      html.navisuite-winter:not(.navisuite-light) #navisuite-header-menu {
        border-color: rgba(253, 224, 130, 0.68) !important;
        background: linear-gradient(150deg, #133544, #0c2233) !important;
        color: #fef3c7 !important;
        box-shadow: 0 0 14px rgba(251, 191, 36, 0.22);
      }

      html.navisuite-winter:not(.navisuite-light) .ns-menu-dialog {
        background:
          radial-gradient(460px 180px at 14% 0%, rgba(251, 191, 36, 0.1), transparent 70%),
          radial-gradient(420px 180px at 88% 0%, rgba(220, 38, 38, 0.09), transparent 70%),
          linear-gradient(165deg, #0e283b, #081a29) !important;
      }

      html.navisuite-winter:not(.navisuite-light) #navisuite-support-footer {
        border-top-color: rgba(253, 224, 130, 0.28);
        border-bottom-color: rgba(253, 224, 130, 0.16);
      }
      html.navisuite-winter:not(.navisuite-light) #navisuite-support-footer a {
        border-color: rgba(253, 224, 130, 0.52);
        background: rgba(251, 191, 36, 0.12);
        color: #fef3c7;
      }
      html.navisuite-winter:not(.navisuite-light) #navisuite-support-footer a:hover {
        background: rgba(251, 191, 36, 0.22);
        border-color: #fde68a;
      }

      /* Pulsante rapido natalizio nel menu unificato */
      .ns-menu-head-actions {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex: none;
      }
      .ns-winter-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: 44px;
        padding: 0 12px;
        border: 1px solid rgba(253, 224, 130, 0.48);
        border-radius: 14px;
        background: rgba(251, 191, 36, 0.13);
        color: #fef3c7;
        font: 800 13px/1 Manrope, system-ui, sans-serif;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
      }
      .ns-winter-toggle:hover {
        background: rgba(251, 191, 36, 0.24);
        border-color: #fde68a;
      }
      .ns-winter-toggle[data-mode="off"] {
        border-color: rgba(148, 163, 184, 0.34);
        background: rgba(255, 255, 255, 0.05);
        color: #94a3b8;
      }
      .ns-winter-toggle[data-mode="frost"] {
        border-color: rgba(186, 230, 253, 0.42);
        background: rgba(125, 211, 252, 0.1);
        color: #e0f2fe;
      }
      html.navisuite-light .ns-winter-toggle {
        border-color: #f59e0b;
        background: #fef3c7;
        color: #92400e;
      }
      html.navisuite-light .ns-winter-toggle[data-mode="frost"] {
        border-color: #93c5fd;
        background: #e0f2fe;
        color: #0369a1;
      }
      html.navisuite-light .ns-winter-toggle[data-mode="off"] {
        border-color: #cbd5e1;
        background: #f1f5f9;
        color: #64748b;
      }

      /* Card impostazioni Veste Natalizia */
      #${SETTINGS_CARD_ID} .winter-options {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin-top: 12px;
      }
      #${SETTINGS_CARD_ID} .winter-opt {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        padding: 13px 12px;
        border: 1px solid rgba(253, 224, 130, 0.24);
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.03);
        color: inherit;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
      }
      #${SETTINGS_CARD_ID} .winter-opt:hover {
        border-color: rgba(253, 224, 130, 0.52);
        background: rgba(251, 191, 36, 0.08);
      }
      #${SETTINGS_CARD_ID} .winter-opt[aria-pressed="true"] {
        border-color: #fbbf24;
        background: rgba(251, 191, 36, 0.16);
        box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.34);
      }
      #${SETTINGS_CARD_ID} .winter-opt-icon {
        font-size: 20px;
        line-height: 1;
      }
      #${SETTINGS_CARD_ID} .winter-opt strong {
        font-size: 14px;
        line-height: 1.2;
      }
      #${SETTINGS_CARD_ID} .winter-opt small {
        font-size: 12px;
        line-height: 1.35;
        opacity: 0.78;
      }
      html.navisuite-light #${SETTINGS_CARD_ID} .winter-opt {
        background: #f8fbfd;
        border-color: #d6cbb8;
        color: #17323a;
      }
      html.navisuite-light #${SETTINGS_CARD_ID} .winter-opt[aria-pressed="true"] {
        background: #fef3c7;
        border-color: #d97706;
        box-shadow: 0 0 0 1px rgba(217, 119, 6, 0.25);
      }
      @media (max-width: 640px) {
        #${SETTINGS_CARD_ID} .winter-options {
          grid-template-columns: 1fr;
        }
      }

      /* Stampa */
      @media print {
        #navisuite-snow-canvas,
        #navisuite-winter-frost,
        #navisuite-snow-ground,
        #${MENU_TOGGLE_ID},
        .login-brand span::before,
        .portal-brand span::before,
        .shared-brand-mark::before,
        .access-card::before,
        .choice-card::before,
        .page-header::after,
        .oggi-header::after,
        .archive-header::after,
        .mt-oggi::before,
        #navisuite-popup .ns-tile > span::before,
        #appChoice .app-card .app-icon::before,
        #navisuite-header-menu::before {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function buildGarlandSvg() {
    // 4 archi di filo natalizio su viewBox 1440x40 con lucine calde e rametti di agrifoglio
    const bulbSpecs = [
      { x: 60,  y: 12, color: '#fbbf24', tw: 1 },
      { x: 145, y: 19, color: '#f87171', tw: 2 },
      { x: 230, y: 17, color: '#34d399', tw: 3 },
      { x: 315, y: 10, color: '#7dd3fc', tw: 1 },
      { x: 420, y: 12, color: '#f87171', tw: 2 },
      { x: 510, y: 19, color: '#fbbf24', tw: 3 },
      { x: 600, y: 17, color: '#fb923c', tw: 1 },
      { x: 685, y: 10, color: '#34d399', tw: 2 },
      { x: 780, y: 12, color: '#7dd3fc', tw: 3 },
      { x: 870, y: 19, color: '#fbbf24', tw: 1 },
      { x: 960, y: 17, color: '#f87171', tw: 2 },
      { x: 1045, y: 10, color: '#34d399', tw: 3 },
      { x: 1140, y: 12, color: '#fb923c', tw: 1 },
      { x: 1230, y: 19, color: '#fbbf24', tw: 2 },
      { x: 1320, y: 17, color: '#f87171', tw: 3 },
      { x: 1395, y: 11, color: '#7dd3fc', tw: 1 }
    ];

    const hollyAnchors = [360, 720, 1080];

    const bulbsMarkup = bulbSpecs.map((b) =>
      '<g class="xmas-bulb xmas-twinkle-' + b.tw + '">' +
      '<circle class="xmas-halo" cx="' + b.x + '" cy="' + (b.y + 8) + '" r="10.5" fill="' + b.color + '"/>' +
      '<rect class="xmas-socket" x="' + (b.x - 2) + '" y="' + b.y + '" width="4" height="4" rx="1"/>' +
      '<ellipse cx="' + b.x + '" cy="' + (b.y + 8) + '" rx="3.3" ry="5" fill="' + b.color + '"/>' +
      '<ellipse cx="' + (b.x - 1) + '" cy="' + (b.y + 6.5) + '" rx="1" ry="1.8" fill="#ffffff" opacity="0.72"/>' +
      '</g>'
    ).join('');

    const hollyMarkup = hollyAnchors.map((hx) =>
      '<g transform="translate(' + hx + ', 5)">' +
      '<ellipse class="xmas-holly-leaf" cx="-8" cy="2" rx="7.5" ry="3.4" transform="rotate(-18 -8 2)"/>' +
      '<ellipse class="xmas-holly-leaf" cx="8" cy="2" rx="7.5" ry="3.4" transform="rotate(18 8 2)"/>' +
      '<circle class="xmas-holly-berry" cx="-2.4" cy="4.2" r="2.2"/>' +
      '<circle class="xmas-holly-berry" cx="2.4" cy="4.2" r="2.2"/>' +
      '<circle class="xmas-holly-berry" cx="0" cy="1.6" r="2.2"/>' +
      '</g>'
    ).join('');

    return (
      '<svg viewBox="0 0 1440 40" preserveAspectRatio="xMidYMin slice" focusable="false">' +
      '<path class="xmas-snow-cap" d="M0,0 L1440,0 L1440,6 C1340,12 1260,3 1160,9 C1040,14 960,4 840,10 C720,14 620,4 500,10 C380,14 280,4 160,10 C80,13 30,6 0,9 Z"/>' +
      '<path class="xmas-wire" d="M0,4 Q180,26 360,5 Q540,26 720,5 Q900,26 1080,5 Q1260,26 1440,4"/>' +
      '<path class="xmas-wire-highlight" d="M0,4 Q180,26 360,5 Q540,26 720,5 Q900,26 1080,5 Q1260,26 1440,4"/>' +
      bulbsMarkup +
      hollyMarkup +
      '</svg>'
    );
  }

  function ensureFrostRim() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById(FROST_ID)) return;
    const rim = document.createElement('div');
    rim.id = FROST_ID;
    rim.setAttribute('aria-hidden', 'true');
    rim.innerHTML = buildGarlandSvg();
    document.body.appendChild(rim);
  }

  function removeFrostRim() {
    if (typeof document === 'undefined') return;
    const rim = document.getElementById(FROST_ID);
    if (rim) rim.remove();
  }

  function buildPinesSvg(cls) {
    return (
      '<svg class="snow-pines ' + cls + '" viewBox="0 0 74 58" focusable="false">' +
      // Abete principale con neve sui rami
      '<rect x="20" y="45" width="5" height="10" rx="1.5" fill="#5c3a21"/>' +
      '<polygon class="snow-pine-body" points="22.5,4 6,27 39,27"/>' +
      '<polygon class="snow-pine-body" points="22.5,16 3,40 42,40"/>' +
      '<polygon class="snow-pine-body" points="22.5,27 1,49 44,49"/>' +
      '<path class="snow-pine-cap" d="M22.5,4 L14,16 C18,14 27,14 31,16 Z"/>' +
      '<path class="snow-pine-cap" d="M22.5,16 L11,28 C16,25 29,25 34,28 Z"/>' +
      '<path class="snow-pine-cap" d="M22.5,28 L10,39 C16,36 29,36 35,39 Z"/>' +
      // Abete più piccolo accanto
      '<rect x="52" y="47" width="4" height="8" rx="1.2" fill="#5c3a21"/>' +
      '<polygon class="snow-pine-body-alt" points="54,18 41,37 67,37"/>' +
      '<polygon class="snow-pine-body-alt" points="54,28 38,49 70,49"/>' +
      '<path class="snow-pine-cap" d="M54,18 L47,28 C50,26 58,26 61,28 Z"/>' +
      '<path class="snow-pine-cap" d="M54,28 L45,38 C49,36 59,36 63,38 Z"/>' +
      '</svg>'
    );
  }

  function buildSkierSvg() {
    // Sciatore natalizio con giacca rossa, sciarpa dorata, cappellino e spruzzo di neve
    return (
      '<div id="navisuite-skier" aria-hidden="true">' +
      '<svg viewBox="0 0 56 46" focusable="false">' +
      // Spruzzo di neve dietro gli sci
      '<g class="skier-spray">' +
      '<circle cx="7" cy="36" r="2.6" fill="#ffffff" opacity="0.88"/>' +
      '<circle cx="12" cy="33" r="1.9" fill="#e0f2fe" opacity="0.82"/>' +
      '<circle cx="4" cy="32" r="1.5" fill="#ffffff" opacity="0.72"/>' +
      '</g>' +
      // Sci (due lame con punta ricurva in avanti)
      '<path d="M9,39 L44,41 C48,41 50,39 51,36" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M13,36 L47,38 C51,38 53,36 54,33" fill="none" stroke="#0284c7" stroke-width="2.4" stroke-linecap="round"/>' +
      // Bastoncino posteriore
      '<line x1="25" y1="22" x2="10" y2="31" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="12.5" cy="29.6" r="1.8" fill="none" stroke="#e2e8f0" stroke-width="1.1"/>' +
      // Gambe in piega da discesa
      '<path d="M24,27 L31,32 L26,37" fill="none" stroke="#1e293b" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M27,27 L35,31 L31,36" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      // Sciarpa dorata al vento
      '<path d="M29,17 C22,16 17,19 12,17" fill="none" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>' +
      // Giacca rossa natalizia
      '<path d="M23,26 C24,19 29,16 35,18 L34,27 Z" fill="#ef4444" stroke="#b91c1c" stroke-width="0.9" stroke-linejoin="round"/>' +
      // Braccio proteso in avanti + bastoncino anteriore
      '<path d="M32,20 L40,24" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>' +
      '<line x1="40" y1="24" x2="29" y2="35" stroke="#e2e8f0" stroke-width="1.5" stroke-linecap="round"/>' +
      // Testa + mascherina
      '<circle cx="36.5" cy="13.5" r="4.2" fill="#fed7aa"/>' +
      '<rect x="37.4" y="11.8" width="3.8" height="2.4" rx="1.1" fill="#0f172a"/>' +
      // Cappellino di Babbo Natale / berretto rosso con pom-pom bianco
      '<path d="M32,12 C33,7 39,6 42,10 C39,10 35,11 32,12 Z" fill="#dc2626"/>' +
      '<path d="M32.5,11.5 C30,9.5 28,9.5 26.5,11" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>' +
      '<rect x="31.5" y="10.8" width="9.8" height="2.2" rx="1.1" fill="#ffffff"/>' +
      '<circle cx="26.2" cy="11.2" r="2" fill="#ffffff"/>' +
      '</svg>' +
      '</div>'
    );
  }

  function buildSnowGroundMarkup() {
    // Manto innevato soffice su tutta la larghezza + abeti a proporzioni fisse + sciatore
    const hillsSvg =
      '<svg class="snow-ground-hills" viewBox="0 0 1440 86" preserveAspectRatio="none" focusable="false">' +
      '<path class="snow-hill-back" d="M0,86 L0,28 C140,12 290,42 460,44 C640,46 780,28 960,40 C1140,52 1300,16 1440,26 L1440,86 Z"/>' +
      '<path class="snow-hill-mid" d="M0,86 L0,40 C170,22 330,56 520,52 C700,48 860,60 1050,48 C1220,38 1340,28 1440,38 L1440,86 Z"/>' +
      '<path class="snow-hill-front" d="M0,86 L0,52 C110,40 230,62 380,60 C540,58 670,68 835,62 C995,56 1130,66 1275,52 C1350,45 1405,44 1440,50 L1440,86 Z"/>' +
      '<path class="snow-crest" d="M0,52 C110,40 230,62 380,60 C540,58 670,68 835,62 C995,56 1130,66 1275,52 C1350,45 1405,44 1440,50"/>' +
      '<circle class="snow-glint" cx="185" cy="64" r="1.8"/>' +
      '<circle class="snow-glint" cx="465" cy="68" r="1.5"/>' +
      '<circle class="snow-glint" cx="760" cy="70" r="1.7"/>' +
      '<circle class="snow-glint" cx="1070" cy="67" r="1.5"/>' +
      '<circle class="snow-glint" cx="1290" cy="60" r="1.8"/>' +
      '</svg>';

    return (
      hillsSvg +
      buildPinesSvg('snow-pines-left') +
      buildPinesSvg('snow-pines-right') +
      buildSkierSvg()
    );
  }

  function ensureSnowGround() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById(GROUND_ID)) return;
    const ground = document.createElement('div');
    ground.id = GROUND_ID;
    ground.setAttribute('aria-hidden', 'true');
    ground.innerHTML = buildSnowGroundMarkup();
    document.body.appendChild(ground);
  }

  function removeSnowGround() {
    if (typeof document === 'undefined') return;
    const ground = document.getElementById(GROUND_ID);
    if (ground) ground.remove();
  }

  function computeFlakeCount(w, h) {
    const area = Math.max(1, w * h);
    // Densità equilibrata e festosa: ~38 fiocchi su smartphone, ~74 su desktop
    const raw = Math.round(area / 19500);
    return Math.max(30, Math.min(78, raw));
  }

  function createFlake(w, h, randomY) {
    const depth = Math.random();
    // 3 piani: sfondo piccolo e lento, medio morbido, primo piano cristallino + scintille oro natalizio
    const layer = depth < 0.46 ? 0 : (depth < 0.84 ? 1 : 2);
    const goldSparkle = layer !== 2 && Math.random() < 0.13;
    const radius = goldSparkle
      ? 1.2 + Math.random() * 1.3
      : layer === 0
        ? 0.9 + Math.random() * 0.9
        : layer === 1
          ? 1.7 + Math.random() * 1.3
          : 2.9 + Math.random() * 1.6;
    const speedY = goldSparkle
      ? 12 + Math.random() * 14
      : layer === 0
        ? 14 + Math.random() * 14
        : layer === 1
          ? 25 + Math.random() * 18
          : 36 + Math.random() * 20;
    const alpha = goldSparkle
      ? 0.34 + Math.random() * 0.34
      : layer === 0
        ? 0.24 + Math.random() * 0.18
        : layer === 1
          ? 0.38 + Math.random() * 0.24
          : 0.52 + Math.random() * 0.26;

    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -radius * 3 - Math.random() * 40,
      r: radius,
      vy: speedY,
      vxBase: (Math.random() - 0.5) * (layer === 0 ? 6 : 12),
      swayAmp: (layer === 0 ? 8 : layer === 1 ? 16 : 22) * (0.5 + Math.random() * 0.8),
      swayFreq: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      alpha,
      goldSparkle,
      twinkleFreq: 1.5 + Math.random() * 2.2,
      crystal: layer === 2 && !goldSparkle && Math.random() < 0.68,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.65
    };
  }

  function resizeCanvas() {
    if (!canvasEl || !ctx) return;
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    viewportW = Math.max(1, root.innerWidth || document.documentElement.clientWidth || 360);
    viewportH = Math.max(1, root.innerHeight || document.documentElement.clientHeight || 640);
    canvasEl.width = Math.round(viewportW * dpr);
    canvasEl.height = Math.round(viewportH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = computeFlakeCount(viewportW, viewportH);
    if (snowFlakes.length === 0) {
      for (let i = 0; i < target; i++) {
        snowFlakes.push(createFlake(viewportW, viewportH, true));
      }
    } else if (snowFlakes.length < target) {
      while (snowFlakes.length < target) {
        snowFlakes.push(createFlake(viewportW, viewportH, true));
      }
    } else if (snowFlakes.length > target) {
      snowFlakes.length = target;
    }
  }

  function drawCrystal(c, x, y, r, rot, color) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.strokeStyle = color;
    c.lineWidth = Math.max(0.85, r * 0.22);
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3;
      const dx = Math.cos(angle) * r;
      const dy = Math.sin(angle) * r;
      c.moveTo(-dx, -dy);
      c.lineTo(dx, dy);
    }
    // Piccole punte cristalline sui fiocchi più grandi
    if (r >= 3.8) {
      const branchPos = r * 0.58;
      const branchLen = r * 0.28;
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        const bx = Math.cos(angle) * branchPos;
        const by = Math.sin(angle) * branchPos;
        for (const side of [-0.55, 0.55]) {
          const a = angle + side;
          c.moveTo(bx, by);
          c.lineTo(bx + Math.cos(a) * branchLen, by + Math.sin(a) * branchLen);
        }
      }
    }
    c.stroke();
    c.restore();
  }

  function drawSparkle(c, x, y, r, color) {
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -r * 1.9);
    c.lineTo(r * 0.45, -r * 0.45);
    c.lineTo(r * 1.9, 0);
    c.lineTo(r * 0.45, r * 0.45);
    c.lineTo(0, r * 1.9);
    c.lineTo(-r * 0.45, r * 0.45);
    c.lineTo(-r * 1.9, 0);
    c.lineTo(-r * 0.45, -r * 0.45);
    c.closePath();
    c.fill();
    c.restore();
  }

  function tickSnow(now) {
    if (!canvasEl || !ctx) return;
    if (document.hidden) {
      rafId = null;
      return;
    }

    const dt = lastFrameTime ? Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000)) : 0.016;
    lastFrameTime = now;
    windTime += dt;

    ctx.clearRect(0, 0, viewportW, viewportH);

    const light = isLightMode();
    const gust = Math.sin(windTime * 0.28) * 10 + Math.sin(windTime * 0.71) * 4;

    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      const sway = Math.sin(windTime * f.swayFreq + f.phase) * f.swayAmp;
      f.y += f.vy * dt;
      f.x += (f.vxBase + gust * 0.35 + sway * 0.35) * dt;
      if (f.crystal) f.rot += f.rotSpeed * dt;

      if (f.y > viewportH + f.r * 3) {
        snowFlakes[i] = createFlake(viewportW, viewportH, false);
        continue;
      }
      if (f.x < -12) f.x = viewportW + 10;
      else if (f.x > viewportW + 12) f.x = -10;

      if (f.goldSparkle) {
        const pulse = 0.55 + 0.45 * Math.sin(windTime * f.twinkleFreq + f.phase);
        const alpha = (f.alpha * pulse * (light ? 0.78 : 1)).toFixed(3);
        const goldColor = light
          ? 'rgba(217, 119, 6, ' + alpha + ')'
          : 'rgba(253, 230, 138, ' + alpha + ')';
        drawSparkle(ctx, f.x, f.y, f.r, goldColor);
        continue;
      }

      const color = light
        ? 'rgba(37, 122, 198, ' + (f.alpha * 0.9).toFixed(3) + ')'
        : 'rgba(236, 248, 255, ' + f.alpha.toFixed(3) + ')';

      if (f.crystal) {
        drawCrystal(ctx, f.x, f.y, f.r * 1.18, f.rot, color);
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    rafId = root.requestAnimationFrame(tickSnow);
  }

  function startSnow() {
    if (typeof document === 'undefined' || !document.body) return;
    if (typeof root.requestAnimationFrame !== 'function') return;
    if (canvasEl) {
      if (!rafId && !document.hidden) {
        lastFrameTime = 0;
        rafId = root.requestAnimationFrame(tickSnow);
      }
      return;
    }

    canvasEl = document.createElement('canvas');
    canvasEl.id = CANVAS_ID;
    canvasEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvasEl);

    try {
      ctx = canvasEl.getContext('2d');
    } catch (_) {
      ctx = null;
    }
    if (!ctx) {
      stopSnow();
      return;
    }

    snowFlakes = [];
    resizeCanvas();

    resizeHandler = () => resizeCanvas();
    visibilityHandler = () => {
      if (!document.hidden && canvasEl && !rafId) {
        lastFrameTime = 0;
        rafId = root.requestAnimationFrame(tickSnow);
      }
    };

    root.addEventListener('resize', resizeHandler, { passive: true });
    document.addEventListener('visibilitychange', visibilityHandler);

    lastFrameTime = 0;
    rafId = root.requestAnimationFrame(tickSnow);
  }

  function stopSnow() {
    if (rafId !== null && typeof root.cancelAnimationFrame === 'function') {
      root.cancelAnimationFrame(rafId);
    }
    rafId = null;
    lastFrameTime = 0;
    if (resizeHandler) {
      root.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
    if (visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', visibilityHandler);
      visibilityHandler = null;
    }
    if (canvasEl) {
      canvasEl.remove();
      canvasEl = null;
    } else if (typeof document !== 'undefined') {
      const orphan = document.getElementById(CANVAS_ID);
      if (orphan) orphan.remove();
    }
    ctx = null;
    snowFlakes = [];
  }

  function modeLabel(mode) {
    if (mode === 'frost') return 'Solo tema';
    if (mode === 'off') return 'Spento';
    return 'Natale';
  }

  function nextQuickMode(mode) {
    if (mode === 'auto') return 'frost';
    if (mode === 'frost') return 'off';
    return 'auto';
  }

  function syncMenuToggle(state) {
    if (typeof document === 'undefined') return;
    const popup = document.getElementById('navisuite-popup');
    if (!popup) return;
    const head = popup.querySelector('.ns-menu-head');
    if (!head) return;

    let btn = document.getElementById(MENU_TOGGLE_ID);
    if (!state.inSeason) {
      if (btn) btn.remove();
      return;
    }

    if (!btn) {
      const closeBtn = head.querySelector('.ns-menu-close');
      let actions = head.querySelector('.ns-menu-head-actions');
      if (!actions && closeBtn) {
        actions = document.createElement('div');
        actions.className = 'ns-menu-head-actions';
        closeBtn.parentNode.insertBefore(actions, closeBtn);
        actions.appendChild(closeBtn);
      }
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = MENU_TOGGLE_ID;
      btn.className = 'ns-winter-toggle';
      btn.addEventListener('click', () => {
        setMode(nextQuickMode(getMode()));
      });
      if (actions) actions.insertBefore(btn, actions.firstChild);
      else head.appendChild(btn);
    }

    btn.dataset.mode = state.mode;
    const icon = state.mode === 'off' ? '⚓' : (state.mode === 'frost' ? '✨' : '🎄');
    btn.textContent = icon + ' ' + modeLabel(state.mode);
    btn.setAttribute(
      'aria-label',
      'Veste natalizia: ' + modeLabel(state.mode) + '. Tocca per cambiare.'
    );
    btn.title = 'Veste natalizia (attiva fino al 6 gennaio): tocca per cambiare tra Natale, Solo tema e Spento';
  }

  function syncSettingsCard(state) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!document.body.classList.contains('impostazioni-page')) return;

    const existing = document.getElementById(SETTINGS_CARD_ID);
    if (!state.inSeason) {
      if (existing) existing.remove();
      return;
    }

    let card = existing;
    if (!card) {
      const main = document.querySelector('body.impostazioni-page main');
      if (!main) return;
      card = document.createElement('section');
      card.className = 'pref-card';
      card.id = SETTINGS_CARD_ID;
      card.setAttribute('aria-labelledby', 'winter-pref-title');
      card.innerHTML =
        '<div class="pref-head">' +
        '<span class="pref-num" aria-hidden="true">🎄</span>' +
        '<div>' +
        '<h2 id="winter-pref-title">Veste natalizia</h2>' +
        '<p>Lucine di Natale, accumuli di neve, sciatore e nevicata leggera, attivi automaticamente fino al 6 gennaio.</p>' +
        '</div>' +
        '</div>' +
        '<div class="winter-options" role="group" aria-labelledby="winter-pref-title">' +
        '<button type="button" class="winter-opt" data-winter-mode="auto" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">🎄</span>' +
        '<strong>Natale e neve</strong>' +
        '<small>Lucine, accumuli di neve, sciatore e fiocchi animati.</small>' +
        '</button>' +
        '<button type="button" class="winter-opt" data-winter-mode="frost" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">✨</span>' +
        '<strong>Solo tema</strong>' +
        '<small>Atmosfera natalizia con luci e sciatore fermi, senza neve animata.</small>' +
        '</button>' +
        '<button type="button" class="winter-opt" data-winter-mode="off" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">⚓</span>' +
        '<strong>Aspetto normale</strong>' +
        '<small>Disattiva la veste natalizia su questo dispositivo.</small>' +
        '</button>' +
        '</div>';

      card.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-winter-mode]');
        if (!button) return;
        setMode(button.dataset.winterMode);
      });

      const prefCol = main.querySelector('.imp-col-pref');
      if (prefCol) prefCol.appendChild(card);
      else main.appendChild(card);
    }

    card.querySelectorAll('button[data-winter-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.winterMode === state.mode));
    });
  }

  function apply(dateInput) {
    const state = computeState(dateInput);
    if (typeof document === 'undefined') return state;

    const html = document.documentElement;
    const body = document.body;

    if (state.inSeason) ensureStyles();

    if (html) {
      html.classList.toggle('navisuite-winter', state.themeActive);
      html.classList.toggle('navisuite-winter-snow', state.snowActive);
    }
    if (body) {
      body.classList.toggle('navisuite-winter', state.themeActive);
      body.classList.toggle('navisuite-winter-snow', state.snowActive);
    }

    if (state.themeActive) {
      ensureFrostRim();
      ensureSnowGround();
    } else {
      removeFrostRim();
      removeSnowGround();
    }

    if (state.snowActive) startSnow();
    else stopSnow();

    syncMenuToggle(state);
    syncSettingsCard(state);
    return state;
  }

  function init() {
    if (typeof document === 'undefined') return;
    const boot = () => {
      apply();
      // Il menu unificato viene montato da shared-menu.js con setTimeout(..., 0):
      // agganciamo il pulsante rapido appena compare nel DOM.
      setTimeout(() => syncMenuToggle(computeState()), 80);
      setTimeout(() => syncMenuToggle(computeState()), 400);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
      boot();
    }

    if (typeof root.addEventListener === 'function') {
      root.addEventListener('navisuite:simulated-date-changed', () => apply());
    }
    try {
      const mql = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
      if (mql && typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', () => apply());
      }
    } catch (_) {}
  }

  const api = {
    STORAGE_KEY,
    isHolidayDate,
    getMode,
    setMode,
    computeState,
    isActive: (dateInput) => computeState(dateInput).themeActive,
    isSnowActive: (dateInput) => computeState(dateInput).snowActive,
    refresh: apply,
    stopSnow
  };

  root.NaviWinterTheme = api;
  init();
})(typeof window !== 'undefined' ? window : globalThis);
