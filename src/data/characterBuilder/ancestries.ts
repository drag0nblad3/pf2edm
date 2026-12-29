import {versatileHeritageAllowed} from './versatileHeritages';
import type { AncestryOption } from './types';

import { ARCHIVE_ANCESTRIES, ARCHIVE_HERITAGES, type ArchiveHeritage } from './ancestryArchive';

const reviewedAncestries: AncestryOption[] = [
  {
    name: 'Human',
    hp: 8,
    speedFt: 25,
    vision: 'normal',
    fixedBoosts: [],
    freeBoosts: 2,
    heritages: [
      { name: 'Versatile Human', note: 'Gain a bonus 1st-level General Feat.' },
      { name: 'Wintertouched Human', note: 'Cold resistance equal to half level (minimum 1); environmental cold protection is manual.' },
      { name: 'Skilled Human', note: 'Become Trained in one extra skill.' },
      { name: 'Aiuvarin (Half-Elf)', visionOverride: 'low-light', note: 'Low-Light Vision and Elf ancestry access.' },
      { name: 'Dromaar (Half-Orc)', visionOverride: 'low-light', note: 'Low-Light Vision and Orc ancestry access.' },
    ],
  },
  {
    name: 'Elf',
    hp: 6,
    speedFt: 30,
    vision: 'low-light',
    fixedBoosts: ['dex', 'int'],
    flaw: 'con',
    freeBoosts: 1,
    heritages: [
      { name: 'Cavern Elf', visionOverride: 'darkvision', note: 'Upgrade vision to full Darkvision.' },
      { name: 'Arctic Elf', note: 'Cold resistance equal to half level (minimum 1); environmental cold protection is manual.' },
      { name: 'Desert Elf', note: 'Fire resistance equal to half level (minimum 1); environmental heat protection is manual.' },
      { name: 'Woodland Elf', note: 'Stride smoothly through forest terrain & Climb.' },
      { name: 'Seer Elf', note: 'Innate Detect Magic cantrip and +1 to Identify Magic.' },
      { name: 'Whisper Elf', note: 'Keen hearing (+2 to Seek hidden creatures).' },
    ],
  },
  {
    name: 'Dwarf',
    hp: 10,
    speedFt: 20,
    vision: 'darkvision',
    fixedBoosts: ['con', 'wis'],
    flaw: 'cha',
    freeBoosts: 1,
    heritages: [
      { name: 'Rock Dwarf', note: '+2 circumstance bonus vs Shove and Trip.' },
      { name: 'Strong-Blooded Dwarf', note: 'Poison resistance and faster poison recovery.' },
      { name: 'Forge Dwarf', note: 'Fire resistance equal to half your level.' },
      { name: 'Death Warden Dwarf', note: 'Success against void becomes critical success; undead-origin effects require adjudication.' },
      { name: 'Ancient-Blooded Dwarf', note: 'Reaction to gain +1 vs magical saving throws.' },
    ],
  },
  {
    name: 'Gnome',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['con', 'cha'],
    flaw: 'str',
    freeBoosts: 1,
    heritages: [
      { name: 'Fey-Touched Gnome', note: 'Gain an innate Primal cantrip.' },
      { name: 'Umbral Gnome', visionOverride: 'darkvision', note: 'Upgrade vision to full Darkvision.' },
      { name: 'Sensate Gnome', note: 'Imprecise scent 30 ft and +2 to Seek hidden foes.' },
      { name: 'Wellspring Gnome', note: 'Gain an innate Arcane, Divine, or Occult cantrip.' },
    ],
  },
  {
    name: 'Goblin',
    hp: 6,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'wis',
    freeBoosts: 1,
    heritages: [
      { name: 'Unbreakable Goblin', hpBonus: 4, note: '10 Ancestry HP and halved falling damage.' },
      { name: 'Charhide Goblin', note: 'Fire resistance and easier fire persistent recovery.' },
      { name: 'Razortooth Goblin', note: '1d6 Finesse Jaws unarmed Strike.' },
      { name: 'Snow Goblin', note: 'Cold resistance equal to half your level.' },
    ],
  },
  {
    name: 'Halfling',
    hp: 6,
    speedFt: 25,
    vision: 'normal',
    fixedBoosts: ['dex', 'wis'],
    flaw: 'str',
    freeBoosts: 1,
    heritages: [
      { name: 'Gutsy Halfling', note: 'Upgrade successes against emotion/fear effects to critical successes.' },
      { name: 'Twilight Halfling', visionOverride: 'low-light', note: 'Low-Light Vision.' },
      { name: 'Nomadic Halfling', note: 'Two additional language choices.' },
      { name: 'Hillock Halfling', note: 'Recover extra HP during 10-minute Treat Wounds.' },
      { name: 'Wildwood Halfling', note: 'Ignore difficult terrain from foliage and undergrowth.' },
    ],
  },
  {
    name: 'Leshy',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['con', 'wis'],
    flaw: 'int',
    freeBoosts: 1,
    heritages: [
      { name: 'Leaf Leshy', note: 'Take zero falling damage as you glide softly down.' },
      { name: 'Root Leshy', hpBonus: 2, note: '10 ancestry HP; conditional forced movement defenses are manual.' },
      { name: 'Fungus Leshy', visionOverride: 'darkvision', note: 'Darkvision adapted to subterranean vaults.' },
      { name: 'Vine Leshy', note: 'Successful Climb checks become critical successes; free-hand exception requires adjudication.' },
      { name: 'Cactus Leshy', note: '1d6 Finesse Spine unarmed attack.' },
    ],
  },
  {
    name: 'Orc',
    hp: 10,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: [],
    freeBoosts: 2,
    heritages: [
      { name: 'Hold-Scarred Orc', hpBonus: 2, note: '12 Ancestry HP and Diehard feat.' },
      { name: 'Grave Orc', note: 'Void resistance equal to half level (minimum 1); +1 circumstance vs death and void effects.' },
      { name: 'Winter Orc', note: 'Trained in Survival; environmental cold protection is manual.' },
      { name: 'Battle-Ready Orc', note: 'Trained in Intimidation and Intimidating Glare.' },
      { name: 'Badlands Orc', note: 'Ignore harsh heat and Hustle twice as long.' },
      { name: 'Rainfall Orc', note: '+1 circumstance to saves vs disease; Climb/Swim bonus remains manual.' },
    ],
  },
  {
    name: 'Catfolk',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'wis',
    freeBoosts: 1,
    heritages: [
      { name: 'Hunting Catfolk', note: 'Imprecise scent 30 ft and Track bonus.' },
      { name: 'Winter Catfolk', note: 'Cold resistance equal to half level (minimum 1); environmental cold protection is manual.' },
      { name: 'Clawed Catfolk', note: '1d6 Agile Finesse Claw unarmed attacks.' },
      { name: 'Liminal Catfolk', note: 'Occult innate Detect Magic; bonus to Recall Knowledge about extraplanar creatures is manual.' },
      { name: 'Nine Lives Catfolk', note: 'Grants Diehard (Dying 5); recovery check DC is 10 before other modifiers.' },
    ],
  },
  {
    name: 'Kobold',
    hp: 6,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'con',
    freeBoosts: 1,
    heritages: [
      { name: 'Dragonscaled Kobold', hpBonus: 4, note: '10 ancestry HP; +1 circumstance against sleep; dragon breath and paralysis predicates remain manual.' },
      { name: 'Spellhorn Kobold', note: 'Choose a common arcane innate cantrip.' },
      { name: 'Caveclimber Kobold', note: 'Grants Combat Climber; successful Climb checks become critical successes. Free-hand exception requires adjudication.' },
      { name: 'Strongjaw Kobold', note: '1d6 Finesse Jaws unarmed Strike.' },
    ],
  },
];

