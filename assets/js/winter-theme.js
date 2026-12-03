/*
 * Veste invernale NaviSuite (stagione festiva: 1 dicembre - 6 gennaio incluso).
 *
 * - Si attiva automaticamente dal 1° dicembre fino all'Epifania (6 gennaio incluso)
 *   e si disattiva da sola dal 7 gennaio in poi.
 * - Rispetta la data simulata di NaviDate (per eventuali prove admin da Impostazioni)
 *   e la preferenza di sistema prefers-reduced-motion.
 * - Consente a ogni utente di scegliere tra:
 *     'auto'  -> veste invernale + neve leggera (predefinito nel periodo festivo)
 *     'frost' -> solo veste invernale senza neve animata
 *     'off'   -> aspetto normale
 * - Non interferisce con click/tap (pointer-events: none), con i colori operativi
 *   di turni/gradi o con la stampa (@media print).
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'navisuite.winterTheme';
  const STYLE_ID = 'navisuite-winter-style';
  const FROST_ID = 'navisuite-winter-frost';
  const CANVAS_ID = 'navisuite-snow-canvas';
  const SETTINGS_CARD_ID = 'winter-theme-preference';
  const MENU_TOGGLE_ID = 'ns-winter-toggle';

  const VALID_MODES = ['auto', 'frost', 'off'];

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
      /* ===== NaviSuite Veste Invernale (1 dic - 6 gen) ===== */
      html.navisuite-winter {
        --winter-ice: #bae6fd;
        --winter-frost: rgba(186, 230, 253, 0.24);
        --winter-frost-strong: rgba(214, 240, 255, 0.38);
        --winter-aurora: rgba(125, 211, 252, 0.16);
        --winter-gold: #fde68a;
      }

      /* Sfondo cielo invernale del Lago di Garda (tema scuro predefinito) */
      html.navisuite-winter:not(.navisuite-light) body,
      html.navisuite-winter:not(.navisuite-light) body.turni-page::before {
        background-color: #051120 !important;
        background-image:
          radial-gradient(1050px 540px at 14% -8%, rgba(125, 211, 252, 0.17), transparent 60%),
          radial-gradient(880px 480px at 92% -6%, rgba(165, 180, 252, 0.13), transparent 56%),
          radial-gradient(720px 400px at 50% 108%, rgba(45, 212, 191, 0.08), transparent 62%),
          linear-gradient(162deg, #051120 0%, #0a1f34 48%, #0d2a40 100%) !important;
        background-attachment: fixed;
      }

      /* Sfondo neve e brina (tema chiaro) */
      html.navisuite-winter.navisuite-light body,
      html.navisuite-winter.navisuite-light body.turni-page::before {
        background-color: #edf5fc !important;
        background-image:
          radial-gradient(960px 460px at 14% -10%, rgba(147, 197, 253, 0.22), transparent 62%),
          radial-gradient(820px 420px at 94% 0%, rgba(186, 230, 253, 0.28), transparent 58%),
          linear-gradient(155deg, #edf5fc 0%, #e4f0f8 52%, #e9f4f9 100%) !important;
      }

      /* Cornice brina superiore discreta */
      #navisuite-winter-frost {
        position: fixed;
        top: env(safe-area-inset-top, 0px);
        left: 0;
        right: 0;
        height: 20px;
        z-index: 9989;
        pointer-events: none;
        overflow: hidden;
        opacity: 0.92;
      }
      #navisuite-winter-frost svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      #navisuite-winter-frost .winter-frost-fill {
        fill: rgba(219, 242, 255, 0.17);
      }
      #navisuite-winter-frost .winter-frost-line {
        fill: none;
        stroke: rgba(219, 242, 255, 0.36);
        stroke-width: 1.2;
      }
      html.navisuite-light #navisuite-winter-frost .winter-frost-fill {
        fill: rgba(147, 197, 253, 0.24);
      }
      html.navisuite-light #navisuite-winter-frost .winter-frost-line {
        stroke: rgba(56, 130, 200, 0.34);
      }

      /* Tela neve animata */
      #navisuite-snow-canvas {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 9990;
        pointer-events: none;
        display: block;
      }

      /* Riflesso brina delicato su card principali e intestazioni (senza alterare leggibilità o colori turni) */
      html.navisuite-winter:not(.navisuite-light) .access-card,
      html.navisuite-winter:not(.navisuite-light) .choice-card,
      html.navisuite-winter:not(.navisuite-light) .oggi-header,
      html.navisuite-winter:not(.navisuite-light) .page-header,
      html.navisuite-winter:not(.navisuite-light) .archive-header,
      html.navisuite-winter:not(.navisuite-light) .ns-menu-dialog {
        border-color: rgba(165, 220, 248, 0.28) !important;
        box-shadow:
          0 20px 46px rgba(2, 10, 22, 0.48),
          inset 0 1px 0 rgba(224, 242, 254, 0.22) !important;
      }

      html.navisuite-winter.navisuite-light .access-card,
      html.navisuite-winter.navisuite-light .choice-card,
      html.navisuite-winter.navisuite-light .oggi-header,
      html.navisuite-winter.navisuite-light .page-header,
      html.navisuite-winter.navisuite-light .archive-header,
      html.navisuite-winter.navisuite-light .ns-menu-dialog {
        border-color: rgba(125, 185, 225, 0.52) !important;
        box-shadow:
          0 14px 32px rgba(25, 65, 105, 0.1),
          inset 0 2px 0 rgba(255, 255, 255, 0.92) !important;
      }

      /* Accento brina sul pulsante menu e sui badge brand */
      html.navisuite-winter:not(.navisuite-light) #navisuite-header-menu {
        border-color: #7dd3fc !important;
        background: linear-gradient(150deg, #10324a, #0b2336) !important;
        color: #e0f2fe !important;
        box-shadow: 0 0 14px rgba(125, 211, 252, 0.22);
      }
      html.navisuite-winter .login-brand::after,
      html.navisuite-winter .portal-brand::after {
        content: "❄";
        margin-left: 4px;
        font-size: 0.92em;
        color: #bae6fd;
        text-shadow: 0 0 10px rgba(186, 230, 253, 0.55);
      }
      html.navisuite-winter.navisuite-light .login-brand::after,
      html.navisuite-winter.navisuite-light .portal-brand::after {
        color: #0284c7;
        text-shadow: none;
      }
      html.navisuite-winter #appChoice .eyebrow::after {
        content: "  ·  ❄ BUONE FESTE";
        color: #bae6fd;
        letter-spacing: 0.14em;
      }
      html.navisuite-winter.navisuite-light #appChoice .eyebrow::after {
        color: #0369a1;
      }

      /* Menu unificato: intestazione leggermente ghiacciata e pulsante rapido neve */
      html.navisuite-winter:not(.navisuite-light) .ns-menu-dialog {
        background: linear-gradient(165deg, #0f2c42, #091d2e) !important;
      }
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
        border: 1px solid rgba(125, 211, 252, 0.42);
        border-radius: 14px;
        background: rgba(125, 211, 252, 0.12);
        color: #e0f2fe;
        font: 800 13px/1 Manrope, system-ui, sans-serif;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
      }
      .ns-winter-toggle:hover {
        background: rgba(125, 211, 252, 0.22);
        border-color: #bae6fd;
      }
      .ns-winter-toggle[data-mode="off"] {
        border-color: rgba(148, 163, 184, 0.34);
        background: rgba(255, 255, 255, 0.05);
        color: #94a3b8;
      }
      .ns-winter-toggle[data-mode="frost"] {
        border-color: rgba(186, 230, 253, 0.34);
        background: rgba(186, 230, 253, 0.08);
        color: #bae6fd;
      }
      html.navisuite-light .ns-winter-toggle {
        border-color: #93c5fd;
        background: #e0f2fe;
        color: #0369a1;
      }
      html.navisuite-light .ns-winter-toggle[data-mode="off"] {
        border-color: #cbd5e1;
        background: #f1f5f9;
        color: #64748b;
      }

      /* Card impostazioni Veste Invernale */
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
        border: 1px solid rgba(125, 211, 252, 0.24);
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.03);
        color: inherit;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
      }
      #${SETTINGS_CARD_ID} .winter-opt:hover {
        border-color: rgba(125, 211, 252, 0.5);
        background: rgba(125, 211, 252, 0.08);
      }
      #${SETTINGS_CARD_ID} .winter-opt[aria-pressed="true"] {
        border-color: #7dd3fc;
        background: rgba(125, 211, 252, 0.16);
        box-shadow: 0 0 0 1px rgba(125, 211, 252, 0.35);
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
        border-color: #bfd7e6;
        color: #17323a;
      }
      html.navisuite-light #${SETTINGS_CARD_ID} .winter-opt[aria-pressed="true"] {
        background: #e0f2fe;
        border-color: #0284c7;
        box-shadow: 0 0 0 1px rgba(2, 132, 199, 0.25);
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
        #${MENU_TOGGLE_ID} {
          display: none !important;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        #navisuite-snow-canvas {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureFrostRim() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById(FROST_ID)) return;
    const rim = document.createElement('div');
    rim.id = FROST_ID;
    rim.setAttribute('aria-hidden', 'true');
    rim.innerHTML =
      '<svg viewBox="0 0 1440 24" preserveAspectRatio="none" focusable="false">' +
      '<path class="winter-frost-fill" d="M0,0 L1440,0 L1440,8 C1360,16 1290,4 1200,11 C1110,18 1030,6 940,12 C850,18 770,5 680,12 C590,19 510,6 420,13 C330,19 250,5 160,12 C90,17 40,8 0,11 Z"/>' +
      '<path class="winter-frost-line" d="M0,11 C40,8 90,17 160,12 C250,5 330,19 420,13 C510,6 590,19 680,12 C770,5 850,18 940,12 C1030,6 1110,18 1200,11 C1290,4 1360,16 1440,8"/>' +
      '</svg>';
    document.body.appendChild(rim);
  }

  function removeFrostRim() {
    if (typeof document === 'undefined') return;
    const rim = document.getElementById(FROST_ID);
    if (rim) rim.remove();
  }

  function computeFlakeCount(w, h) {
    const area = Math.max(1, w * h);
    // Densità equilibrata: ~34 fiocchi su smartphone, ~65 su desktop
    const raw = Math.round(area / 22000);
    return Math.max(26, Math.min(72, raw));
  }

  function createFlake(w, h, randomY) {
    const depth = Math.random();
    // 3 piani: sfondo piccolo e lento, medio morbido, primo piano cristallino occasionale
    const layer = depth < 0.5 ? 0 : (depth < 0.86 ? 1 : 2);
    const radius = layer === 0
      ? 0.9 + Math.random() * 0.9
      : layer === 1
        ? 1.7 + Math.random() * 1.2
        : 2.7 + Math.random() * 1.4;
    const speedY = layer === 0
      ? 14 + Math.random() * 14
      : layer === 1
        ? 26 + Math.random() * 18
        : 38 + Math.random() * 22;
    const alpha = layer === 0
      ? 0.22 + Math.random() * 0.18
      : layer === 1
        ? 0.36 + Math.random() * 0.22
        : 0.48 + Math.random() * 0.24;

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
      crystal: layer === 2 && Math.random() < 0.55,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.7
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
    c.lineWidth = Math.max(0.85, r * 0.24);
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3;
      const dx = Math.cos(angle) * r;
      const dy = Math.sin(angle) * r;
      c.moveTo(-dx, -dy);
      c.lineTo(dx, dy);
    }
    c.stroke();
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

      const color = light
        ? 'rgba(92, 162, 214, ' + (f.alpha * 0.82).toFixed(3) + ')'
        : 'rgba(232, 246, 255, ' + f.alpha.toFixed(3) + ')';

      if (f.crystal) {
        drawCrystal(ctx, f.x, f.y, f.r * 1.15, f.rot, color);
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
    if (mode === 'frost') return 'Solo veste';
    if (mode === 'off') return 'Spenta';
    return 'Neve';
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
    const icon = state.mode === 'off' ? '❄' : (state.mode === 'frost' ? '🧊' : '❄️');
    btn.textContent = icon + ' ' + modeLabel(state.mode);
    btn.setAttribute(
      'aria-label',
      'Veste invernale: ' + modeLabel(state.mode) + '. Tocca per cambiare.'
    );
    btn.title = 'Veste invernale (attiva fino al 6 gennaio): tocca per cambiare tra Neve, Solo veste e Spenta';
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
        '<span class="pref-num" aria-hidden="true">❄</span>' +
        '<div>' +
        '<h2 id="winter-pref-title">Veste invernale</h2>' +
        '<p>Atmosfera invernale e neve leggera, attiva automaticamente fino al 6 gennaio.</p>' +
        '</div>' +
        '</div>' +
        '<div class="winter-options" role="group" aria-labelledby="winter-pref-title">' +
        '<button type="button" class="winter-opt" data-winter-mode="auto" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">❄️</span>' +
        '<strong>Veste e neve</strong>' +
        '<small>Sfondo invernale con fiocchi leggeri sullo schermo.</small>' +
        '</button>' +
        '<button type="button" class="winter-opt" data-winter-mode="frost" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">🧊</span>' +
        '<strong>Solo veste</strong>' +
        '<small>Colori invernali senza animazione della neve.</small>' +
        '</button>' +
        '<button type="button" class="winter-opt" data-winter-mode="off" aria-pressed="false">' +
        '<span class="winter-opt-icon" aria-hidden="true">⚓</span>' +
        '<strong>Aspetto normale</strong>' +
        '<small>Disattiva la veste invernale su questo dispositivo.</small>' +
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

    if (state.themeActive) ensureFrostRim();
    else removeFrostRim();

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
