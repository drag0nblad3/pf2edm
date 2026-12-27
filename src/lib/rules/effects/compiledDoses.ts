import type {CompiledEntry,EffectDefinition,Json} from '../core/contracts';
import type {SaveMechanics} from '../imports/compiledSaveActivities';
import {itemEntries} from '../imports/compiledEntries';

/** What a compiled timed drink or food grants, in the shape the live dose owner
 * reads. `bonus` is the one number that the live condition also carries. */
export interface CompiledDose {
 formula?:string;bonus:number;seconds:number;traits:readonly string[];category:'potion'|'elixir'|'other'|'worn';
 fortitudeOnly?:true;willBonus?:true;fearBonus?:number;fearSuccessUpgrade?:true;afflictionSave?:true;devilSave?:true;
 saveConditions?:readonly string[];conditionSave?:'fortitude'|'reflex'|'will';
 /** One of these types, fixed when the potion was made. */
 chosenResistance?:{readonly types:readonly string[];readonly value:number};
 damageResistances?:readonly DamageRow[];damageWeaknesses?:readonly DamageRow[];bloodBooster?:true;retaliation?:{readonly element:string;readonly formula:string;readonly adjacentMeleeHits:boolean};
 landSpeed?:{readonly type:'status'|'item';readonly value:number};climbSpeed?:number;swimSpeed?:number;swimEqualsLand?:true;flySpeed?:number;flySpeedCappedByLand?:true;leapDistance?:number;stepIntoDifficult?:true;
 darkvision?:true;waterBreathing?:true;targetingRange?:number;targetingConcealment?:true;bombCoverReduction?:true;stoneFist?:true;
 temporaryHp?:true;/** Once, on use, until lost or until the time is up. */initialTemporaryHp?:number;fastHealing?:true;recoveryDCDecrease?:number;quickenedActions?:readonly string[];
 perceptionBonus?:true;discoveryBonus?:number;perceptionDCBonus?:true;disarmDCBonus?:number;
 /** A save activity the user may take while the dose lasts. */
 lentActivity?:LentActivity;
 /** Creatures that flank its user do not make them Off-Guard. */
 unflanked?:true;
 skillBonuses?:readonly string[];scopedSkillBonuses?:readonly {skill?:string;actions:readonly string[]}[];
}
export interface LentActivity {readonly name:string;readonly activity:Pick<SaveMechanics,'actions'|'traits'|'magical'|'save'|'dc'|'target'|'damage'|'frequency'|'outcomes'>}
export interface DamageRow {readonly type:string;readonly value:number}
type Grant=Readonly<Record<string,Json>>;
type Benefit=Partial<Omit<CompiledDose,'seconds'|'category'|'formula'>>;
export const ITEM_HEAL='item.heal',ITEM_TIMED='item.timed-effect';
/** Uses that a separate owner plays whole: they carry no dose of their own. */
const ownedElsewhere=['item.mutagen','item.counteract'];

const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
/** The whole benefit of each fixed-rank spell a drink can name. */
const spellBenefits:Readonly<Record<string,Benefit>>={
 'water-breathing:2':{waterBreathing:true},
 haste:{quickenedActions:['strike','stride']},
 'jump:1':{leapDistance:30},
 'oaken-resilience:2':{damageResistances:[{type:'bludgeoning',value:2},{type:'piercing',value:2}],damageWeaknesses:[{type:'fire',value:3}]},
};
/** Everything a player's save activity can carry. The live definition validator
 * checks each part before any use. */
