# Writing a live DM campaign
Backlog: LIVE_DM_PLAN.md. A live campaign is a skeleton the AI DM improvises around: you write JSON, no code changes. The engine rolls every die and keeps every secret.

Exists only in builds with `VITE_LIVE_DM=1`; other builds leave the code out entirely. Allowed by `AGENTS.md`, listed in `scripts/live-ai-allowed.json`, enforced by `scripts/check-no-live-ai.mjs`. It is an ordinary campaign save: started from Home, own roster, treasury, vault, shop, downtime, level-up; included in device backups.

Authors: Start here, campaign.json, A scene file, Planning, What makes a good scene, How hard the DM steers. The rest is how the engine behaves.

## Start here
1. Copy `src/data/liveCampaigns/example-gull-rock/` to a folder named after your campaign id.
2. Edit `campaign.json`; one file per scene in `scenes/`, file name = scene `id`.
3. `bun scripts/live-campaign.ts check <id>` until `ready to play`. Finds typos, unreachable scenes, clues nobody can learn, foes that cannot fight yet.
4. Delete the example folder when no longer needed.

Never invent ids; look them up with `bun scripts/live-campaign.ts ...`:
- `maps [words]`
- `creatures <min level> <max level> [words]` (those that work in fights)
- `items <max level> [words]`
- `portraits`

New campaign-only portraits: art in the campaign's `portraits/`, stable namespaced key in `src/lib/liveDm/portraitCatalog.ts`, then use the key the portraits command returns. Shared NPC portraits stay available; campaign-only images stay out of ordinary builds.

## campaign.json
- `id` (lower-case letters, digits, hyphens), `title`, `levelRange`
- `tone`: one or two sentences on style
- `improvLevel` (optional): `open` (default), `guided` (canon-faithful, minor colour), `strict` (only this holds fights to authored maps and foes)
- `premise`: what everyone knows
- `plot`: central story. DM reads it from the first message, so no twists; put those in clues
- `startScene`: scene id
- `factions` (optional): `id`, `name`, `start` (-2 hostile to +2 helpful, default 0). Choices and `reputation` requests shift standing; `faction:<id>=<attitude>` works in `if`/`needs`
- `npcs`: `id`, `name`, `role`, `voice` (who they are), `speech` (how they talk); optional `start` (hostile, unfriendly, indifferent, friendly, helpful), `portrait`, `hiddenUntil` (clue or condition), `willDc`, `perceptionDc`, `tags`
- `arcs`, in order: `id`, `title` (player sees it), `levels`, `goal`, `stakes` (what happens if nobody acts)
- `threats` (optional), trouble that moves on its own: `id`, `title`, `steps`, `stoppedBy` (clues or conditions), `onRest` (moves each time the party sleeps), `onFight` (moves when a tactical fight ends). Others move when the DM says, or by themselves when the party first reaches a new scene and no threat has moved for 24 replies, never further than the threat's share of arcs so far. DM sees a step only once reached
- `milestones`: `id`, `title`, `needs` (clues or conditions), `levelUp` or `xp`. Complete by themselves
- `advancement`: `milestone` (default; each `levelUp` milestone = one level) or `xp` (fights pay their XP, clues 10, milestones their `xp`, 80 if unset)
- `startingGold`: party treasury, 24 gp if omitted

`premise` + `plot` go with every reply: under 1,800 characters together. `voice` is visible whenever the NPC is in the scene: no secrets.

### How people talk
Without firm settings a live DM makes everybody wordy and poetic. `speech` fixes one person's talk in every scene:
- `length`: `clipped`, `brief`, `average`, `talkative`
- `style`: `blunt`, `plain`, `formal`, `technical`, `colourful`
- `openness`: `open`, `guarded`, `evasive`
- `mood`: `cold`, `even`, `warm`, `nervous`, `cheerful`, `sour`, `deadpan`
- `quirk` (optional): one habit, used now and then
- `sample` (optional, strongest guide): one or two lines they might say

