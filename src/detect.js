// Author: Minakus
// What kind of text is this? Used to hold rules back.
(function (PM) {
  const COMMAND = /^(?:sudo )?(?:curl|wget|git|npm|npx|pnpm|yarn|pip3?|python3?|py|node|deno|bun|docker|podman|kubectl|helm|ssh|scp|rsync|apt|apt-get|dnf|brew|winget|choco|scoop|cargo|go|ffmpeg|terraform|az|aws|gcloud|gh|make|cmake|claude|codex|iwr|irm|(?:Invoke|Get|Set|New|Remove|Start|Stop|Copy|Move)-\w+) /;
  const WORD = /^[("'“‘[]*\p{L}[\p{L}'’\-/]*[.,;:!?)"'”’\]]*$/u;

  PM.isCommand = (t) =>
    COMMAND.test(t.trim().replace(/^(?:PS[^>]*> |\$ )/, '') + ' ');

  // A sentence-like line: several words, mostly plain ones.
  PM.isProse = function (t) {
    const words = t.trim().split(/\s+/);
    if (words.length < 6 || !/^[\p{L}("'“]/u.test(words[0])) return false;
    return words.filter((w) => WORD.test(w)).length >= words.length * 0.7;
  };

  // A diff keeps every space: only line endings and colour codes may change.
  PM.isDiff = (text) =>
    /^\s*(diff --git |@@ -\d)/m.test(text) || (/^\s*--- \S/m.test(text) && /^\s*\+\+\+ \S/m.test(text));

  // Text where a line break is part of the meaning.
  PM.keepsBreaks = (text) =>
    /<<-?\s*\\?['"]?[A-Za-z_]\w*/.test(text.replace(/<<</g, '')) || // heredoc
    /@['"]\s*$/m.test(text) || // PowerShell here-string
    /^\s*(```|~~~)/m.test(text) || // fenced code
    /:\s*[|>][+-]?\d*\s*$/m.test(text); // YAML block scalar

  PM.looksLikeSource = (text) =>
    /^\s*(def |class |import |from \S+ import |function |const |let |var |#include)|[{};]\s*$/m.test(text);
})(globalThis.PM || (globalThis.PM = {}));
