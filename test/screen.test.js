// Author: Minakus
// The rule that matters most: never produce a wrong command.
const test = require('node:test');
const assert = require('node:assert');
const { clean } = require('../src/engine.js');
const { COMMANDS, NEXT_LINES, cut, screen, outcome, survey } = require('./screen.js');

test('no wrapped command is ever joined wrongly, at 60 to 120 columns', () => {
  const table = survey((pieces, options) => assert.fail(JSON.stringify({ pieces, options })));
  // The repair rate is low on purpose. These floors only catch a silent collapse.
  for (const [mode, row] of Object.entries(table)) {
    const total = row.repaired + row.asked + row.left;
    assert.ok(row.repaired / total > 0.015, `${mode}: ${row.repaired} of ${total} repaired`);
    assert.ok((row.repaired + row.asked) / total > 0.7, `${mode}: too many breaks go unmentioned`);
  }
});

test('separate lines stay separate, whatever the screen width', () => {
  for (const first of COMMANDS) for (const next of [...NEXT_LINES, ...COMMANDS]) {
    for (const extra of [0, 1, 2, 5, 9, 20]) for (const margin of [0, 2]) for (const padded of [false, true]) {
      const width = Math.max(first.length, next.length) + extra + margin;
      const text = screen([first, next], { width, margin, padded });
      const { changes } = clean(text);
      assert.ok(!changes.some((c) => c.join), JSON.stringify(text));
    }
  }
});

test('a wrapped command followed by a separate line never swallows it', () => {
  for (const command of COMMANDS) for (const next of NEXT_LINES) for (const mode of ['word', 'character']) {
    for (const padded of [false, true]) for (let width = 60; width <= 120; width += 1) {
      const pieces = cut(command, width, mode);
      const got = outcome([...pieces, next], [command, next], { width, margin: 0, padded });
      // A prompt may be removed next to the join only if every line has one: not here.
      assert.notStrictEqual(got, 'wrong', JSON.stringify({ pieces, next, width, padded, mode }));
    }
  }
});

test('URLs in lists, notes and settings stay as they are', () => {
  const urls = COMMANDS.map((c) => (c.match(/https?:\/\/[^\s"]+/) || [])[0]).filter(Boolean);
  for (const url of urls) for (const lead of ['', '# Docs: ', 'WEBHOOK_URL=', 'See ', 'git+']) {
    for (const next of NEXT_LINES) for (const pad of [0, 80, 100, 140]) {
      const text = [lead + url, next].map((l) => l.padEnd(pad)).join('\n');
      const { changes } = clean(text);
      assert.ok(!changes.some((c) => c.join), JSON.stringify(text));
    }
  }
});
