# Writing a live DM campaign

See the [shared Live DM improvement plan](LIVE_DM_PLAN.md) for referee, campaign and narration priorities.

A live campaign is a skeleton the AI DM improvises around. You write JSON; no code changes are needed. The rules engine still rolls every die and keeps every secret.

## Exploration and recovery

Open **Exploration and recovery** in the scene menu to choose each hero's standing activity between actions. The sheet carries it into combat and the DM receives the activity name. Repeated Detect Magic requires at-will access. The picker cannot authorize GM-only deception. A stance alone never opens a clue.

The fight records each hero’s activity when it is queued. The engine rechecks current equipment and eligibility when combat starts. Defend needs a usable shield. Repeat a Spell currently carries Shield or Light. Follow the Expert needs a qualified ally using Avoid Notice. Incapacitated scouts cannot grant initiative bonuses.

Search uses one secret check per searching hero against eligible hidden foes within 15 feet. It changes detection for that hero alone. An unsuccessful sweep stays silent. Resolve hazards through the separate hazard rules. Investigate uses the highest-level foe the investigator can see.

In a safe campaign scene, open **Exploration and recovery** and select a group break, Treat Wounds, or Repair on a damaged shield. For Ward Medic, select a first patient and tick additional eligible patients up to the displayed limit. They share one check and one treatment interval. Each patient has a separate cooldown. Assurance is optional and shows the fixed check result for the chosen skill before confirmation. Healing and damage dice still apply. Both checks can cause damage on a critical failure. The menu lists eligible actors and targets and shows treatment cooldowns. Outside safe scenes the DM can confirm a quiet ten-minute group break using a single `break` request. These local actions use the ordinary session recovery handlers. Other eligible heroes recover in parallel during a full ten-minute interval.

The saved recovery clock advances for breaks, treatment, repair, completed combat rounds, overnight rest and accepted downtime. Combat and hazards start from that clock. Conditions with supported absolute expirations advance with it. Turn-based effects stay with combat. Old saves start tracking at the first recorded interval after upgrade. Successful travel advances time by the exit’s authored duration. Narration alone never spends time. Travel does not grant a break. The DM receives a warning when a route would cross 16 hours awake. The menu counts recovery time since the last overnight rest or downtime separately.

Improvised challenges cap difficulty at hard and retain at least one option at standard or easier per stage. Authored DCs remain unchanged. Improvised influence uses recorded NPC Perception and Will defenses when available.

The engine keeps supported portable effects in the story save with their original recipients and expiration times. It projects active modifiers for exploration and restores eligible effects to heroes and companions entering combat. The permanent roster receives no temporary grants. Daily preparation clears effects that end at that boundary.

### Engine slash commands
Messages starting with `/` route straight to the rules engine (`slashCommands.ts`) without calling the AI, adding prompt tokens, or filing chronicle clutter. `/help` lists available commands, including `/status`, `/tasks` (`/todo`, `/clues`), `/npcs`, `/exits`, `/notes`, `/history`, `/remind`, `/done`, `/go`, `/rest`, `/wait`, and `/explore`. Campaigns can also register custom engine commands through `LiveGame.slashCommands`.

## Encounter and check limits

The shared referee checks the final group against the deployed party. The table gives encounter costs before normalizing awards to four heroes.

| Heroes | Minimum | Ordinary cap | Dangerous cap | Climax cap |
|---|---:|---:|---:|---:|
| 3 | 40 | 70 | 90 | 120 |
| 4 | 60 | 90 | 120 | 160 |
| 5 | 80 | 110 | 150 | 200 |

Adjust minimum and ordinary by 20 per extra or missing hero, dangerous by 30 and climax by 40. The minimum never drops below 10. These limits govern new Live DM fights. Use `dangerous:true` for severe threats. Only rare, foreshadowed finales should also set `climax:true`. Never propose foes more than four levels above the party. Warn and offer alternatives to overwhelming fights. Use ordinary opposition as the default. The referee can trim or downgrade unnamed opponents to fit. Below the minimum, narrate the situation without awarding a combat victory. A separate objective like preventing an alarm can still call for a check.

For ordinary check requests, use `action` values `seek` or `sense-motive` for Perception when applicable. With a present `npc`, use `lie` (Deception vs Perception), `make-impression` (Diplomacy vs Will) or `coerce` (Intimidation vs Will) to select the defense. Missing defenses use the existing level fallback. Authored clue floors still apply. This selects a DC only. Special feat effects still require their existing ownership and interpretation paths.


