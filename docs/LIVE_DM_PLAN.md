# Live DM improvement plan
Applies to all live stories. Keep docs/LIVE_DM_CAMPAIGNS.md ("guide" below) compatible with existing campaigns and saves. Backlog, not text to send to the model. Check each path in play before building. Extend existing owners, including ordinary campaign mechanics. Record gaps as partial until tested.

Status (moved from the engine tracker 2027-01-02): session recovery owns basic Medicine, shield repair, group breaks; Live DM persists the rest clock and ages conditions, exits and portable effects. 46 walking exits use shared travel Speed and terrain. Scene-specific encounter IDs separate checkpoints; opening activities persist on pending fights. Search shares secret Seek resolution with Observant Explorer; global reveals and automatic equipment disclosures removed. Prompts: 3-tier cacheable prefix (campaign core, scene static, mode/requests), chunked history windowing, scoped interpretation rules, quick-tier routine recaps, throttled deep-memory picks, section token telemetry, unified `holds()` gating. Direct UI travel/rest shortcuts. The Broken Marches has guided canon, factions, NPC social DCs, authored encounters, cleared-room variants. Next: audit magic sensing and line of effect.

## 1. Keep play fair and moving
Player chooses intent. DM describes circumstances, proposes an action. Engine owns eligibility, costs, rolls, degrees, secrets, consequences, rewards. Give the DM a short result it can narrate once.
- Implemented: eligible roller required; Perception distinguishes Seek, Sense Motive, unscoped; explicit social actions use NPC defenses with authored clue floors; encounter budgets (guide#encounter-and-check-limits), above level +4 blocked, below budget no automatic victory; DCs by quality and defense, remembered numbers, odds before rolls, no retry loops, Aid (guide#how-checks-are-set).
- Next: bring challenges under the same rules; give named NPCs in authored campaigns written defenses. Never raise a DC to defeat clever play.
- Encounter selection: filter proposed opposition before narration by group size, available heroes, attrition, individual level gaps, total budget. A level +6 threat can be foreshadowed or avoided; never funnel the party into fighting it. Preserve named enemies, never secretly replace them. Severe fights only for consequential, signposted choices. Check authored scenes for unavoidable spikes and dead ends.
- Triviality: skip simulation when nothing meaningful is uncertain; a weak sentry raising an alarm may still warrant a stealth check. Preserve time, required expenditure, protected clues, objective conditions. Test mixed groups, small parties, underleveled arrivals, high-level returns.
- Action coverage: inventory social, knowledge, physical, stealth, thievery, medicine, survival, crafting, magic, Aid, downtime. Verify ownership, training, modifiers, secret rolls, retry conditions, all degrees, rerolls. Never repeat a resolved check or charge twice. Keep DM Interpreted effects bounded.

## 2. Measure model cost before expanding context
Play menu estimates input/output by successful call type locally; counts start on upgrade, keep the old combined total. Parties without available interpreted actions omit the interpretation protocol. Next: measure individual sections in `dmPrompt.ts` and `campaign.ts` (rules, scene, party, NPCs, history, memories, receipts, output, extra calls). Count estimates separately from provider usage. No prose or credentials in logs. Compare a short exchange, spell-heavy party, crowded scene, late save. 2,250–4,250 input tokens is a hypothesis, not a truncation limit.

Reuse notebook retrieval and lookups. Send relevant abilities, current restrictions, changes. Keep catalogs, calculations, hidden facts local. Preserve mandatory constraints, pending actions, continuity under compression. No mandatory extra model call per turn.

Implemented: the game files events, people, voices, player promises; works out the next story step; holds plans until their trigger and lapses old ones; sends play between last write-up and visible messages as a digest; write-ups every 48 entries, not 36 (guide#how-the-dm-remembers); follows scene purpose itself; result prompts about a third of full size; only grantable requests described; idle heroes as highlights; plain failed searches told by the game (guide#what-is-sent-when).

Repeated text (guide#repeated-text): built 2027-01-01, not yet tried on a real plan. Next: read the counts in the scene menu after real play. If nothing is recognised as a repeat, or markers are refused, take the markers out of `PromptRequest.java`; the order of the text can stay.

## 3. Connect existing systems
Built: exploration choices and renewable recovery in the scene menu (guide#exploration-and-recovery); combat handoff reads the sheet activity; break minutes separate from elapsed days; improvised challenge difficulty ceiling; Ward Medic, skill-specific Assurance, portable effects on the shared engine; one clock for combat, hazards, recovery, routes; waiting in safe scenes without recovery; fatigue prompts before departure; halfway choices persist across saves. Tested: seeded Gull Rock fight through travel, recovery, session restart, downtime; Broken Marches round trip (distinct rewards, scene limits, old saves) with scripted combat results.
Remaining:
- Big choices (guide#big-choices-and-how-the-story-changes): try with a real model; check combinations of choices.
- Review magical observations against source-backed aura and line-of-effect information.
- Confirm consequential skips and limited-resource use with the player.
- Persist only consequential object changes, spatial relationships, light, noise, terrain. Reuse defenses, attitudes, languages, witnesses, faction state for NPCs. Check noncombat magic against inventory and actual effect support.
- Fights (guide#what-a-fight-is-about-and-what-comes-of-it): carry positions and timed spell effects into combat and back; hand a fight over to a chase when foes run.

## 4. Keep the authored adventure coherent
- Preserve fixed truths and played history; future events are conditional. Important scenes get a purpose, prerequisites, alternative solutions, consequences if ignored, completion condition. Reuse milestones, clues, exits, threats first; record only deviations that cannot be derived. A bypassed scene can satisfy its purpose once. No duplicate treasure or advancement.
- Follow the prepared arc, accept creative routes, allow deliberate detours with endings. On a major choice invalidate affected future events, preserve the rest. A dead antagonist stays dead. Do not move an encounter into every route. Clarify direction out of character only if the premise itself is abandoned.
- Mysteries stay stable, with several credible ways to essential evidence; reward legitimate early solutions. Track who knows what; separate beliefs and player theories from facts; revisit promises, relationships, changes to home. Advance threats through plausible elapsed time. Use session summaries to review unresolved consequences and prepare the next opening.

## 5. Make scenes worth playing
- Keep the local purpose window. Distinguish a lost party from one enjoying a detour. Clear leads without repeated reminders or invented urgency. Alternate pressure with relief, wonder, humor, discovery, quiet companionship. Let victories last. Earn attachment with setting details, distinct voices, small remembered kindnesses. Avoid routine betrayals, forced tragedy, constant new mysteries.
- Mobile dialogue short; stop at meaningful decisions; character emotions and choices belong to the player; spotlight earned abilities naturally.
- Test across sessions: early reveal, skipped encounter, failed lead, returning ally, long rest, changed home base. Verify save/reload, private information, costs, progression, prompt size alongside narrative playtesting.
