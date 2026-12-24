// Author: Minakus
// Shell prompts. Stripped only when the block is commands and nothing else:
// with output mixed in, the prompt is what tells them apart.
(function (PM) {
  const PROMPTS = [
    /^PS(?: (?:[A-Za-z]:|[/~\\]|\w+:)[^>]*)?>(?: |$)/, // PowerShell
    /^(?:\([\w.-]+\) )?[\w.-]+@[\w.-]+:[~/][^\s$#:]*[$#](?: |$)/, // user@host:~/dir$, not a git remote
    /^(?:\([\w.-]+\) )?\$ (?!\d)(?!.*\s\$(?:\s|$))/, // not "$ 5", not "$ x = y $"
  ];
  // C:\dir>command looks exactly like program>file. Only a known command word
  // after ">" tells them apart, and a program or a file name rules it out.
  const CMD = /^[A-Za-z]:\\(?:[^<>"|*?]*[^<>"|*?\-= ])?>/;
  const PROGRAM = /\.(exe|com|bat|cmd|ps1|vbs|js|py|msi|jar)(\s|$)/i;

  PM.promptLength = function (t) {
    for (const re of PROMPTS) {
      const m = t.match(re);
      if (m) return m[0].length;
    }
    const m = t.match(CMD);
    if (!m || PROGRAM.test(m[0].slice(0, -1))) return 0;
    const rest = t.slice(m[0].length);
    // "C:\\tools\\dump db>test": a path with a space and one word stays open.
    if (/ /.test(m[0]) && !/ /.test(rest)) return 0;
    return !rest || (PM.isShellWord(rest) && !/^(test|time|code)$/.test(rest)) ? m[0].length : 0;
  };
  const CONTINUES = /[\\`|]$|&&$/;

  PM.prompt = function (doc) {
    const cuts = [];
    let found = false, known = false, more = false, heredoc = '', body = '', quoted = [];
    for (const l of PM.filled(doc)) {
      if (l.joined) {
        more = CONTINUES.test(l.t);
        continue;
      }
      const n = PM.promptLength(l.t);
      const cont = l.t.match(/^>>?(?: |$)/);
      body = l.t;
      if (heredoc) {
        // "> " is the shell's only if every line has it, up to the closing word.
        quoted.push([l, cont ? cont[0].length : 0]);
        if (l.t.slice(cont ? cont[0].length : 0).trim() !== heredoc) continue;
        // One by one: a spread of a very long heredoc overflows the stack.
        if (quoted.every(([, n]) => n)) for (const q of quoted) cuts.push(q);
        heredoc = '';
        quoted = [];
        continue;
      }
      if (n) {
        found = true;
        cuts.push([l, n]);
        body = l.t.slice(n);
        known = known || l.t.startsWith('PS') || PM.startsCommand(body);
      } else if (found && cont && (more || cont[0].startsWith('>>'))) {
        cuts.push([l, cont[0].length]);
        body = l.t.slice(cont[0].length);
      } else if (!more && !/^#/.test(l.t)) {
        return; // output line: leave everything as it is
      }
      more = CONTINUES.test(body);
      heredoc = (body.match(/(?<!<)<<-?\s*['"]?([A-Za-z_]\w*)/) || [])[1] || '';
    }
    // "$ " and "name@host:/dir# " also start ordinary text: want one real command.
    if (!found || !known) return;
    for (const [l, n] of cuts) {
      PM.cut(doc, l, 0, n, 'prompt');
      if (!l.t && !l.sep) PM.drop(doc, l, 'prompt');
    }
  };
})(globalThis.PM || (globalThis.PM = {}));