/** Keep reviewed legacy labels/default order; append all source-backed options.
 * The archive supplies base facts, not blanket approval of special mechanics. */
const heritageKey=(name:string)=>name.toLowerCase().replace(/ \(half-(elf|orc)\)$/,'');
const projectedHeritage=(h:ArchiveHeritage):AncestryOption['heritages'][number]=>({
 name:h.name,sourceId:h.id,rarity:h.rarity,manualReview:true,
 note:'Partial automation — review heritage-specific rules and access. '+h.description,
});
/** Ancestry features the engine plays in full. */
const PLAYED_FEATURES:ReadonlySet<string>=new Set(['Keen Eyes']);
function assembleAncestry(name:string):AncestryOption {
 const base=ARCHIVE_ANCESTRIES.find(a=>a.name===name)!;
 const reviewed=reviewedAncestries.find(a=>a.name===name);
 const options=ARCHIVE_HERITAGES.filter(h=>h.ancestry===name||h.ancestry===null&&versatileHeritageAllowed(name,h.name));
 const existing=(reviewed?.heritages??[]).map(h=>({...h,sourceId:options.find(x=>heritageKey(x.name)===heritageKey(h.name))?.id}));
 const seen=new Set(existing.map(h=>heritageKey(h.name)));
 const extra=options.filter(h=>!seen.has(heritageKey(h.name))).sort((a,b)=>Number(a.ancestry===null)-Number(b.ancestry===null)||a.name.localeCompare(b.name)).map(projectedHeritage);
 const manualReview=[...base.features.filter(f=>!PLAYED_FEATURES.has(f)).map(f=>'Ancestry feature: '+f),...base.ruleKeys.map(k=>'Ancestry rule: '+k)];
 return {name,sourceId:base.id,rarity:base.rarity,hp:base.hp,speedFt:base.speedFt,vision:base.vision,fixedBoosts:[...base.fixedBoosts],freeBoosts:base.freeBoosts,flaw:base.flaw,manualReview,heritages:[...existing,...extra]};
}
export const BUILDER_ANCESTRIES:AncestryOption[]=[...reviewedAncestries.map(a=>a.name),...ARCHIVE_ANCESTRIES.filter(a=>!reviewedAncestries.some(r=>r.name===a.name)).map(a=>a.name)].map(assembleAncestry);
