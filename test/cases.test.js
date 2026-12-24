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
    const { text, changes, skipped, suggestions } = clean(input);
    assert.ok(!skipped, 'the engine gave up on this case');
    assert.strictEqual(text, read(`${name}.out.txt`));
    assert.strictEqual(clean(text).text, text, 'second run changed the result');
    if (name.startsWith('keep-') && input === text) assert.deepStrictEqual(changes, []);
    if (name.startsWith('ask-')) assert.ok(suggestions.length, 'no suggestion made');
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

test('extreme single lines finish quickly', () => {
  const inputs = ['\x1b[32mabc\x1b[0m'.repeat(60000), `a${' '.repeat(500000)}b`, '\n'.repeat(200000) + 'x'];
  for (const input of inputs) {
    const start = Date.now();
    clean(input);
    assert.ok(Date.now() - start < 3000, `${Date.now() - start} ms for ${input.length} characters`);
  }
});

test('a very long heredoc under a prompt is cleaned', () => {
  const body = 'line of text\n'.repeat(300000);
  const { text } = clean(`$ cat > notes.txt <<EOF\n${body.replace(/^(?=.)/gm, '> ')}> EOF\n`);
  assert.ok(text === `cat > notes.txt <<EOF\n${body}EOF\n`);
});
