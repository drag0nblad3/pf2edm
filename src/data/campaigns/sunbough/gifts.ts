import type { SessionGift } from '../../../types/pf2e';
import { SUNBOUGH_BOOK2_ENCOUNTER_MAP as BOOK2 } from './encountersBook2';
import { SUNBOUGH_BOOK4_ENCOUNTER_MAP as BOOK4 } from './encountersBook4';
import { SUNBOUGH_BOOK5_ENCOUNTER_MAP as BOOK5 } from './encountersBook5';

type Item = SessionGift['items'][number];

/** The very item the fight would have left behind, for a party that never needed the fight. */
function spared(encounter: { lootDrops?: readonly (Item & { id: string })[] }, lootId: string): Item {
  const drop = encounter.lootDrops?.find((entry) => entry.id === lootId);
  if (!drop) throw new Error(`Gift refers to missing loot "${lootId}".`);
  const { name, gpValue, description, equipmentSourceId } = drop;
  return { name, gpValue, description, equipmentSourceId };
}

/** What Kafira, the Collegium and their friends give the party, by session number. */
export const SUNBOUGH_GIFTS: Readonly<Record<number, readonly SessionGift[]>> = {
  4: [
    {
      id: 'sefu-crown', requiresFlag: 's4_sefu_impressed',
      thanks: 'Sefu takes a circlet down from a crowded shelf and says you will want it before the week is out.',
      items: [{ name: 'Crown of the Companion', gpValue: 250, description: 'A curio from Sefu’s office, for heroes who travel with beasts.', equipmentSourceId: 'equipment:3jd8wUCHH5WhCTEJ' }],
    },
    {
      id: 'rubbish-chime', requiresFlag: 's4_wood_construct_defeated',
      thanks: 'Something in the rubbish heap is still humming.',
      items: [{ name: 'Warcaller’s Chime of Destruction', gpValue: 100, description: 'The infiltrators broke in with it and threw it away with the trash.', equipmentSourceId: 'equipment:qDiVe9Ob04gRXLFa' }],
    },
    {
      id: 'acid-lab-reagents', requiresFlag: 's4_acid_lab_inspected',
      thanks: 'Sorting the good bottles from the spoiled ones pays off.',
      items: [{ name: 'Salvaged Reagents', gpValue: 150, description: 'Stoppered jars that survived the acid lab in usable condition.' }],
    },
    {
      id: 'acid-lab-charm', requiresAnyFlag: ['s4_acid_lab_inspected', 's4_storeroom_cleared'],
      thanks: 'A charm hangs from the workbench where somebody handled acid with bare hands.',
      items: [{ name: 'Charm of Resistance (Acid)', gpValue: 245, description: 'Worn by whoever worked at the acid bench.', equipmentSourceId: 'equipment:EkZVXMdtqTTgahiJ' }],
    },
    {
      id: 'mada-feather', requiresAllFlags: ['s4_elephant_birds_calmed', 's4_menagerie_cleared'],
      thanks: 'Mada finds one perfect golden feather in the straw and will not take it back.',
      items: [{ name: 'Golden Elephant Bird Feather', gpValue: 75, description: 'Long as an arm and without a single broken barb.' }],
    },
    {
      id: 'mada-staff', requiresAllFlags: ['s4_tigers_secured', 's4_elephant_birds_calmed', 's4_basilisk_secured', 's4_storm_secured', 's4_menagerie_cleared'],
      thanks: 'Every animal is back behind its own gate, and Mada knows somebody who owes her one.',
      items: [{ name: 'Animal Staff', gpValue: 90, description: 'Delivered to your dormitory with a hoofprint for a signature.', equipmentSourceId: 'equipment:WcuknnE3xYfSdbhm' }],
    },
  ],
  5: [
    {
      id: 'skrit-credit', requiresFlag: 's5_alchemy_complete',
      thanks: 'Quartermaster Skrit opens an account in your name.',
      items: [{ name: 'Alchemy Shop Credit', gpValue: 200, description: 'Good for bottled goods over Skrit’s counter.' }],
    },
    {
      id: 'amadi-pots', requiresFlag: 's5_workshop_repaired',
      thanks: 'Amadi lines up the best pots from the kiln, one for each of you.',
      items: [{ name: 'One of Amadi’s Best Pots', gpValue: 5, description: 'Glazed canal blue, with a thumbprint left in the foot on purpose.', perHero: 1 }],
    },
    {
      id: 'tale-first', requiresFlag: 's5_tall_tails_complete:place-1',
      thanks: 'The house gives first prize: a carving of the animal from your own story.',
      items: [{ name: 'First Prize Story Carving', gpValue: 50, description: 'Black stone, still warm, and exactly right.' }],
    },
    {
      id: 'tale-second', requiresFlag: 's5_tall_tails_complete:place-2',
      thanks: 'The house gives second prize: a small carving of the animal from your story.',
      items: [{ name: 'Second Prize Story Carving', gpValue: 25, description: 'Black stone, a little smaller than the winner’s.' }],
    },
    {
      id: 'tale-third', requiresFlag: 's5_tall_tails_complete:place-3',
      thanks: 'The house gives third prize: a palm-sized carving of the animal from your story.',
      items: [{ name: 'Third Prize Story Carving', gpValue: 10, description: 'Black stone, and it fits in a pocket.' }],
    },
  ],
  6: [
    {
      id: 'uba-spear', requiresFlag: 's6_uba_resolved_peacefully',
      thanks: 'Uba weighs the spear in one hand, then holds it out to you.',
      items: [spared(BOOK2.forgeFurnacePotUba, 'loot-b2-forge-furnace-pot-uba-fulminating-spear')],
    },
    {
      id: 'ibi-bag', requiresFlag: 's6_drakes_relocated',
      thanks: 'Herder Ibi has kept this bag shut for years and thinks you are the right people to open it.',
      items: [spared(BOOK2.cascadeJungleDrakes, 'loot-b2-cascade-jungle-drakes-bag-of-cats')],
    },
    {
      id: 'swamp-supplies', atNodeId: 's6-swamp-safehouse-combat',
      thanks: 'Sefu sees you off to the swamp with a packed satchel for each of you.',
      items: [
        { name: 'Healing Potion (Moderate)', gpValue: 50, description: 'From Sefu, for the swamp.', equipmentSourceId: 'equipment:G7haQ5gDt30ftJLC', perHero: 2 },
        { name: 'Antiplague (Moderate)', gpValue: 35, description: 'From Sefu, for the swamp.', equipmentSourceId: 'equipment:biRbqKo2C97XLfQ0', perHero: 1 },
        { name: 'Manacles (Average)', gpValue: 20, description: 'For bringing the Marsh Queen home in one piece.', equipmentSourceId: 'equipment:lWeADBqMFwFlVIuV' },
      ],
    },
  ],
  7: [
    {
      id: 'sefu-scrolls', atNodeId: 's7-manor-briefing',
      thanks: 'Sefu will not let anyone walk into that manor without a scroll in their belt.',
      items: [{ name: 'Scroll of 4th-rank Spell', gpValue: 70, description: 'A common spell of your choice, of 4th rank or lower.', equipmentSourceId: 'equipment:QSQZJ5BC3DeHv153', perHero: 1 }],
    },
    {
      id: 'chef-ring', requiresFlag: 's7_g5_resolved',
      thanks: 'The cook never left the kitchen. You close the eyes and take the ring to be returned or used.',
      items: [{ name: 'Ring of Sustenance', gpValue: 325, description: 'Found on the manor’s cook, under the ruined stove.', equipmentSourceId: 'equipment:14rbefsoClgClRQ8' }],
    },
    {
      id: 'music-room-boots', requiresFlag: 's7_leviathan_distracted',
      thanks: 'A pair of boots is wedged under a toppled music stand.',
      items: [spared(BOOK2.manorBallroomLeviathan, 'loot-b2-manor-ballroom-leviathan-boots-of-bounding')],
    },
  ],
  8: [
    {
      id: 'daren-scroll', requiresFlag: 's8_arc_lifelong_student',
      thanks: 'Daren sends a scroll across the bridge, wrapped in one of Jumino’s old lecture notes.',
      items: [{ name: 'Scroll of Unfettered Movement', gpValue: 70, description: 'A 4th-rank scroll, sent in thanks for a mended family.', equipmentSourceId: 'equipment:QSQZJ5BC3DeHv153' }],
    },
  ],
  13: [
    {
      id: 'gambula-branch', requiresFlag: 's13_gambula_allied',
      thanks: 'Gambula keeps the bargain and breaks the branch off the living tree for you.',
      items: [spared(BOOK4.templeGardens, 'loot-b4-temple-gardens-deflecting-branch')],
    },
  ],
  14: [
    {
      id: 'brawler-hoard', requiresFlag: 's14_canopy_wrestling_won',
      thanks: 'The troop steps aside from the pillars and lets you gather what lies between them.',
      items: [spared(BOOK4.canopyBrawlerAttack, 'loot-b4-canopy-brawler-attack-large-rubies'), spared(BOOK4.canopyBrawlerAttack, 'loot-b4-brawler-kukri')],
    },
  ],
  16: [
    {
      id: 'asunna-gorget', requiresFlag: 's16_raido_kaan_pacified',
      thanks: 'Asunna fastens the gorget herself, relieved that nobody had to fight a dragon on the lawn.',
      items: [spared(BOOK5.raidoKaanParley, 'loot-b5-raido-kaan-parley-gorget-of-the-primal-roar')],
    },
  ],
  17: [
    {
      id: 'taonor-blade', requiresFlag: 's17_taonor_bargained',
      thanks: 'Taonor sets the sword on the altar and steps back from it.',
      items: [spared(BOOK5.cathedralTaonorSanctum, 'loot-b5-cathedral-taonor-sanctum-spellcutter')],
    },
  ],
  18: [
    {
      id: 'echoes-tongues', requiresFlag: 's18_echoes_freed',
      thanks: 'Few people in Selda will know a word you say, so An End to Echoes sees to it before you leave.',
      items: [
        { name: 'Aeon Stone (Gold Nodule)', gpValue: 230, description: 'Teaches its owner Akitran.', equipmentSourceId: 'equipment:odSvUKzphdwvDqgE', perHero: 1 },
        { name: 'Choker of Elocution (Greater)', gpValue: 850, description: 'Teaches its wearer the three commonest tongues of the red planet.', equipmentSourceId: 'equipment:br4eClrcGeLTL6Ba' },
      ],
    },
  ],
  19: [
    {
      id: 'queen-emberheart', requiresFlag: 's19_chitin_queen_freed',
      thanks: 'Before she goes, the Chitin Queen shapes something small and warm in her forelimbs and leaves it with you.',
      items: [spared(BOOK5.airshipHatcheryQueen, 'loot-b5-airship-hatchery-queen-emberheart')],
    },
  ],
  20: [
    {
      id: 'umanja-wand', requiresFlag: 's20_ceremony_complete',
      thanks: 'Umanja brings a wand from Osibura, and with it the city’s friendship.',
      items: [{ name: 'Wand of Overflowing Life (8th-Rank Spell)', gpValue: 40000, description: 'Cut from Elder Dimari’s own fallen wood.', equipmentSourceId: 'equipment:xZFbFeJckiQS7smT' }],
    },
  ],
};
