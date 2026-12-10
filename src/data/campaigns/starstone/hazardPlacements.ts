import type { ExplorationScene, SceneHazardPlacement, SessionNode } from '../../../types/pf2e';
import type { SimpleHazardBinding } from '../../../lib/rules/exploration/hazardState';
import type {BasicSaveHazardBinding} from '../../../lib/rules/exploration/hazardBasicSave';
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

/**
 * Pinned published hazards at their source levels. These are standalone
 * encounters, deliberately not mixed into existing creature XP budgets.
 * No fake success flags, saving throws or damage settlement: the GM handles
 * the full published encounter until the shared hazard runtime is available.
 */
const placements: Readonly<Record<string, readonly SceneHazardPlacement[]>> = {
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
    location: 'A funerary preparation chamber branching from the northern court.',
    gmGuidance: 'Spectral embalming implements rise when three creatures enter. Run the published haunt separately: initiative, moving blade routine, slashing and bleed, and four disabling successes via Thievery or Religion. A marked outer passage avoids the chamber; do not overlap with the Royal Tomb Watch fight.',
  }],
  'node-s18-frozen-stacks-explore': [{
    searchArea:{sceneId:'node-s18-frozen-stacks-explore',label:'Search the isolated archive alcove'},
    id: 'hazard-s18-frozen-moment', sourceId: 'hazards:8gAoSgBJN8QqzP1R',
    name: 'Frozen Moment', level: 17, complex: false, resolution: 'manual',
    location: 'An isolated locked archive alcove, not the chronometer or the required Codex.',
    gmGuidance: 'A higher-level legacy temporal ward is visibly foreshadowed by a suspended ink droplet and unmoving dust. Touching its warded object triggers the published time-disruption and mental effects. Use the exact detection and counteract rules; never make this optional alcove necessary for the chronometer, Codex, or progression.',
  }],
  'node-s22-maze-sanctum-explore': [{
    searchArea:{sceneId:'node-s22-maze-sanctum-explore',label:'Search the sealed side gallery'},
    id: 'hazard-s22-memorial-symphony', sourceId: 'hazards:mMXHyWdmmAN0GPvG',
    name: "Banshee's Symphony", level: 18, complex: true, resolution: 'manual',
    location: 'A sealed side gallery in the Maze of the Open Road, separate from the Chronicle Crossroads.',
    gmGuidance: 'The remnant of a corrupted funerary lament is confined to a distant side gallery. Use the published legacy trigger, range, counteract and repeating wail routine without treating the friendly Pathfinder echoes as hostile. Keep the Crossroads outside the published trigger area; the party can avoid this gallery entirely. Resolve separately from combat.',
  }],
  'node-s22-recon': [{
    searchArea:{sceneId:'node-s22-recon',label:'Search the sealed side gallery'},
    id: 'hazard-s22-memorial-symphony', sourceId: 'hazards:mMXHyWdmmAN0GPvG',
    name: "Banshee's Symphony", level: 18, complex: true, resolution: 'manual',
    location: 'A sealed side gallery in the Maze of the Open Road, separate from the memorial trial.',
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
