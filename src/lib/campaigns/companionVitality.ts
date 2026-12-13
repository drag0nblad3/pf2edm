import {validConstructChoice,ownedPrototype,isPrototypeConstruct,acquiredConstructStage,projectedConstructStage,acquiredConstructBreakthrough,hasConstructRevolutionaryFeature,acquiredConstructRevolution,turretActive,turretEligible,reviewedConstructWeapon,BREAKTHROUGH_INNOVATION} from '../rules/integration/constructCompanion';
import type {ConstructBreakage} from '../rules/integration/constructVitality';
import type {CharacterSheet,CompanionProfile,Combatant} from '../../types/pf2e';

/** Nested by owner and physical companion ID. Eidolons share owner HP;
 * temporary summons never acquire persistent vitality. */
export interface ConstructCompanionVitality {
 hp:number;
 destroyed:boolean;
 breakage:ConstructBreakage;
 /** Campaign game-time at which the remaining breakage rounds were recorded. */
 atSeconds?:number;
}
export type CompanionVitalityEntry=number|ConstructCompanionVitality;
export type CompanionHpByOwner=Record<string,Record<string,CompanionVitalityEntry>>;
const validTime=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function constructVitalityValid(v:unknown,maxHp:number):v is ConstructCompanionVitality{
 if(!object(v)||!validHp(v.hp,maxHp)||typeof v.destroyed!=='boolean'||!object(v.breakage))return false;
 const b=v.breakage;
 return Object.keys(v).every(k=>['hp','destroyed','breakage','atSeconds'].includes(k))&&
  (v.atSeconds===undefined||validTime(v.atSeconds))&&Object.keys(b).length===2&&typeof b.sparking==='number'&&Number.isInteger(b.sparking)&&b.sparking>=0&&b.sparking<=3&&
  Array.isArray(b.breakRounds)&&b.breakRounds.length<=(v.destroyed?3:2)&&b.breakRounds.every(n=>Number.isInteger(n)&&n>0&&n<=100)&&
  (!v.destroyed||v.hp===0&&b.sparking===0)&& (v.hp===0||b.sparking===0);
}
export function agedConstructVitality(v:ConstructCompanionVitality,now?:number):ConstructCompanionVitality{
 if(!validTime(now)||!validTime(v.atSeconds)||now<v.atSeconds)return v;
 const elapsed=Math.floor((now-v.atSeconds)/6);
 return {...v,atSeconds:now-(now-v.atSeconds)%6,breakage:{...v.breakage,breakRounds:v.breakage.breakRounds.map(n=>n-elapsed).filter(n=>n>0)}};
}
export function companionVitalityEntry(comp:CompanionProfile):CompanionVitalityEntry{
 const hp=companionHp(comp);
 if(!validConstructChoice(comp.constructPrototype))return hp;
 return {hp,destroyed:comp.constructDestroyed??false,breakage:comp.constructBreakage??{sparking:0,breakRounds:[]},...(comp.constructVitalityAtSeconds===undefined?{}:{atSeconds:comp.constructVitalityAtSeconds})};
}
export function companionEntryHp(v:CompanionVitalityEntry|undefined,fallback:number):number{
 return typeof v==='number'?v:v?.hp??fallback;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validHp=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
export const independentCompanion=(comp:CompanionProfile)=>comp.kind!=='eidolon';
export function companionHp(comp:CompanionProfile):number{
 return Number.isSafeInteger(comp.currentHp)?Math.max(0,Math.min(comp.maxHp,comp.currentHp!)):comp.maxHp;
}
export function companionVitality(party:readonly CharacterSheet[]):CompanionHpByOwner{
 return Object.fromEntries(party.map(pc=>[pc.id,Object.fromEntries((pc.companions??[]).filter(independentCompanion).map(c=>[c.id,companionVitalityEntry(c)]))]));
}
export function companionVitalityIssue(party:readonly CharacterSheet[],value:unknown):string|undefined{
 if(!object(value)||Object.keys(value).length!==party.length||new Set(party.map(p=>p.id)).size!==party.length)return 'Invalid companion vitality owners';
 const ids=new Set<string>();
 for(const pc of party){
  const row=value[pc.id],companions=(pc.companions??[]).filter(independentCompanion);
  if(!object(row)||Object.keys(row).length!==companions.length)return 'Invalid companion vitality record: '+pc.id;
  for(const c of companions){
   if(ids.has(c.id)||!Object.hasOwn(row,c.id)||!(validConstructChoice(c.constructPrototype)?ownedPrototype(pc,c)&&constructVitalityValid(row[c.id],c.maxHp):validHp(row[c.id],c.maxHp)))return 'Invalid companion vitality: '+c.id;
   ids.add(c.id);
  }
 }
}
export function projectCompanionVitality(pc:CharacterSheet,value?:Readonly<Record<string,CompanionVitalityEntry>>,nowSeconds?:number):CharacterSheet{
 if(!pc.companions)return pc;
 return {...pc,companions:pc.companions.map(c=>{
  if(!independentCompanion(c))return c;
  const v=value?.[c.id]??companionVitalityEntry(c);
  if(validConstructChoice(c.constructPrototype)){
   if(!constructVitalityValid(v,c.maxHp))throw Error('Invalid construct vitality: '+c.id);
   const live=agedConstructVitality(v,nowSeconds);
   return {...c,currentHp:live.hp,constructDestroyed:live.destroyed,constructBreakage:live.breakage,constructVitalityAtSeconds:live.atSeconds};
  }
  return typeof v==='number'?{...c,currentHp:Math.max(0,Math.min(c.maxHp,v))}:c;
 })};
}
/** A level-up changes capacity, not damage already sustained. Zero remains zero. */
export function rescaledCompanionHp(old:CompanionProfile,newMax:number):number|undefined{
 if(!independentCompanion(old)||old.currentHp===undefined)return undefined;
 const hp=companionHp(old);
 return hp===0?0:Math.max(0,Math.min(newMax,newMax-(old.maxHp-hp)));
}
/** A completed night of rest restores the ordinary level × Constitution
 * amount, minimum one per level. Familiar ability modifiers are absent.
 * Zero HP requires treatment or adjudication, never an inferred resurrection.
 * Unknown animal Constitution is intentionally not inferred from a save DC. */
export function recoverCompanionHp(comp:CompanionProfile,level:number,con:number|undefined,days=1):number{
 const hp=companionHp(comp);
 if(!independentCompanion(comp)||hp===0||!Number.isSafeInteger(level)||level<1||!Number.isSafeInteger(days)||days<1||days>14)return hp;
 const modifier=comp.kind==='familiar'?1:con;
 if(modifier===undefined||!Number.isSafeInteger(modifier))return hp;
 return Math.min(comp.maxHp,hp+Math.max(1,modifier)*level*days);
}
/** Daily preparations can change maximum HP. Preserve the recorded current
 * HP up to the new maximum, including zero; never manufacture a heal. */
export function resizeCompanionVitality(pc:CharacterSheet,companions:readonly CompanionProfile[],previous:Readonly<Record<string,CompanionVitalityEntry>>):Record<string,CompanionVitalityEntry>{
 return Object.fromEntries(companions.filter(independentCompanion).map(c=>{
  const v=previous[c.id]??companionVitalityEntry(pc.companions?.find(old=>old.id===c.id)??c);
  const hp=Math.max(0,Math.min(c.maxHp,companionEntryHp(v,c.maxHp)));
  return [c.id,typeof v==='number'?hp:{...v,hp}];
 }));
}
/** No name matching, no transfer from summons/eidolons, and no implicit healing
 * when an expected actor is missing. The live encounter has the source owner. */
export function collectCompanionVitality(party:readonly CharacterSheet[],actors:readonly Combatant[],atSeconds?:number):
 {ok:true;value:CompanionHpByOwner}|{ok:false;reason:string}{
 const value=companionVitality(party);
 const issue=companionVitalityIssue(party,value);if(issue)return {ok:false,reason:issue};
 for(const pc of party)for(const c of (pc.companions??[]).filter(independentCompanion)){
  const matches=actors.filter(a=>a.id==='comb-comp-'+c.id);
  if(c.stabled&&!matches.length)continue;
  if(matches.length!==1)return {ok:false,reason:'Missing or duplicate companion actor: '+c.id};
  const actor=matches[0];
  if(actor.side!=='pc'||actor.isSummoned||actor.masterCombatantId!=='comb-pc-'+pc.id||actor.companionKind!==c.kind||actor.maxHp!==c.maxHp||!validHp(actor.currentHp,c.maxHp))return {ok:false,reason:'Companion actor mismatch: '+c.id};
  if(validConstructChoice(c.constructPrototype)){
   if(!ownedPrototype(pc,c)||!isPrototypeConstruct(actor)||JSON.stringify(actor.constructPrototype)!==JSON.stringify(c.constructPrototype)||projectedConstructStage(actor)!==projectedConstructStage(c)||projectedConstructStage(c)!==acquiredConstructStage(pc)||actor.constructBreakthrough!==c.constructBreakthrough||c.constructBreakthrough!==acquiredConstructBreakthrough(pc)||!!actor.constructRevolutionary!==!!c.constructRevolutionary||!!c.constructRevolutionary!==hasConstructRevolutionaryFeature(pc)||actor.constructRevolution!==c.constructRevolution||c.constructRevolution!==acquiredConstructRevolution(pc)||!!actor.constructAdvanced!==(acquiredConstructStage(pc)>=1))return {ok:false,reason:'Construct identity mismatch: '+c.id};
   const record:ConstructCompanionVitality={hp:actor.currentHp,destroyed:actor.defeated,breakage:actor.constructBreakage??{sparking:0,breakRounds:[]},...(validTime(atSeconds)?{atSeconds}:{})};
   if(!constructVitalityValid(record,c.maxHp))return {ok:false,reason:'Invalid construct vitality: '+c.id};
   value[pc.id][c.id]=record;
  }else value[pc.id][c.id]=actor.currentHp;
 }
 return {ok:true,value};
}

/** Compare loaded construct state against its trusted encounter-entry sheet.
 * Ordinary animal/familiar checkpoint validation remains unchanged. */
export function constructCheckpointIssue(party:readonly CharacterSheet[],actors:readonly Combatant[]):string|undefined{
 const expected=party.flatMap(owner=>(owner.companions??[]).filter(comp=>validConstructChoice(comp.constructPrototype)).map(comp=>({owner,comp})));
 for(const {owner,comp} of expected){
  const rows=actors.filter(a=>a.id==='comb-comp-'+comp.id),actor=rows[0];
  if(rows.length!==1||!ownedPrototype(owner,comp)||!isPrototypeConstruct(actor)||actor.side!=='pc'||actor.masterCombatantId!=='comb-pc-'+owner.id||actor.maxHp!==comp.maxHp||JSON.stringify(actor.constructPrototype)!==JSON.stringify(comp.constructPrototype)||projectedConstructStage(actor)!==projectedConstructStage(comp)||projectedConstructStage(comp)!==acquiredConstructStage(owner)||actor.constructBreakthrough!==comp.constructBreakthrough||comp.constructBreakthrough!==acquiredConstructBreakthrough(owner)||!!actor.constructRevolutionary!==!!comp.constructRevolutionary||!!comp.constructRevolutionary!==hasConstructRevolutionaryFeature(owner)||actor.constructRevolution!==comp.constructRevolution||comp.constructRevolution!==acquiredConstructRevolution(owner)||!!actor.constructAdvanced!==(acquiredConstructStage(owner)>=1))return 'Missing or invalid construct actor: '+comp.id;
  if(!constructVitalityValid({hp:actor.currentHp,destroyed:actor.defeated,breakage:actor.constructBreakage??{sparking:0,breakRounds:[]}},comp.maxHp))return 'Invalid construct lifecycle: '+comp.id;
  if(comp.constructDestroyed&&!actor.defeated)return 'Destroyed construct cannot recover during combat: '+comp.id;
  if(actor.currentHp===0&&actor.actionsRemaining!==0)return 'Broken construct cannot act: '+comp.id;
  if(actor.sourceScopedEffects?.some(e=>e.sourceId===BREAKTHROUGH_INNOVATION)&&(!turretEligible(actor)||!turretActive(actor)))return 'Invalid construct turret mode: '+comp.id;
  if(turretEligible(actor)&&(!actor.weapons.some(w=>w.id===comp.id+':projectile')||actor.weapons.some(w=>!reviewedConstructWeapon(actor,w))))return 'Invalid construct turret weapon: '+comp.id;
  if(actor.matureFreeActionUsed&&(!actor.constructAdvanced||actor.commandedThisTurn||actor.actionsRemaining>1||actor.quickenedAction||actor.tandemBonusAction))return 'Invalid autonomous construct allowance: '+comp.id;
 }
 if(actors.some(a=>(a.constructPrototype!==undefined||a.constructBreakage!==undefined)&&!expected.some(({comp})=>a.id==='comb-comp-'+comp.id)))return 'Unbound construct lifecycle';
}