**Status:** live campaigns exist only in builds made with `VITE_LIVE_DM=1`. Every other build leaves the code out entirely, so the normal game stays offline. `AGENTS.md` allows live AI in this area; `scripts/live-ai-allowed.json` lists it and `scripts/check-no-live-ai.mjs` enforces it.

A live campaign is an ordinary campaign save. It is started from Home, has its own roster, treasury, vault, shop, downtime and level-up, and is included in device backups.

### How checks are set

`checks.ts` decides how hard a check is. The DM describes; it never gives a number (user, 2027-01-01).

- **Things** (`target`, `quality`) use the simple DCs: crude 10, ordinary 15, fine 20, superb 30, legendary 40, with easy, hard or extreme circumstances on top. A thing without a quality gets a level-based DC once.
- **Lores**: a hero with a Lore that fits rolls it in place of the skill at a DC 2 lower. The engine finds it from the check's reason and target, and the DM can name subjects in `lore`. A named Lore only counts for knowledge, Crafting, Medicine and Survival, and only if a hero has it.
- **People** resist with Perception (Stealth, Thievery, Deception) or Will (Diplomacy, Intimidation, Performance). Named NPCs use `perceptionDc` and `willDc` where written, otherwise the level-based DC from when they were first tested. Foes from the scene's list use their own statistics.
- **Numbers hold.** The save remembers each thing by scene and name. A later try can be easier, never harder. Locked clues still keep their authored floor.
- **Odds first.** If only a natural 20 would do for the best hero, no roll is offered and the DM is told to offer leverage, preparation or another route. If a hero fails only on a natural 1 and the DM has not marked the check `risky`, it succeeds without a roll.
- **No retry loops.** The same skill on the same thing, or for the same purpose, is refused after a failure. Learning a clue, a fight, time passing, a changed attitude or leaving the scene lifts that. So does a `changed` the DM gives.
- **Aid.** The player may pick one hero to help. It uses the battle map's Aid rules (DC 15, same feats and bonus) through `challengeAid.ts`. Interpreted social feats take no help.

Listed and improvised challenges keep their own numbers.

### Unplanned fights

Unless the campaign is `strict` or the scene has `"maxFights": 0`, the DM may start a fight the author did not plan, including in scenes with no `map` or `foes`. It counts against the scene's `maxFights` (1 if unset) like any other fight, and winning it counts as winning the scene's fight (`won:<scene>`, `afterFight` treasure).

- **Map.** The request may carry `"map"`: an exact map id, or a few words such as "sewers". `mapChoice.ts` finds the closest map in the index. Without it, the fight uses the scene's map, or one that suits the scene's `place` and `tags`. Words that match nothing are refused with advice.
- **Foes.** The scene's own foes come first. Any other entry is looked up in the bestiary by id or name, within four levels of the party, and only among creatures the battle map can run. At most 12 foes.
- **Balance.** The same XP budget applies. A fight over budget is brought as close to the limit as its foes allow. Named foes stay. Unnamed ones may be left out, and the scene's weakest foe may stand in for a stronger listed one. Bestiary creatures are never swapped.

The result returns to the DM like any other: wounds, rounds, each foe's fate and the engine's log line.

### What a fight is about, and what comes of it

`stakes.ts` adds these to the encounter through the battle map's ordinary objectives:

- **Goal.** By default the foes must be beaten. The DM can ask for `"goal":"hold"` (four full rounds) or `"goal":"reach"` with a `prize`, such as cutting a captive loose (two successes near the foe farthest from the party). Beating everyone always works too. All of these count as winning the fight.
- **Nerve.** Once the foes are down to half their strength, a hero can offer them their lives (Intimidation or Diplomacy), or drive animals off (Intimidation or Nature), against the highest Will DC among them. Each hero can try once a round. It is the player's choice. Mindless foes never yield, nor do those the DM marks `"toTheDeath":true`. Regenerating foes don't offer it, because the reviewed regeneration mode runs without objectives.
- **Ambush.** Campaign ambushes require the authored `isAmbush` flag. The standalone tavern accepts `"ambush":true`. Heroes scout or avoid notice through their exploration activities.

Afterwards the referee names how each foe ended: killed, destroyed (undead and constructs), knocked out, beaten and down, surrendered, driven off or still standing. **Defeated does not mean dead** (user, 2027-01-01): "beaten and down" is 0 Hit Points, and the DM is told to leave those foes' fate to the heroes. `settleEncounter` reports this as `foes` for every campaign. The record keeps it, so prisoners and escapees can return.

## Connection providers

