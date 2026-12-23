# Contributing

## Send a case (5 minutes, no programming)

Found a paste that pastemend broke or missed? Add two files to `cases/`:

- `cases/<short-name>.in.txt`: exactly what you copied, spaces and all
- `cases/<short-name>.out.txt`: what you wanted to get

If the right answer is "change nothing", start the name with `keep-` and make both files identical. **Remove anything private first**: tokens, host names, user names, paths.

Then run `npm test`. A failing case is a welcome pull request by itself. You can also just open an issue with the two texts.

## Change a rule

- Rules live in `src/`, one kind of repair per function. Each only removes characters or joins lines, through `PM.cut` and friends, so every change stays traceable.
- A rule needs proof from the text. When in doubt, it does nothing. Joining is the strictest: `test/screen.test.js` must never find a wrong command. "The next word would not have fitted" is not proof.
- If only a person can tell, start the case name with `ask-`: the text stays, and a suggestion must be made.
- Every new repair comes with at least one case it fixes and one similar-looking case it leaves alone.
- No dependencies. Files stay under 150 lines.
- `src/` must run as a classic browser script as well as in Node: no `import`, no Node APIs.
