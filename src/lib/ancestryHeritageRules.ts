import naturalStrikeArchive from '../data/characterBuilder/ancestryNaturalStrikes.json';
import { listCompendiumSpells, lookupCompendiumSpell } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import { calculateFallingDamage } from './pf2eRules';
import type { NumericModifier } from './rules/resolution/modifiers';
import { ancestryIdentity } from './ancestryFeatSlots';
import type { CharacterSheet, Combatant, SkillKey, WeaponAttack, AttributeKey, ProficiencyRank, SpellcasterProfile, DegreeOfSuccess } from '../types/pf2e';

/** Exact identity pairing for reviewed native heritage mechanics. A versatile
 * heritage has a null ancestry restriction. These rows are source facts, not
 * authorization for arbitrary Foundry rule execution. */
export function heritageMatches(ancestry:string,heritage:string,row:{ancestry:string|null;heritage:string}):boolean{
  return ancestryIdentity(heritage)===ancestryIdentity(row.heritage)&&
    (row.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(row.ancestry));
}
type ResistanceRow={heritage:string;ancestry:string|null;type:string;value:number|'half'|'half-min1';source:string};
/** Reviewed unconditional Resistance elements in pinned heritages-001.jsonl.
 * Unknown selectors, choices, exceptions and predicates are deliberately omitted. */
