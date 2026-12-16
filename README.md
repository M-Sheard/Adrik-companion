# Adrik Companion

A personal Dungeons & Dragons 5e (2014) companion for **Adrik Frostbeard**, a level 5 Hill Dwarf Light Domain Cleric.

## Two editions

- **Table edition** (`standalone/`): frozen app for real sessions. Multiple characters, local saves only. Published as **adrik-table**. Install that one on your phone for games.
- **Development** (this folder): continuing work toward campaigns and accounts. Published as **adrik-companion**. Changes here do not update the table edition.

It is built for a phone. Use it at the table to track hit points, spell slots, prepared spells, Light Domain features, equipment, and rests. You can keep more than one character on the same device. Changes save automatically. There is no account and no internet required after the first install.

## What you can do

- Tap the character name at the top to **switch, create, duplicate, archive, or export** characters. Adrik Frostbeard is migrated from the original save and is never overwritten by another sheet.
- Open **Combat** first: hit points, AC, Lightbringer, ability checks, spell slots, class resources, and prepared-spell shortcuts.
- Browse the full 2014 SRD Cleric spell list on **Spells**. Prepare up to nine spells. Cantrips 3/4 until you pick the fourth. Light Domain spells stay always prepared.
- Spend and restore **spell slots** with one tap. Open a spell to read it and cast; concentration warns before replacing another spell.
- Track **Warding Flare** and **Channel Divinity**, including Radiance of the Dawn.
- Spend **Hit Dice** (5d8) on a short rest with the 2014 Constitution bonus.
- Take a **short rest** or **long rest** after a confirmation of what will return.
- Keep an **Adventure Journal**, coin, item charges, attunement, and custom resource trackers.
- Confirm a **level-up** checklist before anything changes.
- Edit any field. Unknown details (background, alignment, skill proficiencies, most spell descriptions, XP) start blank or marked unconfirmed.
- Export and import a JSON backup.

Adrik’s confirmed Armour Class is **18**. Medium armour applies his Dexterity modifier of **−1**, so the listed gear currently adds up to **16**. The app keeps 18 until you decide what the missing bonus is.

## Run it on a computer

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev
```

Then open the address shown in the terminal (this project uses `http://127.0.0.1:4321`).

```bash
npm test      # calculation and rest tests
npm run build # production files in dist/
```

## Put it on your Android phone

1. Publish or host the built site over **https** (required for Install App).
2. Open the site in **Chrome**.
3. Menu (three dots) → **Install app** or **Add to Home screen**.
4. Open Adrik from the home screen like any other app.

After it has loaded once, it should still open with no signal. Your character data lives on that phone.

## Backup and restore

On the **Character** tab, at the bottom:

- **Export backup** downloads `adrik-frostbeard.json`. Keep a copy in Drive or email.
- **Import backup** replaces the data on this device after you confirm. Broken files are rejected and the current sheet is left alone.

Reinstalling the app, clearing site data, or switching phones will lose the local sheet unless you import a backup.

## Host it yourself (free)

1. Run `npm run build`.
2. Upload the `dist` folder to [Netlify](https://www.netlify.com/) (drag-and-drop) or another static host.
3. Open the https address on your phone and install as above.

GitHub Pages also works if the site is served from the repository root. If it is served from a subfolder, the project’s `base` in `vite.config.ts` must match that folder.

## Rules

Calculations follow **2014** D&D 5e. Spell text that was not supplied is left for you to fill in. Nothing is fetched from the internet.

## Architecture

Phase 2 is local multiple characters. Adrik’s original save key `adrik-companion-v1` is still written whenever Adrik is on the device, alongside the new library key. There is no account system and no cloud backend yet. The Phase 1 plan remains in [docs/PHASE-1-ARCHITECTURE.md](docs/PHASE-1-ARCHITECTURE.md).

## Incomplete on purpose

- Skill proficiencies, background, alignment, age, height, and appearance are unconfirmed.
- Prepared spells for level 5 are not confirmed; historical level 3 spells are listed as reference only.
- Official spell descriptions, ranges, and durations are not filled in unless they appeared in the brief.
- The AC 18 vs equipment 16 question is left for you, not guessed.
- XP total and milestone notes start empty.
