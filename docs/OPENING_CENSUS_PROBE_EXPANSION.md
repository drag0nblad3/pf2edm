# Opening census expansion (Stage 1)
Existing Sessions 1–6 default-party census stays the regression baseline.
Run `node scripts/run-session-enemy-audit.mjs --opening-census opening-census.json`
to cover Sessions 0–6 and each authored iconic separately at each session level.
An unsupported projection is reported explicitly; it is not a passing probe.
All existing spell/weapon/defense/consumable/owned-action and enemy execution
probes are reused. No duplicated enemy placements. The diagnostic scene inventory
identifies exploration hazards, hotspots, dialogue options, combat loot and route
alternatives without claiming execution. Per-session probe coverage and exact
root worklist separate missing identity, execution evidence and DNI replacement.
The expanded report is not comparable to the default-party denominator.

First slices: Battle Medicine self-treatment from actual owned source, toolkit,
skill and hand state; paid Stow/Draw/Strike when a projected PC's held weapon
prevents an ordinary Draw; explicit level-one Grim Tendrils scroll acquisition
via pinned rank and spell identities (no activation handler or spell automation
claim). Failed routes remain blockers. Battle Medicine other recipients and
tiers are not certified. Scene rows are inventory only. Next prioritize actual
blocking feat and item routes from CI, not merely more metrics.

Second slice: actual authored exploration and dialogue checks (normal and extreme dice), one-time hotspot result reservation, optional puzzle bypasses, and alternate route selection now receive independent scoped execution records using the default party. Other iconics get individual eligibility checks; they are not treated as one enormous party. Specialized scene types, hazard lifecycles, squeeze/utility spell checks and full scene settlement remain explicitly unprobed. CI publishes the compact expanded per-session summary in a PR comment; full evidence remains in the artifact.

Third slice: Session 0 Valeros's shield boss receives its published attachment trait at acquisition. Native paired melee selection uses a single shared physical hand check: one shield attachment and one ordinary held weapon, never two attachments or a two-handed shield grip. Native Strike admits the attached-to-shield trait only on an exact owned, held published attachment. Existing paired resolver and board selection share that gate. Double Slice and Reactive Shield probes exercise actual starting equipment; the Double Slice probe explicitly leaves additional clause coverage partial. Overlap: #660/#663 edit other sections of pairedActivities.ts and #650/#565 other class-action handlers in boardClassActions.ts. Reconcile at integration rather than overwriting their work. No claims before CI.

Fourth slice: wire the actual level-one prepared profiles to existing daily resource authorities. Kyra now materializes four restricted Heal slots plus two ordinary slots, using the pinned Sarenrae choice and existing deity-grant binder. Ezren materializes his actual preparations and selects the owned staff as the default arcane bond (authored default decision, not a new claim about the printed sheet). Domain Initiate records Kyra's existing Fire Ray choice. The focused fixture projects both into the ordinary encounter path and exercises slot spend, recall eligibility and the once-per-rank resource debit. No new primitive. The source-size regression was resolved independently by the registry-worklist extraction in af313ccb; this commit preserves that change.

Correction: exact-head CI found that the direct iconic Font stamp bypassed the required campaign-owned acquisition journal. Removed the stamp, retaining the shared ordinary class Font pool; deity/domain review must go through normal creation and journal rather than manufacturing approval from an existing sheet.

## Native iconic presets (user direction)
The new ordinary builder accepts a full supplied starting kit, additional weapons, trained Lore choices and a stable identity. All fourteen level-one presets enter the same migration function, with explicit legal boost allocations for thirteen (Talia's authored +10 total has no legal nine-boost ledger). Published totals are assertions, not overrides. New roster generation selects the native sheet only if essential parity checks succeed; the migration report gives blockers per character. Existing saves and the explicit level-two compatibility factory are not rewritten. Presentation and advancement preferences use iconicPresetId; runtime class identity is builder. Wizard native slot/book progression no longer changes simply because a recommendation plan exists. Full restricted deity creation must go through the campaign journal; the prior direct Font stamp was removed. Remaining catalog and choice/parity failures must be resolved in ordinary builder modules, then delete legacy level-one factories once all are admitted. Language/access differences and unspecified spellbook recommendations are reported; do not assign legacy totals. No new runtime primitives.
