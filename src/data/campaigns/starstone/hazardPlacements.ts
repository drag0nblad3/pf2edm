import type { ExplorationScene, SceneHazardPlacement, SessionNode } from '../../../types/pf2e';
import type { SimpleHazardBinding } from '../../../lib/rules/exploration/hazardState';
import type {BasicSaveHazardBinding} from '../../../lib/rules/exploration/hazardBasicSave';
import type {PublishedHazardBinding} from '../../../lib/rules/exploration/hazardSaveEffects';
import type {PitRoutineBinding} from '../../../lib/rules/exploration/pitHazardRoutine';

/** Reviewed composition evidence. Admission is not execution: the placement
 * remains manual until the campaign trigger/damage owner is connected. */
export const STARSTONE_SIMPLE_HAZARD_BINDINGS:Readonly<Record<string,SimpleHazardBinding>>={
 'hazard-s2-vaelen-spear':{
  sourceId:'hazards:vlMuFskctUvjJe8X',
  triggerItemId:'hazards:vlMuFskctUvjJe8X/item:0KrOaCLFSEcIdcej',
  strikeItemId:'hazards:vlMuFskctUvjJe8X/item:B486xwl3ZYYCqNyw',
  triggerDescription:'<p><strong>Trigger</strong> Pressure is applied to the floor tile.</p>\n<hr />\n<p><strong>Effect</strong> The trap shoots a spear, making a Strike against the creature or object on the floor tile.</p>',
  disableClause:'@Check[thievery|dc:18|name:Disable Thievery] (trained) on the floor tile or wall socket',
 },
};

/** Reviewed save-based family, not live until area/checkpoint ownership. */
export const STARSTONE_BASIC_SAVE_HAZARD_BINDINGS:Readonly<Record<string,BasicSaveHazardBinding>>={
 'hazard-s3-wharf-latch':{
  sourceId:'hazards:491qhVbjsHnOuMZW',
  triggerItemId:'hazards:491qhVbjsHnOuMZW/item:FzfgLXTt6R8bYmTP',
  triggerDescription:'<p><strong>Trigger</strong> A creature grasps the door latch directly or with a tool</p>\n<hr />\n<p><strong>Effect</strong> The trap deals @Damage[3d12[electricity]] damage to the triggering creature (@Check[reflex|dc:22|basic] save).</p>',
  disableClause:'@Check[thievery|dc:20|name:Scratch Out the Rune|traits:action:disable-a-device] (expert) to scratch out the rune without allowing electricity to flow, or @UUID[Compendium.pf2e.spells-srd.Item.Dispel Magic] (2nd rank; counteract DC 18) to counteract the rune',
  radiusFt:0,triggerKind:'touch-latch',traits:['arcane','electricity'],
 },
 'hazard-s8-citadel-fireball-rune':{
  sourceId:'hazards:2GAOUxDfoA48uCWP',
  triggerItemId:'hazards:2GAOUxDfoA48uCWP/item:uJpg7vUJ1qag7R3t',
  triggerDescription:"<p><strong>Trigger</strong> A living creature enters the sensor area</p>\n<hr />\n<p><strong>Effect</strong> The rune detonates a @UUID[Compendium.pf2e.spells-srd.Item.Fireball] centered on the triggering creature's square. This is a 3rd-rank fireball spell that deals @Damage[6d6[fire]] damage (@Check[reflex|dc:22|basic] save).</p>",
  disableClause:'@Check[thievery|dc:22|name:Erase the Rune] (expert) to erase the rune without triggering the sensor, or @UUID[Compendium.pf2e.spells-srd.Item.Dispel Magic] (3rd rank; counteract DC 20) to counteract the rune',
  radiusFt:20,spellSourceId:'spells:sxQZ6yqTn0czJxVd',traits:['arcane','fire'],
 },
};