const resistanceRows:readonly ResistanceRow[]=[
  {"heritage":"Arctic Elf","ancestry":"Elf","type":"cold","value":"half-min1","source":"heritages:1dYDucCIaZpCJqBc"},
  {"heritage":"Benthic Azarketi","ancestry":"Azarketi","type":"cold","value":"half","source":"heritages:HFHSh2RWuxa4GhhQ"},
  {"heritage":"Charhide Goblin","ancestry":"Goblin","type":"fire","value":"half-min1","source":"heritages:32oX6hHUY6K8N70Q"},
  {"heritage":"Deny the Firstborn Pursuit","ancestry":"Yaksha","type":"mental","value":"half-min1","source":"heritages:AWLcCe69nzxZzWQc"},
  {"heritage":"Desert Elf","ancestry":"Elf","type":"fire","value":"half-min1","source":"heritages:kiKxnKd7Dfegk9dM"},
  {"heritage":"Forge Dwarf","ancestry":"Dwarf","type":"fire","value":"half-min1","source":"heritages:5CqsBKCZuGON53Hk"},
  {"heritage":"Frozen Wind Kitsune","ancestry":"Kitsune","type":"cold","value":"half-min1","source":"heritages:kHT9dFJt5yTjeYoB"},
  {"heritage":"Ghost Poppet","ancestry":"Poppet","type":"void","value":"half-min1","source":"heritages:Je15UGsLWYaaGJSW"},
  {"heritage":"Glacier Cavern Minotaur","ancestry":"Minotaur","type":"cold","value":"half-min1","source":"heritages:jP9ORt0jgY5VHyD3"},
  {"heritage":"Grave Orc","ancestry":"Orc","type":"void","value":"half-min1","source":"heritages:VvEAFoxuddYNBmNc"},
  {"heritage":"Inured Azarketi","ancestry":"Azarketi","type":"poison","value":"half-min1","source":"heritages:7ZDCShtRg5QZggrU"},
  {"heritage":"Koblak Bugbear","ancestry":"Bugbear","type":"void","value":"half-min1","source":"heritages:H16ph8CHJG0fpyqA"},
  {"heritage":"Mountaineer Samsaran","ancestry":"Samsaran","type":"cold","value":"half-min1","source":"heritages:IZqIVO1IOK3fAp30"},
  {"heritage":"Naari","ancestry":null,"type":"fire","value":"half-min1","source":"heritages:Svk2CHwvurK1QQhD"},
  {"heritage":"Reef Merfolk","ancestry":"Merfolk","type":"poison","value":"half-min1","source":"heritages:Q5NrFWKDMCoVn9qR"},
  {"heritage":"Sandstrider Lizardfolk","ancestry":"Lizardfolk","type":"fire","value":"half-min1","source":"heritages:6xxXtgj3fcCi53lt"},
  {"heritage":"Shapewrought Fleshwarp","ancestry":"Fleshwarp","type":"mental","value":"half-min1","source":"heritages:uxtcKTkD62SmrUoh"},
  {"heritage":"Smokeworker Hobgoblin","ancestry":"Hobgoblin","type":"fire","value":"half-min1","source":"heritages:n2eJEjA8pnOMiuCm"},
  {"heritage":"Snow Goblin","ancestry":"Goblin","type":"cold","value":"half-min1","source":"heritages:gQyPU441J3rGt8mD"},
  {"heritage":"Snow Rat","ancestry":"Ratfolk","type":"cold","value":"half-min1","source":"heritages:7lFPhRMAFXQsXUP2"},
  {"heritage":"Stormtossed Tengu","ancestry":"Tengu","type":"electricity","value":"half-min1","source":"heritages:7vHLPleFpSqKAjWG"},
  {"heritage":"Strong-Blooded Dwarf","ancestry":"Dwarf","type":"poison","value":"half-min1","source":"heritages:UV2sABrTC5teOXTE"},
  {"heritage":"Talos","ancestry":null,"type":"electricity","value":"half-min1","source":"heritages:Ga7UEU186pjq7LBD"},
  {"heritage":"Thickcoat Shoony","ancestry":"Shoony","type":"cold","value":"half-min1","source":"heritages:MhXHEh7utEfxBwmc"},
  {"heritage":"Venom-Resistant Vishkanya","ancestry":"Vishkanya","type":"poison","value":"half-min1","source":"heritages:OBxrlZKg0IC5n238"},
  {"heritage":"Venomshield Nagaji","ancestry":"Nagaji","type":"poison","value":"half-min1","source":"heritages:2jsWmnKtidCTpaQV"},
  {"heritage":"Virtuous Tanuki","ancestry":"Tanuki","type":"poison","value":"half-min1","source":"heritages:JtrZ2TcPXP1uIcmd"},
  {"heritage":"Vivacious Gnome","ancestry":"Gnome","type":"void","value":"half-min1","source":"heritages:ViKRoVgog172r163"},
  {"heritage":"Wikkawak Bugbear","ancestry":"Bugbear","type":"cold","value":"half-min1","source":"heritages:dIou0yyQtW95xWzP"},
  {"heritage":"Winter Catfolk","ancestry":"Catfolk","type":"cold","value":"half-min1","source":"heritages:6dMd4JG0ndrObEUj"},
  {"heritage":"Winter Kholo","ancestry":"Kholo","type":"cold","value":"half-min1","source":"heritages:hwRWx3hWx8ahBdz0"},
  {"heritage":"Wintertouched Human","ancestry":"Human","type":"cold","value":"half-min1","source":"heritages:KO33MNyY9VqNQmbZ"},
];
export function ancestryHeritageResistances(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'>):NonNullable<Combatant['resistances']>{
  if(!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return [];
  const byType=new Map<string,number>();
  for(const row of resistanceRows){
    if(!heritageMatches(pc.ancestry,pc.heritage,row))continue;
    const value=typeof row.value==='number'?row.value:Math.max(row.value==='half-min1'?1:0,Math.floor(pc.level/2));
    if(value>0)byType.set(row.type,Math.max(byType.get(row.type)??0,value));
  }
  return [...byType].map(([type,value])=>({type,value}));
}

/** Source-backed ancestry HP overrides, fixed skill/feat grants, and natural
 * Strikes for currently selectable native heritages. The grants are inventory
 * records; a feat without a verified runtime implementation stays manual. */
const hpRows=[
  {ancestry:'Goblin',heritage:'Unbreakable Goblin',hp:10},
  {ancestry:'Orc',heritage:'Hold-Scarred Orc',hp:12},
  {ancestry:'Leshy',heritage:'Root Leshy',hp:10},
  {ancestry:'Kobold',heritage:'Dragonscaled Kobold',hp:10},
];
export function heritageAncestryHp(ancestry:string,heritage:string,fallback:number):number{
  return hpRows.find(r=>heritageMatches(ancestry,heritage,r))?.hp??fallback;
}
const grantRows=[
  {ancestry:'Orc',heritage:'Hold-Scarred Orc',feat:'Diehard'},
  {ancestry:'Catfolk',heritage:'Nine Lives Catfolk',feat:'Diehard'},
  {ancestry:'Orc',heritage:'Battle-Ready Orc',feat:'Intimidating Glare'},
  // Pinned heritage 5A1wMPdzN1OWE4cY grants this even without prerequisites.
  {ancestry:'Kobold',heritage:'Caveclimber Kobold',feat:'Combat Climber'},
];
export function fixedHeritageFeats(ancestry:string,heritage:string):string[]{
  return grantRows.filter(r=>heritageMatches(ancestry,heritage,r)).map(r=>r.feat);
}
const skillRows:readonly {ancestry:string;heritage:string;skill:SkillKey}[]=[
  {ancestry:'Orc',heritage:'Battle-Ready Orc',skill:'intimidation'},
  {ancestry:'Orc',heritage:'Winter Orc',skill:'survival'},
];
export function fixedHeritageSkills(ancestry:string,heritage:string):SkillKey[]{
  return skillRows.filter(r=>heritageMatches(ancestry,heritage,r)).map(r=>r.skill);
}
interface NaturalStrikeRow {sourceId:string;ancestry:string|null;heritage:string|null;id:string;name:string;type:string;die:number;group:'brawling'|'dart';traits:string[];range?:number;excludeHeritage?:string}
const naturalRows=naturalStrikeArchive as NaturalStrikeRow[];
/** Native builder only. Exact source ancestry/heritage pairing, no unconditional
 * activation of choice/form-dependent strikes. Imported weapon totals remain authoritative. */
export function heritageNaturalWeapons(ancestry:string,heritage:string,level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,specialization:number,thief=false):WeaponAttack[]{
 return naturalRows.filter(r=>(r.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(r.ancestry))&&
  (r.heritage===null||ancestryIdentity(heritage)===ancestryIdentity(r.heritage))&&
  (!r.excludeHeritage||ancestryIdentity(heritage)!==ancestryIdentity(r.excludeHeritage))).map(r=>{
    const finesse=r.traits.includes('finesse'),attribute=r.range||finesse&&mods.dex>mods.str?'dex':'str';
    return {id:'ancestry-heritage-'+r.id,name:r.name,group:r.group,weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),
    attackAttribute:attribute,potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},
    handsRequired:0,attackHands:0,damageDice:1,damageDie:r.die,damageBonus:(r.range?0:thief&&finesse?mods.dex:mods.str)+specialization,damageType:r.type,
    propertyRunes:[],isRanged:!!r.range,rangeIncrementFt:r.range,reachFt:5,reload:0,loaded:true,traits:[...r.traits]};
  });
}

