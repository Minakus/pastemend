// Author: Minakus
// clean(text) -> { text, changes, suggestions }. The same files run in Node and in the page.
(function (PM) {
  if (typeof require === 'function') {
    for (const part of ['lines', 'detect', 'strip', 'indent', 'proof', 'join', 'prompt']) require(`./${part}.js`);
    module.exports = PM;
  }

  PM.REASONS = {
    crlf: 'Windows line ending (CR)',
    ansi: 'terminal colour code',
    marker: 'reply bullet of a terminal agent',
    padding: 'spaces padding the line to the screen width',
    border: 'frame drawn around the text',
    numbers: 'line number column',
    indent: 'left margin added by the screen',
    url: 'URL cut in two by the screen width',
    command: 'command wrapped by the screen width',
    wrap: 'sentence wrapped by the screen width',
    prompt: 'shell prompt',
    maybe: 'may be one line cut in two; not joined, you decide',
  };

  function assemble(doc) {
    const rows = PM.live(doc);
    const joins = new Map(doc.changes.filter((c) => c.join).map((c) => [c.line, c]));
    const parts = [];
    let length = 0;
    rows.forEach((l, i) => {
      const sep = i === rows.length - 1 ? '' : l.sep !== undefined ? l.sep : '\n';
      parts.push(l.t, sep);
      length += l.t.length;
      if (l.sep !== undefined) Object.assign(joins.get(l.n), { at: length, insert: l.sep });
      length += sep.length;
    });
    return { text: parts.join(''), changes: doc.changes.sort((a, b) => a.start - b.start), suggestions: doc.suggestions };
  }

  function once(src) {
    const doc = { lines: PM.split(src), changes: [], suggestions: [] };
    PM.crlf(doc);
    PM.ansi(doc);
    const plain = PM.live(doc).map((l) => l.t).join('\n');
    if (PM.isDiff(plain)) return assemble(doc);
    PM.marker(doc);
    PM.padding(doc);
    PM.border(doc);
    PM.gutter(doc);
    PM.indent(doc);
    const bare = PM.live(doc).map((l) => l.t).join('\n');
    doc.source = PM.looksLikeSource(bare);
    if (!PM.keepsBreaks(bare)) {
      PM.join(doc);
      PM.indent(doc); // joining can leave a margin that every remaining line shares
    }
    PM.prompt(doc);
    return assemble(doc);
  }

  PM.clean = function (input) {
    const src = String(input);
    const untouched = { text: src, changes: [], suggestions: [] };
    if (!src.trim() || src.includes('\0')) return untouched;
    const result = once(src);
    if (result.text === src) return result;
    // If a second pass would still find something, the text is ambiguous: leave it.
    // This also makes clean(clean(x)) === clean(x) true by construction.
    return once(result.text).text === result.text ? result : { ...untouched, skipped: true };
  };
})(globalThis.PM || (globalThis.PM = {}));