const activityParts=['actions','traits','magical','save','dc','target','damage','frequency','outcomes'];
const lendable=(a:Grant)=>Object.keys(a).length===activityParts.length&&activityParts.every(k=>a[k]!==undefined);
function saveBenefit(g:Grant,bonus:number):Benefit|undefined{
 const traits=(g.traits??[]) as readonly string[],scopes=['against','origin','inflicts'].filter(k=>g[k]!==undefined),scope=scopes[0];
 if(g.type!=='item'||scopes.length+Number(traits.length>0)>1)return;
 // The drink's own limit is the one the live affliction owner enforces.
 if(scope==='against')return g.against==='affliction'&&g.save==='all'&&g.dailySaves===false&&g.maxStageSeconds===600?{bonus,afflictionSave:true}:undefined;
 if(scope==='origin')return g.origin==='devil'&&g.save==='all'?{bonus,devilSave:true}:undefined;
 if(scope==='inflicts')return {bonus,saveConditions:[cap(String(g.inflicts))],...(g.save==='all'?{}:{conditionSave:g.save as 'fortitude'|'reflex'|'will'})};
 if(g.save==='will')return !traits.length?{bonus,willBonus:true}:JSON.stringify(traits)==='["fear"]'?{fearBonus:bonus}:undefined;
 return !traits.length?undefined:g.save==='all'?{bonus,traits}:g.save==='fortitude'?{bonus,traits,fortitudeOnly:true}:undefined;
}
/** One grant as the live owner plays it, or undefined when it cannot. */
function benefit(g:Grant):Benefit|undefined{
 const value=Number(g.value),actions=g.actions as readonly string[]|undefined,skill=String(g.skill);
 switch(g.kind){
  case 'save-modifier':return saveBenefit(g,value);
  case 'save-degree':return g.from==='success'&&g.to==='criticalSuccess'&&JSON.stringify(g.traits)==='["fear"]'?{fearSuccessUpgrade:true}:undefined;
  case 'resistance':return {damageResistances:[{type:String(g.damageType),value}]};
  case 'chosen-resistance':return {bonus:value,chosenResistance:{types:g.damageTypes as readonly string[],value}};
  case 'weakness':return {damageWeaknesses:[{type:String(g.damageType),value}]};
  case 'persistent-damage-defense':return JSON.stringify(g.damageTypes)==='["bleed","poison"]'&&g.recovery==='appropriate-aid'?{bonus:value,bloodBooster:true}:undefined;
  case 'retaliation':return {retaliation:{element:String(g.damageType),formula:String(g.formula),adjacentMeleeHits:g.adjacentMeleeHits===true}};
  case 'speed-modifier':return g.type==='status'||g.type==='item'?{landSpeed:{type:g.type,value}}:undefined;
  case 'speed':{
   const feet=Number(g.feet);
   if(g.movement==='swim')return g.feet==='land-speed'?{swimEqualsLand:true}:{swimSpeed:feet};
   return g.movement==='climb'?{climbSpeed:feet}:g.movement==='fly'?{flySpeed:feet,...(g.atMost==='land-speed'?{flySpeedCappedByLand:true}:{})}:undefined;
  }
  case 'step-into-difficult-terrain':return {stepIntoDifficult:true};
  case 'sense':return g.sense==='darkvision'?{darkvision:true}:undefined;
  case 'concealed':return g.hide===false?{targetingConcealment:true}:undefined;
  case 'unflanked':return {unflanked:true};
  case 'targeting':return g.hiddenDC===5&&g.ignoresConcealed===true&&Number(g.rangeFt)>0?{targetingRange:Number(g.rangeFt)}:undefined;
  case 'cover-reduction':return g.attack==='alchemical-bomb'?{bonus:value,bombCoverReduction:true}:undefined;
  case 'fist':return g.formula==='1d6'&&g.damageType==='bludgeoning'&&g.removesTrait==='nonlethal'?{stoneFist:true}:undefined;
  case 'temporary-hp':return {initialTemporaryHp:value};
  case 'temporary-hp-each-turn':return {bonus:value,temporaryHp:true};
  case 'fast-healing':return {bonus:value,fastHealing:true};
  case 'recovery-dc-decrease':return {recoveryDCDecrease:value};
  case 'perception-modifier':return g.finding===undefined?{bonus:value,perceptionBonus:true}:g.finding==='secret-doors-and-traps'?{discoveryBonus:value}:undefined;
  case 'perception-dc-modifier':return {bonus:value,perceptionDCBonus:true};
  case 'reflex-dc-modifier':return g.against==='disarm'?{disarmDCBonus:value}:undefined;
  case 'skill-modifier':return g.type!=='item'?undefined:actions?{bonus:value,scopedSkillBonuses:[{...(skill==='any'?{}:{skill}),actions}]}:{bonus:value,skillBonuses:[skill]};
  case 'save-activity':return typeof g.name==='string'&&g.activity&&lendable(g.activity as Grant)?{lentActivity:{name:g.name,activity:g.activity as unknown as LentActivity['activity']}}:undefined;
  case 'spell-effect':return spellBenefits[g.spell+(g.rank===undefined?'':':'+g.rank)];
 }
}
/** Every grant together. A grant the live owner cannot play, or two that would
 * overwrite each other, refuse the item: it is never played in part. */
