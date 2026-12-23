// Author: Minakus
// Join lines that were broken by the screen width. Each case needs proof;
// without it the line break stays.
(function (PM) {
  const URL_AT_END = /\b(?:https?|ftp|ssh|git|file):\/\/\S+$/;
  const URL_CHARS = /^[\w\-.~:/?#@!$&'()*+,;=%]+$/;
  const FLAG = /^(--[A-Za-z][\w-]*|-[A-Za-z]{1,2}|-[A-Z][a-z]\w+)([=\s]|$)/;
  const TABLE = /[│┃├┼]|^\s*\|.*\|\s*$|^\s*\+-{2,}/;

  function openQuote(s) {
    let q = '';
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && q !== "'") i++;
      else if (q) q = s[i] === q ? '' : q;
      else if (s[i] === '"' || s[i] === "'") q = s[i];
    }
    return q !== '';
  }

  // Returns [rule, separator] or null. `head` is the logical line so far.
  function decide(doc, a, head, b, width) {
    const next = b.t.trim();
    const word = next.split(/\s+/)[0];
    const len = a.t.length;
    if (/[\\`]$/.test(a.t) || TABLE.test(a.t) || TABLE.test(b.t)) return null;
    const onScreen = doc.padWidth && PM.screenWidth(a) + 1 + word.length > doc.padWidth;

    if (URL_AT_END.test(a.t) && !/[.,;)\]>'"]$/.test(a.t) && len >= 60 && len >= width * 0.9 &&
        URL_CHARS.test(word) && !word.includes('://') && !/^(\.|~)/.test(word) &&
        (/[?&=%#]/.test(word) || (word === next && /[/_\-\d]|\.\w/.test(word)) ||
         (doc.padWidth && PM.screenWidth(a) >= doc.padWidth))) return ['url', ''];

    if (/^([-*+•]|\d+[.)])\s|^[#>]/.test(next)) return null;

    // A line starting with a flag, "|" or "&&" cannot be a command of its own, so
    // syntax is proof enough. Judged on the whole command, so a second run agrees.
    if (PM.isCommand(head)) {
      if (/(;|\||&&)$/.test(a.t)) return null;
      // An open quote counts only if the very next line closes it: longer means a script.
      const quoted = / --?\w/.test(head) && openQuote(head) && !openQuote(`${head} ${next}`);
      if (!quoted && PM.isCommand(next)) return null;
      const syntax = quoted || FLAG.test(next) || /^(&&|\|\|? )/.test(next) ||
        (/^https?:\/\//.test(next) && !head.includes('://'));
      return (syntax && head.length >= 60) || onScreen ? ['command', ' '] : null;
    }

    if (len + 1 + word.length <= width) return null;
    if (doc.source || len < 60 || !PM.isProse(a.t) || PM.indentOf(a.t) !== PM.indentOf(b.t)) return null;
    if (/:$|\p{L}[-‐]$/u.test(a.t) || !/^[\p{L}\d("'“`]/u.test(next)) return null;
    if (/^[a-z_][\w.-]*:( |$)/.test(next) || PM.isCommand(next)) return null;
    // Columns, or lines built alike ("echo ...", "echo ..."), are not one sentence.
    if (/\S {3,}\S/.test(a.t) || word === a.t.trim().split(/\s+/)[0]) return null;
    if (!/[\p{L}\p{N},]$/u.test(a.t) && !/^\p{Ll}/u.test(next)) return null;
    return ['wrap', ' ', onScreen];
  }

  // Prose needs a run of two full lines (or a padded screen), and at least half
  // of the continuations in lower case. A list of titles has neither.
  function proveProse(rows, plan) {
    for (let i = 0, j; i < plan.length; i = j) {
      j = i + 1;
      if (!plan[i] || plan[i][0] !== 'wrap') continue;
      while (plan[j] && plan[j][0] === 'wrap') j++;
      let lower = 0, onScreen = false;
      for (let k = i; k < j; k++) {
        lower += /^\s*\p{Ll}/u.test(rows[k + 1].t) ? 1 : 0;
        onScreen = onScreen || plan[k][2];
      }
      if (!(j - i >= 2 || onScreen) || lower * 2 < j - i) plan.fill(null, i, j);
    }
  }

  PM.join = function (doc) {
    const rows = PM.live(doc);
    const width = rows.reduce((w, l) => Math.max(w, l.t.length), 0);
    const plan = [];
    let head = '';
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1];
      head = plan[i - 1] ? head + plan[i - 1][1] + a.t.trim() : a.t;
      plan[i] = a.t.trim() && b.t.trim() ? decide(doc, a, head, b, width) : null;
    }
    proveProse(rows, plan);
    for (let i = 0; i < plan.length; i++) {
      if (!plan[i]) continue;
      const [rule, sep] = plan[i];
      const a = rows[i], b = rows[i + 1];
      const lead = PM.indentOf(b.t);
      const from = PM.pos(a, a.t.length - 1) + 1;
      doc.changes.push({ rule, line: a.n, start: from, end: PM.pos(b, lead), join: true });
      PM.cut(doc, b, 0, lead, null);
      a.sep = sep;
      b.joined = true;
    }
  };
})(globalThis.PM || (globalThis.PM = {}));
