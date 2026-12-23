# Ancestry, equipment and spell implementation workstream

## Wave 01 — existing check bindings (2026-12-03)

Base main: ee90872f379ef1a688e9eb1bfc649d71b14496f1 (#80 shared skill check stack). Archive revision: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Scope excludes class feats/features, monsters and engine primitives. Existing acquired feat ownership, selector dispatch, trait context and stacking reused. Archived sibling rules retained verbatim.

| Source | Activated occurrence(s) | Coverage / remaining work |
| --- | --- | --- |
| Cold Minded (1), feats:w1UrOqEYVuJDgRZZ | 0,1: emotion +1 circumstance, success upgrade | All stated mechanics represented; verification pending |
| Irrepressible (Nephilim) (1), feats:WYEjiUZQJP3uMk4Z | 0: emotion success upgrade | All stated mechanics represented; verification pending |
| Stone Face (1), feats:Nn80wBZYJZxcuKsJ | 0: fear +1 circumstance | Partial: contextual Will DC against Intimidation |
| Plumekith (1), feats:X7s1EtZBb6m4w9u1 | 0: air +2 circumstance | Partial: half falling damage; coordinate #26 |
| Grim Insight (1), feats:zs2FFGI88zB7EaBT | 0: fear success upgrade | Partial: source-relative off-guard |
| Unfettered Halfling (1), feats:uuD8Z9jUG61GmenX | 1,2: Escape success upgrade | Partial: condition-inflicting saves and opponent Grapple degree |
| Proud Mentor (5), feats:vD3l0Xn4hb7xnQic | 0,1: Aid critical failure upgrade | Partial: ally critical-success event and temporary HP |

Increment: 7 records, 10 reviewed rule occurrences (3 FlatModifier and 7 AdjustDegreeOfSuccess); 6 level 1, 1 level 5. Two have all stated mechanics represented, five partial. Not verified UI/AI/simulator parity. Tests cover scope, static saves, stacking, wrong book, noncascading degree and wrong action. Existing archive fidelity test checks exact records.

## Blockers — revisit on newly merged capabilities

Scanned all three feat archive shards for passive level <=5 ancestry feats matching current save traits or Aid/Escape/Climb/Tumble Through predicates, and all three equipment shards for worn save modifiers with the currently bound trait domain. Bounded scan, not exhaustive RAW coverage.

| Candidate | Blocker |
| --- | --- |
| Coral Symbiotes | Hydration expiry prerequisite and persistent poison recovery DC |
| Goloma Courage | Slug field rejected by translator; absolute degree adjustment and Demoralize DC |
| Dragon's Presence | Negative degree adjustment and target-level Demoralize predicate |
| Spelunker / Sure Feet | Climb degree not bound; other checks and off-guard exceptions |
| Pack Hunter | Archived skill selector excludes attacks despite prose; reciprocal Aid bonus |
| Lightless Litheness | Critical Escape Step alternative and Squeeze degree |
| Day Goggles (2), equipment:85lwgBrZh0cB3PX4 | Visual Perception penalty and light/vision drawbacks; do not grant upside alone |
| Magical Medal (Griffon's Heart) (4), equipment:WrGXBxdGeLQlvE19 | Group investment exception and innate cantrip |
| Crown of the Kobold King (9), equipment:B5ZfLr6Ox816FBEc | Additional source field and intelligent item constraints |
| Heartstone / Skarja's Heartstone | Hag-linked expiry and special ownership |
| Standalone heritages and ancestry features | Current inherited-check owner consumes acquired feats; verified heritage ownership needed |
| Spell-effect FlatModifiers | Translator explicitly excludes effect lifecycle; need live cast/effect ownership and expiry with selector bindings |

Baseline: 164 worn skill/Perception projections and 18 worn save projections on main. No new equipment or spell records in this wave. Revisit #80 shared skill-check selectors for additional eligible content. Audit branches #11 spells, #12 equipment, #14 ancestry and #26 core require semantic reconciliation. No automatic rune progression or blanket spell-effect activation.

## Batch gate

Re-read main and open PRs; select exact archived occurrences with verified live context; review prose including drawbacks and activation; preserve siblings; add negative and stacking tests; report partial vs full separately; run integrated CI and reconcile against main before merge. Do not count translations as live implementations.
