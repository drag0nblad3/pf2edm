# Tactical action planning

No general turn/action queue, GM editor, or exploration/combat continuity expansion. A draft describes one action, including explicitly defined subordinate activities.

## Implemented
- Read-only board action drafts and confirmation for movement, existing targeted spells and aimed abilities.
- Stable creature identity and allocation separated from execution; existing live validators own commit.
- Exact route, adjusted movement allowance, terrain costs, remaining allowance, ghost destination, known reactions and environmental hazard warnings.
- Independent effect-area and sight-line overlays. Native source-owned aura conditions and live darkness zones are projected, not independently timed.
- Sudden Charge inherits the first Stride's diagonal parity; each Stride has its own allowance. Shared Step/Mobility reaction suppression.

## Remaining
- General primitive-to-draft adapter for targets, area, range, path, cost, checks and nested activities.
- Legacy hazard-bearing movement still uses destination-triggered settlement. Introduce per-entry hazard identity, discovery, checks and continuations through existing movement windows before migrating those paths.
- Existing token/knowledge rendering is not redesigned. Area outlines show known geometrical recipients, not guaranteed effects.
- Reviewed aura authority, generic ongoing areas, elevation, forced movement, template handles, contextual actions, replay and action-economy presentation.
- Touch-device checks for capture, pinch, cancellation, overlapping tokens, repeated allocations and overlays.
