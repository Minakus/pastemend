// Author: Minakus
// Clipboard text through tools the OS already has. Nothing is written to disk.
const { execFileSync } = require('node:child_process');

const LIMIT = 64 * 1024 * 1024;
const PS = (script) => ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script]];

// Windows: text travels as base64, so no console code page can damage Unicode.
const WINDOWS = {
  get: PS('$t = Get-Clipboard -Raw; if ($t) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t)) }'),
  set: PS('$b = [Console]::In.ReadToEnd().Trim(); Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)))'),
  encode: (text) => Buffer.from(text, 'utf8').toString('base64'),
  decode: (out) => Buffer.from(out.trim(), 'base64').toString('utf8'),
};

const plain = (get, set) => ({ get, set, encode: (t) => t, decode: (t) => t });

function tools() {
  if (process.platform === 'win32') return [WINDOWS];
  if (process.platform === 'darwin') return [plain(['pbpaste', []], ['pbcopy', []])];
  const list = [
    plain(['xclip', ['-selection', 'clipboard', '-o']], ['xclip', ['-selection', 'clipboard', '-i']]),
    plain(['xsel', ['-b', '-o']], ['xsel', ['-b', '-i']]),
  ];
  if (process.env.WAYLAND_DISPLAY) list.unshift(plain(['wl-paste', ['-n']], ['wl-copy', []]));
  return list;
}

function run(kind, text) {
  for (const tool of tools()) {
    const [command, args] = tool[kind];
    try {
      const out = execFileSync(command, args, {
        encoding: 'utf8',
        maxBuffer: LIMIT,
        env: { ...process.env, LANG: 'en_US.UTF-8' }, // pbcopy and pbpaste need it
        input: kind === 'set' ? tool.encode(text) : undefined,
        // xclip stays alive after copying: do not wait on its output pipes.
        stdio: kind === 'set' ? ['pipe', 'ignore', 'ignore'] : ['ignore', 'pipe', 'pipe'],
      });
      return kind === 'get' ? tool.decode(out) : '';
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      // Report the tool and its status only: the message could quote clipboard text.
      throw new Error(`${command} failed (${error.code || `exit ${error.status}`}): is there text on the clipboard?`);
    }
  }
  throw new Error('no clipboard tool found: install wl-clipboard, xclip or xsel');
}

module.exports = { read: () => run('get'), write: (text) => run('set', text) };
