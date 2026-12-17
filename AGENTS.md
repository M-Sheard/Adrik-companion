# Adrik Companion

This repository is the **platform workbench**: https://github.com/M-Sheard/Adrik-companion

The frozen table app is a separate repository: https://github.com/M-Sheard/Adrik-table

## Table edition (Adrik-table)

Frozen PWA for real game nights. Multiple characters on the device. No accounts, no cloud, no campaigns.

- App slug: `adrik-table`
- Do not add authentication, Supabase, campaigns, or shared combat there
- Only change it if Marc asks for a bugfix to the table app

## This repository (Adrik-companion)

Continuing work toward the multi-user campaign platform.

- Publish folder: `.`
- App slug: `adrik-companion`
- Do not treat this as the game-night app
- Do not merge table-edition freezes back in unless Marc asks
- Read [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md) and [PROJECT_STATUS.md](PROJECT_STATUS.md) before changing code
- After an agreed, tested task: commit, then `git push origin main` and `git push github main` so ChatGPT can inspect GitHub
- Do not commit or push unfinished, untested, or destructive work
- Do not add features or architecture without Marc’s agreement
- `git config core.hooksPath .githooks` — the pre-push hook refuses Adrik-table URLs
