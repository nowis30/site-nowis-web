const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const privatePathExports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/private-page-path.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: privatePathExports });

function boundary(initialPath) {
  let pathname = initialPath, state, initialized = false, effects = [], click;
  const navigations = [], replacements = [], children = 'sensitive-private-content';
  class Element { constructor(anchor) { this.anchor = anchor; } closest() { return this.anchor; } }
  class Anchor extends Element { constructor(href, target = '') { super(); this.href = href; this.target = target; } hasAttribute() { return false; } }
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('src/components/PrivateNavigationBoundary.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, Element, HTMLAnchorElement: Anchor, URL,
    window: { location: { href: 'https://nowis.store' + initialPath, origin: 'https://nowis.store', assign: url => navigations.push(url), replace: url => replacements.push(url) } },
    document: { addEventListener: (_, handler) => { click = handler; }, removeEventListener() {} },
    require: name => {
      if (name === 'react') return { useState: initializer => { if (!initialized) { state = initializer(); initialized = true; } return [state]; }, useEffect: action => effects.push(action) };
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'next/navigation') return { usePathname: () => pathname };
      if (name.endsWith('/private-page-path')) return privatePathExports;
      throw new Error('Unexpected dependency');
    },
  });
  function render(nextPath = pathname) { pathname = nextPath; effects = []; const tree = exports.PrivateNavigationBoundary({ children }); for (const effect of effects) effect(); return tree; }
  render();
  function navigate(path, extra = {}) {
    let prevented = false;
    click({ button: 0, target: new Element(new Anchor('https://nowis.store' + path)), preventDefault() { prevented = true; }, stopPropagation() {}, ...extra });
    return prevented;
  }
  return { render, navigate, navigations, replacements, children };
}
test('public music navigation stays continuous, private transitions use a fresh document and modified clicks retain browser behavior', () => {
  const ui = boundary('/radio');
  assert.equal(ui.navigate('/album'), false);
  assert.equal(ui.navigate('/connexion', { ctrlKey: true }), false);
  assert.equal(ui.navigate('/connexion'), true);
  assert.deepEqual(ui.navigations, ['https://nowis.store/connexion']);
  assert.notEqual(ui.render('/crm/dashboard'), ui.children, 'Programmatic transitions do not render private contents under the old public CSP');
  assert.equal(ui.replacements.length, 1);
});
test('private CRM navigation reuses its strict document; returning to public games reloads the document', () => {
  const ui = boundary('/crm/dashboard');
  assert.equal(ui.navigate('/crm/settings'), false);
  assert.equal(ui.render('/crm/settings'), ui.children);
  assert.equal(ui.navigate('/jeux'), true);
});

test('community account and conversations use a fresh private document while public music keeps its players', () => {
  for (const page of ['compte', 'profil', 'messages', 'moderation', 'mes-creations']) {
    const ui = boundary('/communaute-ia/artiste/demo');
    const destination = `/communaute-ia/${page}`;
    assert.equal(ui.navigate(destination), true, destination);
    assert.notEqual(ui.render(destination), ui.children, 'Sensitive content cannot render beneath previously loaded marketing scripts');
  }
  const publicUi = boundary('/communaute-ia');
  for (const path of ['/communaute-ia/artiste/demo', '/communaute-ia/artistes', '/communaute-ia/salon', '/radio']) {
    assert.equal(publicUi.navigate(path), false, path);
  }
  const privateUi = boundary('/communaute-ia/messages');
  assert.equal(privateUi.navigate('/communaute-ia/profil'), false);
  assert.equal(privateUi.navigate('/communaute-ia/artiste/demo'), true);
});

test('Google tags do not initialize on private community screens even with marketing consent', () => {
  const code = ts.transpileModule(fs.readFileSync('src/components/analytics/ConsentGoogleTags.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const page of ['compte', 'profil', 'messages', 'moderation', 'mes-creations']) {
    const pathname = `/communaute-ia/${page}`;
    const exports = {}, effects = [], loadedScripts = [];
    const browser = { location: { origin: 'https://nowis.store', href: `https://nowis.store${pathname}#verification=secret` } };
    vm.runInNewContext(code, { exports, window: browser,
      document: { getElementById: () => null, createElement: () => ({}), head: { appendChild: (script) => loadedScripts.push(script) } },
      require: name => {
        if (name === 'react') return { useEffect: action => effects.push(action), useRef: value => ({ current: value }) };
        if (name === 'next/navigation') return { usePathname: () => pathname };
        if (name.endsWith('/useCookieConsent')) return { useCookieConsent: () => ({ analytics: true, advertising: true }) };
        if (name.endsWith('/private-page-path')) return privatePathExports;
        if (name.endsWith('/tracking/google')) return {};
        throw new Error(`Unexpected dependency: ${name}`);
      },
    });
    exports.ConsentGoogleTags({ measurementId: 'G-TEST123', adsId: 'AW-1234' });
    effects.forEach(effect => effect());
    assert.equal(browser.gtag, undefined, pathname);
    assert.equal(loadedScripts.length, 0, pathname);
  }
});