Most people `clipped`/`brief`/`average` and `blunt`/`plain`; `talkative` and `colourful` for about one in four. People sharing a scene differ in at least two settings. `voice` = facts only. Write `voice`, `sample`, `opening`, `narration` as plainly as the DM should sound: it copies what it reads. The game gives DM-invented people varied settings.

## A scene file
- `id`, `title`, `place` (player sees `title`, `place`)
- `arc`: arc id
- `tags`: words that bring back related notes (names, places, themes)
- `opening`: shown on first arrival. Speech on its own line: `[Name] "Words."`
- `setting`, `goal`: for the DM, what is true here and what the scene is for. No secrets
- `people`: ids of NPCs present
- `clues`: below; may be empty
- `exits`: `to`, `label`, optional `needs` (clue ids that open it), `travelMinutes` (whole, 0–1440, default 0), `terrain`, `waypoint`. Each direction is independent
  - `terrain`: omit for fixed durations. For walking, give normal-ground duration at Speed 25; `normal`/`difficult`/`greater` multiply by 1/2/3, then scale by 25 ÷ slowest party travel Speed, rounded up to whole minutes
  - `waypoint`: short observation and choice, max 180 characters, following “After … on the road, ”. Routes of at least two minutes. At halfway the player continues or retraces the outward leg at the same cost. A place with checks or combat needs its own scene
- `isAmbush`, `hasSpectators` (optional booleans, combat scenes): only when true of every fight there. Ambushers use shared Stealth/detection rules; spectators enable eligible Gladiator abilities. Map names and DM prose cannot activate them
- `map`, `foes`, `maxFights`: planned fights. Omit `map` and `foes` where none is planned; `maxFights` 0 where fighting must never break out (see Unplanned fights). `foes` maps a short key to `creature` (id) and `name`. `maxFights` default 1 per scene across all visits; victories and defeats both count. Checker warns when the map lacks enemy positions for any legal combination at an arc level for four heroes. In play the DM sees only foes that can fit a legal group for the current party
- `encounters`: named rosters, see Big choices
- `defeat`, `defeatClues`: what losing leads to. Losing should move the story on
- `loot`, `activities` (Challenges), `choices`, `peopleIf`, `variants`: below
- `safe`: `true` where the party can sleep and make daily preparations, by normal rules
- `mustPlay`: `true` = may not be passed over by a clever plan
- `ending`: `true` where the campaign can end

### Clues are how secrets work
```json
{"id": "keeper-debt", "topic": "Why Sela suspects the keeper.", "ease": "standard",
 "teller": "sela", "needs": "an-earlier-clue-id",
 "truth": "What the DM is told once it is earned.", "known": "One line for the player's own list."}
```
- `topic` is all the DM sees while locked; must not give the answer away.
- Opens by a successful check, or when its `teller` is Friendly or better and tells the party.
- `ease` (easy, standard, hard) = lowest difficulty allowed. `needs`, `teller` optional.
- Optional `cover` (what appears true while locked), fixed `dc`, allowed `skills`, `trained`, `tags`, `passiveActivity` (`Search`, `Detect Magic`, `Scout`) for automatic secret discovery on scene entry.
- Ids unique in the whole campaign.
- Anything the story needs: behind a `teller` or `defeatClues` as well as a check, so bad dice never end the campaign.

### Loot
```json
{"id": "lookout-purse", "where": "The lookouts' satchel, left by their boat", "gold": 18,
 "items": [{"equipment": "equipment:2RuepCemJhrpKKao", "quantity": 2}], "afterFight": true}
```
- DM sees `where`, never the contents. Optional locks: `needs` (clue ids), `afterFight`.
- Gold → party treasury; consumables → packs; lasting items → vault, for the player to hand out.
- The DM can give small rewards (pay, gifts, pockets): common items of suitable level only, up to a quarter of normal treasure per party level. Place the rest yourself; the checker compares each arc with the usual total.

