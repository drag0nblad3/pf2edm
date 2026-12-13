import type {AnimalPresetDef} from './companionPresets';

type Attack = AnimalPresetDef['primaryWeapon'];
function attack(name:string,die:number,damageType:string,...traits:string[]):Attack {
  return {name,die,damageType,traits};
}
const common = {
  isMount:true, size:'Large', speedFt:35, baseHp:8,
  strMod:3,dexMod:2,conMod:2,wisMod:1,vision:'low-light',
  supportEffectKey:'generic_support',
} as const;
const charge = {
  supportEffectKey:'horse_charge_bonus',
  supportBenefit:'While riding, move at least 10 ft before a melee Strike for +2 circumstance damage per weapon die (+3 with jousting).',
} as const;

export const mountPresets:AnimalPresetDef[] = [
  // Horse, Medium option (Player Core)
  {...common,...charge,subtype:'Pony',defaultName:'Clover',size:'Medium',speedFt:40,scentFt:30,
    primaryWeapon:attack('Hoof',6,'bludgeoning','Agile'),color:'#AB7849'},
  {...common,subtype:'Camel',defaultName:'Dune',scentFt:30,
    note:'Choose heat or cold tolerance through extreme temperatures (manual).',
    primaryWeapon:attack('Jaws',6,'piercing'),color:'#C29960',
    supportBenefit:'Manual — Spit at a foe within 10 ft. On a ranged attack hit, the foe is dazzled for 1 round.'},
  {...common,subtype:'Elephant',defaultName:'Thunder',dexMod:1,wisMod:2,scentFt:30,intimidation:true,
    primaryWeapon:attack('Horn',8,'piercing'),secondaryWeapon:attack('Foot',6,'bludgeoning'),color:'#79858D',
    supportBenefit:'Manual — Before your next turn, the first foe you damage within elephant reach takes –4 status to purely auditory Perception until the end of your next turn.'},
  {...common,subtype:'Beetle',defaultName:'Onyx',dexMod:1,conMod:3,
    primaryWeapon:attack('Mandible',8,'piercing'),secondaryWeapon:attack('Foot',6,'bludgeoning','Agile'),color:'#35796D',
    supportBenefit:'Manual — While riding until your next turn, a foe you damage chooses to be pushed 5 ft away or be off-guard until the end of your next turn.'},
  {...common,subtype:'Goblin Dog',defaultName:'Scruff',size:'Medium',speedFt:40,baseHp:6,vision:'normal',
    primaryWeapon:attack('Jaws',6,'piercing'),color:'#94765A',
    supportBenefit:'Manual — A foe you damage within dog reach becomes sickened 1 until your next turn or until it Interacts to brush off the dander.'},
  {...common,subtype:'Monitor Lizard',defaultName:'Flint',size:'Medium',speedFt:30,scentFt:30,
    primaryWeapon:attack('Jaws',8,'piercing'),color:'#648046',
    supportBenefit:'Manual — Until your next turn, mark adjacent foes damaged by your Strikes. Each manipulate action they attempt through the end of your next turn requires a DC 5 flat check or is disrupted.'},
  {...common,subtype:'Legchair',defaultName:'Ottoman',speedFt:40,scentFt:30,
    primaryWeapon:attack('Hoof',6,'bludgeoning','Agile'),color:'#99654E',
    supportEffectKey:'legchair_cover',supportBenefit:'Gain lesser cover against attacks from any direction until your next turn.'},
  {...common,subtype:'Terror Bird',defaultName:'Rattle',speedFt:40,
    primaryWeapon:attack('Beak',8,'piercing'),secondaryWeapon:attack('Talon',6,'piercing','Agile'),color:'#CA7743',
    supportEffectKey:'terror_bird_screech',supportBenefit:'Foes damaged by your Strikes within the bird’s reach become off-guard until your next turn.'},
  // Howl of the Wild
  {...common,subtype:'Antelope',defaultName:'Swift',speedFt:40,baseHp:6,strMod:2,dexMod:3,
    primaryWeapon:attack('Horns',6,'piercing','Finesse'),secondaryWeapon:attack('Hoof',4,'bludgeoning','Agile','Finesse'),color:'#BE8D51',
    supportEffectKey:'antelope_bleed',supportBenefit:'While riding until your next turn, your damaging Strikes against foes in antelope reach deal 1d6 persistent bleed.'},
  {...common,...charge,subtype:'Hippocampus',defaultName:'Tide',minLevel:4,speedFt:5,mountSpeeds:{swim:40},
    baseHp:6,dexMod:1,conMod:3,vision:'darkvision',scentFt:30,note:'Aquatic',
    primaryWeapon:attack('Tail',6,'bludgeoning'),color:'#29858C'},
  {...common,...charge,subtype:'Hippogriff',defaultName:'Gale',minLevel:14,speedFt:30,mountSpeeds:{fly:60},
    strMod:2,wisMod:2,vision:'darkvision',scentFt:30,
    primaryWeapon:attack('Beak',6,'piercing'),secondaryWeapon:attack('Talon',4,'slashing','Agile'),color:'#AC926B'},
];
