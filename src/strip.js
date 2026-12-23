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
      const codes = [...l.t.matchAll(ANSI)].map((m) => [m.index, m.index + m[0].length]);
      if (codes.length) PM.cutAll(doc, l, codes, 'ansi');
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
    const long = rows.filter((l) => l.t.endsWith('   ')).length >= 2;
    const boxed = rows.length > 1 && rows[0].t.length >= 40 &&
      rows.every((l) => l.t.length === rows[0].t.length) && rows.some((l) => l.t.endsWith(' '));
    if (long || boxed) doc.padWidth = rows.reduce((w, l) => Math.max(w, l.t.length), 0);
    // Every line padded to one width: that is the screen. The last may be cut short
    // by the selection. Text can stop a few columns before the edge.
    const width = rows.length ? rows[0].t.length : 0;
    if (width >= 40 && rows.some((l) => l.t.endsWith(' ')) &&
        rows.every((l, i) => l.t.length === width || (i && i === rows.length - 1 && l.t.length < width))) {
      doc.screen = width;
      doc.edge = 4 + rows.reduce((m, l) => Math.min(m, PM.indentOf(l.t)), width);
    }
    for (const l of PM.live(doc)) {
      const n = l.t.length - PM.trimmedLength(l.t);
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
      if (closed) PM.cut(doc, l, PM.trimmedLength(l.t.slice(0, -1)), l.t.length, 'border');
    }
    if (top) PM.drop(doc, rows[0], 'border');
    if (bottom) PM.drop(doc, rows[rows.length - 1], 'border');
  };

  // Line numbers: consecutive, same separator on every line, and a sign that this
  // is a listing. A bare ID column looks the same and must never be deleted.
  const sixWide = (rows, sep) => rows.some((l) => l.t.startsWith(' ')) &&
    rows.slice(1).every((l) => l.t.indexOf(sep) === 6); // the first may start mid-selection
  const showsCode = (rows) => rows.every((l) => /│( |$)/.test(l.t) && l.t.indexOf('│') === l.t.lastIndexOf('│')) &&
    rows.some((l) => /│ {2,}\S|│$|[{};]$/.test(l.t));
  const GUTTERS = [
    { re: /^ *(\d+)→/, min: 2, check: (rows) => sixWide(rows, '→') }, // file viewers of agents
    { re: /^ *(\d+)\t/, min: 3, check: (rows) => sixWide(rows, '\t') }, // cat -n, nl
    { re: /^ *(\d+) *│ ?/, min: 3, check: showsCode }, // bat
  ];
  PM.gutter = function (doc) {
    const rows = PM.filled(doc);
    for (const { re, min, check } of GUTTERS) {
      if (rows.length < min || !check(rows)) continue;
      const hits = rows.map((l) => l.t.match(re));
      if (!hits.every((m, i) => m && (!i || +m[1] === +hits[i - 1][1] + 1))) continue;
      rows.forEach((l, i) => PM.cut(doc, l, 0, hits[i][0].length, 'numbers'));
      return;
    }
  };
})(globalThis.PM || (globalThis.PM = {}));
