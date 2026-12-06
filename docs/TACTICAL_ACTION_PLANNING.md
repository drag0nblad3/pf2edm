# Tactical action planning

No general turn/action queue, GM editor, or exploration/combat continuity expansion. A draft describes one action, including explicitly defined subordinate activities.

## Implemented
- Read-only board action drafts and confirmation for movement, existing targeted spells and aimed abilities.
- Stable creature identity and allocation separated from execution; existing live validators own commit.
- Exact route, adjusted movement allowance, terrain costs, remaining allowance, ghost destination, known reactions and environmental hazard warnings.
- Independent effect-area and sight-line overlays. Native source-owned aura conditions and live darkness zones are projected, not independently timed.
- Sudden Charge inherits the first Stride's diagonal parity; each Stride has its own allowance. Shared Step/Mobility reaction suppression.

## Movement authority and ground contact
- Ordinary reviewed movement traverses individual squares, resolving departure reactions, placement, entered tile hazards and drops in that order. Recheck live speed, diagonal parity, terrain allowance and movement restrictions before the next step. Stop at the actual interruption square.
- The saved pending transaction owns movement progress and recorded dice. Receipt logs identify entry consequences, and the map displays the working position during a reaction choice. Completed objectives restore hazard disabling.
- No numerical above-ground altitude, vertical paths, altitude editing, or altitude-based targeting controls. Grounded/airborne is binary; use the existing Flying condition and explicitly reviewed fly-only actors. Terrain heights and genuine ground drops are retained. Jumps contact the ground on landing. Existing reviewed flight limitations remain until that source-specific path is migrated.

## Remaining
- General primitive-to-draft adapter for targets, area, range, path, cost, checks and nested activities.
- Ordinary movement, Tumble Through, Climb and Sneak share square traversal; Leap and Quick Jump use a single departure/landing in that runner. Linked safe mount/rider routes update together. Reviewed flight crosses ground hazards without an altitude field. Forced radial paths and Reposition replay each legal placement without voluntary action/reaction costs. Reposition map aiming is read-only until confirmed.
- Remaining: mounted hazard/fall and dismount settlement, unreviewed reaction/compelled-movement providers, full forced-movement consequence continuations beyond the first hazard/drop, general hazard stat-block triggers and non-Strike damage reaction windows. Existing source-specific flight acquisition limits remain.
- Area outlines show known geometrical recipients, not guaranteed effects. Token badges are now progressively disclosed; enemy knowledge policy is unchanged.
- Reviewed aura authority, generic ongoing areas, forced movement, template handles, contextual actions, replay and action-economy presentation.
- Touch-device checks for capture, pinch, cancellation, overlapping tokens, repeated allocations and overlays.

## Battle-map information hierarchy
One task at a time: resolver decisions, legacy reactions, fortune choices, then the active aiming task. Idle shows the selected target, terrain, compact conditions and a collapsed objective list. Movement reveals reachable space and the chosen route, with cost/budget prominent and details expandable; spell/ability aiming shows the relevant recipients/area only. Reposition shows its map choices, with a collapsed keyboard-accessible list. While aiming, omit objective buttons, unrelated tile inspection and result toasts; keep actual reaction decisions accessible. Effects remain outlined but do not compete with targeting; detailed labels and full token roles can be restored with High Rules. Full conditions remain available on inspection. No new game-state authority or numerical airborne altitude.

## Mobile polish
Receipt animation uses actual ground.move mutations, preserving corners and stopping at pending working positions. Entry consequences create brief visual holds; jumps animate a cosmetic arc, not altitude. Already presented pending steps are not replayed when the receipt commits. The regular action pool is distinguished from Quickened/Tandem/reaction indicators; preview highlighting uses the existing payment planner and never spends resources. Target lists collapse by default, while tokens still allow direct targeting. Smaller visual controls retain touch-sized hit areas. Real-device gesture and animation validation remains necessary.

- Mobile reaction decisions use a small bottom sheet over a lightly dimmed map; paused party movement draws the actual traveled route. The command workspace remains inert until a decision is made.
- Explicit trap tiles are displayed as ordinary terrain until a party entry consequence has revealed them, or DM mode is active. The real battlefield remains unchanged. This is receipt-backed disclosure, not a full Seek/discovery implementation; legacy triggers without receipt evidence do not persist discovery.
- Map options are remembered, contextual target actions only switch to the existing action tabs, and area geometry uses shared grid-unit SVG paths. Selection handles show the current aim but use the existing tap/drag gesture, not a separate input authority.
