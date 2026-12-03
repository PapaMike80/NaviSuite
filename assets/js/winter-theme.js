/*
 * Veste Natalizia & Invernale NaviSuite (stagione festiva: 1 dicembre - 6 gennaio incluso).
 *
 * - Si attiva automaticamente dal 1° dicembre fino all'Epifania (6 gennaio incluso)
 *   e si disattiva da sola dal 7 gennaio in poi.
 * - Include:
 *     • Ghirlanda luminosa natalizia con lucine colorate soffuse in alto
 *     • Nevicata stratificata su canvas con fiocchi cristallini e pulviscolo dorato
 *     • Cappellino di Babbo Natale sull'icona "N" di NaviSuite
 *     • Atmosfera notturna invernale con accenti oro caldo e riflessi di brina
 * - Rispetta la data simulata di NaviDate (per prove admin da Impostazioni)
 *   e la preferenza di sistema prefers-reduced-motion.
 * - Consente a ogni utente di scegliere tra:
 *     'auto'  -> veste natalizia completa con neve e lucine animate
 *     'frost' -> solo veste natalizia (luci fisse, senza neve animata)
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

  // Accumulo di neve soffice largo (per tetto di card principali e intestazioni)
  const SNOW_CAP_WIDE_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 22' preserveAspectRatio='none'%3E" +
    "%3Cpath d='M4,15 C14,4 38,2 64,9 C88,15 112,2 148,5 C182,8 206,15 236,8 C264,2 294,4 316,14 C318,17 312,19 302,17 C286,14 274,21 262,16 C248,11 232,19 214,16 C194,13 176,19 158,15 C136,11 116,20 96,15 C74,10 52,19 34,15 C20,12 8,19 4,15 Z' fill='%23f8fcff'/%3E" +
    "%3Cpath d='M10,15 C24,18 38,12 56,16 C74,20 92,13 114,16 C136,19 156,12 178,16 C202,20 224,13 248,16 C270,19 290,13 310,16' fill='none' stroke='%23bae6fd' stroke-width='1.5' stroke-linecap='round' opacity='.85'/%3E" +
    "%3C/svg%3E\")";

  // Accumulo di neve compatto d'angolo (per riquadri e tessere sparse)
  const SNOW_CAP_CORNER_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 110 18' preserveAspectRatio='none'%3E" +
    "%3Cpath d='M2,13 C12,2 34,1 54,7 C70,12 86,4 106,11 C109,14 102,16 94,14 C82,11 72,17 60,13 C46,9 32,16 18,13 C10,11 4,16 2,13 Z' fill='%23f8fcff'/%3E" +
    "%3Cpath d='M7,13 C20,15 34,10 48,13 C64,16 78,11 98,14' fill='none' stroke='%23bae6fd' stroke-width='1.3' stroke-linecap='round' opacity='.85'/%3E" +
    "%3C/svg%3E\")";

  // Cappuccetto di neve per il pulsante menu ☰
  const SNOW_CAP_MINI_SVG_URI =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 14' preserveAspectRatio='none'%3E" +
    "%3Cpath d='M3,10 C9,2 20,1 28,5 C35,8 41,3 45,9 C46,12 41,13 36,11 C30,9 24,13 17,11 C11,9 5,13 3,10 Z' fill='%23f8fcff'/%3E" +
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

  function getCurrentDateParts(dateInput) {
    if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
      return {
        year: dateInput.getFullYear(),
        month: dateInput.getMonth() + 1,
        day: dateInput.getDate()
      };
    }
    if (typeof dateInput === 'string') {
      const parsed = parseIsoDate(dateInput);
      if (parsed) return parsed;
    }
    try {
      const simIso = root.NaviDate && typeof root.NaviDate.todayIso === 'function'
        ? root.NaviDate.todayIso()
        : null;
      const parsedSim = parseIsoDate(simIso);
      if (parsedSim) return parsedSim;
    } catch (_) {}
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate()
    };
  }

  /**
   * Restituisce true dal 1 dicembre al 6 gennaio (Epifania) inclusi.
   */
  function isHolidayDate(dateInput) {
    const parts = getCurrentDateParts(dateInput);
    return parts.month === 12 || (parts.month === 1 && parts.day <= 6);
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
      return { inSeason: true, themeActive: true, snowActive: !prefersReducedMotion(), mode: 'auto' };
    }
    if (override === 'force-frost') {
      return { inSeason: true, themeActive: true, snowActive: false, mode: 'frost' };
    }

    const inSeason = isHolidayDate(dateInput);
    const mode = getMode();
    if (!inSeason || mode === 'off') {
      return { inSeason, themeActive: false, snowActive: false, mode };
    }
    const snowActive = mode === 'auto' && !prefersReducedMotion();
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
        animation: ns-xmas-twinkle-a 2.9s ease-in-out infinite;
      }
      html.navisuite-winter-snow #navisuite-winter-frost .xmas-twinkle-2 {
        animation: ns-xmas-twinkle-b 3.4s ease-in-out infinite;
      }
      html.navisuite-winter-snow #navisuite-winter-frost .xmas-twinkle-3 {
        animation: ns-xmas-twinkle-c 4.1s ease-in-out infinite;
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

      /* Manto di neve soffice e collinette in fondo alla pagina */
      #navisuite-snow-ground {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: 56px;
        z-index: 9988;
        pointer-events: none;
        overflow: hidden;
        filter: drop-shadow(0 -4px 14px rgba(186, 230, 253, 0.2));
      }
      #navisuite-snow-ground svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      #navisuite-snow-ground .snow-hill-back {
        fill: rgba(186, 230, 253, 0.34);
      }
      #navisuite-snow-ground .snow-hill-mid {
        fill: rgba(226, 243, 255, 0.68);
      }
      #navisuite-snow-ground .snow-hill-front {
        fill: rgba(248, 252, 255, 0.94);
      }
      #navisuite-snow-ground .snow-crest {
        fill: none;
        stroke: rgba(186, 230, 253, 0.85);
        stroke-width: 1.5;
      }
      #navisuite-snow-ground .snow-pine {
        fill: rgba(15, 76, 58, 0.72);
      }
      #navisuite-snow-ground .snow-pine-cap {
        fill: rgba(240, 249, 255, 0.9);
      }
      #navisuite-snow-ground .snow-glint {
        fill: #ffffff;
        opacity: 0.92;
      }
      html.navisuite-light #navisuite-snow-ground {
        filter: drop-shadow(0 -3px 10px rgba(56, 130, 195, 0.16));
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-back {
        fill: rgba(147, 197, 253, 0.36);
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-mid {
        fill: rgba(214, 235, 250, 0.78);
      }
      html.navisuite-light #navisuite-snow-ground .snow-hill-front {
        fill: rgba(255, 255, 255, 0.96);
      }
      html.navisuite-light #navisuite-snow-ground .snow-crest {
        stroke: rgba(125, 185, 228, 0.72);
      }
      @media (max-width: 640px) {
        #navisuite-snow-ground {
          height: 40px;
        }
      }

      /* Spazio extra sotto il footer per non sovrapporsi al manto di neve */
      html.navisuite-winter #navisuite-support-footer {
        margin-bottom: calc(58px + env(safe-area-inset-bottom, 0px)) !important;
      }

      /* Accumuli di neve posati sui bordi superiori di card principali e intestazioni */
      html.navisuite-winter .access-card,
      html.navisuite-winter .choice-card,
      html.navisuite-winter .oggi-header,
      html.navisuite-winter .page-header,
      html.navisuite-winter .archive-header {
        position: relative;
      }
      html.navisuite-winter .access-card::before,
      html.navisuite-winter .choice-card::before,
      html.navisuite-winter .oggi-header::before,
      html.navisuite-winter .page-header::before,
      html.navisuite-winter .archive-header::before {
        content: "";
        position: absolute;
        top: -10px;
        left: 18px;
        right: 18px;
        height: 18px;
        background-image: ${SNOW_CAP_WIDE_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 4;
        filter: drop-shadow(0 3px 5px rgba(5, 18, 34, 0.32));
        opacity: 0.94;
      }
      html.navisuite-winter.navisuite-light .access-card::before,
      html.navisuite-winter.navisuite-light .choice-card::before,
      html.navisuite-winter.navisuite-light .oggi-header::before,
      html.navisuite-winter.navisuite-light .page-header::before,
      html.navisuite-winter.navisuite-light .archive-header::before {
        filter: drop-shadow(0 2px 4px rgba(56, 122, 182, 0.24));
      }

      /* Piccoli accumuli sparsi qua e là su tessere Home, menu, card Oggi e Impostazioni */
      html.navisuite-winter #appChoice .app-card.primo,
      html.navisuite-winter #appChoice .app-card:nth-child(3n+1),
      html.navisuite-winter .oggi-card:nth-child(3n+1),
      html.navisuite-winter .pref-card:nth-child(odd),
      html.navisuite-winter .ns-tile.ns-wide,
      html.navisuite-winter .ns-tile:nth-child(4n+2) {
        position: relative;
      }
      html.navisuite-winter #appChoice .app-card.primo::before,
      html.navisuite-winter #appChoice .app-card:nth-child(3n+1)::before {
        content: "";
        position: absolute;
        top: -8px;
        right: 12px;
        width: 78px;
        height: 14px;
        background-image: ${SNOW_CAP_CORNER_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 3;
        filter: drop-shadow(0 2px 3px rgba(5, 18, 34, 0.28));
        opacity: 0.92;
      }
      html.navisuite-winter #appChoice .app-card:nth-child(6n+1)::before {
        right: auto;
        left: 12px;
        transform: scaleX(-1);
      }

      /* Accumuli interni sul bordo alto per contenitori con overflow: hidden */
      html.navisuite-winter .ns-menu-dialog::before {
        content: "";
        position: absolute;
        top: 0;
        left: 18px;
        right: 18px;
        height: 14px;
        background-image: ${SNOW_CAP_WIDE_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 3;
        opacity: 0.88;
      }
      html.navisuite-winter .oggi-card:nth-child(3n+1)::before,
      html.navisuite-winter .pref-card:nth-child(odd)::before,
      html.navisuite-winter .ns-tile.ns-wide::before,
      html.navisuite-winter .ns-tile:nth-child(4n+2)::before {
        content: "";
        position: absolute;
        top: 0;
        right: 10px;
        width: 82px;
        height: 12px;
        background-image: ${SNOW_CAP_CORNER_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 3;
        opacity: 0.86;
      }
      html.navisuite-winter .oggi-card:nth-child(6n+1)::before,
      html.navisuite-winter .pref-card:nth-child(4n+1)::before {
        right: auto;
        left: 12px;
        transform: scaleX(-1);
      }

      /* Cappuccetto di neve anche sul pulsante menu ☰ */
      html.navisuite-winter #navisuite-header-menu::before {
        content: "";
        position: absolute;
        top: -6px;
        left: 2px;
        right: 2px;
        height: 11px;
        background-image: ${SNOW_CAP_MINI_SVG_URI};
        background-size: 100% 100%;
        background-repeat: no-repeat;
        pointer-events: none;
        z-index: 2;
        filter: drop-shadow(0 1px 2px rgba(5, 18, 34, 0.35));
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
      html.navisuite-winter .ns-saluto::after {
        content: "🎄";
        font-size: 0.8em;
        margin-left: 2px;
        filter: drop-shadow(0 0 6px rgba(251, 191, 36, 0.32));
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

      /* Stampa e animazioni ridotte */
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
        .oggi-header::before,
        .page-header::before,
        .archive-header::before,
        .ns-menu-dialog::before,
        #appChoice .app-card::before,
        .oggi-card::before,
        .pref-card::before,
        .ns-tile::before,
        #navisuite-header-menu::before {
          display: none !important;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        #navisuite-snow-canvas {
          display: none !important;
        }
        #navisuite-winter-frost .xmas-bulb,
        #navisuite-winter-frost .xmas-halo {
          animation: none !important;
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

  function buildSnowGroundSvg() {
    // Manto di neve stratificato in fondo alla pagina: più alto ai bordi laterali
    // (con piccoli abeti innevati) e più basso al centro per non coprire i contenuti.
    return (
      '<svg viewBox="0 0 1440 76" preserveAspectRatio="none" focusable="false">' +
      // Collina innevata sullo sfondo
      '<path class="snow-hill-back" d="M0,76 L0,24 C120,10 250,38 410,44 C560,50 670,38 760,46 C870,55 1010,36 1160,34 C1290,32 1375,14 1440,22 L1440,76 Z"/>' +
      // Piccoli abeti innevati discreti agli angoli
      '<g transform="translate(52,16)">' +
      '<polygon class="snow-pine" points="14,0 2,26 26,26"/>' +
      '<polygon class="snow-pine" points="14,10 0,36 28,36"/>' +
      '<path class="snow-pine-cap" d="M14,0 L8,13 C11,11 17,11 20,13 Z"/>' +
      '<path class="snow-pine-cap" d="M14,11 L6,22 C10,19 18,19 22,22 Z"/>' +
      '</g>' +
      '<g transform="translate(92,26) scale(0.75)">' +
      '<polygon class="snow-pine" points="14,0 2,26 26,26"/>' +
      '<polygon class="snow-pine" points="14,10 0,36 28,36"/>' +
      '<path class="snow-pine-cap" d="M14,0 L8,13 C11,11 17,11 20,13 Z"/>' +
      '</g>' +
      '<g transform="translate(1352,14)">' +
      '<polygon class="snow-pine" points="14,0 2,26 26,26"/>' +
      '<polygon class="snow-pine" points="14,10 0,36 28,36"/>' +
      '<path class="snow-pine-cap" d="M14,0 L8,13 C11,11 17,11 20,13 Z"/>' +
      '<path class="snow-pine-cap" d="M14,11 L6,22 C10,19 18,19 22,22 Z"/>' +
      '</g>' +
      '<g transform="translate(1318,27) scale(0.72)">' +
      '<polygon class="snow-pine" points="14,0 2,26 26,26"/>' +
      '<polygon class="snow-pine" points="14,10 0,36 28,36"/>' +
      '<path class="snow-pine-cap" d="M14,0 L8,13 C11,11 17,11 20,13 Z"/>' +
      '</g>' +
      // Duna centrale morbida
      '<path class="snow-hill-mid" d="M0,76 L0,36 C150,24 290,54 460,52 C620,50 740,60 900,52 C1060,44 1210,56 1340,36 C1385,30 1418,28 1440,34 L1440,76 Z"/>' +
      // Manto di neve in primo piano
      '<path class="snow-hill-front" d="M0,76 L0,46 C95,38 195,58 315,58 C445,58 555,66 710,62 C865,58 985,66 1125,57 C1245,49 1355,40 1440,46 L1440,76 Z"/>' +
      '<path class="snow-crest" d="M0,46 C95,38 195,58 315,58 C445,58 555,66 710,62 C865,58 985,66 1125,57 C1245,49 1355,40 1440,46"/>' +
      // Piccoli luccichii sulla neve
      '<circle class="snow-glint" cx="165" cy="58" r="1.6"/>' +
      '<circle class="snow-glint" cx="420" cy="64" r="1.3"/>' +
      '<circle class="snow-glint" cx="735" cy="67" r="1.5"/>' +
      '<circle class="snow-glint" cx="1040" cy="65" r="1.4"/>' +
      '<circle class="snow-glint" cx="1275" cy="56" r="1.7"/>' +
      '</svg>'
    );
  }

  function ensureSnowGround() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById(GROUND_ID)) return;
    const ground = document.createElement('div');
    ground.id = GROUND_ID;
    ground.setAttribute('aria-hidden', 'true');
    ground.innerHTML = buildSnowGroundSvg();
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
        ? 'rgba(92, 162, 214, ' + (f.alpha * 0.82).toFixed(3) + ')'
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
        '<p>Lucine di Natale, dettagli festivi e neve leggera, attivi automaticamente fino al 6 gennaio.</p>' +
        '</div>' +
        '</div>' +
        '<div class="winter-options" role="group" aria-labelledby="winter-pref-title">' +
        '<button type="button" class="winter-opt" data-winter-mode="auto" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">🎄</span>' +
        '<strong>Natale e neve</strong>' +
        '<small>Lucine animate, dettagli festivi e fiocchi di neve.</small>' +
        '</button>' +
        '<button type="button" class="winter-opt" data-winter-mode="frost" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">✨</span>' +
        '<strong>Solo tema</strong>' +
        '<small>Atmosfera natalizia con luci fisse e senza neve animata.</small>' +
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