/** Reviewed Drowning Pit routine, still awaiting live encounter ownership. */
export const STARSTONE_PIT_ROUTINE_BINDINGS:Readonly<Record<string,PitRoutineBinding>>={
 'hazard-s6-salvage-drowning-pit':{
  "sourceId": "hazards:OekigjNLNp9XENjx",
  "triggerItemId": "hazards:OekigjNLNp9XENjx/item:iji2yCS44gpqc5p3",
  "description": "<p>A trapdoor covers a 10-foot-square pit that's 30 feet deep and has 5 feet of water at the bottom. Four water spouts in the walls connect to hidden water tanks. Each water spout extends out of a different wall, 6 inches from the top of the pit.</p>",
  "routine": "<p>(4 actions) The trap loses 1 action each turn for each disabled water spout. On each of the trap's actions, a spout pours water, increasing the depth of the water by 5 feet. Once the pit is full of water, the pit stops using actions, but creatures in the pit begin drowning.</p>",
  "reset": "<p>The trap can be reset if the door is manually reengaged and the water tanks are refilled; it can be reset without draining the pit, but doing so renders the pit less effective.</p>",
  "disableClause": "@Check[thievery|dc:18] (trained) to seal each water spout, @Check[thievery|dc:22] (trained) to open the trapdoor, or @Check[athletics|dc:22] to @UUID[Compendium.pf2e.action-macros.Macro.Force Open: Athletics] the trapdoor",
  "triggerDescription": "<p><strong>Trigger</strong> A creature walks onto the trapdoor</p>\n<hr />\n<p><strong>Effect</strong> The triggering creature falls in and takes damage from the fall, reduced by 5 feet for falling into the water (typically @Damage[12[bludgeoning]|options:fall-damage] damage). A creature can @UUID[Compendium.pf2e.actionspf2e.Item.Grab an Edge] to avoid falling. The trapdoor then slams shut, and the hazard rolls initiative.</p>"
},
};

/** Pinned later hazard clauses; ordinary rules-engine composition. */
export const STARSTONE_LATER_HAZARD_BINDINGS:Readonly<Record<string,PublishedHazardBinding>>={
  "hazard-s14-royal-flensing-blades": {
    "sourceId": "hazards:g9HovYB4pfHgIML9",
    "triggerId": "hazards:g9HovYB4pfHgIML9/item:jSBfyDGUXAPbIJTT",
    "triggerDescription": "<p><strong>Trigger</strong> Three or more creatures enter the area of the haunt</p>\n<hr />\n<p><strong>Effect</strong> Sharp fragments lift up from the ground and begin to spin in rapid circles taking up one 5-foot square. The haunt rolls initiative.</p>",
    "routine": "<p>(3 actions) The tornado of blades uses 3 actions to move, traveling up to 30 feet with each action and dealing @Damage[(2d10+10)[slashing]] damage. Each creature in its path must attempt a @Check[reflex|dc:33].</p>\n<p><strong>Critical Success</strong> The creature is unaffected.</p>\n<p><strong>Success</strong> The creature takes half damage.</p>\n<p><strong>Failure</strong> The creature takes full damage plus @Damage[1d10[bleed]].</p>\n<p><strong>Critical Failure</strong> The creature takes double damage and @Damage[1d10[bleed]]. It also becomes @UUID[Compendium.pf2e.conditionitems.Item.Wounded]{Wounded 1} (or increases its wounded value by 1, if it is already wounded).</p>\n<p>Each successful check to disable this hazard reduces the haunt's movement by 30 feet, and the fourth success disables it completely.</p>",
    "disableClause": "@Check[thievery|dc:35|name:Adjust Blades|traits:action:disable-a-device] (master) to precisely adjust the blades so that they destroy each other, or @Check[religion|dc:38|name:Weaken the Haunt] (expert) to weaken the haunt; four successes are required to disable it",
    "reset": "<p>The haunt draws jagged shards back into its area over the course of an hour, after which it can trigger again.</p>",
    "complex": true
  },
  "hazard-s18-frozen-moment": {
    "sourceId": "hazards:8gAoSgBJN8QqzP1R",
    "triggerId": "hazards:8gAoSgBJN8QqzP1R/item:SoObyOgEreU0KLDs",
    "triggerDescription": "<p><strong>Trigger</strong> A creature touches the warded object or area.</p>\n<hr />\n<p><strong>Effect</strong> The triggering creature and all creatures within 30 feet are trapped in a disrupted time flow (@Check[fortitude|dc:38] negates). The creatures' minds move so quickly that each round seems to last a century, but their bodies and magical energies move so slowly that they can't use any actions except Recall Knowledge. An affected creature must attempt a @Check[will|dc:36] saving throw against a <em>warp mind</em> spell immediately and again for every minute of real time that passes while the creature is trapped in the frozen moment. This effect has an unlimited duration but can be counteracted.</p>",
    "routine": "",
    "disableClause": "@Check[thievery|dc:38|name:Disassemble Spell Components|traits:action:disable-a-device] (legendary) to rapidly disassemble the spell's myriad components in a single blink of an eye; or @UUID[Compendium.pf2e.spells-srd.Item.Dispel Magic] (9th rank; counteract DC 36) to counteract the trap before it triggers or to counteract the effect on one creature after the trap is triggered",
    "reset": "",
    "complex": false
  },
  "hazard-s22-memorial-symphony": {
    "sourceId": "hazards:mMXHyWdmmAN0GPvG",
    "triggerId": "hazards:mMXHyWdmmAN0GPvG/item:nqcgUfOiRWy6Kti7",
    "triggerDescription": "<p><strong>Trigger</strong> Three or more living creatures remain within 100 feet of the trap for 6 seconds or longer.</p>\n<hr />\n<p><strong>Effect</strong> The trap releases an arcane <em>wail of the banshee</em> (DC 40) with a 100-foot-radius emanation instead of 40 feet, targeting all living creatures in the area, and rolls initiative.</p>",
    "routine": "<p>(1 action) The trap uses its action to force one random creature that failed its save against <em>wail of the banshee</em> last turn to emit a <em>wail of the banshee</em> with the same statistics as the initial one. The creature wails even if it is dead or unable to speak, no matter how far away from the trap it is. Unlike a casting of the spell, the drained condition from this trap's <em>wail of the banshee</em> spells increases the targets' drained condition values. A creature that critically succeeds at any of its saves can still be affected by the trap on future rounds, but can't be forced to wail by the trap.</p>",
    "disableClause": "@Check[thievery|dc:42|name:Pierce Larynx|traits:action:disable-a-device] (master) to pierce the invisible larynx so precisely that the magic releases in a trickle before the trap activates, @Check[thievery|dc:44|name:Deconstruct Larynx|traits:action:disable-a-device] (legendary) three times to deconstruct the larynx while the trap is active in such a way that it tears the spell apart, or spell DC 38 (9th level) to counteract the <em>wail of the banshee</em> before the trap activates",
    "reset": "<p>The trap ends when the trap is unable to make a creature scream (usually because no creature failed its save on the previous turn or because all creatures have critically succeeded in the past). It then resets over 24 hours, as a new scream builds up in the mummified larynx.</p>",
    "complex": true
  }
};

