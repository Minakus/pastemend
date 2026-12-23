// Author: Minakus
// Shell prompts. Stripped only when the block is commands and nothing else:
// with output mixed in, the prompt is what tells them apart.
(function (PM) {
  const PROMPTS = [
    /^PS(?: (?:[A-Za-z]:|[/~\\]|\w+:)[^>]*)?> ?/, // PowerShell
    /^[A-Za-z]:\\(?:[^<>"|*?]*[^<>"|*?\-= ])?>/, // cmd.exe, not "a -> b"
    /^(?:\([\w.-]+\) )?[\w.-]+@[\w.-]+:[^$#]*[$#](?: |$)/, // user@host:dir$
    /^(?:\([\w.-]+\) )?\$ (?!\d)/,
  ];
  const CONTINUES = /[\\`|]$|&&$/;

  PM.prompt = function (doc) {
    const cuts = [];
    let found = false, more = false, heredoc = '';
    for (const l of PM.filled(doc)) {
      if (l.joined) {
        more = CONTINUES.test(l.t);
        continue;
      }
      const m = PROMPTS.map((re) => l.t.match(re)).find(Boolean);
      const cont = l.t.match(/^>>?(?: |$)/);
      let body = l.t;
      if (heredoc) {
        if (cont) cuts.push([l, cont[0].length]);
        if (l.t.slice(cont ? cont[0].length : 0).trim() === heredoc) heredoc = '';
        continue;
      }
      if (m) {
        found = true;
        cuts.push([l, m[0].length]);
        body = l.t.slice(m[0].length);
      } else if (found && cont && (more || cont[0].startsWith('>>'))) {
        cuts.push([l, cont[0].length]);
        body = l.t.slice(cont[0].length);
      } else if (!more && !/^#/.test(l.t)) {
        return; // output line: leave everything as it is
      }
      more = CONTINUES.test(body);
      heredoc = (body.match(/(?<!<)<<-?\s*['"]?([A-Za-z_]\w*)/) || [])[1] || '';
    }
    if (!found) return;
    for (const [l, n] of cuts) {
      PM.cut(doc, l, 0, n, 'prompt');
      if (!l.t && !l.sep) PM.drop(doc, l, 'prompt');
    }
  };
})(globalThis.PM || (globalThis.PM = {}));
