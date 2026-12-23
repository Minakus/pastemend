// Author: Minakus
// Every pair in cases/ is one test: input, expected output, and "twice = once".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { clean } = require('../src/engine.js');

const dir = path.join(__dirname, '..', 'cases');
const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');
const names = fs.readdirSync(dir).filter((f) => f.endsWith('.in.txt')).map((f) => f.slice(0, -7));

test('there are enough cases, and half are "do not touch"', () => {
  const keep = names.filter((n) => n.startsWith('keep-'));
  assert.ok(names.length >= 60 && keep.length * 2 >= names.length, `${keep.length} of ${names.length}`);
});

for (const name of names) {
  test(name, () => {
    const input = read(`${name}.in.txt`);
    const { text, changes, skipped } = clean(input);
    assert.ok(!skipped, 'the engine gave up on this case');
    assert.strictEqual(text, read(`${name}.out.txt`));
    assert.strictEqual(clean(text).text, text, 'second run changed the result');
    if (name.startsWith('keep-')) assert.deepStrictEqual(changes, []);
    for (const c of changes) assert.ok(c.start >= 0 && c.end > c.start && c.end <= input.length + 1, c.rule);
  });
}

// Two unrelated snippets pasted together must still settle in one pass.
test('cleaning twice equals cleaning once, on combined cases', () => {
  const inputs = names.map((n) => read(`${n}.in.txt`));
  for (let i = 0; i < inputs.length; i++) {
    for (let j = 0; j < inputs.length; j++) {
      const once = clean(inputs[i] + inputs[j]).text;
      assert.strictEqual(clean(once).text, once, `${names[i]} + ${names[j]}`);
    }
  }
});