/**
 * Pinned published hazards at their source levels. These are standalone
 * encounters, deliberately not mixed into existing creature XP budgets.
 * No fake success flags, saving throws or damage settlement: the GM handles
 * the full published encounter until the shared hazard runtime is available.
 */
/** Authored optional flat chambers. Source compiler still controls all effect
 * parameters; these bindings only own location and source occurrence. */
export interface StarstoneAreaHazardBinding {
 sceneId:string;placementId:string;sourceId:string;triggerId:string;boardId:string;triggerCell:string;effectCell:string;
}
export const STARSTONE_AREA_HAZARD_BINDINGS:Readonly<Record<string,StarstoneAreaHazardBinding>>={
 'hazard-s4-hollow-deadfall':{
  sceneId:'node-s4-stake-study',placementId:'hazard-s4-hollow-deadfall',sourceId:'hazards:0dg9YrjsDi6Ap3jF',
  triggerId:'hazards:0dg9YrjsDi6Ap3jF/item:j3QvHDCU1gvOInG4',boardId:'hollow-side-chamber',triggerCell:'3,3',effectCell:'3,3',
 },
 'hazard-s5-customs-steam':{
  sceneId:'node-s5-customs-walkin',placementId:'hazard-s5-customs-steam',sourceId:'hazards:OSPYSuckHhHl4Cr9',
  triggerId:'hazards:OSPYSuckHhHl4Cr9/item:SvqJNCRH2eI1jZk1',boardId:'customs-pipe-chamber',triggerCell:'3,3',effectCell:'3,3',
 },
};
export const STARSTONE_NOOSE_PLACEMENT={sceneId:'node-s2-sewer-culvert',placementId:'hazard-s2-culvert-noose',sourceId:'hazards:Or0jjL8xS3GyiMq0',triggerId:'hazards:Or0jjL8xS3GyiMq0/item:LZTjCUaLv54zwB8W'} as const;
const placements: Readonly<Record<string, readonly SceneHazardPlacement[]>> = {
 'node-s2-sewer-culvert':[{
  id:STARSTONE_NOOSE_PLACEMENT.placementId,sourceId:STARSTONE_NOOSE_PLACEMENT.sourceId,name:'Web Lurker Noose',level:2,complex:false,resolution:'manual',
  searchArea:{sceneId:STARSTONE_NOOSE_PLACEMENT.sceneId,label:'Search the abandoned culvert alcove'},
  location:'An optional dry culvert alcove, apart from Milo’s drop. A short overhead web lifts the scout 2.5 feet above clear level ground; other agents wait on the adjacent safe ledge with access to the lower web anchor.',
  gmGuidance:'The native noose Strike, Grabbed, Escape and recurring damage apply. Allies on the ledge may Strike the published AC 18, Hardness 0, HP 10 mechanism to release the scout. The normal culvert investigation remains accessible. Discovered webbing can be rearranged using the published Survival or Thievery check; unusual rescue responses remain unbound.',
 }],

 'node-s4-stake-study':[{
  id:'hazard-s4-hollow-deadfall',sourceId:'hazards:0dg9YrjsDi6Ap3jF',name:'Web Lurker Deadfall',level:3,complex:false,resolution:'manual',
  searchArea:{sceneId:'node-s4-stake-study',label:'Search the side hollow passage'},
  location:'An abandoned side passage, apart from the survey shard. A scout can approach alone while the others wait on the outer ledge, or the party can follow closely.',
  gmGuidance:'An old web tripwire releases boulders over a 10-foot square. Use the published detection and native square-entry effect. The survey shard and required route remain accessible without crossing the optional passage. Discovered webbing can be disabled using the published check; unusual reactions remain manual.',
 }],
 'node-s5-customs-walkin':[{
  id:'hazard-s5-customs-steam',sourceId:'hazards:OSPYSuckHhHl4Cr9',name:'Steam Vents',level:4,complex:false,resolution:'manual',
  searchArea:{sceneId:'node-s5-customs-walkin',label:'Search the disused customs pipe chamber'},
  location:'An optional pipe chamber off the customs lockup. A single scout can approach its tripwire while the others wait outside the 15-foot blast, or the party can follow closely.',
  gmGuidance:'The live approach handles native footprint entry and all creatures in the published steam radius, including both damage types and Prone on critical failure. Discovered tripwire or pipe pressure can be disabled using the published checks; direct severing and unsupported defensive responses remain manual. The writ and normal customs route are unaffected.',
 }],

  'node-s3-heist-staging': [{
    searchArea:{sceneId:'node-s3-heist-staging',label:'Search the disused wharf lockup latch'},
    id:'hazard-s3-wharf-latch',sourceId:'hazards:491qhVbjsHnOuMZW',name:'Electric Latch Rune',level:3,complex:false,resolution:'manual',
    location:'A disused lockup off the wharf approach, separate from the infiltration route. The latch can be examined without touching it; only the selected agent grasps the latch.',
    gmGuidance:'The old smuggler lockup is optional. One agent may examine, scratch out, counteract or grasp the latch; other agents remain clear. The main heist route stays open. Use the native source-backed effect; unsupported defensive responses require adjudication.',
  }],
  'node-s2-townhouse-entry': [{
    searchArea:{sceneId:'node-s2-townhouse-entry',label:'Search the side office threshold'},
    id: 'hazard-s2-vaelen-spear', sourceId: 'hazards:vlMuFskctUvjJe8X',
    name: 'Spear Launcher', level: 2, complex: false, resolution: 'manual',
    location: 'The threshold of the debt-broker’s side office off the Vaelen foyer.',
    gmGuidance: 'The cabal installed a pressure tile and a concealed spear socket to protect its papers. Use the published Stealth, Disable a Device and Strike; resolve before entering the upper hall. The main staircase and Milo remain accessible without entering this office.',
  }],
  'node-s6-reef-cave-entry': [{
    searchArea:{sceneId:'node-s6-reef-cave-entry',label:'Search the disused salvage sluice'},
    id: 'hazard-s6-salvage-drowning-pit', sourceId: 'hazards:OekigjNLNp9XENjx',
    name: 'Drowning Pit', level: 3, complex: true, resolution: 'manual',
    location: 'A disused salvage sluice behind the dry ledge, separate from Corin’s refuge. The rough shaft walls can be climbed (DC 15), and the still water uses Swim DC 10. Companions on the dry rim can work on the trapdoor; its spouts are reachable near the top of the shaft. With the door open, a rescuer with both hands free can haul a scout within 5 feet of the rim onto the ledge (two actions, Athletics DC 15).',
    gmGuidance: 'An old salvage crew left a disguised trapdoor over a water-fed shaft. The published trigger, spouts, initiative routine, Force Open and disabling options apply. Use the ordinary route to Corin if the party avoids the sluice. Finish or bypass the hazard before the sea-devil encounter.',
  }],
  'node-s8-corin-cliff-run': [{
    searchArea:{sceneId:'node-s8-corin-cliff-run',label:'Search the old supply tunnel'},
    id: 'hazard-s8-citadel-fireball-rune', sourceId: 'hazards:2GAOUxDfoA48uCWP',
    name: 'Fireball Rune', level: 5, complex: false, resolution: 'manual',
    location: 'A disused semaphore supply tunnel opening onto the cliff approach. A separate waiting ledge lies more than 40 feet from the sensor boundary; only the selected scout approaches the tunnel. A clear casting ledge 25 feet from the rune allows counteracting the discovered magical effect without entering the sensor.',
    gmGuidance: 'The sleeper cell has warded the tunnel with a magical sensor. Use the published detection, erasure or counteract options and fireball trigger. Corin’s normal cliff route remains accessible; do not add the rune to the dragon fight.',
  }],
  'node-s14-buried-court-explore': [{
    searchArea:{sceneId:'node-s14-buried-court-explore',label:'Search the funerary preparation chamber'},
    id: 'hazard-s14-royal-flensing-blades', sourceId: 'hazards:g9HovYB4pfHgIML9',
    name: 'Flensing Blades', level: 12, complex: true, resolution: 'manual',
    location: 'A separate flat 70-by-60-foot funerary preparation chamber branching from the northern court. Enter together at the central work area; the moving haunt starts at the central square. A Religion check can weaken it within 30 feet of the work area.',
    gmGuidance: 'Spectral embalming implements rise when three creatures enter. Run the published haunt separately: initiative, moving blade routine, slashing and bleed, and four disabling successes via Thievery or Religion. A marked outer passage avoids the chamber; do not overlap with the Royal Tomb Watch fight.',
  }],
  'node-s18-frozen-stacks-explore': [{
    searchArea:{sceneId:'node-s18-frozen-stacks-explore',label:'Search the isolated archive alcove'},
    id: 'hazard-s18-frozen-moment', sourceId: 'hazards:8gAoSgBJN8QqzP1R',
    name: 'Frozen Moment', level: 17, complex: false, resolution: 'manual',
    location: 'An isolated locked archive alcove, not the chronometer or the required Codex. A clear ledge 45 feet away lets other agents remain outside the 30-foot effect while retaining line of effect for Dispel Magic.',
    gmGuidance: 'A higher-level legacy temporal ward is visibly foreshadowed by a suspended ink droplet and unmoving dust. Touching its warded object triggers the published time-disruption and mental effects. Use the exact detection and counteract rules; never make this optional alcove necessary for the chronometer, Codex, or progression.',
  }],
  'node-s22-maze-sanctum-explore': [{
    searchArea:{sceneId:'node-s22-maze-sanctum-explore',label:'Search the sealed side gallery'},
    id: 'hazard-s22-memorial-symphony', sourceId: 'hazards:mMXHyWdmmAN0GPvG',
    name: "Banshee's Symphony", level: 18, complex: true, resolution: 'manual',
    location: 'A separate flat 160-by-60-foot side gallery in the Maze of the Open Road, separate from the Chronicle Crossroads.',
    gmGuidance: 'The remnant of a corrupted funerary lament is confined to a distant side gallery. Use the published legacy trigger, range, counteract and repeating wail routine without treating the friendly Pathfinder echoes as hostile. Keep the Crossroads outside the published trigger area; the party can avoid this gallery entirely. Resolve separately from combat.',
  }],
  'node-s22-recon': [{
    searchArea:{sceneId:'node-s22-recon',label:'Search the sealed side gallery'},
    id: 'hazard-s22-memorial-symphony', sourceId: 'hazards:mMXHyWdmmAN0GPvG',
    name: "Banshee's Symphony", level: 18, complex: true, resolution: 'manual',
    location: 'A separate flat 160-by-60-foot side gallery in the Maze of the Open Road, separate from the memorial trial.',
    gmGuidance: 'The remnant of a corrupted funerary lament is confined to a distant side gallery. Use the published legacy trigger, range, counteract and repeating wail routine without treating the friendly Pathfinder echoes as hostile. Keep the memorial court outside the published trigger area; the party can avoid this gallery entirely. Resolve separately from combat.',
  }],
};

/** Apply only to the explicitly authored Starstone exploration nodes. */
export function withStarstoneHazards(node: ExplorationScene): ExplorationScene {
  const authored = placements[node.id];
  return authored ? { ...node, hazardPlacements: authored.map(h => ({ ...h })) } : node;
}

/** Shared with generated Starstone chapters; never mutates other packs. */
export function applyStarstoneHazards(nodes: Record<string, SessionNode>): void {
  for (const [id, node] of Object.entries(nodes)) {
    if (node.type === 'exploration' && placements[id]) nodes[id] = withStarstoneHazards(node);
  }
}

/** Older active-session saves predate the authored search metadata. Resolve
 * the same placement and source in its original scene, never by name. */
export function legacyHazardSearchArea(sceneId:string,placement:SceneHazardPlacement){
 return placements[sceneId]?.find(p=>p.id===placement.id&&p.sourceId===placement.sourceId)?.searchArea;
}
