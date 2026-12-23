// Author: Minakus
// Rules that remove terminal decoration: CR, colour codes, padding, borders.
(function (PM) {
  const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/g;

  PM.crlf = function (doc) {
    for (const l of doc.lines) if (l.t.endsWith('\r')) PM.cut(doc, l, l.t.length - 1, l.t.length, 'crlf');
  };

  PM.ansi = function (doc) {
    for (const l of doc.lines) {
      if (!l.t.includes('\x1b')) continue;
      for (const m of [...l.t.matchAll(ANSI)].reverse()) PM.cut(doc, l, m.index, m.index + m[0].length, 'ansi');
    }
  };

  // The "⏺ " bullet terminal agents print before a reply.
  PM.marker = function (doc) {
    const first = PM.filled(doc)[0];
    if (first && /^ *⏺ /.test(first.t)) {
      const at = PM.indentOf(first.t);
      PM.cut(doc, first, at, at + 2, 'marker');
      doc.marker = true;
    }
  };

  // Trailing spaces. Exactly two are a Markdown line break, unless the whole
  // block is visibly padded to the screen width.
  PM.padding = function (doc) {
    const rows = PM.filled(doc);
    const long = rows.filter((l) => / {3,}$/.test(l.t)).length >= 2;
    const boxed = rows.length > 1 && rows[0].t.length >= 40 &&
      rows.every((l) => l.t.length === rows[0].t.length) && rows.some((l) => l.t.endsWith(' '));
    if (long || boxed) doc.padWidth = rows.reduce((w, l) => Math.max(w, l.t.length), 0);
    for (const l of PM.live(doc)) {
      const n = l.t.length - l.t.replace(/ +$/, '').length;
      if (n && !(n === 2 && !doc.padWidth && l.t.trim())) PM.cut(doc, l, l.t.length - n, l.t.length, 'padding');
    }
  };

  // A frame around the whole block. Tables and directory trees are left alone.
  PM.border = function (doc) {
    const rows = PM.filled(doc);
    if (!rows.length) return;
    const edge = (l) => /^ *[╭╮╰╯┌┐└┘][─━]+[╭╮╰╯┌┐└┘]$/.test(l.t);
    const top = edge(rows[0]);
    const bottom = rows.length > 1 && edge(rows[rows.length - 1]);
    const body = rows.slice(top ? 1 : 0, bottom ? -1 : rows.length);
    if (!body.length || (body.length < 2 && !(top && bottom))) return;
    if (!body.every((l) => /^ *[│┃▌]/.test(l.t))) return;
    const closed = body.every((l) => l.t.trim().length > 1 && /[│┃]$/.test(l.t));
    const inner = body.map((l) => l.t.replace(/^ *[│┃▌]/, '').replace(closed ? /[│┃]$/ : /(?!)/, ''));
    if (inner.some((s) => /[│┃├┤┼└┌┬┴]/.test(s))) return;
    for (const l of body) {
      PM.cut(doc, l, 0, l.t.match(/^ *[│┃▌] ?/)[0].length, 'border');
      if (closed) PM.cut(doc, l, l.t.replace(/ *[│┃]$/, '').length, l.t.length, 'border');
    }
    if (top) PM.drop(doc, rows[0], 'border');
    if (bottom) PM.drop(doc, rows[rows.length - 1], 'border');
  };

  // Line numbers: consecutive, with the same separator on every line.
  const GUTTERS = [
    { re: /^ *(\d+)→/, min: 2 },
    { re: /^ *(\d+) *│ ?/, min: 3, check: (rows) => rows.every((l) => /│( |$)/.test(l.t)) },
    { re: /^(?=[ \d]{6}\t) *(\d+)\t/, min: 3 }, // cat -n and nl; plain TSV has no padding
  ];
  PM.gutter = function (doc) {
    const rows = PM.filled(doc);
    for (const { re, min, check } of GUTTERS) {
      if (rows.length < min || (check && !check(rows))) continue;
      const hits = rows.map((l) => l.t.match(re));
      if (!hits.every((m, i) => m && (!i || +m[1] === +hits[i - 1][1] + 1))) continue;
      rows.forEach((l, i) => PM.cut(doc, l, 0, hits[i][0].length, 'numbers'));
      return;
    }
  };
})(globalThis.PM || (globalThis.PM = {}));
