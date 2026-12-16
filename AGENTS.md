# Adrik Companion

This repository holds two editions. Keep them separate.

## Table edition (`standalone/`)

Frozen, self-contained PWA for real game nights. Multiple characters on the device. No accounts, no cloud, no campaigns.

- Publish folder: `standalone`
- App slug: `adrik-table`
- Do not add authentication, Supabase, campaigns, or shared combat here.
- Only change this folder if Marc asks for a bugfix to the table app.

## Development (repository root)

Continuing work toward the multi-user campaign platform.

- Publish folder: `.`
- App slug: `adrik-companion`
- This is the workbench. Do not treat it as the game-night app.
- Do not publish root changes into `standalone/` unless Marc asks to refresh the table edition on purpose.
