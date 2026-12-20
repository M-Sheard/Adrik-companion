# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | UI Correction — Move Character Backup to Game Settings |
| Branch | `feature/complete-2014-class-system` |
| Backup format, identifiers, storage | Unchanged |
| `main`, merge, release, deploy | Not done |

## Change

The single-character Backup panel was removed from the Character screen and placed in Game Settings. Export and import still use `exportText`, `importBackup`, and the existing confirmation and validation. The character-list library backup was left where it was.

Game Settings can be opened with no character selected. Export and import stay disabled until a character is open, matching the previous requirement that a character backup replaces the open sheet.

## Checks

- `npm test`: 56 files, 791 tests, passed.
- `npm run lint`: passed, with the existing `WizardSchoolControls.tsx` warning.
- `npm run build`: passed.
- `src/logic/characterBackupUi.test.ts` confirmed the Character screen no longer shows the backup buttons, Game Settings does, export downloads `bram.json`, restore writes the imported hit points, and invalid JSON still reports `That file is not valid JSON.`

## Stopped

No further roadmap task was started.
