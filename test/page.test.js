// Author: Minakus
// The page script against a stand-in for the few DOM calls it makes.
const test = require('node:test');
const assert = require('node:assert');
const { clean } = require('../src/engine.js');

function node() {
  const self = { children: [], dataset: {}, value: '' };
  self.append = (...items) => { for (const i of items) for (const c of i.fragment ? i.children : [i]) self.children.push(c); };
  self.replaceChildren = (...items) => { self.children = []; self.append(...items); };
  self.addEventListener = (type, run) => { self[`on${type}`] = run; };
  self.focus = () => {};
  Object.defineProperty(self, 'textContent', {
    get: () => self.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''),
    set: (text) => { self.children = [text]; },
  });
  return self;
}

const ids = {};
globalThis.document = {
  getElementById: (id) => ids[id] || (ids[id] = node()),
  createElement: node,
  createDocumentFragment: () => Object.assign(node(), { fragment: true }),
};
globalThis.location = { search: '' };
require('../web/app.js');

function paste(text) {
  ids.input.value = text;
  ids.input.oninput();
}

const QUESTION = 'docker run --rm -it -v /srv/data:/data example/worker:1.4 --name w\n--threads 8 --verbose\n\n';

test('a very large paste shows its own result, not the previous one', () => {
  for (const text of [
    '  npm warn deprecated some-package@1.2.3: please upgrade   \n'.repeat(100000),
    '\x1b[32mabc\x1b[0m '.repeat(100000),
    QUESTION.repeat(150000),
  ]) {
    paste('hello   ');
    assert.strictEqual(ids.output.dataset.text, 'hello');
    paste(text);
    const expected = clean(text).text;
    assert.ok(ids.output.dataset.text === expected, 'Copy would give something else');
    assert.ok(ids.output.textContent === expected, 'the pane shows something else');
    assert.ok(ids.marks.textContent === `${text}\n`, 'the highlights are not over the pasted text');
  }
});

test('when cleaning fails, the previous result is gone and the page says so', () => {
  paste('hello   ');
  const real = PM.clean;
  PM.clean = () => { throw new RangeError('too much'); };
  try {
    assert.throws(() => paste('something else'), /too much/);
  } finally {
    PM.clean = real;
  }
  assert.strictEqual(ids.output.textContent + ids.output.dataset.text, '');
  assert.strictEqual(ids.copy.disabled, true);
  assert.strictEqual(ids.reasons.children.length, 0);
  assert.match(ids.summary.textContent, /could not be processed/);
});

test('the summary counts the questions', () => {
  for (const [count, words] of [[1, /One question for you:$/], [2, / 2 questions for you:$/], [300, / 300 questions for you:$/]]) {
    paste(QUESTION.repeat(count));
    assert.strictEqual(ids.reasons.children.length, count);
    assert.match(ids.summary.textContent, words);
  }
});
