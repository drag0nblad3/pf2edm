# Creature footprints

The combatant's x/y is the top-left anchor. Tiny, Small and Medium use one tile, Large two tiles per side, Huge three, and Gargantuan four or an explicit larger square footprint. Published bestiary size codes are normalized on import; authored statblocks can provide size directly. Encounter setup relocates invalid placements to the nearest legal anchor rather than permitting overlapping creatures or walls.

The shared grid API owns footprint enumeration, bounds, collision, range between spaces, and flanking geometry. The path planner evaluates all occupied cells and newly entered terrain; the transactional movement engine rechecks footprints when resuming reactions. The board, AI, spell targeting and forced movement consume these primitives.

## Verification and limitations

- New creature-footprints regression checks plus existing basic actions, atomic Strike, bestiary and TypeScript checks run in the dedicated workflow.
- Larger-than-4 Gargantuan spaces require an explicit spaceSquares override; the compendium does not provide that override today.
- Tiny sharing (up to four Tiny creatures per cell) and transit through creatures three size categories apart are supported. Prone/incapacitated sharing exceptions and GM adjudication remain manual.
- Squeezing, exact size-based cover adjudication, dynamic size changes (Enlarge/Shrink/polymorph), reach/damage/status modifications from those spells, and complete three-dimensional spaces are not claimed as automated.
- Existing encounter placements may be relocated by the legal anchor search. A map with no legal space fails explicitly and requires authoring correction.
- Existing saves without size metadata may still have unknown size. Checkpoint migration and campaign map-by-map gameplay verification remain separate tasks.
- Visibility uses clear occupied-square rays as an approximation of cover; not every RAW cover exception is represented.
