import type {Combatant,DegreeOfSuccess,SaveKey,SkillKey} from '../types/pf2e';
import type {NumericModifier} from './rules/resolution/modifiers';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {traditionalResistances} from './ancestryCombatPassives';
import {creatureSizeRank} from './rules/combat/gridGeometry';
import {ancestrySourceFacts} from './characterSourceFacts';
import {HOLD_MARK_EMBLEMS,ownedFixedAncestrySource} from './ancestryAcquisition';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type ScopedSaveGrant={feat:string;sourceId:string;trait:string|readonly string[];minimumLevel:number;traits:readonly string[];bonus?:number;modifierType?:'circumstance'|'status';save?:SaveKey;upgrade?:true;fallback?:true;originTraits?:readonly string[];combinedBonus?:number;upgradeTraits?:readonly string[];inflicts?:readonly string[];upgradeInflicts?:readonly string[];requireMental?:true;requireTraits?:readonly string[];requireConditions?:readonly string[];requireOrigins?:readonly string[];excludeOrigins?:readonly string[];requireOriginContext?:true;upgradeSave?:SaveKey};
// Reviewed published clauses. A missing source predicate (e.g. inflicts
// Controlled) must not be treated as an ordinary mental trait. Source
// Well-Groomed's description explicitly grants +2 despite its archived +1 rule.
const grants:readonly ScopedSaveGrant[]=[
 {feat:'Unwavering Mien',sourceId:'feats:uW0VSyy75YrsvtWz',trait:'elf',minimumLevel:1,traits:['sleep']},
 {feat:'Cel Rau',sourceId:'feats:keMP6xVg4fMloczj',trait:'dhampir',minimumLevel:1,traits:['darkness','light','shadow'],bonus:1},
 {feat:'Dream May',sourceId:'feats:kqnFdIhToKTnOpMl',trait:'changeling',minimumLevel:1,traits:['sleep','dream','nightmare'],bonus:2},
 {feat:'Keen Nose',sourceId:'feats:nkU7tWNTNaQKK1iU',trait:'minotaur',minimumLevel:1,traits:['olfactory'],requireConditions:['sickened'],save:'fortitude',bonus:1},
 {feat:'Haughty Obstinacy',sourceId:'feats:RmiMUZlae6yGUyXY',trait:'human',minimumLevel:1,traits:['mental'],requireConditions:['controlled'],upgrade:true,upgradeSave:'will'},
 {feat:'Alghollthu Bound',sourceId:'feats:ch3BWG3Z4kDEmuZW',trait:'azarketi',minimumLevel:1,traits:['mental'],requireConditions:['controlled'],excludeOrigins:['alghollthu'],requireOriginContext:true,save:'will',bonus:2,upgrade:true,upgradeSave:'will'},
 {feat:'Alghollthu Bound',sourceId:'feats:ch3BWG3Z4kDEmuZW',trait:'azarketi',minimumLevel:1,traits:['mental'],requireOrigins:['alghollthu'],save:'will',bonus:-2},
 {feat:'Well-Groomed',sourceId:'feats:h11M3QrIHKLj2ezy',trait:'catfolk',minimumLevel:5,traits:['disease'],bonus:2,upgrade:true,fallback:true},
 {feat:'Cantorian Reinforcement',sourceId:'feats:0qshtd4mBcjFAxA8',trait:'hobgoblin',minimumLevel:1,traits:['disease','poison'],upgrade:true,fallback:true},
 {feat:'Affliction Resistance',sourceId:'feats:5oazhjGmSwfPTlh3',trait:'kholo',minimumLevel:5,traits:['disease','poison'],bonus:1,upgrade:true,fallback:true},
 {feat:'Parthenogenic Hatchling',sourceId:'feats:U12Sh43QuY85Prdm',trait:'lizardfolk',minimumLevel:1,traits:['disease'],bonus:1,upgrade:true,fallback:true},
 {feat:'Necromantic Physiology',sourceId:'feats:GgerQCCsGibaGWq0',trait:'dhampir',minimumLevel:5,traits:['disease'],bonus:2,upgrade:true,fallback:true},
 {feat:'Lab Rat',sourceId:'feats:QE8asCPqyrdenll0',trait:'ratfolk',minimumLevel:5,traits:['disease','poison'],bonus:1,upgrade:true},
 {feat:'Goloma Courage',sourceId:'feats:Hey5rucsel7apOOi',trait:'goloma',minimumLevel:1,traits:['fear'],bonus:1,save:'will',upgrade:true},
 {feat:'Tide-hardened',sourceId:'feats:T4ulOYkFh8gq2kY9',trait:'undine',minimumLevel:1,traits:['cold','water'],bonus:1,upgrade:true},
 {feat:'Adaptive Vision',sourceId:'feats:z92LsdpE98QdwILa',trait:'dwarf',minimumLevel:1,traits:['visual'],bonus:1,upgrade:true},
 {feat:'Called',sourceId:'feats:2vlQ09QIBli5u9Gz',trait:'changeling',minimumLevel:5,traits:['mental'],bonus:1,save:'will',upgrade:true,upgradeTraits:[],upgradeInflicts:['controlled'],requireMental:true},
 {feat:'Waxed Feathers',sourceId:'feats:BRGdj5leyVFRHEUM',trait:'tengu',minimumLevel:1,traits:['water'],bonus:1},
 {feat:'Aegis of the Dissolution',sourceId:'feats:Pr9TPmybBaTP818y',trait:'wayang',minimumLevel:1,traits:['darkness','shadow'],bonus:1},
 {feat:"Tangle-Tongue's Wit",sourceId:'feats:zxozwMyJgOzxADHh',trait:'yaksha',minimumLevel:1,traits:['linguistic'],bonus:2},
 {feat:'Witch Warden',sourceId:'feats:u8gmBNHgb880vN3S',trait:'human',minimumLevel:1,traits:['curse'],bonus:1,upgrade:true},
 {feat:'Emotionless',sourceId:'feats:eEVZ19G2BAnHQZpa',trait:'android',minimumLevel:1,traits:['emotion','fear'],bonus:1,upgrade:true},
 {feat:'Forlorn',sourceId:'feats:AogIo1gHLdz7DyHx',trait:'elf',minimumLevel:1,traits:['emotion'],bonus:1,upgrade:true},
 {feat:'Emotional Partitions',sourceId:'feats:ojykhaQkT8IU7ouc',trait:'kashrishi',minimumLevel:1,traits:['emotion'],bonus:1,upgrade:true},
 {feat:'Undaunted',sourceId:'feats:1RygexXEjCKuR3Ps',trait:'leshy',minimumLevel:1,traits:['emotion'],bonus:1,upgrade:true},
 {feat:'Cold Minded',sourceId:'feats:w1UrOqEYVuJDgRZZ',trait:'nagaji',minimumLevel:1,traits:['emotion'],bonus:1,upgrade:true},
 {feat:'Hard to Fool',sourceId:'feats:7lXCPeGMB3RrDVdS',trait:'fetchling',minimumLevel:1,traits:['illusion','shadow'],bonus:1,save:'will'},
 // The secondary source-specific off-guard and hostile-target predicates
 // are separate mechanics; do not infer them from effect traits alone.
 {feat:'Grim Insight',sourceId:'feats:zs2FFGI88zB7EaBT',trait:'gnome',minimumLevel:1,traits:['fear'],upgrade:true},
 {feat:'Morph-Risen',sourceId:'feats:znX4u20IFE7TPi9Y',trait:'reflection',minimumLevel:1,traits:['morph','polymorph'],bonus:1},
 {feat:'Noble Resolve',sourceId:'feats:e3oaaoMZPzyP26QV',trait:['ardande','naari','oread','suli','sylph','talos','undine'],minimumLevel:5,traits:['mental'],bonus:1,save:'will'},
 {feat:'Ward Against Corruption',sourceId:'feats:NFsQOa3ynthYLVj6',trait:'duskwalker',minimumLevel:5,traits:['death','disease'],originTraits:['undead','sahkil'],bonus:1,combinedBonus:2},
 {feat:'Grove-Harbored',sourceId:'feats:CWt2iIVRra0K3vT7',trait:'ardande',minimumLevel:1,traits:['plant','poison','wood'],bonus:1,upgrade:true,upgradeTraits:['poison']},
 {feat:'Wind Tempered',sourceId:'feats:arR15QoJH3xokw12',trait:'sylph',minimumLevel:1,traits:['air','electricity'],bonus:1,upgrade:true,upgradeTraits:['air']},
 {feat:'Practiced Brawn',sourceId:'feats:jABl7ROkV1tsX87g',trait:'centaur',minimumLevel:1,traits:[],inflicts:['fatigued'],save:'fortitude',bonus:1},
 {feat:'Blast Resistance',sourceId:'feats:3fLfHrJbMy2ayLMQ',trait:'dwarf',minimumLevel:5,traits:[],upgrade:true,upgradeInflicts:['dazzled','deafened']},
 {feat:'Ancestral Suspicion',sourceId:'feats:scNrNhnGTgPIzoj7',trait:'elf',minimumLevel:5,traits:[],inflicts:['controlled'],bonus:2,upgrade:true,upgradeInflicts:['controlled']},
 {feat:'Unfettered Halfling',sourceId:'feats:uuD8Z9jUG61GmenX',trait:'halfling',minimumLevel:1,traits:[],upgrade:true,upgradeInflicts:['grabbed','immobilized','restrained']},
 {feat:'Ocean Wariness',sourceId:'feats:OuUQDwoQaubig5VL',trait:'athamaru',minimumLevel:1,traits:[]},
 {feat:'Stone Face',sourceId:'feats:Nn80wBZYJZxcuKsJ',trait:'hobgoblin',minimumLevel:1,traits:['fear'],bonus:1},
 {feat:'Animalistic Resistance',sourceId:'feats:CnKc1kBejFV5gWtN',trait:'beastkin',minimumLevel:5,traits:['disease','poison'],bonus:2},
 {feat:'Everflowing Revelry',sourceId:'feats:GfxeOGzljLUZWOZh',trait:'faun',minimumLevel:1,traits:[],inflicts:['sickened'],bonus:2},
 {feat:'Elven Verve',sourceId:'feats:eD3KZJV8ACLt2xns',trait:'elf',minimumLevel:1,traits:[],inflicts:['immobilized','paralyzed','slowed'],bonus:1},
 {feat:'Proteankin',sourceId:'feats:gNFPwTHDygxdf9pw',trait:'nephilim',minimumLevel:1,traits:[],inflicts:['controlled'],bonus:1},
 {feat:'Brightsoul',sourceId:'feats:ICLUKJc9P0LgwVyt',trait:'naari',minimumLevel:1,traits:['light'],inflicts:['blinded','dazzled'],bonus:1},
 {feat:'Dragonet Resistances',sourceId:'feats:isWArbW4C1Xbd5gR',trait:'dragonet',minimumLevel:1,traits:['sleep'],inflicts:['paralyzed'],bonus:2},
 {feat:'Coral Symbiotes',sourceId:'feats:1UPzQIIa4i1dsg68',trait:'athamaru',minimumLevel:1,traits:['poison'],bonus:1,modifierType:'status'},
 {feat:'Pervasive Superstition',sourceId:'feats:VphmK5JRR35SyEhV',trait:'orc',minimumLevel:9,traits:['magical','arcane','divine','occult','primal'],bonus:1},
 {feat:'Web Walker',sourceId:'feats:KXUVAI6SDtxwjO7t',trait:'anadi',minimumLevel:1,traits:['web'],bonus:2,upgrade:true},
];
function owned(actor:Combatant){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||!Number.isSafeInteger(actor.level)||actor.level<1)return [];
 return grants.flatMap(row=>{
  if(!matchesAncestryFeat(typeof row.trait==='string'?[row.trait]:row.trait,actor.playerAncestry!,actor.playerHeritage!))return [];
  const feat=ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision);
  return feat&&feat.level>=row.minimumLevel?[{row,feat}]:[];
 });
}
const observed=(traits?:readonly string[])=>new Set((traits??[]).map(t=>t.trim().toLowerCase()));
function requiredScope(row:ScopedSaveGrant,options:Set<string>,conditions:Set<string>,origins:Set<string>,originKnown:boolean):boolean{
 return (!row.requireOriginContext||originKnown)&&
 (row.requireTraits??[]).every(t=>options.has(t))&&(row.requireConditions??[]).every(t=>conditions.has(t))&&
 (row.requireOrigins??[]).every(t=>origins.has(t))&&!(row.excludeOrigins??[]).some(t=>origins.has(t));
}
export function reviewedAncestrySaveModifiers(actor:Combatant,save:SaveKey,traits?:readonly string[],originTraits?:readonly string[],inflictedConditions?:readonly string[]):NumericModifier[]{
 const options=observed(traits), origins=observed(originTraits), conditions=observed(inflictedConditions);
 if(!options.size&&!origins.size&&!conditions.size)return [];
 const base=owned(actor).flatMap(({row})=>{
   if(row.bonus===undefined||(row.save&&row.save!==save)||!requiredScope(row,options,conditions,origins,originTraits!==undefined))return [];
   const effectMatch=row.traits.some(t=>options.has(t))||row.inflicts?.some(t=>conditions.has(t))===true,originMatch=row.originTraits?.some(t=>origins.has(t))===true;
   if(!effectMatch&&!originMatch)return [];
   return [{source:row.sourceId,type:row.modifierType??'circumstance',value:effectMatch&&originMatch?(row.combinedBonus??row.bonus):row.bonus}];
 });
 const holdMarkKey=actor.versatileChoices?.holdMark;
 const holdMarkEmblem=holdMarkKey?HOLD_MARK_EMBLEMS[holdMarkKey]:undefined;
 const holdMark=holdMarkEmblem&&options.has(holdMarkEmblem.tradition)&&actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['orc'],actor.playerAncestry,actor.playerHeritage)&&
  !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Hold Mark',sourceId:'feats:aQNsD2t0Tb4vToA4'},revision)
  ?[{source:'feats:aQNsD2t0Tb4vToA4',type:'status' as const,value:1}]:[];
 const fisheyeActive=actor.conditions.some(c=>c.name==='Fisheye')&&(options.has('inhaled')||options.has('olfactory'))&&
  actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  matchesAncestryFeat(['gnome'],actor.playerAncestry,actor.playerHeritage)&&
  !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Fisheye',sourceId:'feats:6k2wqSQrwThpW7mq'},revision);
 const fisheye=fisheyeActive?[{source:'feats:6k2wqSQrwThpW7mq',type:'circumstance' as const,value:1}]:[];
 return [...base,...holdMark,...fisheye,...traditionalResistances(actor,traits,inflictedConditions)];
}
export function reviewedAncestrySaveDegree(actor:Combatant,save:SaveKey,degree:DegreeOfSuccess,traits:readonly string[]|undefined,otherSuccessUpgrade:(actor:Combatant)=>boolean,inflictedConditions?:readonly string[],originTraits?:readonly string[],hostileEffect=false):DegreeOfSuccess{
 const options=observed(traits),conditions=observed(inflictedConditions),origins=observed(originTraits);
 if(!options.size&&!conditions.size)return degree;
 if(degree==='success'&&actor.conditions.some(c=>c.name==='Fisheye')&&(options.has('inhaled')||options.has('olfactory'))&&
  actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  matchesAncestryFeat(['gnome'],actor.playerAncestry,actor.playerHeritage)&&
  !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Fisheye',sourceId:'feats:6k2wqSQrwThpW7mq'},revision))return 'criticalSuccess';
 if(degree==='success'&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&ancestrySourceFacts(actor.playerAncestry)?.id==='ancestries:FUqZRllwn6kmFA8K'&&options.has('water'))return 'criticalSuccess';
 if(degree==='success'&&hostileEffect&&(options.has('morph')||options.has('polymorph'))&&owned(actor).some(({row})=>row.sourceId==='feats:znX4u20IFE7TPi9Y'))return 'criticalSuccess';
 // Sleep-specific one-degree improvement, based on the original degree.
 if(options.has('sleep')&&owned(actor).some(({row})=>row.sourceId==='feats:uW0VSyy75YrsvtWz')){
  if(degree==='criticalFailure')return 'failure';
  if(degree==='failure')return 'success';
  if(degree==='success')return 'criticalSuccess';
 }
 if(degree!=='success'&&degree!=='criticalFailure')return degree;
 const matches=owned(actor).filter(({row})=>row.upgrade&&(!row.upgradeSave||row.upgradeSave===save)&&requiredScope(row,options,conditions,origins,originTraits!==undefined)&&(!row.requireMental||options.has('mental'))&&((row.upgradeTraits??row.traits).some(t=>options.has(t))||row.upgradeInflicts?.some(t=>conditions.has(t))));
 if(degree==='success'&&matches.length)return 'criticalSuccess';
 // A DIFFERENT ability must improve an original success in this same scope.
 // Remove the exact acquisition, including duplicates; never cascade degrees.
 if(degree==='criticalFailure'&&matches.some(({row})=>row.fallback&&otherSuccessUpgrade({...actor,feats:(actor.feats??[]).filter(f=>f.publishedFeatSourceId!==row.sourceId&&f.sourceLink?.documentId!==row.sourceId)})))return 'failure';
 return degree;
}
/** Witch Warden (feats:u8gmBNHgb880vN3S) against a spell that a witch or hag cast; curses have a row of their own above. */
export const castByWitch=(caster:Partial<Pick<Combatant,'traits'|'className'|'name'>>)=>!!caster.traits?.some(t=>/^(?:hag|witch)$/i.test(t.trim()))||/^witch$/i.test(caster.className??'')||/\bwitch\b/i.test(caster.name??'');
const wardsWitches=(actor:Combatant,traits?:readonly string[])=>!observed(traits).has('curse')&&owned(actor).some(({row})=>row.sourceId==='feats:u8gmBNHgb880vN3S');
export const witchSpellSaveModifiers=(actor:Combatant,traits:readonly string[]|undefined,witchSpell:boolean):NumericModifier[]=>
 witchSpell&&wardsWitches(actor,traits)?[{source:'feats:u8gmBNHgb880vN3S',type:'circumstance',value:1}]:[];
export const witchSpellSaveDegree=(actor:Combatant,degree:DegreeOfSuccess,traits:readonly string[]|undefined,witchSpell:boolean):DegreeOfSuccess=>
 degree==='success'&&witchSpell&&wardsWitches(actor,traits)?'criticalSuccess':degree;
/** Duck! (feats:VHOsMzpzQUX7AEau): a Reflex save against the area of a Huge or larger creature.
 * Only for a degree that nothing else changed, since two such changes never add up. */
export function ancestryAreaSaveDegree(actor:Combatant,save:SaveKey,degree:DegreeOfSuccess,originSize?:Combatant['size']):DegreeOfSuccess{
 if(save!=='reflex'||originSize===undefined||creatureSizeRank(originSize)<creatureSizeRank('huge')||degree!=='success'&&degree!=='criticalFailure')return degree;
 const owns=actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['kobold'],actor.playerAncestry,actor.playerHeritage)&&
  (ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Duck!',sourceId:'feats:VHOsMzpzQUX7AEau'},revision)?.level??0)>=5;
 return !owns?degree:degree==='success'?'criticalSuccess':'failure';
}
/** Opposed skill defenses are not rolled saves or unconditional DC bonuses.
 * A trusted action's actual skill determines the scope, regardless of DC kind. */
const opposedSkillDefenseGrants:Readonly<Record<string,readonly SkillKey[]>>={
 'feats:OuUQDwoQaubig5VL':['deception','diplomacy','intimidation','performance'],
};
export function ancestryOpposedSkillDefenseModifiers(actor:Combatant,skill:SkillKey):NumericModifier[]{
 return owned(actor).flatMap(({row})=>opposedSkillDefenseGrants[row.sourceId]?.includes(skill)?
 [{source:row.sourceId,type:'circumstance' as const,value:1}]:[]);
}
export function ancestryWillDefenseModifiers(actor:Combatant,action:string):NumericModifier[]{
 const skill=action==='coerce'||action==='demoralize'?'intimidation':action==='make-an-impression'||action==='request'?'diplomacy':undefined;
 return [...(skill?ancestryOpposedSkillDefenseModifiers(actor,skill):[]),...owned(actor).flatMap(({row})=>{
  const value=row.feat==='Stone Face'&&['coerce','demoralize'].includes(action)||row.feat==='Goloma Courage'&&action==='demoralize'?2:0;
  return value?[{source:row.sourceId,type:'circumstance' as const,value}]:[];
 })];
}

/** Everflowing Revelry: a recipient-specific exception for potions and elixirs,
 * not a general waiver of Sickened or an immunity to its check penalty. */
export function everflowingRevelry(actor:Combatant):boolean{
 return owned(actor).some(({row})=>row.sourceId==='feats:GfxeOGzljLUZWOZh');
}
export function ancestrySickenedRecoveryModifiers(actor:Combatant):NumericModifier[]{
 return everflowingRevelry(actor)?[{source:'feats:GfxeOGzljLUZWOZh',type:'circumstance',value:2}]:[];
}
