#!/usr/bin/env node
// Author: Minakus
const fs = require('node:fs');
const { clean, REASONS } = require('../src/engine.js');

const HELP = `pastemend: repair text copied from a terminal

  some-command | pastemend        clean standard input
  pastemend FILE                  clean a file and print it
  pastemend --clipboard  (-c)     clean the clipboard in place
  pastemend --watch               clean every new copy until Ctrl+C
  pastemend --explain    (-e)     also list every change (on stderr)
  pastemend --version | --help`;

const say = (message) => process.stderr.write(`pastemend: ${message}\n`);
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;

function explain(result) {
  for (const s of result.suggestions) say(`line ${s.line} and the next: ${REASONS.maybe}`);
  if (result.skipped) return say('left alone: the text is ambiguous');
  if (!result.changes.length) return say('nothing to change');
  const lines = new Map();
  for (const c of result.changes) lines.set(c.rule, (lines.get(c.rule) || new Set()).add(c.line));
  for (const [rule, set] of lines) {
    const list = [...set];
    say(`${REASONS[rule]}: line ${list.slice(0, 8).join(', ')}${list.length > 8 ? `, and ${list.length - 8} more` : ''}`);
  }
}

// Returns null for anything else than UTF-8 and UTF-16 LE with a BOM: it must pass through
// untouched. Which code page a byte like 0xFD came from cannot be known.
function decode(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.toString('utf16le', 2); // PowerShell 5.1 ">" files
  const text = bytes.toString('utf8');
  if (bytes.includes(0) || !Buffer.from(text, 'utf8').equals(bytes)) return null;
  return text.replace(/^\uFEFF/, '');
}

// Only line endings changed: not worth replacing what is on the clipboard.
const worthWriting = (result) => result.changes.some((c) => c.rule !== 'crlf');

function watch(clipboard, verbose) {
  let last = clipboard.read();
  say('watching the clipboard, Ctrl+C to stop. Rich formatting is lost on text that gets cleaned.');
  let failed = '';
  // shortcut: polling; a native change event would need a compiled helper.
  const tick = () => {
    try {
      const now = clipboard.read();
      if (now !== last) {
        last = now;
        const result = clean(now);
        if (worthWriting(result)) {
          clipboard.write(result.text);
          last = result.text;
          if (verbose) explain(result);
          else say(`cleaned (${count(result.changes.length, 'change')})`);
        }
      }
      failed = '';
    } catch (error) {
      if (failed !== error.message) say((failed = error.message));
    }
    setTimeout(tick, 1000);
  };
  setTimeout(tick, 1000);
}

async function main(argv) {
  const flags = new Set();
  const files = [];
  for (const arg of argv) {
    if (arg.startsWith('-') && arg !== '-') flags.add({ '-c': '--clipboard', '-e': '--explain', '-h': '--help' }[arg] || arg);
    else files.push(arg);
  }
  const unknown = [...flags].find((f) => !['--clipboard', '--watch', '--explain', '--help', '--version'].includes(f));
  if (unknown || files.length > 1) {
    say(unknown ? `unknown option ${unknown}` : 'give one file at a time');
    return 2;
  }
  if (flags.has('--help')) return console.log(HELP);
  if (flags.has('--version')) return console.log(require('../package.json').version);
  const verbose = flags.has('--explain');

  if (flags.has('--watch')) return watch(require('./clipboard.js'), verbose);
  if (flags.has('--clipboard')) {
    const clipboard = require('./clipboard.js');
    const result = clean(clipboard.read());
    if (worthWriting(result)) clipboard.write(result.text);
    const open = result.suggestions.length;
    if (verbose) explain(result);
    else say((worthWriting(result) ? `clipboard cleaned (${count(result.changes.length, 'change')})` : 'clipboard left as it was') + (open ? `; ${count(open, 'line break')} to check, see --explain` : ''));
    return 0;
  }

  if (!files.length && process.stdin.isTTY) return console.log(HELP);
  let bytes;
  if (files.length && files[0] !== '-') bytes = fs.readFileSync(files[0]);
  else {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    bytes = Buffer.concat(chunks);
  }
  const text = decode(bytes);
  if (text === null) {
    say('passed through unchanged: the input is neither UTF-8 nor UTF-16 LE with a BOM (binary data, or text in an older code page)');
    process.stdout.write(bytes);
    return 0;
  }
  const result = clean(text);
  process.stdout.write(result.text);
  if (verbose) explain(result);
  return 0;
}

process.stdout.on('error', (error) => process.exit(error.code === 'EPIPE' ? 0 : 1)); // "| head"
main(process.argv.slice(2)).then(
  (code) => { if (code) process.exitCode = code; },
  (error) => { say(error.message); process.exitCode = 1; },
);