The DM interface remains provider-independent. Claude artifacts use the original sample connection; the experimental [native Android host](../tools/android-live-dm/README.md) uses official ChatGPT plan authorization and a native streaming bridge. Web apps without the native host still use Claude. All providers share the same authored campaigns, saved conversation and referee. The Android connection is not device-certified yet.

## DM Interpreted player abilities
These are campaign-scoped narrative choices, not tactical implementations. The exact source catalog is `src/data/compendium/dm-interpreted.json`. The live DM sees the printed rule and the approved boundary only for owned feats and ready spells. It requests one `interpret` action with hero and source ID (optional rank for a spell); the referee checks the sheet and spends the normal spell resource, then asks the DM to narrate the result without further engine requests. Ordinary campaigns and tactical cast selections still exclude these DNI sources. Authored clue gates, encounters, rewards and checks remain engine-owned. No author-side scene changes are needed.

The initial entries cover Sign Language, Read Lips, Natural/Bear/Worm/Ooze Empathy, Discreet Inquiry, Prestidigitation, Approximate, Know the Way, Helpful Scribe, Telepathy, Sending, Object Reading and One with Stone. Their boundaries are explicit: communication is not control; information is not a locked clue; no persistent inventory or fight bypass. Unsupported clauses (including opposed discovery, tactical concealment, and difficult lip-reading) are not implemented. Scrolls, staves, fixed grants and any unapproved alternate source retain existing DNI restrictions.

### Interpreted investigation and social actions
That's Odd is restored as an Empiricism grant only in live campaigns. On entering a new scene, the engine queues a narration-only receipt (or prompts on the next live reply for an existing save), so its owner can notice an already-established, unobvious environmental detail only when investigating it could matter to the scene. The receipt is private and recorded per owner and scene; silence is valid and adds no log entry, and the DM neither names the feat nor invents a detail, opens a clue, or exposes a hidden explanation. A previously saved Empiricism character with the exact methodology also has this entitlement. Immediate pursuit is narrative; tactical lead bonuses are not introduced.

Charming Liar, Group Impression, Group Coercion, Pickpocket and Green Empathy use the same standalone interpretation request but social actions open an engine-owned pending check. Only the owning hero rolls. One die is compared separately against each present NPC's Will or Perception DC, with the printed proficiency limits; authors may supply positive integer `willDc` and `perceptionDc` on NPC records, otherwise the existing party-level DC is used. Group Impression and eligible Green Empathy impressions change attitudes; Charming Liar improves one chosen listener only on a critical success and once per scene (conservative conversation boundary). Group Coercion yields temporary compliance, not friendship. Leaving the scene or resting ends compliance and makes the target at least unfriendly; failure makes them at least unfriendly immediately, critical failure makes them hostile and blocks that hero’s Coercion for seven rests. Pickpocket only narrates the established mundane object's possession/concealment out of combat; inventory and reward gates remain separate. Green Empathy permits simple communication and stacks the +2 circumstance bonus for eligible Requests through the shared skill engine; tag authored plant/fungus NPCs with `plant` or `fungus`. Repeated checks against the same target are limited per scene; no automatic clue, reward, or combat benefit.

## Start here
1. Copy `src/data/liveCampaigns/example-gull-rock/` to a new folder named after your campaign's id.
2. Edit `campaign.json`, then write one file per scene in `scenes/`. Each file name must match the scene's `id`.
3. Run `bun scripts/live-campaign.ts check <id>` until it says `ready to play`. It finds typos, unreachable scenes, clues nobody can learn, and foes that cannot fight yet.
4. Delete the example folder when you no longer need it.

Never invent ids. Look them up. For new campaign-only portraits, place the supplied art in the campaign’s `portraits/` folder, register a stable namespaced key in `src/lib/liveDm/portraitCatalog.ts`, then use the key returned by the portraits command. Existing shared NPC portraits remain available; campaign-only images stay out of ordinary builds.

| Need | Command |
| --- | --- |
| Battle maps | `bun scripts/live-campaign.ts maps [words]` |
| Creatures that work in fights | `bun scripts/live-campaign.ts creatures <min level> <max level> [words]` |
| Loot | `bun scripts/live-campaign.ts items <max level> [words]` |
| NPC portraits | `bun scripts/live-campaign.ts portraits` |

