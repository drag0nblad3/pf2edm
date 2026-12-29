import type { ExplorationHotspot, ExplorationScene, SceneTrap } from '../../../types/pf2e';
import { SUNBOUGH_BOOK2_MAPS, SUNBOUGH_BOOK3_MAPS, SUNBOUGH_BOOK5_MAPS, SUNBOUGH_BOOK6_MAPS } from './maps';

type Attempt = Pick<ExplorationHotspot, 'label' | 'description' | 'skill' | 'dc' | 'requiredRank' | 'checkAction' | 'requiresFlag' | 'springsTrap' | 'outcomes'> & {
  key: string;
};
interface TrapSceneSpec {
  id: string;
  title: string;
  location: string;
  backdropUrl: string;
  narration: string;
  trap: Omit<SceneTrap, 'group'>;
  /** Set when the trap is made safe, not when it goes off. */
  safeFlag: string;
  attempts: Attempt[];
  nextNodeId: string;
  nextLabel: string;
}

/** A scene that is nothing but a trap and the ways past it. */
function trapScene(spec: TrapSceneSpec): ExplorationScene {
  const group = `${spec.id}-trap`;
  return {
    id: spec.id,
    type: 'exploration',
    title: spec.title,
    location: spec.location,
    backdropUrl: spec.backdropUrl,
    restAvailability: 'none',
    narration: spec.narration,
    trap: { ...spec.trap, group },
    requiredAttemptGroups: [group],
    minHotspotsHint: 'Deal with the trap, or walk into it, before you go on.',
    hotspots: spec.attempts.map(({ key, ...attempt }) => ({
      ...attempt,
      id: `hs-${spec.id}-${key}`,
      targetTraits: [...spec.trap.traits],
      timeMinutes: 1,
      exclusiveGroup: group,
      ...(attempt.springsTrap ? {} : { setFlagOnSuccess: spec.safeFlag }),
    })),
    nextNodeId: spec.nextNodeId,
    nextLabel: spec.nextLabel,
  };
}

const goAhead = (label: string, description: string, success: string): Attempt => ({
  key: 'go',
  label,
  description,
  springsTrap: true,
  outcomes: { success },
});

