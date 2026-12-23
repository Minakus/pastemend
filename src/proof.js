// Author: Minakus
// Does line b continue line a? A wrong yes changes what a command does, so:
//   { rule, sep }              proven: the text itself allows no other reading
//   { rule, sep, needsMode }   proven only if the screen is known to wrap at spaces
//   { rule: 'maybe' }          possible: tell the person, change nothing
//   null                       no sign of a continuation
// "The next word would not have fitted" is never enough: it is also true of a
// long command followed by a separate one.
(function (PM) {
  const URL_CHARS = /^[\w\-.~:/?#@!$&'()*+,;=%[\]]+$/;
  const FLAG = /^(--[A-Za-z][\w-]*|-[A-Za-z]{1,2}|-[A-Z][a-z]\w+)([=\s]|$)/;
  const OPERATOR = /^(&&|\|\|?) \S/;
  const QUERY_START = /^\w[\w.%+~/-]*\?[\w.[\]-]+=|^\?[\w.[\]-]+=/; // ts?platform=windows
  const QUERY_MORE = /^[\w.%+~-]*&[\w.[\]-]+=/; // sc&page=2
  const ASSIGNMENT = /^(export |set |\$env:)?[A-Za-z_]\w*\s*\+?=(?!.*&[\w.-]+=)/;
  const FRESH = /^([-*+•#$%>]|\d+[.)])(\s|$)|^#/; // list item, comment, prompt, quote
  const TABLE = /[│┃├┼]|^\s*\|.*\|$|^\s*\+-{2,}/;

  const lastWord = (t) => t.slice(Math.max(t.lastIndexOf(' '), t.lastIndexOf('\t')) + 1);
  // The URL a line ends in, if it is still open (no closing quote or full stop).
  PM.openUrl = function (t) {
    const word = lastWord(t);
    const at = word.search(/\b(?:https?|ftp|ssh|git|file):\/\/./);
    return at >= 0 && !/[.,;)\]>'"`]$/.test(word) ? word.slice(at) : '';
  };
  PM.isUrlPiece = (t) => URL_CHARS.test(t) && !t.includes('://') && !/^#/.test(t) && !ASSIGNMENT.test(t);
  // A last piece that could not be a line of its own (a command, a path, a word).
  PM.isUrlTail = (t) => QUERY_START.test(t) || QUERY_MORE.test(t) ||
    (PM.isUrlPiece(t) && (/^\d\w*$|^[&=%?]/.test(t) || (t.length >= 20 && !/[/.]/.test(t))));

  function openQuote(s) {
    let q = '';
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && q !== "'") i++;
      else if (q) q = s[i] === q ? '' : q;
      else if (s[i] === '"' || s[i] === "'") q = s[i];
    }
    return q !== '';
  }

  // Break after a: could the next word still have fitted on the screen?
  PM.isFull = (doc, a, word) => a.t.length + 1 + word.length > doc.width ||
    (doc.screen > 0 && PM.screenWidth(a) + 1 + word.length > doc.screen);

  // `head` is the logical line so far, a its last screen line, b the next one.
  PM.decide = function (doc, a, head, b) {
    const next = b.t.trim();
    const word = next.split(/\s/, 1)[0];
    if (/[\\`]$/.test(a.t) || TABLE.test(a.t) || TABLE.test(b.t)) return null;
    if (FRESH.test(next) || ASSIGNMENT.test(next) || PM.promptLength(next)) return null;
    const full = PM.isFull(doc, a, word);
    const maybe = full && (a.t.length >= 45 || a.t.length + word.length >= 60) ? { rule: 'maybe' } : null;

    const prompt = PM.promptLength(head) > 0;
    const command = PM.isCommand(head.slice(PM.promptLength(head)));
    const comment = /(^|\s)#/.test(head);
    const url = a.t.length >= 40 && !comment ? PM.openUrl(a.t) : '';
    if (url.includes('?') && QUERY_MORE.test(word)) return { rule: 'url', sep: '' };
    if (url && !url.includes('?') && command && !prompt && QUERY_START.test(word)) return { rule: 'url', sep: '' };
    if (url && !PM.startsCommand(next) && PM.isUrlPiece(word) && /[\d/._\-?&=%]/.test(word)) return maybe;

    if (command) {
      const flag = FLAG.test(next) && !/\S {2,}\S/.test(next) && !PM.isProse(next);
      const operator = OPERATOR.test(next);
      if (comment || /(;|\||&&)$/.test(a.t)) return null;
      // Under a prompt, a line without one may be output.
      if (prompt) return flag || operator ? maybe : null;
      if (head.length >= 40 && (flag || operator) && !openQuote(head)) {
        if (operator) return { rule: 'command', sep: ' ' }; // the shell ignores that space
        return full ? { rule: 'command', sep: ' ', needsMode: true } : null;
      }
      return PM.startsCommand(next) ? null : maybe;
    }

    if (!full || doc.source || a.t.length < 60 || !PM.isProse(a.t) || PM.indentOf(a.t) !== PM.indentOf(b.t)) return null;
    if (/:$|\p{L}[-‐]$/u.test(a.t) || !/^[\p{L}\d("'“`]/u.test(next)) return null;
    if (/^[a-z_][\w.-]*:( |$)/.test(next) || PM.startsCommand(a.t) || PM.startsCommand(next)) return null;
    // Columns, or lines built alike ("echo ...", "echo ..."), are not one sentence.
    if (/\S {3,}\S/.test(a.t) || word === a.t.trim().split(/\s/, 1)[0]) return null;
    if (!/[\p{L}\p{N},]$/u.test(a.t) && !/^\p{Ll}/u.test(next)) return null;
    return { rule: 'wrap', sep: ' ', needsMode: true };
  };
})(globalThis.PM || (globalThis.PM = {}));
