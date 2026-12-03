const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

function createClassList() {
  const set = new Set();
  return {
    add: (...cls) => cls.forEach(c => set.add(c)),
    remove: (...cls) => cls.forEach(c => set.delete(c)),
    contains: c => set.has(c),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    }
  };
}

function createMockElement(tag, idRegistry) {
  const attrs = new Map();
  const children = [];
  const el = {
    tagName: String(tag).toUpperCase(),
    _id: '',
    get id() { return this._id; },
    set id(val) {
      if (this._id && idRegistry.get(this._id) === this) idRegistry.delete(this._id);
      this._id = String(val || '');
      if (this._id) idRegistry.set(this._id, this);
    },
    className: '',
    classList: createClassList(),
    dataset: {},
    style: {},
    textContent: '',
    innerHTML: '',
    parentNode: null,
    children,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    appendChild(child) {
      child.parentNode = this;
      children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      child.parentNode = this;
      const idx = children.indexOf(ref);
      if (idx === -1) children.push(child);
      else children.splice(idx, 0, child);
      return child;
    },
    remove() {
      if (this._id && idRegistry.get(this._id) === this) idRegistry.delete(this._id);
      if (this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx !== -1) this.parentNode.children.splice(idx, 1);
      }
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getContext: () => ({
      setTransform() {},
      clearRect() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      arc() {},
      closePath() {},
      fill() {}
    })
  };
  return el;
}

function loadWinterTheme({ realIso = '2026-12-03', todayIso = null, reducedMotion = false, search = '' } = {}) {
  const storage = new Map();
  const idRegistry = new Map();
  const listeners = new Map();
  let rafCount = 0;

  const docEl = createMockElement('html', idRegistry);
  const head = createMockElement('head', idRegistry);
  const body = createMockElement('body', idRegistry);

  const documentMock = {
    readyState: 'complete',
    hidden: false,
    documentElement: docEl,
    head,
    body,
    getElementById: id => idRegistry.get(id) || null,
    createElement: tag => createMockElement(tag, idRegistry),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  let currentRealIso = realIso;
  let simDate = todayIso;
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(currentRealIso + 'T12:00:00');
      else super(...args);
    }
  }

  const sandbox = {
    console,
    Date: MockDate,
    Math,
    URLSearchParams,
    setTimeout: () => 0,
    clearTimeout: () => {},
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    location: { search },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    matchMedia: q => ({
      matches: q.includes('prefers-reduced-motion') ? reducedMotion : false,
      addEventListener: () => {}
    }),
    requestAnimationFrame: () => ++rafCount,
    cancelAnimationFrame: () => {},
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener: () => {},
    NaviDate: {
      getSimulatedDate: () => simDate,
      todayIso: () => simDate || currentRealIso
    },
    document: documentMock
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const code = fs.readFileSync('assets/js/winter-theme.js', 'utf8');
  vm.runInNewContext(code, sandbox);

  return {
    api: sandbox.NaviWinterTheme,
    document: documentMock,
    storage,
    setRealDate(nextIso) {
      currentRealIso = nextIso;
      sandbox.NaviWinterTheme.refresh();
    },
    setSimDate(nextIso) {
      simDate = nextIso;
      (listeners.get('navisuite:simulated-date-changed') || []).forEach(fn => fn());
    }
  };
}

test('syntax checks for winter-theme.js, shared-menu.js and sw.js', () => {
  for (const file of ['assets/js/winter-theme.js', 'assets/js/shared-menu.js', 'sw.js']) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }), file);
  }
});

test('holiday date window is active from Dec 1 through Jan 6 inclusive and off outside', () => {
  const { api } = loadWinterTheme({ todayIso: '2026-12-03' });
  assert.strictEqual(api.isHolidayDate('2026-11-30'), false, '30 novembre fuori stagione');
  assert.strictEqual(api.isHolidayDate('2026-12-01'), true, '1 dicembre attivo');
  assert.strictEqual(api.isHolidayDate('2026-12-03'), true, '3 dicembre attivo');
  assert.strictEqual(api.isHolidayDate('2026-12-25'), true, 'Natale attivo');
  assert.strictEqual(api.isHolidayDate('2026-12-31'), true, 'Capodanno attivo');
  assert.strictEqual(api.isHolidayDate('2027-01-01'), true, '1 gennaio attivo');
  assert.strictEqual(api.isHolidayDate('2027-01-06'), true, 'Epifania (6 gennaio) attiva');
  assert.strictEqual(api.isHolidayDate('2027-01-07'), false, '7 gennaio disattivato automaticamente');
  assert.strictEqual(api.isHolidayDate('2026-08-15'), false, 'Ferragosto fuori stagione');
});