## campaign.json
| Field | Meaning |
| --- | --- |
| `id`, `title`, `levelRange` | `id` uses lower-case letters, digits and hyphens |
| `tone`, `improvLevel` | One or two sentences on style. Optional `improvLevel`: `open` (default), `guided` (canon-faithful, minor colour) or `strict`. Only `strict` holds fights to the authored maps and foes |
| `premise` | What everyone knows |
| `plot` | The central story underneath everything. **The DM reads this from the first message, so leave out twists.** Put those in clues |
| `startScene` | Id of the first scene |
| `factions` | Optional: `id`, `name`, and `start` (-2 hostile to +2 helpful, default 0). Choices and `reputation` requests shift standings; `faction:<id>=<attitude>` works in `if`/`needs` |
| `npcs` | `id`, `name`, `role`, `voice` (who they are), `speech` (how they talk, see below), and optionally `start` (hostile, unfriendly, indifferent, friendly, helpful), `portrait`, `hiddenUntil` (clue or condition), `willDc`, `perceptionDc`, `tags` |
| `arcs` | The medium-term story, in order: `id`, `title` (shown to the player), `levels`, `goal`, `stakes` (what happens if nobody acts) |
| `threats` | Optional. Trouble that moves on its own: `id`, `title`, `steps`, `stoppedBy` (clues or conditions), `onRest` (moves each time the party sleeps), `onFight` (moves when a tactical fight ends). Others move when the DM says so, or by themselves when the party first reaches a new scene and no threat has moved for 24 replies; that never takes a threat further than its share of the arcs so far. The DM sees a step only once it is reached |
| `milestones` | `id`, `title`, `needs` (clues or conditions), and `levelUp` or `xp`. They complete by themselves |
| `advancement` | `milestone` (default): each `levelUp` milestone earns one level. `xp`: fights pay their XP, clues 10, milestones their `xp` (80 if unset) |
| `startingGold` | Party treasury at the start, 24 gp if left out |

`premise` and `plot` are sent with every reply. Keep them under 1,800 characters together. An NPC's `voice` is visible to the DM whenever they are in the scene, so keep secrets out of it too.

### How people talk
Without firm settings, a live DM makes everybody wordy and poetic. `speech` fixes how one person talks in every scene:

| Field | Choices |
|---|---|
| `length` | `clipped`, `brief`, `average`, `talkative` |
| `style` | `blunt`, `plain`, `formal`, `technical`, `colourful` |
| `openness` | `open`, `guarded`, `evasive` |
| `mood` | `cold`, `even`, `warm`, `nervous`, `cheerful`, `sour`, `deadpan` |
| `quirk` | One habit, used now and then (optional) |
| `sample` | One or two lines they might say (optional, but the strongest guide of all) |

- Keep most people `clipped`, `brief` or `average`, and `blunt` or `plain`. Save `talkative` and `colourful` for about one person in four.
- People who share a scene should differ in at least two settings.
- Keep `voice` to facts about the person. Write it, and every `sample`, `opening` and `narration`, as plainly as you want the DM to sound: it copies what it reads.
- People the DM invents are given varied settings by the game.

## A scene file
| Field | Meaning |
| --- | --- |
| `id`, `title`, `place` | `title` and `place` are shown to the player |
| `arc` | Id of the arc this scene belongs to |
| `tags` | Words that bring back related notes: names, places, themes |
| `opening` | Shown on first arrival. Speech goes on its own line: `[Name] "Words."` |
| `setting`, `goal` | For the DM: what is true here, and what the scene is for. No secrets |
| `people` | Ids of NPCs present |
| `clues` | See below. May be empty |
| `exits` | `to`, `label`, and optionally `needs` (clue ids that open it) and `travelMinutes` (whole minutes from 0 to 1440, default 0). Each direction is independent. Optional `terrain` and `waypoint` control walking pace and interruptions. |
| `exits[].terrain` | Omit for fixed durations. For walking, give the normal-ground duration at Speed 25. Use `normal`, `difficult` or `greater` to multiply by 1, 2 or 3, then scale by 25 divided by the slowest party travel Speed and round up to whole minutes. |
| `exits[].waypoint` | Optional short observation and choice, up to 180 characters, following “After … on the road, ”. Use on routes of at least two minutes. At halfway, the player continues or retraces the outward leg at the same cost. For a location with checks or combat, use a separate scene. |
| `isAmbush`, `hasSpectators` | Optional booleans on combat scenes. Set only when the situation applies to every fight there. Ambushers use the shared Stealth and detection rules. Spectators enable eligible Gladiator abilities. Map names and DM prose cannot activate these flags. |
| `map`, `foes`, `maxFights` | The scene's planned fights. Leave `map` and `foes` out where none is planned, and set `maxFights` to 0 where fighting must never break out (see [Unplanned fights](#unplanned-fights)). `foes` maps a short key to `creature` (id) and `name`. `maxFights` defaults to 1 per scene across all visits. Victories and defeats both count. The checker warns when the map lacks enough enemy positions for any legal combination at an arc level for four heroes. During play, the DM sees only foes that can fit a legal group for the current party |
| `defeat`, `defeatClues` | What losing leads to. Losing should move the story on |
| `loot` | See below |
| `activities` | Influence, chase, infiltration and hazard scenes. See Challenges below |
| `safe` | `true` where the party can sleep and make daily preparations, by the normal rules |
| `ending` | `true` on a scene where the campaign can end |