### Challenges
`activities`: the influence, chase, infiltration scenes other campaigns use, plus hazards. The DM decides when one begins, the player plays it on the normal screen, the DM is told how it went. Each playable once; if declined it stays available.
- `id`, `kind` (`influence`, `chase`, `infiltration`, `hazard`), `title`
- `when`: tells the DM when to begin. Always readable by the DM: no secrets
- `needs` (optional): clues that must be known
- `win`, `lose` (optional): clues in this scene opened by success/failure
- `xp`: XP campaigns only; has a default
- `scene`: format of `InfluenceScene`, `ChaseScene`, `InfiltrationScene` in `src/types/pf2e/narrative.ts`. Leave out next-scene ids, `location`, win and lose flags: filled in

- Influence: a threshold's `setsFlag` can be a clue id, which opens that clue. Use the NPC's own `id` so success also earns their goodwill.
- Hazard: `scene` has `narration`, `options` (`id`, `label`, `skill`, `dc`), `trap` (`SceneTrap` format). Failure leaves it armed, critical failure sets it off.
- Infiltration: loot marked on its obstacles goes to the party.

`example-gull-rock` has a chase, hazard and influence scene to copy. The DM may also invent one challenge per scene; the engine sets its numbers from party level.

### Big choices, and how the story changes
When the player changes the story for good (who is spared, killed, freed, betrayed, backed), the DM records one sentence. Everyday choices are not recorded. The player sees each under "Your big decisions" and can take back a wrong one, which also undoes what followed from it.

A decision may set a person's status: `dead`, `captured`, `gone`, `ally`, `enemy`, or `free` to lift an earlier one. Dead stay dead. Someone dead, captured or gone is left out of later scenes, with the opening lines that show them and challenges that need them. A prisoner stays in the scene where taken. A named person killed on the battle map is recorded by the game; anyone merely beaten is left for the story. If a lost person was a clue's `teller`, the DM is told to let a letter, witness or belongings hold it.

Your own branches in a scene:

```json
"choices": [{ "id": "brann-fate", "when": "What becomes of Brann once the checkpoint is broken.",
  "options": {
    "recruited": { "text": "The party gave Brann a second chance.", "people": { "brann": "ally" } },
    "handed-over": { "text": "The party handed Brann to the town.", "people": { "brann": "captured" } } } }],
"peopleIf": [{ "id": "brann", "if": ["choice:brann-fate=recruited"] }],
"variants": [{ "if": ["choice:brann-fate=recruited"], "opening": "Brann waits beside the cart.", "setting": "He can win the raiders a hearing." }]
```

- `if` and `needs`: conditions that must all hold. Work on clues, exits, loot, challenges, foes, encounters, choices, variants, milestones, threats.
- Condition: a clue id, `choice:<id>=<option>`, `choice:<id>`, `npc:<id>=<status>`, `won:<scene>`, `visited:<scene>`, `played:<activity>[=won|lost]`, `has:<equipmentId>`, `faction:<id>=<attitude>`. Prefix `!` = opposite.
- `encounters` on a scene: named rosters (`foes`, optional `npcId`, `dangerous`, `climax`, `toTheDeath`, `goal`) triggered by `{"do":"fight","encounter":"id"}`. `npcId` on `foes` or `encounters` links battle-map deaths deterministically.
- Every variant whose conditions hold is used: opening and setting are added to the scene's own, `goal` replaces the scene's.
- `peopleIf` brings somebody in, even one otherwise away (a prisoner in the watchhouse).

`check` walks the story once per option and once per person lost, one at a time, and names any choice that makes the ending or a milestone unreachable. It does not try combinations.

A clever plan can settle a scene early: right after a success the DM may mark an unvisited scene directly ahead as settled. Clues the story stands on are learned, ways onward open, no fights there on a later visit. Milestones pay once as always; treasure and other clues stay. Prevent with `"mustPlay": true`. Endings never can be.

## Planning a longer campaign
- Long: you write `plot`, `milestones`, `threats`; DM keeps up to 4 long plans
- Medium: one `arc` per level or two; up to 4 medium plans
- Short: each scene's `goal`; up to 4 short plans

DM sees its plans as it plays, reviews them at each note write-up. They never override yours.

