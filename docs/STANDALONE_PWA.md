# Standalone Wayfinder Chronicle

The production PWA needs no Gemini credentials or application backend. GitHub Pages serves the built static app under /pf2edm/. Optional development server support for Pathbuilder ID lookup remains; raw exported JSON is the reliable portable method.

## Publish
In repository Settings → Pages → Build and deployment, set Source to GitHub Actions. Run the Build installable web app workflow on main. It type-checks, runs focused regressions, builds for the repository subpath, verifies manifest/icons, and uses Chromium to reload offline before deploying. Expected public URL: https://drag0nblad3.github.io/pf2edm/ (only after deployment succeeds). For root-hosted builds leave WAYFINDER_BASE unset.

## Move a campaign to a new origin
Before switching from a previous host, open the Lodge and use Back up all campaigns & progress. Then open the new host and Restore device backup. The file includes all campaign slots, active slot, resumable expedition snapshots, pending art/rules requests, uploaded image data URLs and legacy local rule overrides. Restoring replaces all Wayfinder campaign slots after confirmation; legacy single-campaign backups import as a copy when IDs collide. External image URLs require network access; active combat state that the existing session engine does not persist is not captured. Back up between encounters. Browser storage quotas still apply.

## External review
Request unsupported spells/feats from the roster. Download rule requests or export party/session handoff and ask an external agent to verify against PF2e sources. Paste the returned wayfinder-rule-results-v1 packet into External rules review, verify citations and confirm. Exact request and character IDs are required; malformed patches are rejected before application. Supported spell damage/healing can be automated; complex feats stay manual with source notes. No live Gemini calls.

## Pathbuilder synchronization
The original build is retained for future levels. Updates and blueprint scaling preserve XP, missing HP, temp HP, Hero/Focus Points, conditions, immunity, daily resources, expended slots, campaign inventory and pending requests. Planned equipment is not automatically awarded. Matching weapon stats update; unmatched owned equipment stays. Review AC and gear differences with the GM, particularly when a new plan changes armor or weapon loadout. Direct Pathbuilder ID lookup may fail due to CORS; use the raw JSON link and file/paste fallback.

## External token art
The existing request/export process supports PCs and companions. Add the PNG at the exact requested path and redeploy; the app resolves it automatically. Existing portraits remain while waiting.