export const SUNBOUGH_TRAP_SCENES = {
  storeroomSerpentWard: trapScene({
    id: 's4-serpent-ward',
    title: 'The Hissing Door',
    location: 'Old Storeroom Wing · Inner Door',
    backdropUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
    narration:
      'The way out of the first storeroom is barred from the far side, and someone has been careful with the frame. Hair-thin green script runs all the way around it. Lean close and you can hear it: a faint, patient hiss, like a basket nobody should open.',
    trap: {
      name: 'Serpent Ward',
      level: 7,
      traits: ['magical', 'trap', 'curse', 'illusion', 'occult'],
      catches: 'party',
      save: 'will',
      dc: 20,
      openerMisfortune: true,
      lasting: {
        name: 'a curse of potent poison (−1 to Fortitude saves, weakness 3 to poison) until the Collegium’s healers lift it tomorrow',
        minutes: 1440,
        saveStatusPenalty: { save: 'fortitude', value: 1 },
        weakness: { type: 'poison', value: 3 },
      },
    },
    safeFlag: 's4_serpent_ward_disabled',
    attempts: [
      {
        key: 'thievery',
        label: 'Break the Trigger',
        description: 'The script only matters if the latch moves. Hold the one still while you scrape away the other.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 26,
        requiredRank: 2,
        outcomes: {
          success: 'The green script gutters out letter by letter. The door opens without a sound.',
          failure: 'The hiss climbs a little, then settles. You take your hands away slowly.',
          criticalFailure: 'The latch slips. The hiss becomes a roar and the frame fills with snakes made of light.',
        },
      },
      {
        key: 'occultism',
        label: 'Unwrite the Ward',
        description: 'Speak the curse backwards, one coil at a time.',
        skill: 'occultism',
        dc: 24,
        requiredRank: 2,
        outcomes: {
          success: 'The last coil comes undone on your tongue, and the script fades to a stain.',
          failure: 'You lose the thread halfway around the frame and have to begin again.',
          criticalFailure: 'You say one coil forwards. The door hears you, and snakes made of light pour out of the wood.',
        },
      },
      goAhead('Open the Door', 'It is a door. Doors open.', 'The latch lifts, and the frame erupts with snakes made of light. Everyone beyond the door has heard you now.'),
    ],
    nextNodeId: 's4-coil-spy-parley',
    nextLabel: 'Go Through to the Urn Hall',
  }),

  gardensCarnivorousPlants: trapScene({
    id: 's5-carnivorous-plants',
    title: 'The Thrashing Beds',
    location: 'The Carnivorous Gardens · Conservatory Path',
    backdropUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
    narration:
      'Past the unlocked gate, the stone walk narrows between raised planting beds thick with caustic runoff. Pitcher-vines, sundews, and spiny creepers whip back and forth across the flags, snapping at every shadow that crosses the path.',
    trap: {
      name: 'Agitated Carnivorous Plants',
      level: 5,
      traits: ['environmental'],
      catches: 'party',
      save: 'reflex',
      dc: 22,
      basicSave: true,
      damage: [{ formula: '8d4+12', type: 'piercing' }],
    },
    safeFlag: 's5_carnivorous_plants_calmed',
    attempts: [
      {
        key: 'nature',
        label: 'Calm the Irritated Vines',
        description: 'Move slowly, wash the caustic sap from the nearest stems, and coax the beds back into their usual rhythm.',
        skill: 'nature',
        dc: 22,
        requiredRank: 2,
        outcomes: {
          success: 'The nearest creepers uncoil and droop back into their soil beds, leaving a safe lane down the stone walk.',
          failure: 'A thorny tendril snaps inches from your cuff. The plants are still agitated.',
          criticalFailure: 'Your hand brushes a trigger-hair and every vine along the walk whips inward at once.',
        },
      },
      {
        key: 'survival',
        label: 'Chart a Safe Line Through the Beds',
        description: 'Read each plant’s reach and recoil, then step only where the stems cannot cross.',
        skill: 'survival',
        dc: 25,
        requiredRank: 1,
        outcomes: {
          success: 'You mark three dry flagstones with chalk and lead the cohort through without brushing a single leaf.',
          failure: 'The wind shifts a hanging vine across your line, forcing you to pull back and re-measure.',
          criticalFailure: 'You misjudge a pitcher-vine’s reach, and the whole bed lunges across the stones.',
        },
      },
      goAhead('Push Through the Beds', 'Raise your sleeves and sprint past the snapping leaves.', 'Barbed tendrils lash out from both sides of the walk, tearing at anyone caught in the narrow lane.'),
    ],
    nextNodeId: 's5-gardens-flytraps-combat',
    nextLabel: 'Step Into the Outer Courtyard',
  }),

  forgeBoulderDeadfall: trapScene({
    id: 's6-boulder-deadfall',
    title: 'The Raised Flagstone',
    location: 'Cliffside Forge · Cave Mouth',
    backdropUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
    narration:
      'Nobody could miss the boulders. They sit in a timber cradle above the cave mouth, as big as ovens. What takes a second look is the flagstone just inside, which stands a finger’s width above its neighbors.',
    trap: {
      name: 'Boulder Deadfall',
      level: 7,
      traits: ['mechanical', 'trap'],
      catches: 'party',
      save: 'reflex',
      dc: 25,
      basicSave: true,
      damage: [{ formula: '4d10+18', type: 'bludgeoning' }],
    },
    safeFlag: 's6_deadfall_disarmed',
    attempts: [
      {
        key: 'thievery',
        label: 'Unhook the Plate',
        description: 'Find the rod that joins the flagstone to the cradle and take it out.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 25,
        requiredRank: 2,
        outcomes: {
          success: 'The rod slides free. The flagstone sinks level with a sigh, and the boulders stay where they are.',
          failure: 'The rod is there, but it will not budge at this angle.',
          criticalFailure: 'The rod shears off in your hand. Above you, timber groans.',
        },
      },
      {
        key: 'crafting',
        label: 'Block the Cradle',
        description: 'Someone built this in a hurry. Work out where it is weak, and wedge it there.',
        skill: 'crafting',
        dc: 27,
        requiredRank: 2,
        outcomes: {
          success: 'Two wedges, a mallet, and the cradle is going nowhere.',
          failure: 'The first wedge spits back out. You will need a better spot.',
          criticalFailure: 'The wedge was holding up more than you thought. Timber cracks overhead.',
        },
      },
      goAhead('Walk In', 'Straight ahead and hope.', 'The flagstone clicks. The cave mouth fills with falling rock.'),
    ],
    nextNodeId: 's6-forge-fires-combat',
    nextLabel: 'Go On Into the Forge',
  }),

  manorElectrifiedHall: trapScene({
    id: 's7-electrified-hall',
    title: 'The Water in the Grand Hall',
    location: 'Asani’s Flooded Manor · Grand Hall (G3)',
    backdropUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    narration:
      'Every way deeper into the manor crosses the drowned grand hall. Two bronze serpents hold cold lamps above the waterline, and between them something under the surface gives off a thin blue light. A dead perch floats past, perfectly cooked.',
    trap: {
      name: 'Electrified Water Ward',
      level: 8,
      complex: true,
      traits: ['magical', 'trap', 'arcane', 'electricity'],
      catches: 'party',
      save: 'reflex',
      dc: 26,
      basicSave: true,
      damage: [{ formula: '4d10', type: 'electricity' }],
    },
    safeFlag: 's7_electric_ward_disabled',
    attempts: [
      {
        key: 'thievery',
        label: 'Drain It Through the Bronze',
        description: 'Give the charge somewhere else to go.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 26,
        requiredRank: 2,
        outcomes: {
          success: 'Your wire touches bronze, every hair on your arm stands up, and the light in the water goes out.',
          failure: 'A spark jumps the gap before you can seat the wire. You shake out your fingers and look again.',
          criticalFailure: 'The wire drops into the water instead of onto the bronze.',
        },
      },
      {
        key: 'arcana',
        label: 'Quiet the Rune',
        description: 'Read the rune through a foot of moving water and bleed off its power.',
        skill: 'arcana',
        dc: 28,
        requiredRank: 2,
        outcomes: {
          success: 'You find the stroke that feeds the others and smooth it away. The light goes out.',
          failure: 'The water shifts and you lose the line you were following.',
          criticalFailure: 'You feed the rune instead of draining it, and it thanks you.',
        },
      },
      {
        key: 'occultism',
        label: 'Lull the Rune',
        description: 'Hum to the power in the water until it forgets what it is for.',
        skill: 'occultism',
        dc: 28,
        requiredRank: 2,
        outcomes: {
          success: 'The blue light dims with your voice, and when you stop, it does not come back.',
          failure: 'It listens, but it is not convinced.',
          criticalFailure: 'It hums back. Loudly.',
        },
      },
      goAhead('Wade Across', 'It is only water.', 'You are halfway over when the light under the water turns white.'),
    ],
    nextNodeId: 's7-flooded-hall-hub',
    nextLabel: 'Go On Into the Manor',
  }),

  alehouseStingerWard: trapScene({
    id: 's11-stinger-ward',
    title: 'The Cellar Trapdoor',
    location: 'Jula Alehouse · Northeast Storeroom',
    backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.url,
    narration:
      'The trapdoor has an iron ring, a century of beer stains, and a circle of fresh violet runes. There is dried blood on the ring itself, and a single small hole punched clean through the plank beside it.',
    trap: {
      name: 'Stinger Ward',
      level: 11,
      traits: ['magical', 'trap', 'poison'],
      catches: 'opener',
      save: 'fortitude',
      dc: 30,
      course: {
        maximumRounds: 6,
        stages: [
          [{ formula: '5d6', type: 'poison' }],
          [{ formula: '6d6', type: 'poison' }],
          [{ formula: '8d6', type: 'poison' }],
        ],
      },
    },
    safeFlag: 's11_stinger_ward_disabled',
    attempts: [
      {
        key: 'thievery',
        label: 'Keep the Stinger from Forming',
        description: 'The runes fire in order. Break the order.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 36,
        requiredRank: 3,
        outcomes: {
          success: 'The runes light one after another, reach the gap you made, and go dark.',
          failure: 'Something half made of smoke curls up from the ring, thinks about it, and sinks back.',
          criticalFailure: 'The runes light all at once, and the stinger that rises out of them is as long as your arm.',
        },
      },
      goAhead('Haul It Open', 'One of you takes hold of the ring and pulls.', 'A stinger of violet smoke, as long as an arm, comes up through the plank and straight into the hand on the ring.'),
    ],
    nextNodeId: 's11-smuggler-caves-entry',
    nextLabel: 'Climb Down Into the Caves',
  }),

  noodleCart: trapScene({
    id: 's16-rigged-noodle-cart',
    title: 'The Missing Noodle Cart',
    location: 'Nantambu · A Quiet Canal Landing',
    backdropUrl: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.url,
    narration:
      'Coach Mafika’s noodle cart is back at the bottom of a quiet landing: rainbow paint, brass bell, and a smell of ginger. The ginger is right. The smell of lamp oil underneath it is not, and somebody has painted the menu with the wrong number of dumplings.',
    trap: {
      name: 'Rigged Noodle Cart',
      level: 15,
      traits: ['alchemical', 'mechanical', 'trap'],
      catches: 'party',
      save: 'reflex',
      dc: 36,
      basicSave: true,
      damage: [
        { formula: '10d6', type: 'fire' },
        { formula: '10d6', type: 'piercing' },
      ],
      lasting: { name: 'a coat of sticky tar noodles (Clumsy 2) until an hour’s scrubbing gets them off', minutes: 60, clumsy: 2 },
    },
    safeFlag: 's16_noodle_cart_disarmed',
    attempts: [
      {
        key: 'thievery',
        label: 'Take the Fuse Out',
        description: 'Everything in the soup pot is tied to everything else. Find the one string that matters.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 40,
        requiredRank: 3,
        outcomes: {
          success: 'You lift out a clay jar the size of a melon, very gently, and put it in the canal.',
          failure: 'That is not the string. That is definitely not the string either.',
          criticalFailure: 'The bell on the cart rings once, all by itself.',
        },
      },
      goAhead('Wheel It Home', 'Coach Mafika will be so pleased.', 'The cart rolls about a foot. The bell rings, and the pot goes up like a second sunrise.'),
    ],
    nextNodeId: 's16-mafika-noodle-bombs',
    nextLabel: 'Go After Whoever Did This',
  }),

  cathedralFlensingChute: trapScene({
    id: 's17-flensing-chute',
    title: 'The Spiral Stair',
    location: 'Cathedral of the Hollow · Stair to the Crypt',
    backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    narration:
      'A tight stair winds down from the choir to the crypt. The steps are swept clean, which is more than can be said for anything else in this place, and the wall beside them is scored with long, even scratches at about the height of a falling body.',
    trap: {
      name: 'Flensing Chute',
      level: 12,
      traits: ['mechanical', 'trap'],
      catches: 'party',
      save: 'reflex',
      dc: 32,
      prone: true,
      damage: [
        { formula: '2d6', type: 'bludgeoning' },
        { formula: '4d12+26', type: 'slashing' },
      ],
    },
    safeFlag: 's17_flensing_chute_disabled',
    attempts: [
      {
        key: 'cipher',
        label: 'Follow the Safe-Step Cipher',
        description: 'Third, fourth, seventh, skip the next two, and keep left.',
        requiresFlag: 's17_stair_cipher_found',
        outcomes: { success: 'You go down in a strange little dance, one behind the other, and not a single stair moves.' },
      },
      {
        key: 'thievery',
        label: 'Uncouple the Risers',
        description: 'There are gears behind the gaps between the steps. You can just get a tool to them.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 35,
        requiredRank: 3,
        outcomes: {
          success: 'Something heavy drops inside the wall, and the stairs become only stairs.',
          failure: 'The gears turn your tool aside. You try to remember how many there were.',
          criticalFailure: 'The gears take your tool, and then they take the stairs.',
        },
      },
      {
        key: 'perception',
        label: 'Look for the Worn Steps',
        description: 'The people who live here must get down somehow.',
        checkAction: 'seek',
        dc: 38,
        outcomes: {
          success: 'Some steps are worn in the middle and some have never been touched. You keep to the worn ones, all the way down.',
          failure: 'In this light they all look the same.',
          criticalFailure: 'You are sure of the ninth step. You are wrong about the ninth step.',
        },
      },
      goAhead('Walk Down', 'They are stairs. You have used stairs before.', 'The steps fold flat beneath you, all at once, and the whole stair becomes a slide lined with blades.'),
    ],
    nextNodeId: 's17-a4-crypt-combat',
    nextLabel: 'Go Down to the Crypt',
  }),

  cathedralDeathlyDream: trapScene({
    id: 's17-deathly-dream',
    title: 'The Door to the Arcanum',
    location: 'Cathedral of the Hollow · Tower Stair',
    backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.url,
    narration:
      'One iron door stands between you and Dwandor. It hums. When you look at it straight on it is a door, and when you look away it is something with its mouth open.',
    trap: {
      name: 'Deathly Dream',
      level: 15,
      traits: ['magical', 'trap', 'mental'],
      catches: 'opener',
      save: 'will',
      dc: 38,
      course: { stages: [[{ formula: '4d8', type: 'mental' }]] },
    },
    safeFlag: 's17_deathly_dream_sealed',
    attempts: [
      {
        key: 'thievery',
        label: 'Seal the Rift',
        description: 'Iron filings, grave salt, plain river clay. Pack the gap with things that are certain they are real.',
        skill: 'thievery',
        checkAction: 'disable-a-device',
        dc: 40,
        requiredRank: 3,
        outcomes: {
          success: 'The hum stops. It is a door, however you look at it.',
          failure: 'The clay slides out of the gap as fast as you can press it in.',
          criticalFailure: 'The gap closes around your hand and pulls.',
        },
      },
      goAhead('Open the Door', 'One of you takes the handle.', 'The handle turns, and whoever was holding it is not on the stair any more.'),
    ],
    nextNodeId: 's17-a8-dwandor-combat',
    nextLabel: 'Face the Arch-Lich',
  }),

  barbVenomPool: trapScene({
    id: 's20-venom-pool',
    title: 'The Pool in the Hall',
    location: 'The Barb · Alchemical Wing',
    backdropUrl: SUNBOUGH_BOOK6_MAPS.theBarb.url,
    narration:
      'A green pool fills the hallway from wall to wall. It is not deep. It is eating the floor quietly, without any hurry, and it draws itself up a little when you step closer.',
    trap: {
      name: 'Venom Pool',
      level: 18,
      complex: true,
      traits: ['environmental', 'poison'],
      catches: 'party',
      save: 'fortitude',
      dc: 40,
      basicSave: true,
      damage: [{ formula: '10d8', type: 'poison' }],
    },
    safeFlag: 's20_venom_pool_neutralized',
    attempts: [
      {
        key: 'crafting',
        label: 'Neutralize the Acid',
        description: 'Chalk, soda ash, and a very long spoon.',
        skill: 'crafting',
        dc: 40,
        requiredRank: 3,
        outcomes: {
          success: 'The pool fizzes, whitens, and sets into something like old plaster.',
          failure: 'It eats the chalk. It eats the spoon.',
          criticalFailure: 'The pool swallows the whole mixture and breathes out.',
        },
      },
      {
        key: 'survival',
        label: 'Starve It',
        description: 'It behaves like a living thing. Living things can be turned around.',
        skill: 'survival',
        dc: 42,
        requiredRank: 4,
        outcomes: {
          success: 'You lay a line of ash it will not cross, then another behind it, until it has nowhere to be.',
          failure: 'It finds the gap in your line and leans on it.',
          criticalFailure: 'It was waiting for you to come within reach.',
        },
      },
      goAhead('Run Through', 'It is not that wide.', 'Your first step breaks the surface, and the pool breathes out a cloud that fills the hall to the ceiling.'),
    ],
    nextNodeId: 's20-combat-barb-slurries',
    nextLabel: 'Go On to the Laboratory',
  }),
} as const;
