# Exploration and storyline game-time policy

Use the existing RestClock and campaignElapsedSeconds authority. Time advances on committed fictional activities, never wall time, screen rendering, hover, inspection of UI, selection of a character, or editing a journal. Six seconds is the smallest clock tick. The campaign clock is continuous over completed sessions and recorded inter-session downtime.

## RAW vs adjudicated durations

- Player Core: encounter rounds are six seconds; ordinary Recall Knowledge is a single action, Disable a Device is typically two actions; both are represented by one six-second exploration tick unless the task is broader. Make an Impression takes at least a minute, Gather Information typically two hours, Identify Magic and Decipher Writing generally ten minutes (as appropriate), Treat Wounds, Refocus and Repair normally ten minutes, daily rest and preparation eight hours plus one hour. Existing reviewed exceptions remain authoritative.
- Player Core exploration: Search and Investigate usually travel at half Speed; use a conservative half-Speed walking estimate on an abstract exploration map. The slowest party member governs; scale and terrain can be authored. The estimated scale (300 ft local, 2,400 ft hub) is a game-design assumption, not a rule or measured geographic distance.
- Dialogue exchanges are normally 30 seconds, negotiations one minute. Investigations are based on the actual task: brief knowledge recall, one-minute inspection, five-minute analysis, or ten-minute systematic search. Puzzles take one minute per committed test, including failed tests; UI adjustments are free. A vignette scene advances one hour for the party together, not one hour for each character. These are adventure adjudications, not universal RAW.
- Explicit per-hotspot and dialogue timeMinutes, map widthFt/heightFt, travelFromMinutes edge costs, and existing authored utility and journey times supersede estimates. Starstone timing data includes contextual routes for the nine authored chapters, including branches, hub leads and returns. Unknown/custom edges fall back to location-based estimates. No unsupported map distances are presented as surveyed distances.
- Hub segment costs are minimum lead windows, not an additional fee on top of the checks, travel, encounters and recovery already performed. At return to a hub or completion the unused portion is settled. The existing narrative segment gate is retained; it is not yet a strict elapsed-minute deadline.
- Failed committed checks take time. Invalid/blocked actions, cancellation, UI browsing and changing exploration activity do not. Combat and challenge systems retain their existing committed duration accounting (challenge completion, not a live per-attempt clock). Authored initial journeys now count at session entry.
- Waiting offers 1, 10, 30 or 60 minutes, with confirmation and no automatic healing or recovery. Not allowed in combat, chase, influence, infiltration, debrief, or no-rest scenes.

## Interface

The session time panel exposes awake time, total session/campaign elapsed time, fatigue warning, recent activity ledger, and explicit wait. Exploration hotspot and conversation labels show duration; continue buttons show estimated travel. This uses the existing rest-clock log retention and save infrastructure.

## Remaining integration

Generic out-of-combat spell selection and persistent effect application/expiry across scene boundaries are separate from the clock itself. Contextual utility casts pay existing spell resources and duration; do not advertise unsupported spell effects as automated. A later pass should implement shared timed effect lifecycle, challenge round-level time, exact route/terrain distances, explicit transport/pace and synchronized hub deadlines, and persistent map position. Verify all touch interactions and the CI suite before merging.

Rules reference: Player Core (Playing the Game: Exploration Mode, Travel Speed, skill actions), GM Core (Running the Game: Exploration). The ORC text is available at https://pf2orc.d20pfsrd.com/rules/home/player-rules/playing-the-game/.
