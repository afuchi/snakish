# Snakish

A responsive browser prototype for a digital adaptation of the Estonian board game **Mees, kes teadis ussisõnu**.


## GitHub Pages

The site is deployed from the `main` branch by `.github/workflows/pages.yml`:

https://afuchi.github.io/snakish/

Repository Pages must use **GitHub Actions** as its build and deployment source (Settings → Pages → Build and deployment → Source).


## Implemented turn flow

The engine follows the publisher's printed base-game sequence where card data are available:

- Rändamine moves one landscape along connected roads; Meeme allows a free move to another board card.
- Landscape challenges use one initial five-die roll and up to two rerolls.
- A successful landscape is moved to the player's scoring-card pile; a face-down New Cards card is placed beneath the face-up looted-landscape marker.
- A failed landscape returns the player home; an evil-mark landscape also costs one owl egg. Rabamine still follows a failed challenge.
- Rabamine reveals the next New Cards card. Owl eggs enter the player's inventory and add a life; helpers enter the player's inventory and can replace one selected die with their transcribed symbol; verified landscapes can be placed in connected empty coordinates, and verified enemies enter a fight-or-escape encounter.
- The game ends when the New Cards deck is exhausted. Final standings include eliminated players.

Unscanned enemy and landscape cards deliberately pause the session until their exact printed requirements and roads are transcribed. Placeholder point values are not awarded as real points. The engine does not invent missing card effects.

The printed rule sheet is available from the publisher at https://revaler.ee/toode/ussisonad/ (EE rules PDF).

## Run locally

```bash
npm install
npm run dev
```

Production build and tests:

```bash
npm run build
npm test
```

## Current foundation

- React + TypeScript + Vite.
- A rules engine separated from the React interface.
- A typed game-state model, player state, landscape records and rune-die symbols.
- Five-die rolls and up to two selected-die rerolls.
- Official rune names: Ussisõna, Vibu, Nui, Kilp, Varesejalg and Muhu Mänd.
- Verified setup rules: starting owl-egg allocation for 2–5 players and starting-player selection by Ussisõna count.
- Pure rule helpers for one-use helper substitutions, enemy fight/escape checks and road-distance helper priority.
- Base-game component manifest (80 cards) and a setup-deal routine following the printed order: owl eggs, Kodu, first four landscapes, then shuffle the remaining deck.
- Physical card ledger with explicit New Cards, Used Cards, board, player-inventory and removed zones; immutable draw, claim, use and discard operations; and a zone-integrity invariant.
- Opening-session builder that combines the printed setup deal, all 80 identity-only placeholder cards, the four opening landscape slots, Kodu and each player's dealt eggs. Physical card IDs are attached to their corresponding board slots.
- Downloadable 80-card JSON transcription template and strict import/export utilities that preserve physical card IDs and reject incomplete or mismatched verified data.
- Shared coordinate-based board graph for movement, helper distance and UI destination highlights; validated 2–5 player game-state factory.
- Requirement matching, including the two-Muhu-Mänd substitution rule.
- A generic placeholder board with road-aware movement, including returning to Kodu; unscanned challenge actions are blocked rather than resolved against invented card data.
- Basic landscape challenge resolution, point awards, Kurja Märk egg loss and turn rotation.
- Responsive desktop/mobile layout.

## Deliberately incomplete

This is an early engine/UI scaffold, **not yet a faithful playable implementation**. The four opening slots use generic, clearly marked placeholder cards with temporary road connectivity only. Challenge actions stay disabled until a verified physical landscape card is imported. No placeholder name, task, point value, evil mark or Meeme identity is treated as official data.

The following work remains before the prototype can be called rules-accurate:

1. Transcribe the physical game's complete card set and all six die faces from scans.
2. Confirm setup, starting-player procedure and starting egg counts against the full rule sheet.
3. Implement the actual landscape-card movement and board-expansion procedure.
4. Transcribe and implement the remaining card effects and all special landscapes, including Meeme and egg-substitute landscapes.
5. Confirm enemy consequences, helper-card substitution, player-to-player help, distance priority and reward ownership against the printed rules.
6. Confirm exact end-of-game scoring and any special scoring rules.
7. Compare every implemented rule against physical play and expand automated tests.
8. Add CPU opponents, then online multiplayer with authoritative server state and reconnection.

Card transcription uses a typed catalogue with separate schemas for landscapes, enemies, helpers, owl eggs and Kodu. The card library includes a download link for `public/card-catalog-template.json`, containing all 80 physical card IDs. Fill that JSON template from the scans while preserving every ID and type, then pass it through `parseCardCatalogImport` in `src/data/cardCatalogIO.ts`. The importer rejects missing/duplicate/unknown IDs, type substitutions and incomplete verified cards. A card is not playable merely because a placeholder exists: verified cards must pass the catalogue validator, and missing printed details are reported rather than guessed.


The Card Library accepts a completed JSON template, validates physical card IDs and required fields, and saves a valid catalogue in this browser for the next new game. Verified Kodu and opening-landscape data populate the opening board. Verified landscapes drawn during Rabamine can be placed in connected empty coordinates. Verified enemy cards use their transcribed fight and escape requirements; verified helpers can replace one selected die with their printed symbol. The current running game is not changed by an import. Remaining special effects still require transcription and implementation.

The card ledger preserves transcribed card fields alongside each physical card identity. Verified opening landscapes are rotated to connect to Kodu. Verified landscapes drawn during Rabamine can be placed using reciprocal road connections. Enemy encounters and one-use helper substitution are connected to the main turn reducer, with unverified cards deliberately held for transcription.

The official rule sheet is the source for verified mechanics. The current visible board remains a generic placeholder until the physical card set is scanned and transcribed. Imported verified landscape data drives the opening board and is saved locally for subsequent games.

## Source and artwork

The physical game and the official rule sheet are the authority for game data. Scanned artwork and card text can be added under `src/assets/` and `src/data/` after they are supplied and transcribed. Placeholder graphics must remain clearly marked until replaced.

Confirm the necessary rights before distributing original game artwork or a public/commercial adaptation.

## Project structure

- `src/engine/` — rules and state transitions.
- `src/ui/` — responsive game interface.
- `src/data/` — verified card catalogue will live here.
- `src/assets/` — scanned and prepared artwork will live here.
- `tests/` — rules-engine tests.


## Gameplay systems added in the current foundation batch

- `boardPlacement.ts`: validates new transcribed landscapes against occupied coordinates and reciprocal road connectivity, and generates valid placement rotations for Rabamine.
- `encounter.ts`: explicit encounter phases for approach choice, five-die roll, bounded rerolls and resolution against separately transcribed fight/escape requirements. Verified enemy cards now run through the main reducer, including fight/escape switching, points, egg loss and Used Cards.
- `inventory.ts`: player inventory views, one-use verified helper substitution, and a helper reward transfer foundation for decisive outside assistance.
- `scoring.ts`: score table and egg-loss/elimination helpers. It deliberately does not invent an official points threshold or victory condition.
- `multiplayer.ts`: versioned room snapshots, revision-checked commands, active-player authorization, host-only room administration, connection status and a transport-neutral reconnecting client adapter. A deployable online service and real-time transport still need a server/provider.

These systems are foundations, not a claim that the original board game's complete rules have been encoded. Landscape/card effects and end-game rules remain gated on exact physical-card and rulebook transcription.
