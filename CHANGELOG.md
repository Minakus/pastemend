# Changelog

## 0.1.0 (unreleased)

First version: rule engine, command line (pipe, file, `--clipboard`, `--watch`, `--explain`), single page with highlighted changes, and a screen model that checks no wrapped command is ever joined wrongly.

Lines are joined only when nothing else is possible. Other likely breaks are reported as questions, and the page can join them on request.

Fixed before the first release:

- The page kept showing, and copying, the previous result when a paste had more than about 30,000 changes. It now handles them, and if cleaning ever fails it clears the result and says so.
- A prompted heredoc of more than about 100,000 lines stopped the command with an error.
- The page said "One question for you" above any number of questions. It now counts them.
- Usage texts, option lists and file listings lost their indentation when they were padded, or stood below a command or a sentence. Below a first line without a margin, only commands are moved to the left now.
- Text in an older Windows code page was called "not text". It is still passed through unchanged, but the message and the README now say why and what to do.
