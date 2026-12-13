import type {AnimalPresetDef} from './companionPresets';

const small={
  size:'Small',isMount:false,speedFt:25,baseHp:8,strMod:3,dexMod:1,conMod:2,wisMod:2,
  vision:'low-light',supportEffectKey:'generic_support',
} as const;
const large={...small,size:'Large',scentFt:30} as const;
const agile={...small,baseHp:6,dexMod:3,conMod:1,wisMod:1};
function attack(name:string,die:number,damageType:string,...traits:string[]){
  return {name,die,damageType,traits};
}
const foot=attack('Foot',6,'bludgeoning');
const horn=attack('Horn',8,'piercing');
const jaws=attack('Jaws',8,'piercing');
const fear={
  intimidation:true,supportEffectKey:'companion_fear',
  supportBenefit:'Until your next turn, foes you damage with a Strike in companion reach become frightened 1.',
} as const;

export const additionalCompanions:AnimalPresetDef[]=[
  // Quest for the Frozen Flame, Burning Tundra
  {...large,subtype:'Triceratops',defaultName:'Crown',isMount:true,intimidation:true,
    primaryWeapon:horn,secondaryWeapon:foot,color:'#75896A',
    supportEffectKey:'triceratops_gore',supportBenefit:'Until your next turn, damaging Strikes against prone foes in reach inflict 1d8 persistent bleed.'},
  {...large,subtype:'Rhinoceros',defaultName:'Granite',isMount:true,speedFt:30,vision:'normal',conMod:3,wisMod:1,
    primaryWeapon:horn,secondaryWeapon:foot,color:'#878686',
    supportEffectKey:'rhino_clumsy',supportBenefit:'Before your next turn, the first foe you hit and damage in companion reach is clumsy 1 through the end of your next turn.'},
  {...large,...fear,subtype:'Tyrannosaurus',defaultName:'Rex',speedFt:35,conMod:3,wisMod:1,
    primaryWeapon:jaws,secondaryWeapon:foot,color:'#9B6A4D'},
  // Highhelm
  {...small,subtype:'Draft Lizard',defaultName:'Slate',isMount:true,size:'Medium',dexMod:2,wisMod:1,
    vision:'darkvision',scentFt:30,primaryWeapon:jaws,secondaryWeapon:attack('Tail',6,'bludgeoning','Finesse'),color:'#708855',
    supportEffectKey:'draft_assist',supportBenefit:'Gain +1 circumstance on your next Strike attack roll against a foe in lizard reach before your next turn.'},
  {...small,subtype:'Dromaeosaur',defaultName:'Dash',speedFt:50,baseHp:6,strMod:2,dexMod:3,wisMod:1,scentFt:30,
    primaryWeapon:{...jaws,traits:['Finesse']},secondaryWeapon:attack('Talon',6,'slashing','Agile','Finesse'),color:'#CE774A',
    supportBenefit:'Manual — For each attack until your next turn, you may count the raptor in an empty space within 10 ft of it for flanking with you.'},
  {...agile,subtype:'Scorpion',defaultName:'Barb',speedFt:30,vision:'darkvision',
    primaryWeapon:attack('Stinger',6,'piercing'),primaryBonus:{formula:'1d4',type:'poison'},
    secondaryWeapon:attack('Pincer',6,'slashing','Agile'),color:'#823F38',
    supportEffectKey:'scorpion_poison',supportBenefit:'Until your next turn, your damaging Strikes in scorpion reach inflict 1d6 persistent poison.'},
  {...agile,subtype:'Snake',defaultName:'Coil',speedFt:20,mountSpeeds:{climb:20,swim:20},scentFt:30,
    primaryWeapon:{...jaws,traits:['Finesse']},color:'#609351',
    supportBenefit:'Manual — Until your next turn, foes threatened by the snake of your level or lower cannot react to your actions.'},
  {...small,...fear,subtype:'Ape',defaultName:'Knuckle',mountSpeeds:{climb:25},
    primaryWeapon:attack('Fist',8,'bludgeoning'),color:'#80604B'},
  {...small,subtype:'Crocodile',defaultName:'Snap',speedFt:20,mountSpeeds:{swim:25},baseHp:6,dexMod:2,wisMod:1,
    primaryWeapon:jaws,secondaryWeapon:attack('Tail',6,'bludgeoning','Finesse'),color:'#577445',note:'Holds breath for about 2 hours.',
    supportBenefit:'Manual — Before your next turn, latch onto one foe damaged by your Strike in reach. Follow it through your next turn. Smaller foes lose 10 ft of Speed and cannot Fly. Release before biting.'},
  {...small,subtype:'Shark',defaultName:'Reef',speedFt:0,mountSpeeds:{swim:40},baseHp:6,dexMod:2,wisMod:1,
    vision:'normal',scentFt:60,primaryWeapon:jaws,color:'#427C97',note:'Aquatic. Detects blood in water up to 1 mile away.',
    supportBenefit:'Manual — Until your next turn, when your Strike deals piercing or slashing damage in shark reach, the shark deals 1d8 slashing damage.'},
  {...small,subtype:'Arboreal Sapling',defaultName:'Sprig',primaryWeapon:attack('Branch',8,'bludgeoning'),color:'#749548',
    note:'Plant companion.',
    supportBenefit:'Manual — Until your next turn, a foe you hit and damage in sapling reach treats its next square of movement as difficult terrain.'},
  {...agile,subtype:'Shadow Hound',defaultName:'Dusk',speedFt:30,baseHp:4,strMod:2,chaMod:1,
    intimidation:true,vision:'darkvision',scentFt:30,primaryWeapon:{...jaws,traits:['Finesse']},color:'#575472',
    note:'Access requires Shadowcaster.',
    supportBenefit:'Manual — Before your next turn, damage a foe in hound reach with a Strike. You and the hound are concealed to that foe through the end of your next turn.'},
  {...small,subtype:'Wood Elemental',defaultName:'Burl',strMod:2,wisMod:1,mountSpeeds:{climb:25},
    vision:'darkvision',primaryWeapon:attack('Branch',8,'bludgeoning'),color:'#947343',note:'Leaf order access. Plant, wood.',
    supportBenefit:'Manual — Until your next turn, damaging Strikes in reach impose a –5 ft circumstance penalty to Speeds (–10 on a critical hit) for 1 minute. The foe or an adjacent creature can Interact to remove it.'},
];
