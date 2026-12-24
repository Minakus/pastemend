# pastemend

Clean up text copied from a terminal: stray margins, padding, frames, prompts and line numbers go away. It joins a broken line only when that is certain, which is rare; otherwise it shows you the break and asks.

![A docker command with a margin, padding and a line break is pasted. Margin and padding are highlighted and removed, the unclear line break is shown as a question, and a click on Join with a space completes the command](docs/demo.gif)

```
node bin/pastemend.js --clipboard
```

Copy something broken, run that, paste it clean. No dependencies, nothing to install besides Node 18+. Or open `index.html` in a browser (no server, no network) and paste there to see every change and why it was made.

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
| Left margin | every line shares it, or the selection starts at the first word and the 2-space margin below it is in front of commands pastemend knows |
| Trailing padding | always, except Markdown's two-space line break |
| Frame `│ … │` | every line has it, and it is not a table or a tree |
| Line numbers (`12→`, `12 │`, `cat -n`) | they are consecutive on every line and it is a code listing or starts at 1 like `cat -n`; an ID column stays |
| Prompts `$`, `PS C:\>`, `>>`, `C:\>`, `user@host:~$` | the block is commands only, no output, and at least one is a command pastemend knows |
| URL cut in two | the rest can only be a query: `sc&page=2`, or `ts?platform=windows -o file` inside a command |
| Command cut in two | the next line starts with `&&`, `\|\|` or a pipe into a known command |
| Wrapped prose | three or more lines of uneven length that read as one sentence |
| Colour codes, CRLF, the `⏺` bullet of agent replies | always (the bullet: first line only) |

## Windows

Windows is a main target: `PS C:\>` and `cmd` prompts, CRLF, UTF-16 files written by Windows PowerShell's `>`, and a clipboard path that keeps Unicode intact.

Windows PowerShell 5.1 damages non-ASCII characters in **pipes** to any program. Use `--clipboard`, or set this first:

```powershell
$OutputEncoding = [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
```

Pipes and files must be UTF-8, or UTF-16 LE with a BOM. A `cmd` pipe under an older code page (437, 857, 1254 and so on) and a file saved as "ANSI" are neither as soon as they contain a letter like `é` or `ş`. pastemend cannot know which code page it was, so it passes the text through unchanged and says so. Use `--clipboard`, run `chcp 65001` before the pipe (this switches `cmd` itself; a program may still choose its own encoding), or save the file as UTF-8.

## Broken commands: it asks more than it repairs

A long command followed by a separate one looks the same as one command cut in two. So does a cut inside a word and a cut at a space. Guessing there can turn `git clone URL` and `DEBUG=1 npm start` into one wrong command, so pastemend does not guess. It leaves both lines and says that they may belong together. The page has a button for each way to join them; the command line lists them with `--explain`.

Measured with a model of a screen 60 to 120 columns wide, 25 ordinary commands, with and without a margin (`node test/screen.js`):

| Screen | Repaired | Asked | Not mentioned | Wrong command |
|---|---|---|---|---|
| Wrapped at spaces | 27 of 2,883 (1%) | 87% | 12% | 0 |
| Cut at the last column | 106 of 2,883 (4%) | 85% | 11% | 0 |

Padding the lines with spaces changes nothing in these numbers. The commands were written for the test; they are not a sample of real use. The tests hold the last column at zero, also with headings, longer lines and separate commands around the broken one. If your terminal cuts long commands, expect to press a button, not to find them repaired.

## It would rather do nothing

A cleaner that changes the meaning of your text is worse than none. So:

- A diff only loses colour codes and CR.
- Lines are never joined when the text contains a heredoc, a here-string, a code fence or a YAML block scalar.
- If running the rules a second time would change the result again, the text is returned untouched.
- [`cases/`](cases/) holds 169 input and expected-output pairs; 115 of them say "leave this alone" and 15 say "ask".

## Limits

- The clean text is a guess about what the screen did. Read it before you run it.
- Most wrapped commands are pointed out, not repaired (see the table above).
- Wrapped prose stays as it is when it has fewer than three lines or when its lines are nearly equal in length.
- A margin you meant to keep (a fragment cut out of an indented YAML or Python file) can be removed. Relative indentation is kept, with one exception: below a first line without a margin (a command, or a sentence and a blank line), a 2-space margin in front of known commands is taken for the screen's. A help text that lists whole commands that way loses it.
- Any other text selected from the first word on keeps its margin from the second line down, because a usage text looks the same.
- A `cmd` prompt goes away only before a command pastemend knows, because `C:\dir>name` can also be a program writing to a file.
- Line numbers stay when nothing shows that the text is code, for example Python copied from the middle of a file.
- Line endings come out as LF.
- The page draws every highlight, so a paste with 100,000 changed lines takes a few seconds. The command has no such work to do.
- `--watch` checks the clipboard once a second, and text it cleans loses rich formatting (HTML, fonts).
- The clipboard commands have been run on Windows only. The macOS (`pbcopy`) and Linux (`wl-clipboard`, `xclip`, `xsel`) paths are untested.

## Similar tools

- [Trimmy](https://github.com/steipete/Trimmy) is a well-kept macOS menu-bar app with a CLI that also ships Linux binaries. It flattens multi-line commands, strips prompts and box drawing and repairs wrapped URLs. **On a Mac, try it first.** pastemend differs in treating Windows and PowerShell as a main target, having a page that shows each change with its reason, and asking about a line break it cannot prove.
- [claude-code-command-fix](https://github.com/freyjay/claude-code-command-fix) and [UnwrapCopy](https://github.com/BoazCohenJ/UnwrapCopy) address copies from Claude Code specifically.
- Your terminal may already copy cleanly in some modes. If it does, you do not need this.

## How it works

Plain JavaScript in [`src/`](src/), loaded unchanged by both the command and the page. Each rule only removes characters or joins lines, and records where in the original it did so; that record drives the highlighting and `--explain`.

The most useful contribution is a real paste that came out wrong: see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licence. Author: Minakus.
