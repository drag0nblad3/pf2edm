import {sheetChanceDeath} from './chanceDeath';
import {wornHealingAmplification} from './wornResistanceEquipment';
import {ownsFastRecovery} from '../exploration/generalFeatRecovery';
import {isElapsedRecoveryLocked} from '../effects/elapsedRecoveryLock';
import {reviewedRecoveryLock} from './reviewedMutagenLifecycle';
import {reviewedTimedDoseExpiresWithin} from './timedConsumableEffects';
import {illuminationGrant} from './illumination';
import {settleSheetDailyDying} from './dailyOwnedResources';
import {persistentAfflictionCondition} from './afflictionConditions';
import {nativeDiehardAcquisition} from './dyingState';
import {projectHeritageDiehard} from './ancestryAuthority';
import {ownedRecoveryDcReduction} from '../imports/ownedVitalityRuntime';
import {heritageRecoveryCheckDC} from '../../ancestryHeritageRules';
import {resolveCheck,type DieRoller} from '../resolution/checks';
import {persistentElapsedCondition} from './elapsedConditions';
import {applyRageFatigue} from '../../playerRules';
import type {ConditionInstance,CharacterSheet,Combatant,DailyResources} from '../../../types/pf2e';
import {effectiveMaxHp,finishRest,healHp,clearWounded,loseHp,resolveRecovery,stabilizeVitality,type Vitality} from '../effects/vitality';

type Patient=Pick<CharacterSheet,'maxHp'|'level'>&Partial<Pick<CharacterSheet,'feats'>>;
export function sessionVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[]):Vitality{
 const value=(name:ConditionInstance['name'])=>Math.max(0,...conditions.filter(c=>c.name===name).map(c=>c.value??1));
 const drained=value('Drained'),maxHp=effectiveMaxHp(pc.maxHp,drained,pc.level);
 return {hp:Math.min(maxHp,Math.max(0,hp)),maxHp,unrecoverableHp:reviewedRecoveryLock(conditions)||undefined,temporaryHp:0,dying:value('Dying'),wounded:value('Wounded'),doomed:value('Doomed'),drained,dead:conditions.some(c=>c.name==='Dead')};
}
/** Encounter-independent healing shares the same numeric vitality transition.
 * The session action supplies validated physical equipment and eligible amount. */
export function settleSessionHealing(before:Vitality,amount:number,owner:Pick<Combatant,'side'|'carriedItems'>):Vitality{
 return healHp(before,amount,false,restored=>wornHealingAmplification(owner,restored));
}
export function restClearsWounded(pc:Patient,hp:number,conditions:readonly ConditionInstance[],minutes:number):boolean{
 const before=sessionVitality(pc,hp,conditions);
 return before.wounded>0&&clearWounded(before,{kind:'rest',minutes}).wounded===0;
}
/** Carry remaining condition applications, not fresh anonymous replacements. */
export function settleNightlyVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[],healing:number,reduction=1,armoredSleepFatigue=false){
 const before=sessionVitality(pc,hp,conditions);
 if(before.dead||before.dying>0)return {hp:before.hp,maxHp:before.maxHp,conditions:[...conditions]};
 // An uninterrupted night exceeds every reviewed Quicksilver duration.
 // The same elapsed interval also expires other validated short-duration doses.
 const floor=Math.max(0,...conditions.filter(c=>c.name==='Drained'&&isElapsedRecoveryLocked(c)).map(c=>c.value??0));
 const drainedReduction=Math.max(reduction,ownsFastRecovery(pc)?2:1);
 const restedBase=finishRest({...before,unrecoverableHp:undefined},pc.level,4,reduction,drainedReduction);
 // Lowering Drained restores maximum HP only. A locked floor is not a new
 // Drained application and must never inflict HP loss again during rest.
 const rested=floor>restedBase.drained?{...restedBase,drained:floor,maxHp:effectiveMaxHp(pc.maxHp,floor,pc.level),hp:Math.min(restedBase.hp,effectiveMaxHp(pc.maxHp,floor,pc.level))}:restedBase;
 const after=clearWounded(healHp(rested,healing),{kind:'rest',minutes:480});
 const next=conditions.flatMap(c=>{
  if(persistentAfflictionCondition(c)||isElapsedRecoveryLocked(c))return [c];
  if(reviewedTimedDoseExpiresWithin(c,480*60)||illuminationGrant(c)||c.name==='Fatigued'||c.name==='Wounded'&&after.wounded===0||c.name==='Unconscious'&&after.hp>0)return [];
  if(c.name==='Doomed'||c.name==='Drained'){const value=Math.max(0,(c.value??1)-(c.name==='Drained'?drainedReduction:reduction));return value?[{...c,value}]:[];}
  return [c];
 });
 if(armoredSleepFatigue&&!next.some(c=>c.name==='Fatigued'))next.push({name:'Fatigued',sourceId:'rest:armored-sleep'});
 return {hp:after.hp,maxHp:after.maxHp,conditions:next};
}
export function sessionDeathMaximum(pc:CharacterSheet):number{return nativeDiehardAcquisition(pc)||projectHeritageDiehard(pc)?5:4;}
export function settleTreatmentVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[],healing:number,surgeryDamage:number,success:boolean,baseDeath=4,dailyAuthority?:{sheet:CharacterSheet;daily:DailyResources|undefined}):{hp:number;conditions:ConditionInstance[];daily?:DailyResources}{
 const before=sessionVitality(pc,hp,conditions);
 if(before.dead)return {hp:0,conditions:[...conditions]};
 let daily=dailyAuthority?.daily;
 let consumed=false;
 const prevent=(old:Vitality,next:Vitality)=>{
  if(!dailyAuthority)return next;
  const result=settleSheetDailyDying(dailyAuthority.sheet,daily,old,next,baseDeath);
  if(result.daily){daily=result.daily;consumed=true;}
  return result.vitality;
 };
 const injured=prevent(before,loseHp(before,surgeryDamage,false,true,baseDeath));
 const after=healing>=0?healHp(injured,healing):prevent(injured,loseHp(injured,-healing,false,true,baseDeath));
 const cleared=success?clearWounded(after,{kind:'treat-wounds',hpRestored:Math.max(0,after.hp-injured.hp)}):after;
 return {hp:cleared.dead?0:cleared.hp,conditions:projectSessionVitality(conditions,cleared),...(consumed?{daily}:{})};
}

