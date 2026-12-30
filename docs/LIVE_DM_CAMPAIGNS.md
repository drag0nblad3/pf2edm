# Writing a live DM campaign

A live campaign is a skeleton the AI DM improvises around. You write JSON; no code changes are needed. The rules engine still rolls every die and keeps every secret.

**Status:** this lives on the `live-dm-campaigns` branch and appears only in builds made with `VITE_LIVE_DM=1`. The normal game stays offline, as `AGENTS.md` requires. Do not merge it into `main` or connect it to the normal build unless the owner says so.

## Start here
1. Copy `src/data/liveCampaigns/example-gull-rock/` to a new folder named after your campaign's id.
2. Edit `campaign.json`, then write one file per scene in `scenes/`. Each file name must match the scene's `id`.
3. Run `bun scripts/live-campaign.ts check <id>` until it says `ready to play`. It finds typos, unreachable scenes, clues nobody can learn, and foes that cannot fight yet.
4. Delete the example folder when you no longer need it.

Never invent ids. Look them up:

| Need | Command |
| --- | --- |
| Battle maps | `bun scripts/live-campaign.ts maps [words]` |
| Creatures that work in fights | `bun scripts/live-campaign.ts creatures <min level> <max level> [words]` |
| NPC portraits | `bun scripts/live-campaign.ts portraits` |

## campaign.json
| Field | Meaning |
| --- | --- |
| `id`, `title`, `levelRange` | `id` uses lower-case letters, digits and hyphens |
| `tone` | One or two sentences on style |
| `premise` | What everyone knows |
| `plot` | The central story the DM steers towards. **The DM reads this from the first message, so leave out twists.** Put those in clues |
| `startScene` | Id of the first scene |
| `npcs` | `id`, `name`, `role`, `voice`, and optionally `start` (hostile, unfriendly, indifferent, friendly, helpful), `portrait`, `hiddenUntil` (a clue id), `tags` |
| `milestones` | `id`, `title`, `needs` (clue ids) and optionally `levelUp`. They complete by themselves |

`premise` and `plot` are sent with every reply. Keep them under 1,800 characters together. An NPC's `voice` is visible to the DM whenever they are in the scene, so keep secrets out of it too.

## A scene file
| Field | Meaning |
| --- | --- |
| `id`, `title`, `place` | `title` and `place` are shown to the player |
| `tags` | Words that bring back related notes: names, places, themes |
| `opening` | Shown on first arrival. Speech goes on its own line: `[Name] "Words."` |
| `setting`, `goal` | For the DM: what is true here, and what the scene is for. No secrets |
| `people` | Ids of NPCs present |
| `clues` | See below. May be empty |
| `exits` | `to`, `label`, and optionally `needs` (clue ids that open it) |
| `map`, `foes`, `maxFights` | Leave all three out where nobody can fight. `foes` maps a short key to `creature` (id) and `name`. The engine balances numbers. `maxFights` defaults to 1 |
| `defeat`, `defeatClues` | What losing leads to. Losing should move the story on |
| `safe` | `true` where the party can sleep. Resting restores everyone and picks up new levels from the Roster |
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

## What makes a good scene
- One clear goal, two to four clues, one or two named people with different voices.
- Write situations, not scripts. Say what people want and are afraid of, not what the heroes will do.
- About 100 to 250 words for `opening` and `setting` together. Everything in the current scene is sent with every reply.
- Eight to fifteen scenes make a good first campaign.

## How the DM remembers
The DM starts every reply knowing only what is put in front of it. Three layers handle that:

1. **Always sent:** premise, plot, the current scene, the party, and the last 18 messages.
2. **Sent when relevant:** notes from its notebook, and clues from earlier scenes. Notes are picked by matching their tags and words against the last few messages, the people present and the place. At most 10 notes, about 800 tokens.
3. **Kept, not sent:** everything else. The DM can look a note up when the player mentions something it does not recognise. That costs one extra reply.

The DM writes notes as it plays (person, place, faction, item, promise, thread, fact), each with tags and a weight from 1 to 3. Open promises and threads get priority until closed. Every 36 or so entries it also writes up the older play, then drops the transcript. The player can read the notebook from the scene menu.

Authors only need good `tags` on scenes and NPCs. Saves live in the player's browser on that device, and are included in the game's device backup.

## Building it
`VITE_LIVE_DM=1 WAYFINDER_BASE=./ bunx vite build` makes the version for a Claude artifact. The page must be published with the `sample` capability, and only the art it needs has to be uploaded. `src/lib/liveDm/connection.ts` is the only file that knows about Claude; another AI service needs only another connection there.

Code map, all in `src/lib/liveDm/`: `campaign.ts` (format, travel, prompt, checker), `notebook.ts` (memory), `referee.ts` (checks, fights, attitudes), `campaignGame.ts` (joins them to the screen). Tests: `bun test tests/live-dm-tavern.test.ts tests/live-dm-campaign.test.ts`.

## Known limits
- Resting restores spent consumables too, because it takes fresh sheets from the Roster.
- No loot, gold or XP yet. Levels come from milestones: the player levels heroes up in the Roster, then rests.
- Maps come from existing encounters. A new painted map needs an encounter in the normal game data first.

## Prompt for an AI helping you write
> Read `AGENTS.md` and `docs/LIVE_DM_CAMPAIGNS.md` on the `live-dm-campaigns` branch. Write a live DM campaign called **[title]** for levels **[x to y]**: **[your idea in a few sentences]**. First show me an outline: the central plot, the twists, the main NPCs and 8 to 15 scenes. Once I approve it, write the JSON in `src/data/liveCampaigns/[id]/`, using only creature, map and portrait ids found with the lookup commands. Keep twists out of `plot`, `voice`, `setting`, `goal` and `topic`. Run the check command until it passes. Work on this branch and do not merge into `main`.
