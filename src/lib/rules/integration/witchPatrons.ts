import type {SkillKey,WeaponAttack,AttributeKey} from '../../../types/pf2e';

export type WitchTradition = 'arcane'|'divine'|'occult'|'primal';
export interface WitchPatron {
  name:string; tradition:WitchTradition; skill:SkillKey;
  hex:string; spell:string; familiarAbility:string;
}
// Common ORC patrons (Player Core, Howl of the Wild, Lost Omens Divine Mysteries).
// Summon Animal is the default Wilding Steward grant; Dizzying Colors is the default Ripple in the Deep grant.
export const WITCH_PATRONS:readonly WitchPatron[] = [
  {name:'Silence in Snow',tradition:'primal',skill:'nature',hex:'Clinging Ice',spell:'Gust of Wind',familiarAbility:'Familiar of Freezing Rime'},
  {name:'Spinner of Threads',tradition:'occult',skill:'occultism',hex:'Nudge Fate',spell:'Sure Strike',familiarAbility:'Familiar of Balanced Luck'},
  {name:'Faith’s Flamekeeper',tradition:'divine',skill:'religion',hex:'Stoke the Heart',spell:'Command',familiarAbility:'Familiar of Restored Spirit'},
  {name:'Starless Shadow',tradition:'occult',skill:'occultism',hex:'Shroud of Night',spell:'Fear',familiarAbility:'Familiar of Stalking Night'},
  {name:'The Inscribed One',tradition:'arcane',skill:'arcana',hex:'Discern Secrets',spell:'Runic Weapon',familiarAbility:'Familiar of Flowing Script'},
  {name:'The Resentment',tradition:'occult',skill:'occultism',hex:'Evil Eye',spell:'Enfeeble',familiarAbility:'Familiar of Ongoing Misery'},
  {name:'Wilding Steward',tradition:'primal',skill:'nature',hex:'Wilding Word',spell:'Summon Animal',familiarAbility:'Familiar of Keen Senses'},
  {name:'Devourer of Decay',tradition:'primal',skill:'nature',hex:'Scrounger’s Glee',spell:'Enfeeble',familiarAbility:'Familiar of Parasitic Might'},
  {name:'Ripple in the Deep',tradition:'primal',skill:'nature',hex:'Sting of the Sea',spell:'Dizzying Colors',familiarAbility:'Familiar of Overwhelming Tides'},
  {name:'Whisper of Wings',tradition:'primal',skill:'nature',hex:'Murmuration',spell:'Gentle Landing',familiarAbility:'Familiar of Nimble Flight'},
  {name:'Choir Politic',tradition:'divine',skill:'society',hex:'Share Vision',spell:'Share Lore',familiarAbility:'Familiar of Bolstering Aid'},
  {name:'Paradox of Opposites',tradition:'divine',skill:'religion',hex:'Trade Death for Life',spell:'Sleep',familiarAbility:'Familiar of Paired Perplexity'},
  {name:'The Unseen Broker',tradition:'occult',skill:'occultism',hex:'Pact Broker',spell:'Command',familiarAbility:'Familiar of Enticing Negotiation'},
];
const normalize=(name:string)=>name.toLowerCase().replace(/[’']/g,'').replace(/\s*\([^)]*\)\s*$/,'').trim();
export function witchPatron(name:string|undefined):WitchPatron|undefined {
  return WITCH_PATRONS.find(p=>normalize(p.name)===normalize(name??''));
}
export const WITCH_PATRON_OPTIONS = WITCH_PATRONS.map(p=>p.name+' ('+p.tradition[0].toUpperCase()+p.tradition.slice(1)+')');
export function witchHex(spell:{name:string;traits?:string[];isFocus?:boolean}):boolean {
  return Boolean(spell.isFocus&&(spell.traits?.some(t=>t.toLowerCase()==='hex')||
    WITCH_PATRONS.some(p=>normalize(p.hex)===normalize(spell.name))||
    ['phase familiar','patrons puppet','cackle','veil of dreams','elemental betrayal','life boost','blood ward','needle of vengeance'].includes(normalize(spell.name))));
}

export const WITCH_BASIC_LESSONS = [
 {name:'Lesson of Dreams',hex:'Veil of Dreams',spells:['Sleep']},
 {name:'Lesson of Elements',hex:'Elemental Betrayal',spells:['Breathe Fire','Gust of Wind','Hydraulic Push','Pummeling Rubble']},
 {name:'Lesson of Life',hex:'Life Boost',spells:['Spirit Link']},
 {name:'Lesson of Protection',hex:'Blood Ward',spells:['Mystic Armor']},
 {name:'Lesson of Vengeance',hex:'Needle of Vengeance',spells:['Phantom Pain']},
] as const;
export function witchBasicLesson(name:string|undefined,spell:string|undefined){
 const lesson=WITCH_BASIC_LESSONS.find(l=>normalize(l.name)===normalize(name??''));
 if(!lesson)return undefined;
 return {name:lesson.name,hex:lesson.hex,spell:lesson.spells.find(s=>normalize(s)===normalize(spell??''))??lesson.spells[0]};
}
export function witchFocusCapacity(spells:readonly {isCantrip?:boolean;rank:number}[]):number {
 return Math.min(3,spells.filter(s=>!s.isCantrip&&s.rank>0).length);
}

export const WITCH_ARMAMENTS = ['Eldritch Nails','Iron Teeth','Living Hair'] as const;
export type WitchArmament=typeof WITCH_ARMAMENTS[number];
/** One acquired armament, not a held item and not a free handwrap rune. */
export function witchArmamentAttack(choice:WitchArmament,level:number,attributes:Record<AttributeKey,number>,proficiency:number,specialization:number):WeaponAttack{
 const hair=choice==='Living Hair',teeth=choice==='Iron Teeth';
 const attackAttribute=hair&&attributes.dex>attributes.str?'dex':'str';
 return {id:'witch-armament-'+(hair?'hair':teeth?'teeth':'nails'),name:hair?'Hair':teeth?'Jaws':'Nails',group:'brawling',
  attackBonus:attributes[attackAttribute]+(proficiency>0?level+proficiency:0),attackAttribute,
  damageDice:1,damageDie:hair?4:teeth?8:6,damageBonus:attributes.str+specialization,
  damageType:hair?'bludgeoning':teeth?'piercing':'slashing',traits:hair?['Agile','Disarm','Finesse','Trip','Unarmed']:teeth?['Unarmed']:['Agile','Unarmed'],
  handsRequired:0,attackHands:0,propertyRunes:[],potency:0,striking:0,isRanged:false,reachFt:5,reload:0,loaded:true,
  damageSourceInventory:{materials:[],propertyRunesKnown:true}};
}
