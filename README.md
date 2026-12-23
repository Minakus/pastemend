# pastemend

Fix text copied from a terminal: no stray indents, no padding, no URLs or commands cut in two.

![A curl command split by the screen width is pasted, the damage is highlighted, and the repaired command appears with a reason for every change](docs/demo.gif)

```
node bin/pastemend.js --clipboard
```

Copy something broken, run that, paste it repaired. No dependencies, nothing to install besides Node 18+. Or open `index.html` in a browser (no server, no network) and paste there to see every change and why it was made.

## Why

Text selected in a terminal is a picture of the screen, not the text that was printed. Terminal agents, pagers, SSH sessions and boxed output add margins, pad lines with spaces, and break long URLs and commands where the window ends.

## Use

```sh
some-command | node bin/pastemend.js      # clean a pipe
node bin/pastemend.js notes.txt           # clean a file
node bin/pastemend.js -c -e               # clean the clipboard and explain
node bin/pastemend.js --watch             # clean every new copy (off unless you ask)
npm install -g .                          # then just: pastemend -c
```

Before:

```
  curl -sSL https://api.example.com/v2/demo/releases/latest/asse
  ts?platform=windows -o release.zip
```

After:

```
curl -sSL https://api.example.com/v2/demo/releases/latest/assets?platform=windows -o release.zip
```

## What it repairs

| Damage | Repaired only when |
|---|---|
| Left margin | every line shares it, or a command selection starts at the first word |
| Trailing padding | always, except Markdown's two-space line break |
| Frame `│ … │` | every line has it, and it is not a table or a tree |
| Line numbers (`12→`, `12 │`, `cat -n`) | they are consecutive on every line |
| Prompts `$`, `PS C:\>`, `>>`, `C:\>`, `user@host:~$` | the block is commands only, no output |
| URL cut in two | the first half fills the widest line and the rest looks like URL |
| Wrapped command | the next line starts with a flag, `&&` or `\|`, closes an open quote, or the screen padding shows it could not fit |
| Wrapped prose | a run of full lines that read as one sentence |
| Colour codes, CRLF, the `⏺` bullet of agent replies | always (the bullet: first line only) |

## Windows

Windows is a main target: `PS C:\>` and `cmd` prompts, CRLF, UTF-16 files written by Windows PowerShell's `>`, and a clipboard path that keeps Unicode intact.

Windows PowerShell 5.1 damages non-ASCII characters in **pipes** to any program. Use `--clipboard`, or set this first:

```powershell
$OutputEncoding = [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
```

## It would rather do nothing

A cleaner that changes the meaning of your text is worse than none. So:

- A diff only loses colour codes and CR.
- Lines are never joined when the text contains a heredoc, a here-string, a code fence or a YAML block scalar.
- If running the rules a second time would change the result again, the text is returned untouched.
- [`cases/`](cases/) holds 101 input and expected-output pairs; 60 of them say "leave this alone".

## Limits

- The clean text is a guess about what the screen did. Read it before you run it.
- A wrapped command whose next line is a plain argument (no flag, no quote) stays on two lines.
- Two lines of wrapped prose stay as they are unless the screen padded them.
- A margin you meant to keep (a fragment cut out of an indented YAML or Python file) can be removed. Relative indentation is kept.
- A long command with a quoted argument that spans exactly two lines is treated as wrapped, even if you typed the line break.
- Line endings come out as LF.
- `--watch` checks the clipboard once a second, and text it cleans loses rich formatting (HTML, fonts).
- The clipboard commands have been run on Windows only. The macOS (`pbcopy`) and Linux (`wl-clipboard`, `xclip`, `xsel`) paths are untested.

## Similar tools

- [Trimmy](https://github.com/steipete/Trimmy) is a well-kept macOS menu-bar app with a CLI that also ships Linux binaries. It flattens multi-line commands, strips prompts and box drawing and repairs wrapped URLs. **On a Mac, try it first.** pastemend differs in treating Windows and PowerShell as a main target, having a page that shows each change with its reason, and joining lines only with evidence.
- [claude-code-command-fix](https://github.com/freyjay/claude-code-command-fix) and [UnwrapCopy](https://github.com/BoazCohenJ/UnwrapCopy) address copies from Claude Code specifically.
- Your terminal may already copy cleanly in some modes. If it does, you do not need this.

## How it works

Plain JavaScript in [`src/`](src/), loaded unchanged by both the command and the page. Each rule only removes characters or joins lines, and records where in the original it did so; that record drives the highlighting and `--explain`.

The most useful contribution is a real paste that came out wrong: see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licence. Author: Minakus.
