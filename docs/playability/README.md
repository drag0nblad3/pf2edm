# Automated playability dashboard

[Initial visual dashboard](index.html) (open/download the HTML in a browser) · [Dated JSON baseline](snapshots/2026-12-10-baseline.json) · [Daily workflow](../../.github/workflows/playability-dashboard.yml).

After the first successful daily run, the latest dashboard and immutable daily JSON files are in the [playability-snapshots branch](https://github.com/drag0nblad3/pf2edm/tree/playability-snapshots/docs/playability). The workflow also publishes a downloadable HTML artifact. The branch is a report archive, not a development branch; never merge it back into main.

## Measurement contract

- Campaign measured status: existing six-session census occurrences, by content kind, session, character level/class, spell rank/tradition and creature level (whole enemies and abilities separately). Green means the census credits automation. Partial and manual are existing census dispositions; manual includes uncredited working routes and does not necessarily mean unsupported.
- Player catalog evidence: existing player report (feats through level 5, spells through rank 3, familiar abilities and separate archived roots), split by category, class, ancestry, level, spell rank and tradition. Engine and legacy require whole-entry evidence. Partial, manual, unimplemented and unverified remain distinct. Overlapping groups are not additive. This is not full-catalog execution coverage.
- DNI: exact reviewed source exclusions are separate from unsupported content; campaign occurrences marked DNI are removed from the eligible rate denominator, not silently removed from the report. The current player catalog pickers already exclude DNI, so the catalog's excluded rows are not a complete DNI inventory. Unknown identity or unavailable historical exclusions must not be inferred. Retained DNI campaign occurrences are excluded from gameplay; neither replacement nor automation is required.
- Planning estimates: a separate explicitly dated engineering judgment, not measured data, statistical bounds or a DNI-adjusted rate. Includes higher levels and spell ranks, all 29 classes, bestiary level bands and other systems where measured coverage is not yet available. Do not extrapolate or automatically increment these estimates. Update only with a new dated human-reviewed estimate JSON (same shape as baseline, or add estimates to a new snapshot). Old estimates remain visibly dated.
- A snapshot stores source revision(s), scopes and counts. Comparing rates across different inventories, DNI dispositions or classification rules is not a like-for-like implementation delta. No automatic claim of a content unlock from a count alone.

## Refresh

Daily at 10:35 UTC (05:35 EST / 06:35 EDT), or run the **Playability dashboard snapshots** workflow manually on main. The workflow uses the existing census and player report, verifies their evidence/archive revision agreement, and appends the dated, revision-keyed snapshot to a dedicated history branch without touching main or triggering a new deployment. Failed audits do not publish a snapshot. A repeated same-date/revision capture is idempotent if its content agrees; an inconsistent capture fails rather than overwriting history.

Local, from the repository root with dependencies installed:

```sh
node --test tests/playability-dashboard.test.mjs
bun run census
bun scripts/player-automation-report.ts /tmp/pf2edm-player
node scripts/playability-dashboard.mjs snapshot docs/playability "$(TZ=America/New_York date +%F)" campaign-census.json /tmp/pf2edm-player/player-automation-report.json src/data/compendium/content-dni.json "$(git show -s --format=%cI HEAD)"
node scripts/playability-dashboard.mjs render docs/playability
```

Open `docs/playability/index.html`. Use a clean checkout for a revision-linked capture; do not commit ad-hoc local snapshots to main.

## Initial snapshot — 2026-12-10

Historical campaign evidence is the PR #596 CI comment for head `435a89fa`: 294 automated, 51 partial, 1,086 manual of 1,431 occurrences. The comment lacks per-level/class/tradition breakdowns and DNI totals; these are intentionally absent/unknown in the baseline. The first generated daily snapshot fills measured dimensions using the actual census rows. The planning estimates are the original requested dashboard's ranges, not a fresh audit.

The dashboard is observational, not an extra gameplay completion gate. The only new PR check is a lightweight aggregation/render smoke test; scheduled captures reuse the existing evidence generators, not a second rules implementation.

- Campaign implementation discovery is an independent crosswalk over eligible non-automated occurrences, broken down by stage, kind and session with early-session priority sources. It does not revise existing automation counts. Candidate matches and absent/conflicting IDs are diagnostic subsets. Historical snapshots without this section remain unmeasured.
