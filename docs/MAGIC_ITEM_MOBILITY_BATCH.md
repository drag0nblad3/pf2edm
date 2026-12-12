# Low-level magic-item mobility and grip batch

Source archive: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Reuse the existing native single-use stock, action and elapsed effect owners.

- Sure-Step Potion (4): +1 item bonus to Acrobatics Balance checks and permission to Step into ordinary difficult terrain, for 1 hour. The engine has no distinct uneven-ground flag here, so the immunity to off-guard on uneven ground is not implemented; mark partial, not complete.
- Sixfingers Elixir (Lesser 5, Moderate 11, Greater 17): Climb Speed 20 feet and +2 item bonus to Reflex DC specifically against Disarm; durations 10 minutes, 1 hour and 8 hours. No bonus to general Athletics or Climb checks. Accept source-reviewed one-action Interact printed activation as well as manipulate notation at the acquisition boundary.
- Potion of Fire Resistance (Moderate 10): fill the missing middle variant using the existing resistance projection.

## Campaign blockers

The session-one Potency Crystal text is corrected to the pinned GM Core rule: a pre-affixed weapon, free concentrate activation before an attack roll, and +1 striking through the end of that turn. This PR does NOT replace the old legacy activation or implement affixing; the production trigger and stock consumption remain needed. Do not count that item as implemented. Ghost Oil (equipment:MIP28AmODXgyF2D2) cannot damage corporeal creatures for its one-minute duration; Western Star's Deception is resonant and its disguise is once per day. Both need their proper ownership and activation mechanisms, not unconditional buffs. Staff and wand charges are separate follow-ups.

Tests added to the existing native timed-consumable suite; execution and census delta pending CI. No new full automation counts claimed.