Structural planning by the game (`agenda.ts`), from milestones, clues, exits:
- Next step: next milestone within reach, and the clue here or open exit that leads towards it. Never mentions a clue from another scene.
- Each locked clue here says which milestone, exit, treasure or clue it leads to.
- Plan triggers: a plan can have `when` (scene, person or clue id, or a few words); held back until that comes up. Short plans lapse after 20 replies, medium ones with their arc.
- Rhythm: a note after 14 replies without a check, challenge or fight, or after two fights close together.
- Unfinished matters: every seventh reply, one open promise or thread nobody mentioned lately, oldest first.

Sizes:
- Short: 1 arc, 5–8 scenes, 1–2 levels
- Medium: 3 arcs, 15–25 scenes, 3–5 levels
- Long: 5–10 arcs, 40+ scenes. Write two arcs, play them, write the next around what happened. Adding scenes and arcs later does not harm a save; never rename an id somebody has already reached
- Each arc: a different kind of trouble, one returning character, a change the player can see. At least one `threat` across several arcs

## What makes a good scene
- One clear goal, two to four clues, one or two named people with different voices.
- Situations, not scripts: what people want and fear, not what the heroes will do.
- `opening` + `setting` about 100–250 words together; everything in the current scene goes with every reply.

## How hard the DM steers
The player leads. Each scene has a purpose, separate from the overarching plot: one concrete thing the party could do here. The game follows it (`trackPurpose` in `pacing.ts`); DM reports nothing, no extra AI reply.
- Purpose = scene's `goal` while a clue here still leads somewhere, then the exit that leads on. Write `goal` as something the heroes could be asked to do.
- Clear once somebody put it into words, or once the DM was told to make it clear, at latest on the third player message (`PURPOSE_WITHIN`).
- Player states an aim ("we want to…", "let's…"): count restarts. New scene or milestone starts afresh. Results and private receipts do not count.
- DM may drop one light reminder of the overarching plot every six player messages (`REMINDER_EVERY`).
- No urging in `voice`, `setting`, `goal` ("keeps asking for help", "time is running out"): sent with every reply, it comes out in every reply. Put urgency in `threats`.

## How the DM judges what heroes try
Every reply includes each hero's trained skills, languages, senses, spells and casts left, gear, feats (`heroLine` in `feasibility.ts`). Attempts are simple, uncertain, needs something, too big for one step, or impossible. A "no" gives a short reason and what is possible instead. An obvious price is shown once before it is paid. Extraordinary feats need a spell, feat or item that does exactly that, whatever the roll. One message = one stretch of action; slow things take their real time.

Engine enforces training: a check marked `trained` can be rolled only by heroes trained in that skill. Spells and consumables in conversation are paid by the same rules as in a fight (`supplies.ts`): DM names it, engine spends it, rolls healing for heroes, or refuses when the hero lacks it. A ten-minute break restores Focus Points. Other spell effects on the scene are the DM's to narrate, with a check when somebody resists.

Authors: say in `setting` what makes obvious plans hard or impossible (locked door, guard, long drop).

## How checks are set
`checks.ts` decides difficulty. The DM describes; it never gives a number (user, 2027-01-01).
- Things (`target`, `quality`): simple DCs crude 10, ordinary 15, fine 20, superb 30, legendary 40, plus easy/hard/extreme circumstances. No quality = level-based DC once.
- Lores: a fitting Lore is rolled in place of the skill at DC 2 lower. Engine finds it from the check's reason and target; DM can name subjects in `lore`. A named Lore counts only for knowledge, Crafting, Medicine, Survival, and only if a hero has it.
- People resist with Perception (Stealth, Thievery, Deception) or Will (Diplomacy, Intimidation, Performance). Named NPCs use `perceptionDc`/`willDc` where written, else the level-based DC from when first tested. Foes from the scene's list use their own statistics.
- Numbers hold: the save remembers each thing by scene and name. Later tries can be easier, never harder. Locked clues keep their authored floor.
- Odds first: if only a natural 20 would do for the best hero, no roll; DM is told to offer leverage, preparation or another route. If a hero fails only on a natural 1 and the check is not marked `risky`, it succeeds without a roll.
- No retry loops: same skill on the same thing, or for the same purpose, is refused after a failure until a clue learned, a fight, time passing, a changed attitude, leaving the scene, or a `changed` the DM gives.
- Aid: player may pick one helper; battle map's Aid rules (DC 15, same feats and bonus) through `challengeAid.ts`. Interpreted social feats take no help.
- Listed and improvised challenges keep their own numbers.
- Action values: `seek`, `sense-motive` for Perception. With a present `npc`: `lie` (Deception vs Perception), `make-impression` (Diplomacy vs Will), `coerce` (Intimidation vs Will). Missing defenses use the level fallback; authored clue floors still apply. Selects a DC only; special feat effects still need their ownership and interpretation paths.

