// Author: Minakus
// Line model. Rules only remove characters (or join lines), and every removal
// remembers where it came from in the original text, so the page can show it.
(function (PM) {
  PM.split = function (src) {
    let off = 0;
    return src.split('\n').map((t, i) => {
      const line = { t, off, start: off, end: off + t.length, n: i + 1, map: null };
      off += t.length + 1;
      return line;
    });
  };

  // Offset in the original text of character x of a line.
  PM.pos = (line, x) => (line.map ? line.map[x] : line.off + x);

  // Width of the line as it was on screen, counted from its original start.
  PM.screenWidth = (line) => (line.t ? PM.pos(line, line.t.length - 1) + 1 - line.start : 0);

  // Remove characters [x, y) from a line. A null rule removes silently.
  PM.cut = function (doc, line, x, y, rule) {
    if (y <= x) return;
    if (rule) doc.changes.push({ rule, line: line.n, start: PM.pos(line, x), end: PM.pos(line, y - 1) + 1 });
    if (!line.map && x === 0) line.off += y;
    else if (line.map || y !== line.t.length) {
      line.map = line.map || Array.from({ length: line.t.length }, (_, k) => line.off + k);
      line.map.splice(x, y - x);
    }
    line.t = line.t.slice(0, x) + line.t.slice(y);
  };

  PM.drop = function (doc, line, rule) {
    line.gone = true;
    doc.changes.push({ rule, line: line.n, start: line.start, end: line.end + 1 });
  };

  PM.live = (doc) => doc.lines.filter((l) => !l.gone);
  PM.filled = (doc) => doc.lines.filter((l) => !l.gone && l.t.trim());
  PM.indentOf = (t) => t.length - t.replace(/^ +/, '').length;
})(globalThis.PM || (globalThis.PM = {}));
