# Creature footprints

The combatant's x/y is the top-left anchor. Tiny, Small and Medium use one tile, Large two tiles per side, Huge three, and Gargantuan four or an explicit larger square footprint. Published bestiary size codes are normalized on import; authored statblocks can provide size directly. Encounter setup relocates invalid placements to the nearest legal anchor rather than permitting overlapping creatures or walls.

The shared grid API owns footprint enumeration, bounds, collision, range between spaces, and flanking geometry. The path planner evaluates all occupied cells and newly entered terrain; the transactional movement engine rechecks footprints when resuming reactions. The board, AI, spell targeting and forced movement consume these primitives.

## Verification and limitations

- New creature-footprints regression checks plus existing basic actions, atomic Strike, bestiary and TypeScript checks run in the dedicated workflow.
- Larger-than-4 Gargantuan spaces require an explicit spaceSquares override; the compendium does not provide that override today.
- Tiny sharing (up to four Tiny creatures per cell), transit across three size categories, and sharing space with willing prone or unconscious creatures of equal/smaller size are supported. Stand rejects occupied spaces and Crawl is available to escape them. Faction represents willingness; defeated tokens are not persistent corpse objects; unusual GM overrides remain manual.
- Squeeze is an authored exploration passage, not a combat move. It tracks trained/master Acrobatics, creature size gates, success timing, and persistent stuck/retry state. Initial unsuccessful attempts use a one-minute campaign convention; travel time rounds up to the whole-minute session clock. Existing scenes have no authored tight passages; arbitrary wall gaps are not inferred from abstract waypoint art.
- Exact size-based cover adjudication, other polymorph transformations, and complete three-dimensional spaces are not claimed as automated.
- Existing encounter placements may be relocated by the legal anchor search. A map with no legal space fails explicitly and requires authoring correction.
- Existing saves without size metadata may still have unknown size. Checkpoint migration and campaign map-by-map gameplay verification remain separate tasks.
- Visibility uses clear occupied-square rays as an approximation of cover; not every RAW cover exception is represented.

## Temporary transformations

Enlarge and Shrink use a single persisted size-effect condition, full-footprint placement, source-turn duration, melee reach projection, Clumsy 1 and typed melee damage bonuses. Rank 4 Enlarge uses Huge; rank 6 and higher offer explicit Large/Huge selection and up to ten willing allied targets. The implementation rejects mounted actors, overlapping polymorph transformations requiring counteract adjudication, or casts with no legal space rather than silently corrupting the grid. Returning to natural size searches for a legal anchor; when completely blocked it retains a pending restoration until space is available. Intervening creatures now grant standard cover if two size categories larger than both participants; same-level center-line creature cover is supported, not 3D volume cover.

Reposition now uses full-footprint path choices. The player selects a route before rolling; success truncates the route to 5 feet, critical success permits 10 feet. Critical failure uses the first deterministic legal counter-move. The current UI handles creatures only; object Reposition and player selection of counter-movement remain manual. Hazards, elevation changes, and mounted targets are excluded conservatively.

The reachability search retains diagonal parity and the identity of the Tumble Through obstacle in its search state. Diagonal corner passage checks the entire swept footprint, including in forced movement and Reposition; the transactional path revalidates collision after reactions. Diagonal parity persists across separate voluntary movement actions (including projected Sudden Charge movement), resetting at turn boundaries. Forced movement does not consume it. Deliberate temporary intermediate endpoints in allied spaces remain separate work.

The real campaign placement audit verified 30 authored/standalone encounters, 78 configurations of conditional enemy rosters and four-/six-character parties, and 632 combatant placements (16 larger-creature enemy placements). No tested enemy required relocation. This is a spawn audit, not a complete battle playthrough.

The reconciled campaign abilities also use footprint-aware range for bosun commands, guard reaction threats, wisp feeding, mending and Wolf Knockdown. Pike-and-Strike reposition uses full-footprint swept terrain and collision validation, with the existing same-level restrictions.

## Reach closeout

A separate melee reach predicate handles the 10-foot two-diagonal exception without changing movement, range increments, or ordinary distances. Strike preflight and its line-of-effect cap, flanking, Reposition, legacy reactive Strike, pike reposition settlement, and principal enemy melee target selection use the predicate. The dedicated regression checks the exception against a Large footprint and keeps ranged line checks unchanged. The closeout also covers ally melee support, pike AI/placement, guard threats, AI movement scoring, paired strikes, Spellstrike, board maneuvers and follow-up attacks. Other specialized abilities may still have bespoke reach rules; no new 3D reach behavior is claimed.

## Starstone size variants

Four authored encounter variants intentionally differ in size from their previous stats: Cairn Clockwork Warden (Session 1) and Drowned Cellar-Shadow (Session 2) are Large; Old Saltjaw (Session 6) and Aroden’s Arch Clockwork Golem (Session 7) are Huge. A creature reference may specify a size override without modifying its published compendium record. Levels, templates, weapons/reach, abilities, HP and encounter XP remain unchanged. The existing placement audit now requires all four specific sizes, widths and unrelocated anchors, and counts Huge placements separately. These larger spaces can affect actual encounter tactics; no balance change beyond size is intended.
