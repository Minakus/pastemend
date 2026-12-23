// Author: Minakus
// Join lines that the screen width broke. A chain of breaks is joined whole or
// not at all: half a command that looks repaired is the worst outcome.
(function (PM) {
  const MANY = 12; // a longer chain of unclear breaks is output, not one command

  // Widest line of the block (no blank line inside) each line belongs to. A long
  // heading elsewhere says nothing about where this block was cut.
  function measure(rows) {
    for (let i = 0, j; i < rows.length; i = j) {
      let width = rows[i].t.length;
      for (j = i + 1; j < rows.length && rows[j].t.trim() && rows[i].t.trim(); j++) width = Math.max(width, rows[j].t.length);
      for (let k = i; k < j; k++) rows[k].width = width;
    }
  }

  // Without the margin: a selection from the first word on has none on line 1 only.
  const widest = (rows, i, j) => {
    let width = 0;
    for (let k = i; k < j; k++) width = Math.max(width, rows[k].t.length - PM.indentOf(rows[k].t));
    return width;
  };

  // The pieces i..j are complete if the lines around them ended on their own. The
  // screen is at least as wide as the widest piece, so a break after which the next
  // word would still have fitted into that was not made by the screen.
  function isWhole(rows, i, j) {
    const width = widest(rows, i, j + 1);
    const ended = (k) => k < 0 || k + 1 >= rows.length || !rows[k].t.trim() || !rows[k + 1].t.trim() ||
      rows[k].t.length + 1 + PM.firstWord(rows[k + 1].t).length <= width;
    return ended(i - 1) && ended(j);
  }

  // A URL over three or more lines: two or more end in the same column, in mid-URL.
  function urlRuns(rows, plan) {
    for (let i = 0; i + 2 < rows.length; i++) {
      const width = rows[i].t.length;
      if (width < 40 || !PM.openUrl(rows[i].t).includes('?') || /(^|\s)#/.test(rows[i].t)) continue;
      let j = i + 1;
      while (j < rows.length && rows[j].t.length === width && PM.isUrlPiece(rows[j].t)) j++;
      if (j === i + 1) continue;
      const tail = j < rows.length ? PM.firstWord(rows[j].t) : '';
      plan.fill(tail && tail.length <= width && PM.isUrlTail(tail) ? { rule: 'url', sep: '' } : { rule: 'maybe' }, i, tail ? j : j - 1);
      i = j - 1;
    }
  }

  // Prose: two or more breaks in a row, at least half of them before a lower-case
  // word, and lines of uneven length. Lines cut in mid-word are all equally long.
  function isParagraph(rows, i, j) {
    const width = widest(rows, i, j);
    let lower = 0, uneven = false;
    for (let k = i; k < j; k++) {
      lower += /^\s*\p{Ll}/u.test(rows[k + 1].t) ? 1 : 0;
      uneven = uneven || rows[k].t.length <= width - 3;
    }
    return j - i >= 2 && lower * 2 >= j - i && uneven;
  }

  // Judge each run of candidate breaks as one piece.
  function settle(rows, plan) {
    for (let i = 0, j; i < plan.length; i = j) {
      j = i + 1;
      if (!plan[i]) continue;
      const prose = plan[i].rule === 'wrap';
      let sure = plan[i].rule !== 'maybe';
      for (; plan[j] && (plan[j].rule === 'wrap') === prose; j++) sure = sure && plan[j].rule !== 'maybe';
      if (prose ? isParagraph(rows, i, j) : sure && isWhole(rows, i, j)) continue;
      plan.fill(prose || j - i > MANY ? null : { rule: 'maybe' }, i, j);
    }
  }

  PM.join = function (doc) {
    const rows = PM.live(doc);
    measure(rows);
    const plan = [];
    let state = null;
    for (let i = 0; i + 1 < rows.length; i++) {
      state = PM.extend(plan[i - 1] ? state : null, rows[i].t);
      plan[i] = rows[i].t.trim() && rows[i + 1].t.trim() ? PM.decide(doc, rows[i], state, rows[i + 1]) : null;
    }
    urlRuns(rows, plan);
    settle(rows, plan);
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