### Clues are how secrets work
```json
{"id": "keeper-debt", "topic": "Why Sela suspects the keeper.", "ease": "standard",
 "teller": "sela", "needs": "an-earlier-clue-id",
 "truth": "What the DM is told once it is earned.", "known": "One line for the player's own list."}
```
- `topic` is all the DM sees while the clue is locked. It must not give the answer away.
- A clue opens through a successful check, or when its `teller` is Friendly or better and tells the party.
- `ease` (easy, standard, hard) is the lowest difficulty allowed. `needs` and `teller` are optional.
- Clue ids must be unique in the whole campaign.
- Put anything the story cannot do without behind a `teller` or `defeatClues` as well as a check, so bad dice never end the campaign.

### Loot
```json
{"id": "lookout-purse", "where": "The lookouts' satchel, left by their boat", "gold": 18,
 "items": [{"equipment": "equipment:2RuepCemJhrpKKao", "quantity": 2}], "afterFight": true}
```
- The DM sees `where`, never the contents. `needs` (clue ids) and `afterFight` are optional locks.
- Gold goes to the party treasury. Consumables go into packs. Lasting items wait in the vault for the player to hand out.
- The DM can also give small rewards of its own (pay, gifts, pockets). The engine allows only common items of a suitable level, up to a quarter of the normal treasure for each party level. Place the rest yourself; the checker compares each arc with the usual total.

### Challenges
`activities` holds the same influence, chase and infiltration scenes the other campaigns use, plus hazards. The DM decides when one begins, the player plays it on the normal screen, and the DM is told how it went. Each can be played once; if the player declines, it stays available.

| Field | Meaning |
|---|---|
| `id`, `kind`, `title` | `kind` is `influence`, `chase`, `infiltration` or `hazard` |
| `when` | Tells the DM when to begin it. The DM can always read this, so no secrets |
| `needs` | Clues that must be known first (optional) |
| `win`, `lose` | Clues in this scene opened by success or failure (optional) |
| `xp` | Only used in XP campaigns; there is a sensible default |
| `scene` | The scene itself, in the format of `InfluenceScene`, `ChaseScene` or `InfiltrationScene` in `src/types/pf2e/narrative.ts`. Leave out ids of next scenes, `location`, and the win and lose flags: they are filled in |

- **Influence:** `setsFlag` on a threshold can be a clue id, which opens that clue. Use the NPC's own `id` so success also earns their goodwill.
- **Hazard:** `scene` has `narration`, `options` (ways to deal with it: `id`, `label`, `skill`, `dc`) and `trap` (the `SceneTrap` format). A failed try leaves it armed, a critical failure sets it off.
- **Infiltration:** loot marked on its obstacles goes to the party.

`example-gull-rock` has a chase, a hazard and an influence scene to copy. The DM may also invent one challenge of its own in each scene; the engine sets its numbers from the party's level.

### Big choices, and how the story changes

When the player makes a choice that changes the story for good (who is spared, killed, freed, betrayed or backed), the DM records it in one sentence. Everyday choices are not recorded. The player sees each one under **Your big decisions** and can take back one the DM got wrong, which also undoes what followed from it.

Each decision may say what has become of a person: `dead`, `captured`, `gone`, `ally`, `enemy`, or `free` to lift an earlier one. The game holds to it. The dead stay dead, and someone dead, captured or gone is left out of later scenes, along with the opening lines that show them and the challenges that need them. A prisoner stays in the scene where they were taken. A named person killed on the battle map is recorded by the game; anyone merely beaten is left for the story to settle. If a lost person was the `teller` of a clue, the DM is told to let a letter, a witness or belongings hold it, so the clue can still be found.

You can write your own branches into a scene:

```json
"choices": [{ "id": "brann-fate", "when": "What becomes of Brann once the checkpoint is broken.",
  "options": {
    "recruited": { "text": "The party gave Brann a second chance.", "people": { "brann": "ally" } },
    "handed-over": { "text": "The party handed Brann to the town.", "people": { "brann": "captured" } } } }],
"peopleIf": [{ "id": "brann", "if": ["choice:brann-fate=recruited"] }],
"variants": [{ "if": ["choice:brann-fate=recruited"], "opening": "Brann waits beside the cart.", "setting": "He can win the raiders a hearing." }]
```

