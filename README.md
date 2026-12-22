# Nightshift Crew

An autonomous overnight developer agent crew built with [Tirion](https://github.com/tirioncode/tirion) and [Omega](https://github.com/future-agi/omega) for the WeMakeDevs Night Shift hackathon.

## Agents (`src/agents/`)
- **scout.ts** — Scans the repository and identifies tasks to handle overnight.
- **nightguard.ts** — Coordinates crash-safe overnight runs and persists progress.
- **surgeon.ts** — Applies targeted code fixes and verifies TypeScript checks.
- **gatekeeper.ts** — Runs quality checks before changes are finalized.
- **handover.ts** — Appends timestamped events to `runs/night-shift.jsonl` and generates `runs/morning-report.html`.

## Setup & Usage
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in your API key.
3. Type-check the project: `npx tsc --noEmit`
4. View the morning report at `runs/morning-report.html` after a run.