type InnateTradition='arcane'|'divine'|'occult'|'primal';
export interface HeritageMagicChoice {tradition?:InnateTradition;cantrip?:string}
type MagicRow={ancestry:string;heritage:string;traditions:readonly InnateTradition[];fixed?:string};
const magicRows:readonly MagicRow[]=[
  {ancestry:'Elf',heritage:'Seer Elf',traditions:['arcane'],fixed:'Detect Magic'},
  {ancestry:'Catfolk',heritage:'Liminal Catfolk',traditions:['occult'],fixed:'Detect Magic'},
  {ancestry:'Gnome',heritage:'Fey-Touched Gnome',traditions:['primal']},
  {ancestry:'Gnome',heritage:'Wellspring Gnome',traditions:['arcane','divine','occult']},
  {ancestry:'Kobold',heritage:'Spellhorn Kobold',traditions:['arcane']},
];
export function heritageMagicSpec(ancestry:string,heritage:string){return magicRows.find(r=>heritageMatches(ancestry,heritage,r));}
export function heritageCantripOptions(tradition:InnateTradition){
  return listCompendiumSpells(s=>(s.r===0||s.t.includes('cantrip'))&&!s.fo&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveHeritageMagic(ancestry:string,heritage:string,choice?:HeritageMagicChoice){
  const spec=heritageMagicSpec(ancestry,heritage);
  if(!spec)return {required:false,complete:true} as const;
  const tradition=spec.traditions.length===1?spec.traditions[0]:choice?.tradition;
  if(!tradition||!spec.traditions.includes(tradition))return {required:true,complete:false} as const;
  const name=spec.fixed??choice?.cantrip;
  const spell=name?lookupCompendiumSpell(name):undefined;
  if(!spell||!(spell.r===0||spell.t.includes('cantrip'))||spell.fo||!spell.tr.includes(tradition)||(spell.ra&&spell.ra!=='common'))return {required:true,complete:false} as const;
  return {required:true,complete:true,tradition,name:spell.n} as const;
}
export function heritageInnateCaster(ancestry:string,heritage:string,choice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile|undefined{
  const magic=resolveHeritageMagic(ancestry,heritage,choice);
  if(!magic.required||!magic.complete)return undefined;
  const attackBonus=level+Math.max(2,rank)+cha;
  return {name:heritage+' (Innate)',tradition:magic.tradition,castingType:'innate',ability:'cha',attackBonus,spellDC:10+attackBonus,
    slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(magic.name,0,magic.tradition,level,false,true)]};
}

/** Ancestry identity is projected from the owning character at encounter
 * initialization. No creature's name, damage type or feat text implies it. */
type HeritageActor=Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'>;
export function hasActorHeritage(actor:HeritageActor,ancestry:string,heritage:string):boolean{
 return actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  heritageMatches(actor.playerAncestry,actor.playerHeritage,{ancestry,heritage});
}
const heritageSaveRows:readonly {ancestry:string;heritage:string;traits:readonly string[];value:number}[]=[
 {ancestry:'Orc',heritage:'Grave Orc',traits:['death','void'],value:1},
 {ancestry:'Orc',heritage:'Rainfall Orc',traits:['disease'],value:1},
 {ancestry:'Kobold',heritage:'Dragonscaled Kobold',traits:['sleep'],value:1},
];
/** Only explicit effect traits. Unsupported origin/condition predicates stay
 * manual instead of inferring a match from prose or damage. */
export function heritageSaveModifiers(actor:HeritageActor,traits?:readonly string[]):NumericModifier[]{
 const observed=new Set((traits??[]).map(t=>t.trim().toLowerCase()));
 return heritageSaveRows.filter(r=>hasActorHeritage(actor,r.ancestry,r.heritage)&&r.traits.some(t=>observed.has(t)))
  .map(r=>({source:'heritage:'+r.heritage,type:'circumstance',value:r.value}));
}
export function heritageSaveDegree(actor:HeritageActor,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 if(degree!=='success')return degree;
 const observed=new Set((traits??[]).map(t=>t.trim().toLowerCase()));
 if(hasActorHeritage(actor,'Halfling','Gutsy Halfling')&&observed.has('emotion'))return 'criticalSuccess';
 if(hasActorHeritage(actor,'Dwarf','Death Warden Dwarf')&&observed.has('void'))return 'criticalSuccess';
 return degree;
}

/** Charhide changes only persistent fire recovery, not ordinary saves or
 * recovery checks of other damage types. */
export function heritagePersistentRecoveryDC(actor:HeritageActor,type:string):number{
 return type==='fire'&&hasActorHeritage(actor,'Goblin','Charhide Goblin')?10:15;
}
/** Nine Lives removes the dying-value addend, while the existing Toughness
 * adjustment is preserved. Death-threshold authorization is independent. */
export function heritageRecoveryCheckDC(actor:HeritageActor,dying:number,toughness:boolean):number{
 return 10+(hasActorHeritage(actor,'Catfolk','Nine Lives Catfolk')?0:dying)-Number(toughness);
}

/** Exact heritage fall effects. Cat Fall and distance reduction both apply
 * before damage; zero damage means no fall-induced prone condition. */
export function ancestryFallingDamage(actor:HeritageActor&Pick<Combatant,'hasCatFall'|'skillRanks'>,dropFt:number):number{
 if(hasActorHeritage(actor,'Leshy','Leaf Leshy'))return 0;
 const distance=hasActorHeritage(actor,'Goblin','Unbreakable Goblin')?dropFt/2:dropFt;
 return calculateFallingDamage(distance,actor.hasCatFall,actor.skillRanks?.acrobatics??0);
}

/** Explicit maneuver context only; do not change the actor's ordinary save DC. */
export function heritageManeuverDefense(actor:HeritageActor,action:string):NumericModifier[]{
 if(!['shove','trip','reposition'].includes(action))return [];
 const applies=hasActorHeritage(actor,'Dwarf','Rock Dwarf')||hasActorHeritage(actor,'Leshy','Root Leshy');
 return applies?[{source:'heritage:'+actor.playerHeritage,type:'circumstance',value:2}]:[];
}
export function heritageForcedMovementDistance(actor:HeritageActor,distanceFt:number):number{
 return distanceFt>=10&&hasActorHeritage(actor,'Dwarf','Rock Dwarf')?distanceFt/2:distanceFt;
}
export function heritageAthleticsModifiers(actor:HeritageActor,action?:string):NumericModifier[]{
 return (action==='climb'||action==='swim')&&hasActorHeritage(actor,'Orc','Rainfall Orc')?[{source:'heritage:Rainfall Orc',type:'circumstance',value:2}]:[];
}

/** Pinned Vine Leshy (evXJISqyhl3fHE9u), Caveclimber Kobold (5A1wMPdzN1OWE4cY),
 * Sure Feet, and Rock Runner (NIUSBGMmdqhkYtmo, stone/earth Balance only).
 * Other actions and all other degrees are unchanged. */
export function heritageAthleticsDegree(actor:HeritageActor&Partial<Pick<Combatant,'feats'|'level'>>,action:string,degree:DegreeOfSuccess,opts?:{stoneTerrain?:boolean}):DegreeOfSuccess{
 if(degree!=='success')return degree;
 if(action==='climb'&&(hasActorHeritage(actor,'Leshy','Vine Leshy')||hasActorHeritage(actor,'Kobold','Caveclimber Kobold')||ownsSureFeet(actor)))return 'criticalSuccess';
 if(action==='balance'&&ownsSureFeet(actor))return 'criticalSuccess';
 if(action==='balance'&&opts?.stoneTerrain&&actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
   ancestryIdentity(actor.playerAncestry)==='dwarf'&&!!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.name.trim().toLowerCase()==='rock runner'&&(actor.level===undefined||f.level<=actor.level)))
   return 'criticalSuccess';
 return degree;
}
/** Sure Feet (halfling): success to Balance or Climb becomes a critical
 * success, and you aren't off-guard while Balancing or Climbing. */
export function ownsSureFeet(actor:Partial<Pick<Combatant,'feats'|'level'>>):boolean{
 return !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='sure feet'&&(actor.level===undefined||f.level<=actor.level));
}
/** Seer Elf (heritages:jEtVesbqYcWGbBYk): +1 circumstance bonus to Identify Magic and Decipher Writing of a magical nature. */
export function heritageMagicSkillModifiers(actor:HeritageActor,action?:string):NumericModifier[]{
 return (action==='identify-magic'||action==='decipher-writing')&&hasActorHeritage(actor,'Elf','Seer Elf')
  ?[{source:'heritage:Seer Elf',type:'circumstance',value:1}]:[];
}

