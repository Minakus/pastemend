// Author: Minakus
// Does line b continue line a? A wrong yes changes what a command does, so:
//   { rule, sep }      proven: the text itself allows no other reading
//   { rule: 'wrap' }   a sentence, to be judged as a whole paragraph
//   { rule: 'maybe' }  possible: tell the person, change nothing
//   null               no sign of a continuation
// "The next word would not have fitted" is never proof: it is also true of a long
// command followed by a separate one. Nor is a next line that starts with a flag:
// "page-for-mobile" + "--wip" can be one name cut in two.
(function (PM) {
  const URL_CHARS = /^[\w\-.~:/?#@!$&'()*+,;=%[\]]+$/;
  const OPERATOR = /^(?:(?:&&|\|\|) \S|\| (\S.*))/;
  // ts?platform=windows -o file: the option after it rules out a list of endpoints.
  const QUERY_START = /^\w[\w.%+~/-]*\?[\w.[\]-]+=\S*\s+-{1,2}[A-Za-z]/;
  const QUERY_MORE = /^[\w.%+~-]*&[a-z_][\w.[\]-]*=/; // sc&page=2, but not R&D=12
  const ASSIGNMENT = /^(export |set |\$env:)?[A-Za-z_]\w*\s*\+?=(?!.*&[\w.-]+=)/;
  const FRESH = /^([-*+•#$%>]|\d+[.)])(\s|$)|^#/; // list item, comment, prompt, quote
  const TABLE = /[│┃├┼]|^\s*\|.*\|$|^\s*\+-{2,}/;

  PM.firstWord = (t) => t.trim().split(/\s/, 1)[0];

  // The URL a line ends in, if it is still open (no closing quote or full stop).
  PM.openUrl = function (t) {
    const word = t.slice(Math.max(t.lastIndexOf(' '), t.lastIndexOf('\t')) + 1);
    const at = word.search(/\b(?:https?|ftp|ssh|git|file):\/\/./);
    return at >= 0 && !/[.,;)\]>'"`]$/.test(word) ? word.slice(at) : '';
  };
  PM.isUrlPiece = (t) => URL_CHARS.test(t) && !t.includes('://') && !/^#/.test(t) && !ASSIGNMENT.test(t);
  // A last piece that could not be a line of its own (a command, a path, a hash).
  PM.isUrlTail = (t) => QUERY_MORE.test(t) || (PM.isUrlPiece(t) && /^[&=%?]\w/.test(t));

  // What is known about the logical line so far, extended by its next screen line.
  PM.extend = function (state, t) {
    const n = state ? 0 : PM.promptLength(t);
    const next = state || { prompt: n > 0, command: PM.isCommand(t.slice(n)), comment: false, quote: '', length: 0 };
    let q = next.quote;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '\\' && q !== "'") i++;
      else if (q) q = t[i] === q ? '' : q;
      else if (t[i] === '"' || t[i] === "'") q = t[i];
    }
    return { ...next, comment: next.comment || /(^|\s)#/.test(t), quote: q, length: next.length + t.length };
  };

  PM.decide = function (doc, a, state, b) {
    const next = b.t.trim();
    const word = PM.firstWord(next);
    if (/[\\`]$/.test(a.t) || TABLE.test(a.t) || TABLE.test(b.t)) return null;
    if (FRESH.test(next) || ASSIGNMENT.test(next) || PM.promptLength(next)) return null;
    const { prompt, command, comment, quote, length } = state;
    const full = a.t.length + 1 + word.length > a.width;
    const maybe = full && (a.t.length >= 45 || a.t.length + word.length >= 60) ? { rule: 'maybe' } : null;

    const url = a.t.length >= 40 && !comment ? PM.openUrl(a.t) : '';
    if (url.includes('?') && QUERY_MORE.test(word)) return { rule: 'url', sep: '' };
    if (url && !url.includes('?') && command && !prompt && QUERY_START.test(next)) return { rule: 'url', sep: '' };
    if (url && !PM.startsCommand(next) && PM.isUrlPiece(word) && /[\d/._\-?&=%]/.test(word)) return maybe;

    if (command) {
      if (comment || /(;|\||&&)$/.test(a.t)) return null;
      const operator = next.match(OPERATOR);
      // No command starts with && or |, and the shell ignores the space.
      if (operator && !quote && length >= 40 && !prompt && (!operator[1] || PM.isShellWord(operator[1]))) return { rule: 'command', sep: ' ' };
      // Under a prompt, a line without one may be output.
      if (prompt && !operator && !/^-/.test(next)) return null;
      return PM.startsCommand(next) || PM.isProse(next.replace(/^-+/, '')) ? null : maybe;
    }

    if (!full || doc.source || a.t.length < 60 || !PM.isProse(a.t) || PM.indentOf(a.t) !== PM.indentOf(b.t)) return null;
    // Break in mid-sentence, before an ordinary word.
    if (!/[\p{L}\p{N},]$/u.test(a.t) || !/^["'“(]?\p{L}[\p{L}\d'’-]*[.,;:!?)"'”]*$/u.test(word)) return null;
    if (/^[a-z_][\w.-]*:( |$)/.test(next) || PM.startsCommand(a.t) || PM.startsCommand(next)) return null;
    // Columns, or lines built alike ("echo ...", "echo ..."), are not one sentence.
    if (/\S {3,}\S/.test(a.t) || word === PM.firstWord(a.t)) return null;
    return { rule: 'wrap', sep: ' ' };
  };
})(globalThis.PM || (globalThis.PM = {}));