test('activates winter classes, frost rim and snow canvas in season and cleans up on Jan 7', () => {
  const env = loadWinterTheme({ realIso: '2026-12-03', todayIso: '2026-08-15' });
  // Anche con Data simulata estiva (15 agosto) su PC admin, a dicembre il tema resta attivo!
  assert.strictEqual(env.document.documentElement.classList.contains('navisuite-winter'), true);
  assert.strictEqual(env.document.documentElement.classList.contains('navisuite-winter-snow'), true);
  assert.ok(env.document.getElementById('navisuite-winter-frost'), 'cornice brina presente');
  assert.ok(env.document.getElementById('navisuite-snow-ground'), 'manto di neve in fondo presente');
  assert.ok(env.document.getElementById('navisuite-snow-canvas'), 'canvas neve presente');

  // Passaggio al 7 gennaio reale (fine vacanze)
  env.setRealDate('2027-01-07');
  assert.strictEqual(env.document.documentElement.classList.contains('navisuite-winter'), false);
  assert.strictEqual(env.document.documentElement.classList.contains('navisuite-winter-snow'), false);
  assert.strictEqual(env.document.getElementById('navisuite-winter-frost'), null, 'cornice brina rimossa');
  assert.strictEqual(env.document.getElementById('navisuite-snow-ground'), null, 'manto di neve in fondo rimosso');
  assert.strictEqual(env.document.getElementById('navisuite-snow-canvas'), null, 'canvas neve rimosso');
});

test('user modes (auto, frost, off) and prefers-reduced-motion work cleanly', () => {
  const env = loadWinterTheme({ todayIso: '2026-12-20' });
  assert.strictEqual(env.api.getMode(), 'auto');
  assert.strictEqual(env.api.isActive(), true);
  assert.strictEqual(env.api.isSnowActive(), true);

  env.api.setMode('frost');
  assert.strictEqual(env.api.isActive(), true);
  assert.strictEqual(env.api.isSnowActive(), false);
  assert.ok(env.document.getElementById('navisuite-winter-frost'));
  assert.strictEqual(env.document.getElementById('navisuite-snow-canvas'), null);

  env.api.setMode('off');
  assert.strictEqual(env.api.isActive(), false);
  assert.strictEqual(env.api.isSnowActive(), false);
  assert.strictEqual(env.document.getElementById('navisuite-winter-frost'), null);

  env.api.setMode('auto');
  assert.strictEqual(env.api.isActive(), true);
  assert.strictEqual(env.api.isSnowActive(), true);

  // Anche su PC Windows con prefers-reduced-motion attivo, la neve resta attiva in modalità auto
  // (l'utente può comunque fermarla con "Solo tema" o disattivarla con "Aspetto normale")
  const reduced = loadWinterTheme({ realIso: '2026-12-20', reducedMotion: true });
  assert.strictEqual(reduced.api.isActive(), true);
  assert.strictEqual(reduced.api.isSnowActive(), true);
  assert.ok(reduced.document.getElementById('navisuite-snow-canvas'));
});

test('shared-menu.js loads winter-theme.js and sw.js precaches it', () => {
  const menu = fs.readFileSync('assets/js/shared-menu.js', 'utf8');
  assert.match(menu, /assets\/js\/winter-theme\.js/);
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(sw, /\.\/assets\/js\/winter-theme\.js/);
});

test('includes festive Christmas garland bulbs, holly and Santa hat badge', () => {
  const env = loadWinterTheme({ todayIso: '2026-12-24' });
  const garland = env.document.getElementById('navisuite-winter-frost');
  assert.ok(garland, 'ghirlanda natalizia presente');
  assert.match(garland.innerHTML, /class="xmas-bulb/, 'lucine natalizie presenti');
  assert.match(garland.innerHTML, /class="xmas-holly-berry"/, 'agrifoglio presente');
  const style = env.document.getElementById('navisuite-winter-style');
  assert.ok(style, 'stile natalizio iniettato');
  assert.match(style.textContent, /login-brand span::before/, 'cappellino di Babbo Natale sul badge N');
  assert.match(style.textContent, /BUONE FESTE/, 'augurio natalizio nella Home');
  assert.match(style.textContent, /#navisuite-snow-ground/, 'stili manto di neve in fondo');
  assert.match(style.textContent, /#navisuite-skier/, 'stili sciatore animato');
  assert.match(style.textContent, /\.page-header::after/, 'accumulo soffice sul bordo inferiore delle intestazioni');
  assert.match(style.textContent, /\.mt-oggi::before/, 'cumulo di neve sulla pastiglia OGGI');
  assert.match(style.textContent, /\.ns-tile:nth-child\(4\) > span::before/, 'cumulo di neve sulle icone del menu');
  assert.doesNotMatch(style.textContent, /\.ns-menu-dialog::before/, 'nessuna striscia piatta in cima al dialog menu');
  const ground = env.document.getElementById('navisuite-snow-ground');
  assert.ok(ground, 'manto di neve in fondo presente');
  assert.match(ground.innerHTML, /class="snow-hill-front"/, 'collinette innevate presenti');
  assert.match(ground.innerHTML, /class="snow-pines /, 'abeti innevati a proporzioni fisse presenti');
  assert.match(ground.innerHTML, /id="navisuite-skier"/, 'sciatore natalizio presente nel manto innevato');
});
