// Author: Minakus
// The stray left margin. Relative indentation is never changed.
(function (PM) {
  // Deeply indented code is probably a nested fragment: its margin is real.
  const NESTED = /^ *(def |class |return\b|self\.|(if|for|while|with|elif)\b.*:$|else:$|(- )?[a-z_][\w.-]*:( |$))/;
  const OPENS_BLOCK = /([:{([,=|&\\`]|\b(then|do|else))$|^\s*([-*+>#]|\d+[.)]) |^(def|class|if|for|while|with|try|function|async)\b/;

  const shift = (doc, rows, n) => rows.forEach((l) => PM.cut(doc, l, 0, n, 'indent'));
  const smallest = (rows) => rows.reduce((m, l) => Math.min(m, PM.indentOf(l.t)), Infinity);

  PM.indent = function (doc) {
    // After joining, only the first screen line of each logical line has a margin.
    const rows = PM.filled(doc).filter((l) => !l.joined);
    if (!rows.length) return;
    const margin = smallest(rows);
    // No return afterwards: the rule below must see the result now, not on a second run.
    if (margin > 0 && (margin < 4 || !rows.some((l) => NESTED.test(l.t)))) shift(doc, rows, margin);
    // A selection that starts at the first word: line 1 has no margin, the rest have 2.
    const [first, ...rest] = rows;
    if (!rest.length || PM.indentOf(first.t)) return;
    const k = smallest(rest);
    if (doc.marker) {
      if (k >= 2) shift(doc, rest, 2);
      return;
    }
    if (k !== 2 || rest.some((l) => /^ *[\w.-]+:( |$)/.test(l.t))) return;
    const blankAfter = !(doc.lines[first.n] || { t: 'x' }).t.trim();
    const intro = blankAfter && PM.isProse(first.t);
    if (!intro && OPENS_BLOCK.test(first.t)) return;
    const commands = PM.isCommand(first.t) &&
      rest.every((l) => PM.indentOf(l.t) > k || PM.isCommand(l.t) || /^ *[-#|&]/.test(l.t));
    if (intro || doc.padWidth || commands) shift(doc, rest, 2);
  };
})(globalThis.PM || (globalThis.PM = {}));
