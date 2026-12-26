const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise the real component with controllable API responses, including races.
function mount() {
  const slots = [], requests = [], focused = [];
  let cursor = 0, pending = [], dirty = false, tree;
  const same = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const react = {
    useState(initial) {
      const index = cursor++;
      slots[index] ??= { value: typeof initial === 'function' ? initial() : initial };
      return [slots[index].value, value => { slots[index].value = typeof value === 'function' ? value(slots[index].value) : value; dirty = true; }];
    },
    useRef(value) { return (slots[cursor++] ??= { current: value }); },
    useEffect(action, deps) {
      const index = cursor++;
      slots[index] ??= {};
      if (!same(slots[index].deps, deps)) pending.push({ index, action, deps });
    },
  };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('src/components/community/MyCommunityCreations.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, { exports, AbortController,
    fetch: (url, options = {}) => new Promise((resolve, reject) => requests.push({ url, options, reject,
      respond: (status, body) => resolve({ status, ok: status >= 200 && status < 300, json: async () => body }),
    })),
    require: name => {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'next/link') return 'a';
      if (name === './ListeningLinkFields') return { ListeningLinkFields: 'fieldset' };
      if (name === './CommunityNavigation') return { CommunityNavigation: 'nav' };
      if (name === '@/lib/artist-portfolio') return { SONG_DESCRIPTION_MAX: 6000 };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  function render() {
    cursor = 0; pending = []; dirty = false;
    tree = exports.MyCommunityCreations();
    for (const effect of pending) {
      slots[effect.index].cleanup?.();
      slots[effect.index].deps = effect.deps;
      slots[effect.index].cleanup = effect.action();
    }
  }
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(child => nodes(child));
    if (!node || typeof node !== 'object') return [];
    return [node, ...nodes(node.props?.children)];
  }
  function content(node) {
    if (Array.isArray(node)) return node.map(content).join('');
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    return typeof node === 'object' ? content(node.props?.children) : String(node);
  }
  const api = {
    requests,
    focused,
    nodes: () => nodes(tree),
    text: () => content(tree),
    titles: () => nodes(tree).filter(node => node.type === 'h2').map(content),
    button(label) {
      const button = nodes(tree).find(node => node.type === 'button' && (node.props['aria-label'] || content(node)) === label);
      assert.ok(button, `Button exists: ${label}`);
      return button;
    },
    async click(label) {
      const button = api.button(label);
      assert.ok(!button.props.disabled, `Button enabled: ${label}`);
      button.props.onClick({ currentTarget: { focus() { focused.push(label); } } });
      await api.flush();
    },
    async flush() {
      for (let i = 0; i < 14; i++) { await Promise.resolve(); if (dirty) render(); }
    },
  };
  render();
  return api;
}

const song = (id, moderationStatus = 'APPROVED') => ({ id, title: `Musique ${id}`, aiTool: 'Suno', moderationStatus, moderationReason: null });

test('all moderation states can be withdrawn, but opening and cancelling confirmation sends nothing', async () => {
  const ui = mount();
  assert.equal(ui.requests[0].url, '/api/ai-music/my-shares?page=1');
  assert.equal(ui.requests[0].options.cache, 'no-store');
  ui.requests[0].respond(200, { shares: [song('a'), song('b', 'PENDING'), song('c', 'REJECTED')], nextPage: null });
  await ui.flush();
  for (const id of ['a', 'b', 'c']) {
    await ui.click(`Retirer Musique ${id} de NOWIS`);
    assert.match(ui.text(), /Le contenu d’origine restera chez son fournisseur/);
    await ui.click('Annuler');
    assert.equal(ui.focused.at(-1), `Retirer Musique ${id} de NOWIS`);
  }
  assert.equal(ui.requests.length, 1);
  assert.deepEqual(ui.titles(), ['Musique a', 'Musique b', 'Musique c']);
});

test('confirmed withdrawal removes only the song, prevents duplicate submissions and rebases pagination', async () => {
  const ui = mount();
  ui.requests[0].respond(200, { shares: [song('a'), song('b')], nextPage: 2 });
  await ui.flush();
  await ui.click('Retirer Musique a de NOWIS');
  const confirmation = ui.button('Oui, retirer de NOWIS');
  confirmation.props.onClick();
  confirmation.props.onClick();
  await ui.flush();
  assert.equal(ui.requests.length, 2);
  assert.equal(ui.requests[1].url, '/api/ai-music/shares/a');
  assert.equal(ui.requests[1].options.method, 'DELETE');
  assert.deepEqual(ui.titles(), ['Musique a', 'Musique b'], 'No optimistic disappearance before server confirmation');
  ui.requests[1].respond(200, { ok: true });
  await ui.flush();
  assert.deepEqual(ui.titles(), ['Musique b']);
  assert.match(ui.text(), /Musique a.*a été retiré de NOWIS/);
  assert.equal(ui.requests[2].url, '/api/ai-music/my-shares?page=1');
  ui.requests[2].respond(200, { shares: [song('a'), song('b'), song('c')], nextPage: 2 });
  await ui.flush();
  assert.deepEqual(ui.titles(), ['Musique b', 'Musique c'], 'A stale response cannot restore the removed card');
});

test('failed withdrawal preserves the card and offers retry; expired authentication hides private data', async () => {
  const ui = mount();
  ui.requests[0].respond(200, { shares: [song('a')], nextPage: null });
  await ui.flush();
  await ui.click('Retirer Musique a de NOWIS');
  await ui.click('Oui, retirer de NOWIS');
  ui.requests[1].respond(503, { message: 'Service temporairement indisponible.' });
  await ui.flush();
  assert.deepEqual(ui.titles(), ['Musique a']);
  assert.match(ui.text(), /Service temporairement indisponible/);
  await ui.click('Oui, retirer de NOWIS');
  ui.requests[2].respond(401, {});
  await ui.flush();
  assert.deepEqual(ui.titles(), []);
  assert.match(ui.text(), /Connectez-vous pour retrouver et gérer vos créations/);
});

test('withdrawal aborts an older pagination request and subsequent pages remain reachable', async () => {
  const ui = mount();
  ui.requests[0].respond(200, { shares: [song('a')], nextPage: 2 });
  await ui.flush();
  await ui.click('Voir plus de créations');
  await ui.click('Retirer Musique a de NOWIS');
  await ui.click('Oui, retirer de NOWIS');
  ui.requests[2].respond(200, { ok: true });
  await ui.flush();
  assert.equal(ui.requests[1].options.signal.aborted, true);
  ui.requests[3].respond(200, { shares: [song('b')], nextPage: 2 });
  await ui.flush();
  assert.deepEqual(ui.titles(), ['Musique b']);
  await ui.click('Voir plus de créations');
  assert.equal(ui.requests[4].url, '/api/ai-music/my-shares?page=2');
  ui.requests[1].respond(200, { shares: [song('a')], nextPage: 3 });
  await ui.flush();
  assert.equal(ui.button('Chargement…').props.disabled, true, 'An older aborted request cannot clear the new request state');
  ui.requests[4].respond(200, { shares: [song('b'), song('c')], nextPage: null });
  await ui.flush();
  assert.deepEqual(ui.titles(), ['Musique b', 'Musique c']);
});