- `if` and `needs` take conditions that must all hold. They work on clues, exits, loot, challenges, foes, encounters, choices, variants, milestones and threats.
- A condition is a clue id, `choice:<id>=<option>`, `choice:<id>`, `npc:<id>=<status>`, `won:<scene>`, `visited:<scene>`, `played:<activity>[=won|lost]`, `has:<equipmentId>`, or `faction:<id>=<attitude>`. Put `!` in front for the opposite.
- Authored `encounters` on a scene define named rosters (`foes`, optional `npcId`, `dangerous`, `climax`, `toTheDeath`, `goal`) triggered via `{"do":"fight","encounter":"id"}`. Explicit `npcId` on `foes` or `encounters` links battle-map deaths deterministically.
- Clues may specify optional `cover` (what appears true while locked), fixed `dc`, allowed `skills`, `trained`, `tags`, and `passiveActivity` (`Search`, `Detect Magic`, or `Scout`) for automatic secret discovery on scene entry.
- Every variant whose conditions hold is used. Its opening and setting are added to the scene's own, and its `goal` replaces the scene's.
- `peopleIf` brings somebody in, even one who would otherwise be away, such as a prisoner in the watchhouse.

`check` walks the story once for every option and once for every person lost, one at a time, and names any choice that makes the ending or a milestone unreachable. It does not try combinations.

**A clever plan can settle a scene early.** Right after a success, the DM may mark an unvisited scene directly ahead as settled. The clues the story stands on are learned, the ways onward open, and the scene has no fights if the party visits later. Its milestones pay once as always, and its treasure and other clues stay where they are. Set `"mustPlay": true` on a scene that may not be passed over. Endings never can be.

## Planning a longer campaign
| Horizon | You write | The DM keeps |
| --- | --- | --- |
| Long | `plot`, `milestones`, `threats` | Up to 4 long plans |
| Medium | One `arc` per level or two | Up to 4 medium plans |
| Short | Each scene's `goal` | Up to 4 short plans |

The DM sees its plans as it plays and reviews them whenever it writes up notes. Its plans never override yours.

The game does the structural planning itself (`agenda.ts`), from your milestones, clues and exits:
- **Next step:** the next milestone within reach, and either the clue here or the open exit that leads towards it. It never mentions a clue from another scene.
- **What a clue is for:** each locked clue here says which milestone, exit, treasure or clue it leads to.
- **Plans with a trigger:** the DM can give a plan a `when` (a scene, person or clue id, or a few words). The game keeps it out of the way until that comes up, then hands it back. Short plans lapse after 20 replies and medium ones with their arc.
- **Rhythm:** a note when play has gone 14 replies without a check, challenge or fight, or has had two fights close together.
- **Unfinished matters:** every seventh reply, one open promise or thread that nobody has mentioned lately, oldest first.

- **Short campaign:** 1 arc, 5 to 8 scenes, 1 or 2 levels.
- **Medium:** 3 arcs, 15 to 25 scenes, 3 to 5 levels.
- **Long:** 5 to 10 arcs, 40 or more scenes. Write two arcs, play them, then write the next around what happened. Adding scenes and arcs later does not harm a save, but never rename an id somebody has already reached.
- Give each arc a different kind of trouble, one returning character, and a change the player can see.
- Let at least one `threat` run across several arcs.

## What makes a good scene
- One clear goal, two to four clues, one or two named people with different voices.
- Write situations, not scripts. Say what people want and are afraid of, not what the heroes will do.
- About 100 to 250 words for `opening` and `setting` together. Everything in the current scene is sent with every reply.

## How hard the DM steers
The player leads. Each scene also has a purpose, separate from the overarching plot: one concrete thing the party could do here. The game follows it itself (`trackPurpose` in `pacing.ts`), so the DM reports nothing and no extra AI reply is spent on it.

- The purpose is the scene's `goal` while a clue here still leads somewhere, and after that the exit that leads on. Write `goal` as something the heroes could be asked to do.
- It counts as clear once somebody has put it into words, or once the DM has been told to make it clear. That happens on the third player message at the latest (`PURPOSE_WITHIN`).
- When the player states an aim of their own ("we want to…", "let's…"), the count starts again.
- A new scene or a milestone starts afresh. Results and private receipts do not count.

The DM may still drop one light reminder of the overarching plot every six player messages (`REMINDER_EVERY`).

- Do not write urging into `voice`, `setting` or `goal` ("keeps asking for help", "time is running out"). It is sent with every reply and comes out in every reply.
- Put urgency in `threats`, which move on their own.