## Encounter and check limits
Referee checks the final group against the deployed party. XP cost before normalizing awards to four heroes:

|Heroes|Minimum|Ordinary cap|Dangerous cap|Climax cap|
|-|-|-|-|-|
|3|40|70|90|120|
|4|60|90|120|160|
|5|80|110|150|200|

Per extra/missing hero: minimum and ordinary 20, dangerous 30, climax 40. Minimum never below 10. Applies to new Live DM fights. `dangerous:true` for severe threats; only rare, foreshadowed finales also `climax:true`. Never foes more than four levels above the party. Warn and offer alternatives to overwhelming fights; default to ordinary opposition. Referee can trim or downgrade unnamed opponents to fit. Below minimum: narrate without awarding a combat victory; a separate objective (preventing an alarm) can still call for a check.

### Unplanned fights
Unless the campaign is `strict` or the scene has `"maxFights": 0`, the DM may start a fight the author did not plan, including in scenes with no `map` or `foes`. Counts against `maxFights` (1 if unset); winning counts as winning the scene's fight (`won:<scene>`, `afterFight` treasure).
- Map: request may carry `"map"`, an exact id or a few words ("sewers"); `mapChoice.ts` finds the closest in the index. Without it: scene's map, or one that suits `place` and `tags`. Words that match nothing are refused with advice.
- Foes: scene's own first, else bestiary by id or name, within four levels of the party, only creatures the battle map can run. Max 12.
- Balance: same XP budget. Over budget is brought as close to the limit as its foes allow. Named foes stay; unnamed may be left out, and the scene's weakest foe may stand in for a stronger listed one. Bestiary creatures are never swapped.

Result returns to the DM like any other: wounds, rounds, each foe's fate, engine log line.

### What a fight is about, and what comes of it
`stakes.ts` adds these through the battle map's ordinary objectives:
- Goal: default beat the foes. `"goal":"hold"` = four full rounds; `"goal":"reach"` with a `prize` (cutting a captive loose: two successes near the foe farthest from the party). Beating everyone always works too. All count as winning.
- Nerve: once foes are at half strength a hero can offer them their lives (Intimidation or Diplomacy), or drive animals off (Intimidation or Nature), against the highest Will DC among them, once per hero per round, player's choice. Mindless foes never yield, nor `"toTheDeath":true`. Regenerating foes don't offer it: the reviewed regeneration mode runs without objectives.
- Ambush: campaigns require authored `isAmbush`. The standalone tavern accepts `"ambush":true`. Heroes scout or avoid notice through exploration activities.

Afterwards the referee names each foe's end: killed, destroyed (undead, constructs), knocked out, beaten and down, surrendered, driven off, still standing. Defeated does not mean dead (user, 2027-01-01): "beaten and down" = 0 HP, and the DM is told to leave their fate to the heroes. `settleEncounter` reports this as `foes` for every campaign; the record keeps it, so prisoners and escapees can return.

## Exploration and recovery
Scene menu "Exploration and recovery" sets each hero's standing activity. The sheet carries it into combat; DM gets the activity name. Repeated Detect Magic needs at-will access. Picker cannot authorize GM-only deception. A stance alone never opens a clue.

Activity is recorded when the fight is queued; equipment and eligibility rechecked at combat start. Defend needs a usable shield. Repeat a Spell currently carries Shield or Light. Follow the Expert needs a qualified ally using Avoid Notice. Incapacitated scouts grant no initiative bonus.

Search: one secret check per searching hero against eligible hidden foes within 15 feet; changes detection for that hero alone; an unsuccessful sweep stays silent. Hazards use the separate hazard rules. Investigate uses the highest-level foe the investigator can see.

