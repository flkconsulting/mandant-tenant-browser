# browser - Working instructions

## Purpose
Mandant-Tenant-Browser (MTB): Chromium-based browser for access to several customer tenants. Each customer gets a strictly isolated area with several tabs; the tabs of one customer are isolated from each other as well, so one tenant can be used with several user accounts at the same time.

## Planning
- Roadmap, decisions (D-x), questions (Q-x), findings (F-x) and TODO live in the planning folder: `planning/`. Read its README before any work.
- Planning changes are committed with the normal work and follow the push policy. Agents never write a D-entry themselves.
- Every reply to the user starts with the new Q-entries of the step (one line each, with number).

## Hard limits
- **Secrets:** none in the repository; never log them or print them in error messages. This includes cookies, session tokens and stored credentials of tenant sessions.
- **Isolation:** customer areas and tabs must never share cookies, storage, cache or credentials; a change that weakens isolation needs an explicit decision (D-entry).
- **Real customer data:** never check it in; tests and demos run only on synthetic data and test tenants.
- **Destructive operations:** deleting data, volumes or branches only on explicit instruction; no force-push.
- **Production:** never change production systems or data without explicit approval.

## Commands
Stack: Electron 45, TypeScript, esbuild, Vitest, Playwright (`_electron`).

- `npm ci` - install (install scripts of electron and esbuild are approved in `allowScripts`)
- `npm run build` - bundle to `dist/` (`main.js`, `preload.js`, `renderer/`)
- `npm test` - Vitest unit tests (`tests/unit`)
- `npm run e2e` - Playwright E2E (`tests/e2e`); needs `npm run build` first
- `npm start` - build and start the app

Steps that cannot run on the server (for example building a VS Code extension) are listed in a table; `Where` is `server` (default) or `local`. Strands never run `local` steps, they announce them. A local step must be repeatable, because open ones run again after a session change.

| Name | Where | Command | Result |
| --- | --- | --- | --- |
| Anmelde-Probe | local | siehe Plan Task 0 | Result in `planning/FINDINGS.md` (F-1) |
| Mac-Paket signieren | local | `KB_MAC_IDENTITY=<name> npm run paket:mac` (see `docs/installation.md`) | signed Mac package in `out/` |
| Windows-Paket | local | `npm run paket:win` | Windows NSIS installer in `out/` |
| Fuses-Test | local | `npm run paket:mac -- --dir`, then `KB_PAKET_TEST=1 npx vitest run fuses` | Fuses verified in the package |
| Herstellertests | local | see `docs/herstellertests.md` | Protocol in `docs/security/herstellertests/<date>-<version>.md` (Q-27) |

## Conventions
- Follow the existing naming and structure of the repo; reuse existing patterns before adding new ones.
- Configuration only through the existing mechanism; new settings get safe defaults and are documented.
- Before writing a plan or starting an implementation, run the `pre-check` skill (five questions, each answered with evidence or marked open).
- Error index: `planning/ERRORS.jsonl`; on a new error search it first, after the fix append one line (skill `error-index`). Never put secrets, tokens or names in it.
- Pre-push hook: `git config core.hooksPath scripts/git-hooks` in every clone (checks for secrets with gitleaks).

## Documents
| Topic | Location |
| --- | --- |
| Roadmap | planning folder, roadmap file |
| Developer docs | `docs/` |
| Manufacturer tests (guide, protocols) | `docs/herstellertests.md`, `docs/security/herstellertests/` |