## How the DM judges what heroes try
Every reply includes each hero's trained skills, languages, senses, spells and casts left, gear and feats (`heroLine` in `feasibility.ts`). The DM sorts each attempt into simple, uncertain, needs something, too big for one step, or impossible. A "no" comes with a short reason and what is possible instead. An obvious price is shown once before it is paid. Extraordinary feats need a spell, feat or item that does exactly that, whatever the roll. One message covers one stretch of action, and slow things take their real time.

The engine enforces training: a check marked `trained` can be rolled only by heroes trained in that skill. Spells and consumables used in conversation are paid for by the same rules as in a fight (`supplies.ts`): the DM names the spell or item, and the engine spends it, rolls healing for heroes, or refuses when the hero does not have it. A ten-minute break brings back Focus Points. Other effects of a spell on the scene are the DM's to narrate, with a check when somebody resists.

Authors: say in `setting` what makes the obvious plans hard or impossible, such as a locked door, a guard or a long drop.

## Sessions and narrative downtime

Full live campaigns have numbered play sessions independent of arcs and milestones. The quiet **End Session** action lives in the Scene menu, away from Send. Once outstanding actions are settled, the DM produces a factual journal recap, a short closing passage and a grounded opening passage for next time in one narration-only call. Read the closing and choose **Return Home**; reenter the campaign to read the recap and opening, then **Begin Next Session**. The opening is added to the transcript. If the DM reply is unavailable or malformed, local location-based narration keeps the transition usable. No game time, health, XP, rewards or story progress change merely because a real-world session ends. Older saves begin at Session 1.

At natural lulls the DM may propose a 1–14 day montage in a safe scene. The player explicitly accepts or declines; acceptance applies normal nightly recovery/preparations for each day and advances rest-triggered threats and social days. The DM may offer a project window when appropriate facilities and jobs are available. Each hero gets that number of days in the existing Home → Downtime & Vault system, with its normal costs, checks, ownership and per-character day ledger. Recovery is already settled during the montage, so a second Recovery project is not available. Finish Downtime & Resume closes the window, returns recorded project summaries to the DM and moves straight to the next meaningful moment. Unspent days expire. Ending a real-world session does not grant a project window. Narrative-only project reservations still need adjudication; the live montage does not yet certify exact absolute elapsed-time mechanics for afflictions or spell-learning cooldowns.

## What is sent when
- **A player's message** gets the full rules, but only the requests that could be granted now. A scene with no fight left says nothing about fights, and a party with nothing to cast says nothing about casting (`possible` in `campaign.ts`).
- **A result** (a check, fight, challenge or spent item) gets a short prompt: no rules for judging attempts, no plans, and hero lines cut down to who they are and how they are doing. Locked clues, people and speech rules stay. It is about a third of the full size.
- **Heroes** come as a full sheet only while they are in play: they spoke or were named in the last two player messages, the engine just named them, or the message mentions something only their full sheet lists. Everybody else comes as highlights: condition, best skills, ready spells, notable gear and known feats (`highlightsOf` in `feasibility.ts`). The DM is told that highlights are not everything.
- **A plain failed search or read of a person** is not sent at all. The game writes one line (`quietLine` in `referee.ts`). Critical failures, and failures at anything else, still go to the DM, because they change the situation.
- **A private receipt** allows no requests. **A look-up** answers the player, so it gets the full rules.

When you add a request, describe it in `ASK`, give it a condition in `possible` and list it in `sceneRequests`. Add it to `resultRequests` only if a result can lead straight to it.

### Repeated text
A message opens with two turns marked `fixed`, then play, then the situation now:

1. The rules, premise and plot. They must read the same in every scene, so nothing in them may depend on the scene.
2. The requests this scene allows.