Safe scenes: same menu offers a group break, Treat Wounds, or Repair on a damaged shield, listing eligible actors, targets, cooldowns. Ward Medic: first patient plus additional eligible ones up to the shown limit; one check, one treatment interval, separate cooldowns. Assurance optional, shows the fixed result for the chosen skill before confirmation; healing and damage dice still apply. Both checks can cause damage on a critical failure. Outside safe scenes the DM can confirm a quiet ten-minute group break with a single `break` request. Handlers are the ordinary session recovery ones; other eligible heroes recover in parallel during a full ten-minute interval.

The saved recovery clock advances for breaks, treatment, repair, completed combat rounds, overnight rest, accepted downtime. Combat and hazards start from it; conditions with supported absolute expirations advance with it; turn-based effects stay with combat. Old saves start tracking at the first recorded interval after upgrade. Successful travel advances by the exit's authored duration. Narration alone never spends time; travel grants no break. DM is warned when a route would cross 16 hours awake. The menu counts recovery time since last overnight rest or downtime separately.

Improvised challenges cap at hard and keep at least one option at standard or easier per stage; authored DCs unchanged. Improvised influence uses recorded NPC Perception and Will defenses when available.

Supported portable effects are kept in the story save with original recipients and expiry; active modifiers are projected for exploration, eligible effects restored to heroes and companions entering combat. Permanent roster gets no temporary grants. Daily preparation clears effects that end there.

### Engine slash commands
Messages starting with `/` go straight to the engine (`slashCommands.ts`): no AI call, prompt tokens or chronicle entry. `/help` lists them, including `/status`, `/tasks` (`/todo`, `/clues`), `/npcs`, `/exits`, `/notes`, `/history`, `/remind`, `/done`, `/go`, `/rest`, `/wait`, `/explore`. Campaigns can register their own through `LiveGame.slashCommands`.

## DM Interpreted player abilities
Campaign-scoped narrative choices, not tactical implementations. Catalog: `src/data/compendium/dm-interpreted.json`. DM sees printed rule and approved boundary only for owned feats and ready spells, and sends one `interpret` action with hero and source ID (optional rank for a spell); referee checks the sheet, spends the normal spell resource, then asks the DM to narrate without further engine requests. Ordinary campaigns and tactical cast selections still exclude these DNI sources. Clue gates, encounters, rewards, checks stay engine-owned. No author-side changes needed.

Initial entries: Sign Language, Read Lips, Natural/Bear/Worm/Ooze Empathy, Discreet Inquiry, Prestidigitation, Approximate, Know the Way, Helpful Scribe, Telepathy, Sending, Object Reading, One with Stone. Communication is not control; information is not a locked clue; no persistent inventory or fight bypass. Not implemented: unsupported clauses, including opposed discovery, tactical concealment, difficult lip-reading. Scrolls, staves, fixed grants and unapproved alternate sources keep existing DNI restrictions.

### Interpreted investigation and social actions
That's Odd is restored as an Empiricism grant only in live campaigns (also for a saved Empiricism character with the exact methodology). On entering a new scene the engine queues a narration-only receipt (existing save: prompts on the next live reply) so its owner can notice an already-established, unobvious environmental detail, only when investigating it could matter to the scene. Private, recorded per owner and scene; silence is valid and adds no log entry. DM neither names the feat nor invents a detail, opens a clue or exposes a hidden explanation. Immediate pursuit is narrative; no tactical lead bonuses.

Charming Liar, Group Impression, Group Coercion, Pickpocket, Green Empathy use the same request, but social actions open an engine-owned pending check. Only the owning hero rolls; one die compared separately with each present NPC's Will or Perception DC, with printed proficiency limits. NPCs may have positive integer `willDc`, `perceptionDc`; otherwise the existing party-level DC.
- Group Impression and eligible Green Empathy impressions change attitudes.
- Charming Liar improves one chosen listener only on a critical success, once per scene (conservative conversation boundary).
- Group Coercion gives temporary compliance, not friendship. Leaving the scene or resting ends it and makes the target at least unfriendly; failure makes them at least unfriendly immediately; critical failure makes them hostile and blocks that hero's Coercion for seven rests.
- Pickpocket only narrates possession/concealment of the established mundane object out of combat; inventory and reward gates stay separate.
- Green Empathy permits simple communication and stacks the +2 circumstance bonus for eligible Requests through the shared skill engine; tag plant/fungus NPCs `plant` or `fungus`.
- Repeated checks against the same target are limited per scene. No automatic clue, reward or combat benefit.