/** Defeated primary PCs are dead, even when massive damage removed Dying.
 * A living zero-HP PC remains downed. Never grant a free HP on victory. */
export function settledEncounterVitality(actor:Combatant):{hp:number;conditions:ConditionInstance[]}{
 const hp=actor.defeated?0:Math.max(0,actor.currentHp);
 const persistent=actor.rageSecondWind&&actor.conditions.some(c=>c.name==='Raging')?applyRageFatigue(actor.conditions):actor.conditions;
 // Validated elapsed applications are complete source-owned records. Their
 // choice, action and recovery metadata must survive, not just the timer.
 const conditions:ConditionInstance[]=persistent.filter(c=>['Wounded','Doomed','Drained','Fatigued','Cursebound'].includes(c.name)||(!actor.defeated&&hp===0&&(c.name==='Dying'||c.name==='Unconscious'))||persistentAfflictionCondition(c)||(persistentElapsedCondition(c)||c.persistsAcrossEncounters===true)&&(!illuminationGrant(c)?.heldHands||hp>0)).map(c=>persistentAfflictionCondition(c)||persistentElapsedCondition(c)||c.persistsAcrossEncounters===true?structuredClone(c):{name:c.name,value:c.value,...(c.sourceId?{sourceId:c.sourceId}:{}),...(c.applicationId?{applicationId:c.applicationId}:{})});
 if(actor.defeated)conditions.push({name:'Dead'});
 else if(hp===0&&!conditions.some(c=>c.name==='Unconscious'))conditions.push({name:'Unconscious'});
 return {hp,conditions};
}

/** Project only lifecycle changes; preserve unrelated source-owned effects. */
export function projectSessionVitality(conditions:readonly ConditionInstance[],v:Vitality):ConditionInstance[]{
 const next=conditions.filter(c=>persistentAfflictionCondition(c)||c.name!=='Dying'&&c.name!=='Dead'&&c.name!=='Unconscious'&&c.name!=='Wounded');
 if(v.wounded>0)next.push({name:'Wounded',value:v.wounded});
 if(v.dead)next.push({name:'Dead'});
 else if(v.hp===0){if(v.dying>0)next.push({name:'Dying',value:v.dying});if(!next.some(c=>c.name==='Unconscious'))next.push({name:'Unconscious'});}
 return next;
}
export function sessionRecoveryDc(pc:CharacterSheet,dying:number):number{
 const owner={...pc,side:'pc' as const,sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage};
 return Math.max(1,heritageRecoveryCheckDC(owner,dying,false)-ownedRecoveryDcReduction(owner));
}
/** Resolve one six-second recovery round for every dying character. The
 * selected heroic recoveries consume all that character's remaining points. */
export function planSessionRecoveryRound(party:readonly CharacterSheet[],hp:Record<string,number>,conditions:Record<string,ConditionInstance[]>,heroPoints:Record<string,number>,heroic:readonly string[],roll:DieRoller,dailyByPc:Readonly<Record<string,DailyResources>>={}){
 const dying=party.filter(pc=>hp[pc.id]===0&&sessionVitality(pc,0,conditions[pc.id]??[]).dying>0&&!conditions[pc.id]?.some(c=>c.name==='Dead'));
 if(!dying.length||new Set(heroic).size!==heroic.length||heroic.some(id=>!dying.some(pc=>pc.id===id)||!Number.isSafeInteger(heroPoints[id])||heroPoints[id]<1||heroPoints[id]>3))return;
 const next={...conditions},heroes={...heroPoints},daily={...dailyByPc},messages:string[]=[];
 for(const pc of dying){
  const before=sessionVitality(pc,0,conditions[pc.id]??[]);
  let after:Vitality;
  if(heroic.includes(pc.id)){after=stabilizeVitality(before);heroes[pc.id]=0;messages.push(pc.name+' uses Heroic Recovery.');}
  else{
   const dc=sessionRecoveryDc(pc,before.dying),maximum=sessionDeathMaximum(pc);
   const attempt=()=>{const check=resolveCheck({baseModifier:0,dc},roll);return {check,settled:settleSheetDailyDying(pc,daily[pc.id]??pc.daily,before,resolveRecovery(before,check.degree,maximum),maximum)};};
   let {check,settled}=attempt();
   const again=settled.vitality.dead?sheetChanceDeath(pc,daily[pc.id]??pc.daily):undefined;
   if(again){daily[pc.id]=again;messages.push(pc.name+': '+check.total+' vs DC '+dc+' would be fatal. Chance Death rerolls it.');({check,settled}=attempt());}
   after=settled.vitality;if(settled.daily)daily[pc.id]=settled.daily;messages.push(pc.name+': '+check.total+' vs DC '+dc+' — '+(after.dead?'Dead':after.dying?'Dying '+after.dying:'Stable'));}
  next[pc.id]=projectSessionVitality(conditions[pc.id]??[],after);
 }
 return {conditions:next,heroPoints:heroes,daily,messages};
}
