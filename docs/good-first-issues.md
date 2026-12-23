# Good first issues

Each should take about an hour.

1. **`--width N`** (and a field in the page): when the user says how wide the terminal was, breaks far from that column were not made by the screen, so stop asking about them. A known width is still no proof that two lines belong together.
2. **Check the macOS clipboard** (`bin/clipboard.js`): run `pastemend -c` with accented text and emoji, report or fix.
3. **Check the Linux clipboard** on Wayland and on X11, the same way.
4. **fish and zsh prompts** (`❯`, `%`): add them to `src/prompt.js` with "leave alone" cases, for example a line that starts with `%` in a LaTeX file.
5. **`less` and `man` leftovers**: handle backspace overstrike (`b\bbo\bol\bld\bd`), with cases.
6. **Wide characters**: screen width counts UTF-16 units; CJK and emoji take two columns. Add a small width function in `src/lines.js`.
7. **A dark theme** for the page via `prefers-color-scheme`, keeping the highlight colours readable.
8. **Collect real pastes** from your own terminal (with private data removed) and add them to `cases/`.