## Sessions and narrative downtime
Campaigns have numbered play sessions independent of arcs and milestones. End Session is in the Scene menu, away from Send. Once outstanding actions are settled, one narration-only call gives a factual journal recap, short closing and grounded opening for next time. Flow: closing → Return Home → reenter to read recap and opening → Begin Next Session (opening joins the transcript). If the DM reply is unavailable or malformed, local location-based narration is used. Ending a session changes no game time, health, XP, rewards or story progress. Older saves begin at Session 1.

At natural lulls the DM may propose a 1–14 day montage in a safe scene; the player explicitly accepts or declines. Acceptance applies nightly recovery/preparations per day and advances rest-triggered threats and social days. DM may offer a project window when facilities and jobs are available: each hero gets that many days in Home → Downtime & Vault, with normal costs, checks, ownership, per-character day ledger. Recovery is already settled, so no second Recovery project. Finish Downtime & Resume closes the window, returns recorded project summaries to the DM, moves to the next meaningful moment. Unspent days expire. Ending a real-world session grants no project window. Gaps: narrative-only project reservations still need adjudication; montage does not certify exact elapsed-time mechanics for afflictions or spell-learning cooldowns.

## What is sent when
- Player's message: full rules, but only requests that could be granted now (`possible` in `campaign.ts`); no fight left = nothing about fights, nothing to cast = nothing about casting.
- Result (check, fight, challenge, spent item): short prompt, about a third of full size. No rules for judging attempts, no plans, hero lines cut to who they are and how they are doing. Locked clues, people, speech rules stay.
- Heroes: full sheet only while in play (spoke or named in the last two player messages, just named by the engine, or the message mentions something only their full sheet lists). Others as highlights: condition, best skills, ready spells, notable gear, known feats (`highlightsOf` in `feasibility.ts`); DM is told highlights are not everything.
- Plain failed search or read of a person: not sent; the game writes one line (`quietLine` in `referee.ts`). Critical failures, and failures at anything else, go to the DM because they change the situation.
- Private receipt: allows no requests. Look-up: answers the player, gets full rules.

New request: describe in `ASK`, condition in `possible`, list in `sceneRequests`; in `resultRequests` only if a result can lead straight to it.

### Repeated text
A message opens with two turns marked `fixed`, then play, then the situation now:
1. Rules, premise, plot: must read the same in every scene, so nothing in them may depend on the scene.
2. Requests this scene allows.

