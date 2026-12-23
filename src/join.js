// Author: Minakus
// Join lines that the screen width broke. A chain of breaks is joined whole or
// not at all: half a command that looks repaired is the worst outcome.
(function (PM) {
  // A line cut in mid-word fills the screen to the last column (or one less, when
  // a space fell there). A line that stops clearly earlier was wrapped at a space.
  const early = (doc, a, slack) => a.t.length < doc.width - slack ||
    (doc.screen > 0 && PM.screenWidth(a) < doc.screen - doc.edge);

  // A URL over three or more lines: two of them end in the same column, in mid-URL.
  function urlRuns(doc, rows, plan) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const width = rows[i].t.length;
      if (width < 40 || width !== doc.width || !PM.openUrl(rows[i].t) || /(^|\s)#/.test(rows[i].t)) continue;
      let j = i + 1;
      while (j < rows.length && rows[j].t.length === width && PM.isUrlPiece(rows[j].t)) j++;
      if (j === i + 1) continue;
      const tail = j < rows.length ? rows[j].t.trim() : '';
      const word = tail.split(/\s/, 1)[0];
      const sure = !tail || (PM.isUrlTail(word) && (word === tail || /[?&]/.test(word)));
      plan.fill(sure ? { rule: 'url', sep: '' } : { rule: 'maybe' }, i, tail ? j : j - 1);
      i = j - 1;
    }
  }

  // Prose needs a run of two full lines (or a padded screen), and at least half
  // of the continuations in lower case. A list of titles has neither.
  function isParagraph(doc, rows, i, j) {
    let lower = 0;
    for (let k = i; k < j; k++) lower += /^\s*\p{Ll}/u.test(rows[k + 1].t) ? 1 : 0;
    return (j - i >= 2 || doc.screen > 0) && lower * 2 >= j - i;
  }

  // Judge each run of candidate breaks as one piece.
  function settle(doc, rows, plan) {
    const loose = (k) => k >= 0 && k + 1 < rows.length && rows[k].t.trim() && rows[k + 1].t.trim() &&
      !/^\s*#/.test(rows[k].t) && PM.isFull(doc, rows[k], rows[k + 1].t.trim().split(/\s/, 1)[0]);
    for (let i = 0, j; i < plan.length; i = j) {
      j = i + 1;
      if (!plan[i]) continue;
      const prose = plan[i].rule === 'wrap';
      while (plan[j] && (plan[j].rule === 'wrap') === prose) j++;
      const run = plan.slice(i, j);
      const wordMode = run.some((p, k) => p.needsMode && early(doc, rows[i + k], 2));
      const known = run.every((p, k) => p.rule !== 'maybe' && (!p.needsMode || wordMode || early(doc, rows[i + k], 0)));
      if (prose) {
        if (!known || !isParagraph(doc, rows, i, j)) plan.fill(null, i, j);
      } else if (!known || loose(j) || loose(i - 1)) {
        plan.fill({ rule: 'maybe' }, i, j);
      }
    }
  }

  PM.join = function (doc) {
    const rows = PM.live(doc);
    doc.width = rows.reduce((w, l) => Math.max(w, l.t.length), 0);
    const plan = [];
    let head = '';
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1], before = plan[i - 1];
      head = before ? head + (before.sep || ' ') + a.t.trim() : a.t;
      plan[i] = a.t.trim() && b.t.trim() ? PM.decide(doc, a, head, b) : null;
    }
    urlRuns(doc, rows, plan);
    settle(doc, rows, plan);
    plan.forEach((p, i) => {
      if (!p) return;
      const a = rows[i], b = rows[i + 1];
      const lead = PM.indentOf(b.t);
      const span = { rule: p.rule, line: a.n, start: PM.pos(a, a.t.length - 1) + 1, end: PM.pos(b, lead) };
      if (p.rule === 'maybe') {
        doc.suggestions.push(span);
        return;
      }
      doc.changes.push({ ...span, join: true });
      PM.cut(doc, b, 0, lead, null);
      a.sep = p.sep;
      b.joined = true;
    });
  };
})(globalThis.PM || (globalThis.PM = {}));
