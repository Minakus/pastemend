// Author: Minakus
(function () {
  const $ = (id) => document.getElementById(id);
  const input = $('input'), marks = $('marks'), output = $('output'), copy = $('copy');

  // Rules that do the same kind of repair share a colour.
  const GROUP = {
    indent: 'space', padding: 'space',
    url: 'break', command: 'break', wrap: 'break',
    prompt: 'prompt',
    border: 'frame', numbers: 'frame', marker: 'frame',
    ansi: 'hidden', crlf: 'hidden',
    maybe: 'maybe',
  };

  const EXAMPLES = {
    'Split curl command':
      '  curl -sSL https://api.example.com/v2/demo/releases/latest/asse\n  ts?platform=windows -o release.zip   \n',
    'Unclear break':
      '  docker run --rm -it -v /srv/data:/data example/worker:1.4   \n  --threads 8 --verbose                                       \n',
    'PowerShell session':
      'PS C:\\Users\\demo> cd .\\project\nPS C:\\Users\\demo\\project> Get-ChildItem -Recurse -Filter *.log |\n>> Remove-Item -WhatIf\n',
    'Agent reply':
      '⏺ Run these from the project root:\n\n  git fetch origin\n  git rebase origin/main\n',
    'Boxed output':
      '╭──────────────────────╮\n│ npm ci               │\n│ npm run build        │\n╰──────────────────────╯\n',
    'Python (left alone)':
      'def total(items):\n    return sum(\n        item.price\n        for item in items\n    )\n',
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  // Write `text` into `target`, wrapping each [start, end) span in a <mark>.
  // A fragment, not a spread: 60,000 arguments overflow the stack.
  function paint(target, text, spans, tail = '') {
    const parts = document.createDocumentFragment();
    let at = 0;
    for (const s of spans) {
      const start = Math.max(s.start, at);
      const end = Math.min(s.end, text.length);
      if (end < start || (end === start && !s.empty)) continue;
      const mark = el('mark', `${GROUP[s.rule]} ${s.join ? 'join' : ''}`, text.slice(start, end));
      mark.dataset.rule = s.rule;
      parts.append(text.slice(at, start), mark);
      at = end;
    }
    parts.append(text.slice(at) + tail);
    target.replaceChildren(parts);
  }

  // A break the engine cannot prove. The person decides; joining edits the input.
  function question(s) {
    const item = el('li', 'maybe');
    item.append(el('strong', '', `Lines ${s.line} and ${s.line + 1} may be one line cut in two`));
    for (const [label, sep] of [['Join with a space', ' '], ['Join without a space', '']]) {
      const button = el('button', '', label);
      button.type = 'button';
      button.onclick = () => {
        input.value = input.value.slice(0, s.start) + sep + input.value.slice(s.end);
        update();
        input.focus();
      };
      item.append(button);
    }
    return item;
  }

  function report(result) {
    const lines = new Map();
    for (const c of result.changes) lines.set(c.rule, (lines.get(c.rule) || new Set()).add(c.line));
    $('reasons').replaceChildren(...[...lines].map(([rule, set]) => {
      const list = [...set];
      const item = el('li', GROUP[rule]);
      item.tabIndex = 0;
      item.append(el('strong', '', PM.REASONS[rule]),
        el('span', '', `line ${list.slice(0, 6).join(', ')}${list.length > 6 ? ` and ${list.length - 6} more` : ''}`));
      const focus = (on) => document.querySelectorAll(`mark[data-rule="${rule}"]`)
        .forEach((m) => m.classList.toggle('focus', on));
      item.onmouseenter = item.onfocus = () => focus(true);
      item.onmouseleave = item.onblur = () => focus(false);
      return item;
    }));
    const asked = result.suggestions.length;
    for (const s of result.suggestions) $('reasons').append(question(s));
    $('summary').textContent = !input.value ? ''
      : result.skipped ? 'Left alone: this text is ambiguous, so nothing was changed.'
      : !result.changes.length && asked ? `Nothing was changed. ${asked === 1 ? 'One question' : `${asked} questions`} for you:`
      : !result.changes.length ? 'Left alone: nothing here looks like screen damage.'
      : 'What changed, and why';
  }

  function update() {
    const source = input.value;
    // If anything below fails, no earlier result may stay behind the Copy button.
    paint(output, '', []);
    output.dataset.text = '';
    copy.disabled = true;
    $('reasons').replaceChildren();
    $('summary').textContent = 'This text could not be processed.';
    const result = PM.clean(source);
    // Mark only the line break itself: the margin after it has its own mark.
    const notes = result.suggestions.map((s) => {
      const start = source.indexOf('\n', s.start);
      return { rule: 'maybe', start, end: start + 1, join: true };
    });
    paint(marks, source, [...result.changes, ...notes].sort((a, b) => a.start - b.start), '\n');
    const joins = result.changes.filter((c) => c.join).sort((a, b) => a.at - b.at)
      .map((c) => ({ rule: c.rule, start: c.at, end: c.at + c.insert.length, empty: true, join: true }));
    paint(output, result.text, joins);
    output.dataset.text = result.text;
    copy.disabled = !result.text;
    copy.textContent = 'Copy';
    report(result);
    sync();
  }

  const sync = () => { marks.scrollTop = input.scrollTop; marks.scrollLeft = input.scrollLeft; };
  const load = (text) => { input.value = text; input.scrollTop = input.scrollLeft = 0; update(); };

  for (const [name, text] of Object.entries(EXAMPLES)) {
    const button = el('button', '', name);
    button.type = 'button';
    button.onclick = () => load(text);
    $('examples').append(button);
  }
  input.addEventListener('input', update);
  input.addEventListener('scroll', sync);
  $('clear').onclick = () => { load(''); input.focus(); };
  copy.onclick = () => navigator.clipboard.writeText(output.dataset.text).then(
    () => { copy.textContent = 'Copied'; },
    () => { getSelection().selectAllChildren(output); copy.textContent = 'Press Ctrl+C'; },
  );

  // ?example=1&step=0..6 freezes one moment, used to record the README animation.
  const query = new URLSearchParams(location.search);
  const example = Object.values(EXAMPLES)[query.get('example')];
  if (query.has('step')) document.body.dataset.step = query.get('step');
  load(query.get('step') === '0' ? '' : example || '');
  if (query.get('step') === '6') document.querySelector('#reasons button').click();
})();
