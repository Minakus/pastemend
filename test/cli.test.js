// Author: Minakus
// The command end to end. The clipboard is not touched: tests must not eat yours.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const bin = path.join(__dirname, '..', 'bin', 'pastemend.js');
const run = (args, input) => spawnSync(process.execPath, [bin, ...args], { input, maxBuffer: 1 << 27 });

test('cleans standard input', () => {
  const r = run([], '  npm ci\r\n  npm test\r\n');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout.toString(), 'npm ci\nnpm test\n');
  assert.strictEqual(r.stderr.toString(), '');
});

test('--explain lists reasons on stderr and keeps stdout clean', () => {
  const r = run(['--explain'], '$ make\n$ make test\n');
  assert.strictEqual(r.stdout.toString(), 'make\nmake test\n');
  assert.match(r.stderr.toString(), /shell prompt: line 1, 2/);
});

test('empty input gives empty output', () => {
  const r = run([], '');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout.length, 0);
});

test('binary input and other encodings pass through byte for byte, and the message says why', () => {
  for (const bytes of [
    Buffer.from([0, 1, 2, 32, 32, 10]),
    Buffer.from('  \xe7al\xfd\xfema   \r\n', 'latin1'), // Turkish letters in code page 1254
    Buffer.from('  \x87al\x8d\x9fma   \r\n', 'latin1'), // the same word from a cmd pipe, code page 857
    Buffer.from('\uFEFF  npm ci   \r\n', 'utf16le').swap16(), // UTF-16 BE
    Buffer.from('  npm ci   \r\n', 'utf16le'), // no BOM
  ]) {
    const r = run([], bytes);
    assert.ok(r.stdout.equals(bytes));
    assert.strictEqual(r.status, 0);
    assert.match(r.stderr.toString(), /unchanged: .*UTF-8.*UTF-16 LE.*code page/);
  }
});

test('reads UTF-16 and UTF-8 files with a BOM, in a path with spaces', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paste mend ü '));
  const file = path.join(dir, 'kopya dosyası.txt');
  for (const bytes of [
    Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('  echo şğ 🚀\r\n', 'utf16le')]),
    Buffer.from('\uFEFF  echo şğ 🚀\r\n', 'utf8'),
  ]) {
    fs.writeFileSync(file, bytes);
    assert.strictEqual(run([file]).stdout.toString(), 'echo şğ 🚀\n');
  }
  fs.rmSync(dir, { recursive: true });
});

test('a missing file and an unknown option fail with a message', () => {
  const missing = run(['no-such-file.txt']);
  assert.strictEqual(missing.status, 1);
  assert.match(missing.stderr.toString(), /no-such-file/);
  assert.strictEqual(run(['--nope']).status, 2);
});

test('5 MB of input finishes', () => {
  const r = run([], '  a line of ordinary output 0123456789 abcdefghij\n'.repeat(110000));
  assert.strictEqual(r.status, 0);
  assert.ok(r.stdout.length > 5e6);
});
