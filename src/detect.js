// Author: Minakus
// What kind of text is this? Used to hold rules back.
(function (PM) {
  const COMMAND = /^(?:sudo )?(?:curl|wget|git|npm|npx|pnpm|yarn|pip3?|python3?|py|node|deno|bun|docker|podman|kubectl|helm|ssh|scp|rsync|apt|apt-get|dnf|brew|winget|choco|scoop|cargo|go|ffmpeg|terraform|az|aws|gcloud|gh|make|cmake|claude|codex|iwr|irm|(?:Invoke|Get|Set|New|Remove|Start|Stop|Copy|Move)-\w+) /;
  // Other first words that start a line of their own.
  const SHELL = /^(?:sudo|cd|ls|dir|cp|copy|mv|move|rm|del|mkdir|md|rmdir|rd|touch|cat|type|echo|printf|export|set|setx|unset|alias|source|exec|exit|cls|clear|start|call|where|which|chmod|chown|ln|tar|zip|unzip|gzip|gunzip|find|grep|rg|sed|awk|sort|head|tail|less|man|kill|pkill|ps|top|df|du|mount|systemctl|service|journalctl|ping|nslookup|ipconfig|netsh|net|sc|reg|tasklist|taskkill|robocopy|bash|sh|zsh|pwsh|powershell|vim?|nano|code|test|if|for|while|java|javac|mvn|gradle|dotnet|ruby|gem|bundle|php|composer|perl|psql|mysql|sqlite3|redis-cli|pytest|tox|uv|poetry|conda|nvm|rustup|rustc|gcc|clang|ninja|ansible|vagrant|openssl|gpg|jq|uniq|wc|cut|tr|column|xargs|tee|time|watch|env)(?=\s|$)/;
  const WORD = /^[("'“‘[]*\p{L}[\p{L}'’\-/]*[.,;:!?)"'”’\]]*$/u;

  PM.isCommand = (t) => COMMAND.test(`${t.trim()} `);
  // Weaker sign, only ever used to hold back: the line may be a command of its own.
  PM.startsCommand = function (t) {
    if (PM.isCommand(t)) return true;
    const [first, second = ''] = t.trim().split(/\s+/, 2);
    // "find the file" and "sort of" are English: want an argument that is not a word.
    return SHELL.test(first) && (!second || !/^\p{L}+[,.;:]?$/u.test(second) || !PM.isProse(t));
  };
  PM.isShellWord = (t) => PM.isCommand(t) || SHELL.test(t.trim());

  // A sentence-like line: several words, mostly plain ones.
  PM.isProse = function (t) {
    const words = t.trim().split(/\s+/);
    if (words.length < 6 || !/^[\p{L}("'“]/u.test(words[0])) return false;
    return words.filter((w) => WORD.test(w)).length >= words.length * 0.7;
  };

  // A diff keeps every space: only line endings and colour codes may change.
  PM.isDiff = (text) =>
    /^[ \t]*(diff --git |@@ -\d)/m.test(text) || (/^[ \t]*--- \S/m.test(text) && /^[ \t]*\+\+\+ \S/m.test(text));

  // Text where a line break is part of the meaning.
  PM.keepsBreaks = (text) =>
    /<<-?\s*\\?['"]?[A-Za-z_]\w*/.test(text.replace(/<<</g, '')) || // heredoc
    /@['"][ \t]*$/m.test(text) || // PowerShell here-string
    /^[ \t]*(```|~~~)/m.test(text) || // fenced code
    /:[ \t]*[|>][+-]?\d*[ \t]*$/m.test(text); // YAML block scalar

  PM.looksLikeSource = (text) =>
    /^[ \t]*(def |class |import |from \S+ import |function |const |let |var |#include)|[{};][ \t]*$/m.test(text);
})(globalThis.PM || (globalThis.PM = {}));