/** Whisper Elf: hearing a concealed or hidden target lowers the targeting
 * flat check to 3 or 9. Requires that you can hear (not Deafened). */
export function whisperElfHears(actor:HeritageActor&Partial<Pick<Combatant,'conditions'>>):boolean{
 return hasActorHeritage(actor,'Elf','Whisper Elf')&&!actor.conditions?.some(c=>c.name==='Deafened');
}
/** Seek bonuses from Whisper Elf (hidden or undetected within 30 ft, if you
 * can hear) and Sensate Gnome (undetected within its 30-ft scent). Both are
 * circumstance bonuses, so they don't stack. Ported from stale PR #14. */
export function heritageSeekModifiers(actor:HeritageActor&Partial<Pick<Combatant,'conditions'>>,distanceFt:number,state:'observed'|'hidden'|'undetected'):NumericModifier[]{
 if(!Number.isFinite(distanceFt)||distanceFt<0||distanceFt>30||state==='observed')return [];
 const out:NumericModifier[]=[];
 if(whisperElfHears(actor))out.push({source:'heritage:Whisper Elf',type:'circumstance',value:2});
 if(state==='undetected'&&hasActorHeritage(actor,'Gnome','Sensate Gnome'))out.push({source:'heritage:Sensate Gnome',type:'circumstance',value:2});
 return out;
}