On GPT-5.6 and later the Android app puts a cache breakpoint after each (`PromptRequest.java`; https://developers.openai.com/api/docs/guides/prompt-caching). Older models find repeats by themselves. In credits, repeated text costs 5–10% of the normal rate (https://learn.chatgpt.com/docs/pricing?surface=app). OpenAI does not say whether a plan's included allowance counts it the same way, or whether plan sign-in accepts breakpoints (https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations). If refused, the app asks once more without them and leaves them off for that model until it restarts.

Scene menu shows what ChatGPT counted, how much it recognised as a repeat, and whether markers were refused. Claude's `sample` has no such setting and reports no counts.

## How the DM remembers
DM starts every reply knowing only what is put in front of it.
1. Always sent: premise, plot, arc, scene, its plans, active threats, party, last 16 messages, short digest of anything older not in a recap yet, newest two recaps and two chapter summaries, player-pinned notes.
2. When relevant: up to 14 notes, about 900 tokens; clues from earlier scenes; the game's own record about this place, its people, whoever is being talked about.
3. Kept, not sent: everything else. DM can look a note up for one extra reply.

The game's own record (`chronicle.ts`, no AI) files every line the referee announces (clues, checks with reason, fights, challenges, attitudes, treasure, travel, rest, anything new) by place and person; everybody who speaks, where last seen, and the manner an invented person was given, so they sound the same on return. A promise in the player's words ("we promise to…", "you have our word") becomes an open note. Player reads it under "What has happened" in the scene menu. Older saves start it from what their log still shows.

DM notes are only for what the game cannot know: inventions, wants, debts, jokes. "Fenn" and "Old Fenn" share one note. Kinds: person, place, faction, item, promise, thread, fact, recap, chapter; plus tags and weight 1–3. Every 48 or so entries the DM writes up older play and reviews plans; at arc end also a chapter summary.

Choosing notes (scene menu switch):
- Matched by words (default): compares tags and words with the moment; newest player message and rare words count more; notes naming what the best matches are about come along. Free, instant, can miss very indirect references.
- AI-picked: small extra AI call reads titles and tags. Slower, uses more of the player's limit, starts once there are 8 notes.
- Compare over the same campaign: how often the DM forgets, the "had to look something up" count, the token count.

Player can pin or delete any note. Authors only need good `tags` on scenes and NPCs. Saves live in the player's browser on that device, included in device backup.

## Building it
`VITE_LIVE_DM=1 WAYFINDER_BASE=./ bunx vite build` makes the Claude artifact version. Publish with the `sample` capability; upload only the art it needs. `src/lib/liveDm/connection.ts` is the only file that knows about Claude; another AI service needs only another connection there.

Providers: DM interface is provider-independent; all share campaigns, saved conversation, referee. Claude artifacts use the original sample connection, as do web apps without the native host. Experimental native Android host (../tools/android-live-dm/README.md): official ChatGPT plan authorization, native streaming bridge; not device-certified yet.

Code, all in `src/lib/liveDm/`: `campaign.ts` (format, travel, plans, threats, prompt, checker), `activities.ts` (challenges), `rewards.ts` (loot, gold, XP, levels, rest), `register.ts` (joins campaigns to Home), `chronicle.ts` (own record), `agenda.ts` (next step, triggers, rhythm), `notebook.ts` (DM notes), `speech.ts`, `pacing.ts` (how often the DM points to the plot), `feasibility.ts` (what heroes can try), `supplies.ts` (spells/items in conversation), `referee.ts` (checks, fights, attitudes), `checks.ts` (difficulty), `stakes.ts` (fight goals, endings), `campaignGame.ts` (joins them to the screen). Tests: `bun test tests/live-dm-tavern.test.ts tests/live-dm-campaign.test.ts`.

## Known limits
- Invented challenges use normal rules at simple settings; write a listed challenge when a moment matters to the plot.
- Leaving a hazard half-way and reloading restarts it. The other three keep their place.
- Ready-made heroes exist for levels 1 and 2; starting higher needs an imported party.
- Maps come from the battlemap index. A map used by a fight brings that fight's walls and starting squares; every other map has ground read from the picture (`*BattleMapTerrain.ts` in `src/data`, `sunbough/terrain` for Sunbough Books 3–5). Squares are only where each side gathers: up to 12 foes of any size are placed around them on safe, level ground (`spawnPlacement.ts`). Five tight World Beneath maps have no such space for a Gargantuan creature.
- Loot found mid-scene reaches packs or vault at once; shopping and handing out vault items happen on Home.

## Prompt for an AI helping you write
> Read `AGENTS.md` and `docs/LIVE_DM_CAMPAIGNS.md` in the repository. Write a live DM campaign called [title] for levels [x to y]: [your idea in a few sentences]. Length: [short, medium or long]. First show me an outline: the central plot, the twists, the arcs with their levels, the threats, the main NPCs, and the scenes of the first two arcs. Once I approve it, write the JSON in `src/data/liveCampaigns/[id]/`, using only creature, map, item and portrait ids found with the lookup commands. Give every NPC `speech` settings, mostly short and plain, and make people in the same scene differ. Keep twists out of `plot`, `voice`, `setting`, `goal` and `topic`. Run the check command until it passes and its notes about treasure and levels make sense.