function live(grants:readonly Grant[]):Omit<CompiledDose,'seconds'|'category'>|undefined{
 const all:Record<string,unknown>={};
 for(const grant of grants){
  const found=benefit(grant);
  if(!found)return;
  for(const [key,value] of Object.entries(found)){
   const before=all[key];
   if(before===undefined)all[key]=value;
   else if(Array.isArray(before)&&Array.isArray(value)&&key!=='traits')all[key]=[...before,...value];
   else if(key!=='bonus'||before!==value)return;
  }
 }
 const dose=all as Benefit,values=new Set(dose.damageResistances?.map(r=>r.value));
 if(!grants.length||(dose.fearBonus!==undefined||dose.fearSuccessUpgrade)&&!dose.willBonus||dose.discoveryBonus!==undefined&&!dose.perceptionBonus)return;
 return {traits:[],...dose,bonus:dose.bonus??dose.landSpeed?.value??dose.swimSpeed??(dose.flySpeedCappedByLand?undefined:dose.flySpeed)??(values.size===1?[...values][0]:1)};
}
/** What a timed effect's grants do together, when the live owner can play them all. */
export const compiledGrants=(grants:Json|undefined)=>Array.isArray(grants)?live(grants as readonly Grant[]):undefined;
/** Healing, timed grant or both, from an item's one compiled use. */
export function compiledDose(effects:readonly EffectDefinition[],itemTraits:readonly string[]):{formula?:string;dose?:CompiledDose}|undefined{
 if(effects.length===1&&ownedElsewhere.includes(effects[0].type))return {};
 const heal=effects.find(e=>e.type===ITEM_HEAL),timed=effects.find(e=>e.type===ITEM_TIMED);
 if(!effects.length||effects.some(e=>e!==heal&&e!==timed)||heal&&typeof heal.data.formula!=='string')return;
 const formula=heal?String(heal.data.formula):undefined,healing=formula?{formula}:{};
 if(!timed)return healing;
 const grants=compiledGrants(timed.data.grants),category=(['potion','elixir'] as const).filter(t=>itemTraits.includes(t));
 if(!grants||category.length>1||!Number.isSafeInteger(timed.data.seconds))return;
 return {...healing,dose:{...healing,...grants,seconds:Number(timed.data.seconds),category:category[0]??'other'}};
}
function doseOf(entry:CompiledEntry):[string,CompiledDose][]{
 const action=entry.actions.find(a=>a.automation==='automated');
 if(!action||action.target.kind!=='drinker')return [];
 const compiled=compiledDose(action.effects,(action.traits.action??[]).map(t=>t.id));
 if(!compiled)throw Error('Unsupported compiled dose: '+entry.sourceId);
 return compiled.dose?[[entry.sourceId,compiled.dose]]:[];
}
/** Every timed drink or food that plays from its compiled entry. */
export const compiledDoses:Readonly<Record<string,CompiledDose>>=Object.fromEntries(itemEntries.flatMap(doseOf));
