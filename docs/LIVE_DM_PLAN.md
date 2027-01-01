# Live DM improvement plan

Apply across live stories. Keep [campaign authoring](LIVE_DM_CAMPAIGNS.md) compatible with existing campaigns and saves. This is a backlog, not text to send to the model. Check each path in play before building anything. Extend existing owners, including ordinary campaign mechanics. Record gaps as partial until tested.

## 1. Keep play fair and moving

The player chooses intent. The DM describes circumstances and proposes an action. The engine owns eligibility, costs, rolls, degrees, secrets, consequences and rewards. Give the DM a short result it can narrate once.

- **Implemented** — checks require an eligible roller. Perception distinguishes Seek, Sense Motive and unscoped checks. Explicit social actions use NPC defenses with authored clue floors. [Encounter budgets](LIVE_DM_CAMPAIGNS.md#encounter-and-check-limits) scale from 60–160 XP for four heroes. Above level +4 is blocked. Below budget grants no automatic victory.
- **Also in** — [DCs by quality and defense, remembered numbers, odds before rolls, no retry loops, and Aid](LIVE_DM_CAMPAIGNS.md#how-checks-are-set). Next: bring challenges under the same rules, and give named NPCs in authored campaigns written defenses. Never raise a DC to defeat clever play.
- **Encounter selection** — filter proposed opposition before narration. Check group size, available heroes, attrition, individual level gaps and total budget. A level +6 threat can be foreshadowed or avoided. Never funnel the party into fighting it. Preserve named enemies rather than secretly replacing them. Reserve severe fights for consequential, signposted choices. Check authored scenes for unavoidable spikes and dead ends.
- **Triviality** — skip simulation when nothing meaningful is uncertain. A weak sentry raising an alarm may still warrant a stealth check. Preserve time, required expenditure, protected clues and objective conditions. Test mixed groups, small parties, underleveled arrivals and high-level returns.
- **Action coverage** — inventory social, knowledge, physical, stealth, thievery, medicine, survival, crafting, magic, Aid and downtime actions. Verify ownership, training, modifiers, secret rolls, retry conditions, all degrees and rerolls. Never repeat a resolved check or charge twice. Keep DM Interpreted effects bounded.

## 2. Measure model cost before expanding context

The play menu estimates input and output by successful call type locally. Counts start on upgrade and retain the old combined total. Parties without available interpreted actions omit the interpretation protocol. Next, measure individual sections in `dmPrompt.ts` and `campaign.ts`. Separate rules, scene, party, NPCs, history, memories, receipts, output and extra calls. Count estimates separately from provider usage. Keep logs free of prose and credentials. Compare a short exchange, spell-heavy party, crowded scene and late save. Treat 2,250–4,250 input tokens as a hypothesis, not a truncation limit.

Reuse notebook retrieval and existing lookups. Send relevant abilities, current restrictions and changes. Keep catalogs, calculations and hidden facts local. Preserve mandatory constraints, pending actions and continuity under compression. Add no mandatory model call per turn.

**Implemented:** the game files events, people, voices and player promises itself, works out the next story step, holds plans until their trigger and lets old ones lapse. Play between the last write-up and the visible messages is sent as a digest instead of being lost. Write-ups run every 48 entries instead of 36. See [how the DM remembers](LIVE_DM_CAMPAIGNS.md#how-the-dm-remembers). The game follows each scene's purpose itself, results get a prompt about a third of the full size, and only requests that could be granted are described ([what is sent when](LIVE_DM_CAMPAIGNS.md#what-is-sent-when)). Heroes who are not acting are sent as highlights, and a plain failed search is told by the game.

**Repeated text (built 2027-01-01, not yet tried on a real plan):** some services charge less for text that matches the start of the last request. See [repeated text](LIVE_DM_CAMPAIGNS.md#repeated-text). **Next:** read the counts in the scene menu after real play. If nothing is recognised as a repeat, or the markers are refused, take the markers out of `PromptRequest.java`; the order of the text can stay.

## 3. Connect existing systems

[Exploration choices and renewable recovery](LIVE_DM_CAMPAIGNS.md#exploration-and-recovery) are available in the scene menu. The existing combat handoff reads the selected sheet activity. Break minutes persist separately from elapsed days. Improvised challenge options now have a difficulty ceiling. Remaining work includes the following.

- [Big choices](LIVE_DM_CAMPAIGNS.md#big-choices-and-how-the-story-changes) are recorded and change later scenes. Remaining: try it with a real model, and check combinations of choices.
- Fight requests preserve exploration choices through roster changes. Secret Search uses observer-specific detection. Investigate requires a visible foe. Authored ambush and spectator flags feed combat. Next, review magical observations against source-backed aura and line-of-effect information.
- Shared session handlers now resolve basic treatment, repair and parallel recovery. Combat, hazards and recovery use one clock for explicitly timed conditions. Authored routes advance the same clock. Ward Medic, skill-specific Assurance and portable encounter effects use the shared engine. Safe scenes allow player-directed waiting without recovery. Walking exits use shared party Speed and terrain. Fatigue prompts precede departure and authored halfway choices persist across saves. A seeded Gull Rock fight now runs through travel, recovery, session restart and downtime. A Broken Marches round trip tests distinct rewards, scene limits and old saves with scripted combat results. The checker flags maps unable to fit a legal fight. Confirm consequential skips and limited-resource use with the player.
- Persist only consequential object changes, spatial relationships, light, noise and terrain. Reuse defenses, attitudes, languages, witnesses and faction state for NPCs. Check noncombat magic against inventory and actual effect support.
- [Goals, ambushes, yielding and each foe's fate](LIVE_DM_CAMPAIGNS.md#what-a-fight-is-about-and-what-comes-of-it) are in. Next: carry positions and timed spell effects into combat and back, and hand a fight over to a chase when foes run.

## 4. Keep the authored adventure coherent

Preserve fixed truths and played history. Future events are conditional. Give important scenes a purpose, prerequisites, alternative solutions, consequences if ignored and a completion condition. Reuse milestones, clues, exits and threats first. Record only deviations that cannot be derived. A bypassed scene can satisfy its purpose once. Prevent duplicate treasure or advancement.

Follow the prepared arc, accept creative routes and allow deliberate detours with endings. When a major choice changes the story, invalidate affected future events and preserve the rest. A dead antagonist stays dead. Avoid moving an encounter into every route. Clarify direction out of character only if the premise itself is abandoned.

Keep mysteries stable, with several credible ways to find essential evidence. Reward legitimate early solutions. Track who knows what, separate beliefs and player theories from facts, and revisit promises, relationships and changes to home. Advance threats through plausible elapsed time. Use existing session summaries to review unresolved consequences and prepare the next opening.

## 5. Make scenes worth playing

Keep the existing local purpose window. Distinguish a lost party from one enjoying a detour. Give clear leads without repeated reminders or invented urgency. Alternate pressure with relief, wonder, humor, discovery and quiet companionship. Let victories last. Use setting details, distinct voices and small remembered kindnesses to earn attachment. Avoid routine betrayals, forced tragedy and constant new mysteries.

Keep mobile dialogue short. Stop at meaningful decisions. Leave character emotions and choices to the player. Spotlight earned abilities naturally. Test across sessions with an early reveal, a skipped encounter, a failed lead, a returning ally, a long rest and a changed home base. Verify save/reload, private information, costs, progression and prompt size alongside narrative playtesting.