On GPT-5.6 and later the Android app puts a [cache breakpoint](https://developers.openai.com/api/docs/guides/prompt-caching) after each (`PromptRequest.java`). Older models find repeats by themselves. In credits, [repeated text is charged at 5–10% of the normal rate](https://learn.chatgpt.com/docs/pricing?surface=app). OpenAI does not say whether a plan's included allowance counts it the same way, or whether [plan sign-in](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) accepts breakpoints. If a request with them is refused, the app asks once more without them and leaves them off for that model until it restarts.

The scene menu shows what ChatGPT counted, how much it recognised as a repeat, and whether the markers were refused. Claude's `sample` has no such setting and reports no counts.

## How the DM remembers
The DM starts every reply knowing only what is put in front of it.

1. **Always sent:** premise, plot, the arc, the scene, its plans, active threats, the party, the last 16 messages, a short digest of anything older that is not in a recap yet, the newest two recaps and two chapter summaries, and notes the player pinned.
2. **Sent when relevant:** up to 14 notes, about 900 tokens, clues from earlier scenes, and what the game's own record says about this place, the people in it and whoever is being talked about.
3. **Kept, not sent:** everything else. The DM can look a note up, at the cost of one extra reply.

**The game keeps its own record** (`chronicle.ts`), without any AI. It files every line the referee announces (clues, checks with their reason, fights, challenges, attitudes, treasure, travel, rest) by place and person. Anything new the referee announces is filed too. It also remembers everybody who speaks, where they were last seen, and the manner an invented person was given, so they sound the same when they return. A promise in the player's own words ("we promise to…", "you have our word") becomes an open note. The player can read the record under *What has happened* in the scene menu. Older saves start it from what their log still shows.

The DM's notes are only for what the game cannot know: what it invented, what people want, debts and jokes. "Fenn" and "Old Fenn" share one note.

Notes have a kind (person, place, faction, item, promise, thread, fact, recap, chapter), tags and a weight from 1 to 3. Every 48 or so entries the DM writes up older play and reviews its plans. When an arc ends it also writes a chapter summary.

**Two ways to choose notes**, switched in the scene menu:
- *Matched by words* (default): code compares tags and words with the moment. The player's newest message and rare words count for more, and notes that name what the best matches are about come along. Free and instant, but can miss very indirect references.
- *AI-picked*: a small extra AI call reads the titles and tags and picks. Slower, uses more of the player's limit, and starts once there are 8 notes.

To compare them, play the same campaign for a while each way. Watch how often the DM forgets something, the "had to look something up" count, and the token count in the menu. The player can pin or delete any note.

Authors only need good `tags` on scenes and NPCs. Saves live in the player's browser on that device, and are included in the game's device backup.

## Building it
`VITE_LIVE_DM=1 WAYFINDER_BASE=./ bunx vite build` makes the version for a Claude artifact. The page must be published with the `sample` capability, and only the art it needs has to be uploaded. `src/lib/liveDm/connection.ts` is the only file that knows about Claude; another AI service needs only another connection there.

Code map, all in `src/lib/liveDm/`: `campaign.ts` (format, travel, plans, threats, prompt, checker), `activities.ts` (challenges), `rewards.ts` (loot, gold, XP, levels, rest), `register.ts` (joins campaigns to Home), `chronicle.ts` (the game's own record of events and people), `agenda.ts` (next step, triggers, rhythm), `notebook.ts` (the DM's notes), `speech.ts` (how people talk), `pacing.ts` (how often the DM points to the plot), `feasibility.ts` (what heroes can try), `supplies.ts` (spells and items used in conversation), `referee.ts` (checks, fights, attitudes), `checks.ts` (how hard things are), `stakes.ts` (what a fight is about and how it ends), `campaignGame.ts` (joins them to the screen). Tests: `bun test tests/live-dm-tavern.test.ts tests/live-dm-campaign.test.ts`.

## Known limits
- Invented challenges use the normal rules at simple settings. Write a listed challenge when a moment matters to the plot.
- Leaving a hazard half-way and reloading starts that hazard again. The other three keep their place.
- Ready-made heroes exist for levels 1 and 2. A campaign that starts higher needs an imported party.
- Maps come from the battlemap index. A map used by a fight brings that fight's walls and starting squares; every other map has its own ground read from the picture (the `*BattleMapTerrain.ts` files in `src/data`, and `sunbough/terrain` for Sunbough Books 3 to 5). The squares are only where each side gathers: the game places up to 12 foes of any size around them on safe, level ground (`spawnPlacement.ts`). Five tight maps of the World Beneath campaign have no such space for a Gargantuan creature.
- Loot found mid-scene reaches packs or the vault at once, but shopping and handing out vault items happen on Home.

## Prompt for an AI helping you write
> Read `AGENTS.md` and `docs/LIVE_DM_CAMPAIGNS.md` in the repository. Write a live DM campaign called **[title]** for levels **[x to y]**: **[your idea in a few sentences]**. Length: **[short, medium or long]**. First show me an outline: the central plot, the twists, the arcs with their levels, the threats, the main NPCs, and the scenes of the first two arcs. Once I approve it, write the JSON in `src/data/liveCampaigns/[id]/`, using only creature, map, item and portrait ids found with the lookup commands. Give every NPC `speech` settings, mostly short and plain, and make people in the same scene differ. Keep twists out of `plot`, `voice`, `setting`, `goal` and `topic`. Run the check command until it passes and its notes about treasure and levels make sense.
