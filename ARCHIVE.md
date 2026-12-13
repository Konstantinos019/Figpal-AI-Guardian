# Archive: local snapshot of FigPal AI (2026-12-13)

This branch preserves the owner's local working copy before it was removed from his Mac. It sits on top of his local `main` and adds this file plus the uncommitted work from that day.

## What this project is
**FigPal Guardian / FigPal AI**: a hybrid Chrome extension and Figma plugin that puts an AI companion inside Figma (see `ARCHITECTURE.md`, dated 2026-02-14).
- **Extension brain, plugin hands:** the AI logic lives in the extension (`content.js`, `desktop-inject.js`, `modules/`); the Figma plugin (`plugin/`) gives context and runs the actions.
- **FigPal Builder:** customizable characters, with one shared AI path.
- Built for the Into Design Systems hackathon. The write-up is in `Case study/case_study.md`.

## What is on this branch
- The tracked edits to the case study (`Case study/`) and the untracked `src/` folder and `Case study/js/ui/` that were never committed.
- No `.env.local`, no `node_modules`, no `.next`, and no demo videos (the videos live in the portfolio repo).

## Other archive branches
Local branches that had no GitHub copy were pushed as `archive/<name>`: `main`, `bot-integration`, `bridge-backup`, `feat/iframe-chat-shell`, `feat/stevering-iframe-merge`, `ids-hackathon`, `refactor/ai-key-rotation-and-chat-hardening`, `ui-improvements`. Local `main` has no upstream and differs from `origin/main`, so nothing was merged or overwritten.

## Restore
`git clone <this repo>`, `git checkout archive/local-snapshot-2026-12-13`, then `npm install` where a `package.json` exists.
