const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

// Render the actual component with deferred responses to test user interactions,
// including rapid clicks before a React commit and an expired admin session.
function mount(counts) {
  const slots = [], requests = [];
  let cursor = 0, dirty = false, tree, refreshes = 0;
  const poll = { data: { counts }, error: '', status: 200, refresh: () => { refreshes++; } };
  const react = {
    useState(initial) {
      const index = cursor++;
      slots[index] ??= { value: initial };
      return [slots[index].value, value => { slots[index].value = typeof value === 'function' ? value(slots[index].value) : value; dirty = true; }];
    },
    useRef(value) { return (slots[cursor++] ??= { current: value }); },
  };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('src/components/community/CommunityNotificationDispatch.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports,
    fetch: (url, options) => new Promise(resolve => requests.push({ url, options,
      respond: (status, body) => resolve({ status, ok: status >= 200 && status < 300, json: async () => body }),
    })),
    require: name => {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return require(name);
      if (name === './useCommunityPoll') return { useCommunityPoll: endpoint => {
        assert.equal(endpoint, '/api/ai-music/notifications/dispatch');
        return poll;
      } };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  function render() { cursor = 0; dirty = false; tree = exports.CommunityNotificationDispatch(); }
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== 'object') return [];
    return [node, ...nodes(node.props?.children)];
  }
  function text(node) {
    if (Array.isArray(node)) return node.map(text).join(' ');
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    return typeof node === 'object' ? text(node.props?.children) : String(node);
  }
  const api = {
    requests,
    refreshes: () => refreshes,
    text: () => text(tree),
    button: label => nodes(tree).find(node => node.type === 'button' && text(node) === label),
    buttons: () => nodes(tree).filter(node => node.type === 'button').map(text),
    counts: () => nodes(tree).filter(node => node.type === 'dl')[0].props.children.map(node => ({ label: text(node.props.children[0]), count: text(node.props.children[1]) })),
    updateCounts(next) { poll.data = { counts: next }; render(); },
    async flush() { for (let i = 0; i < 12; i++) { await Promise.resolve(); if (dirty) render(); } },
  };
  render();
  return api;
}
const initial = { PENDING: 7, PROCESSING: 2, SENT: 40, CANCELLED: 3, REVIEW: 4 };
const summary = { claimed: 5, sent: 2, cancelled: 1, retried: 1, review: 1, disabled: false, errors: 1 };

test('rapid retry clicks send one request and refresh counts without treating review as automatic retries', async () => {
  const ui = mount(initial);
  assert.equal(ui.requests.length, 0, 'Mounting never dispatches emails');
  assert.match(ui.text(), /ne sont pas renvoyés automatiquement/);
  assert.deepEqual(ui.buttons(), ['Relancer les alertes en attente', 'Actualiser le suivi']);
  const button = ui.button('Relancer les alertes en attente');
  button.props.onClick();
  button.props.onClick();
  await ui.flush();
  assert.equal(ui.requests.length, 1);
  assert.equal(ui.button('Relance en cours…').props.disabled, true);
  assert.equal(ui.requests[0].url, '/api/ai-music/notifications/dispatch');
  assert.equal(ui.requests[0].options.method, 'POST');
  assert.equal(ui.requests[0].options.body, '{}');
  ui.requests[0].respond(200, summary);
  await ui.flush();
  assert.equal(ui.refreshes(), 1);
  assert.match(ui.text(), /Relance terminée/);
  assert.equal(ui.counts().find(item => item.label === 'Envoyés').count, '40', 'A batch result must not replace the total');
  ui.updateCounts({ ...initial, SENT: 42, REVIEW: 5 });
  assert.equal(ui.counts().find(item => item.label === 'Envois à vérifier').count, '5');
  ui.button('Relancer les alertes en attente').props.onClick();
  await ui.flush();
  ui.requests[1].respond(200, { ...summary, disabled: true, claimed: 0, sent: 0, cancelled: 0, retried: 0, review: 0, errors: 0 });
  await ui.flush();
  assert.match(ui.text(), /désactivé.*Aucune relance n’a été effectuée/);
  assert.doesNotMatch(ui.text(), /Relance terminée/);
});

test('expired admin access hides prior counts and controls without displaying response details', async () => {
  const ui = mount({ ...initial, SENT: 928 });
  ui.button('Relancer les alertes en attente').props.onClick();
  await ui.flush();
  ui.requests[0].respond(403, { message: 'Private diagnostics: admin@example.invalid', counts: initial });
  await ui.flush();
  assert.match(ui.text(), /accès administrateur doit être vérifié/);
  assert.doesNotMatch(ui.text(), /928|admin@example|Private diagnostics/);
  assert.deepEqual(ui.buttons(), []);
  assert.equal(ui.refreshes(), 1);
});
