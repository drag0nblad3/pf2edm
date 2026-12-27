import {traitDamageSource} from '../rules/imports/monsterDamageDefenses';
import {recoverDailyPenalty} from '../rules/integration/elapsedConditions';
import {resolveCombatDamageMitigation} from '../rules/integration/combatDamageMitigation';
import {loseHp,isMassiveDamage,setDrained} from '../rules/effects/vitality';
import {projectSessionVitality,sessionVitality,sessionDeathMaximum} from '../rules/integration/sessionVitality';
import type {CampaignState,CharacterSheet,Combatant,ConditionInstance} from '../../types/pf2e';
import {campaignElapsedEvent,campaignElapsedSeconds} from './campaignElapsedTime';
import type {RestClock} from '../restTracking';
import {explicitConditionImmunity} from '../rules/integration/creatureImmunity';
import {advancePersistentAfflictions,persistentAfflictionCondition,persistentAfflictionIssue} from '../rules/integration/afflictionConditions';
import {resolveRolledEffectSave} from '../rules/combat/statistics';
import {expectedWornSaveAcquisitions,projectWornSaveState} from '../rules/imports/wornItemModifiers';
import {playerClassFeatures} from '../playerRules';
import {classifyNativeClassFeature} from '../compendium/classFeatureIdentity';
import {ancestrySourceFacts} from '../characterSourceFacts';
import {versatileActorTraits} from '../../data/characterBuilder/versatileHeritages';
import type {DieRoller} from '../rules/resolution/checks';

type CampaignClock=Pick<CampaignState,'completedSessions'|'activeSessionId'>;
type ActiveClock={sessionId:string;clock:Pick<RestClock,'totalMinutes'>};
type Conditions=Record<string,ConditionInstance[]>;
/** Campaign saves use the existing trait-aware statistic resolver, not a
 * second disease-specific modifier table. Project the acquired save owner
 * from the sheet; never roll initiative or create an encounter to do this. */
function campaignSaveOwner(pc:CharacterSheet,conditions:readonly ConditionInstance[],hp:number):Combatant{
 const id='comb-pc-'+pc.id;
 return {...pc,id,sourceCharacterId:pc.id,side:'pc',playerAncestry:pc.ancestry,playerHeritage:pc.heritage,
  traits:versatileActorTraits(pc.ancestry,pc.heritage,pc.ancestryTraits??ancestrySourceFacts(pc.ancestry)?.traits??[]),
  playerAttributes:pc.attributes,playerSpecials:pc.specials??[],playerSubclass:pc.subclass,
  feats:[...pc.feats,...playerClassFeatures(pc.className).filter(name=>!pc.feats.some(f=>f.name.toLowerCase()===name.toLowerCase())).map(name=>classifyNativeClassFeature(pc.className,pc.level,name))],
  wornSaveState:projectWornSaveState(pc),wornSaveAcquisition:expectedWornSaveAcquisitions([pc]).get(id),
  currentHp:hp,conditions:[...conditions],defeated:false} as unknown as Combatant;
}
export function campaignAfflictionDue(conditions:Conditions,nowSeconds:number):boolean{
 return Object.values(conditions).some(rows=>!rows.some(c=>c.name==='Dead')&&rows.some(c=>recoverDailyPenalty(c,nowSeconds)!==c||c.affliction&&c.affliction.occurrence.lifecycle.nextSaveAt<=nowSeconds));
}
/** Plan against a committed expedition/downtime clock. The caller commits
 * HP, conditions, and terminal death intents together via its existing
 * campaign vitality transaction; a missing legacy clock never invents days.
 * No RNG is consumed for a recipient without a due stage. */
export function planCampaignAfflictionAdvance(campaign:CampaignClock,active:ActiveClock|undefined,previousSeconds:number,
 party:readonly CharacterSheet[],hp:Record<string,number>,conditions:Conditions,roll:DieRoller){
 const event=campaignElapsedEvent(campaign,active,previousSeconds);
 if(!event)return;
 const nowSeconds=event.nowSeconds,deadIds:string[]=[],next={...conditions},nextHp={...hp};
 let settled=0;
 if(new Set(party.map(p=>p.id)).size!==party.length)throw Error('Duplicate campaign affliction owner');
 for(const pc of party){
  const current=conditions[pc.id]??pc.persistentConditions??[];
  if(current.some(c=>c.name==='Dead'))continue;
  const rows=current.flatMap(c=>recoverDailyPenalty(c,nowSeconds)??[]);
  if(rows.length!==current.length||rows.some((c,i)=>c!==current[i])){next[pc.id]=rows;settled++;}
  const id='comb-pc-'+pc.id;
  const issue=persistentAfflictionIssue(rows,id);if(issue)throw Error(issue);
  if(rows.some(c=>c.name==='Dead')||!rows.some(c=>c.affliction))continue;
  if(rows.some(c=>c.affliction&&c.affliction.occurrence.lifecycle.startedAt>nowSeconds))throw Error('Reversed campaign affliction clock');
  const result=advancePersistentAfflictions(rows,id,nowSeconds,input=>{
   const owner=campaignSaveOwner(pc,input.conditions,nextHp[pc.id]??pc.currentHp);
   return resolveRolledEffectSave(owner,input.save,roll(20),input.dc,input.traits,input.modifiers,input.originTraits,{effectClock:{nowSeconds:input.nowSeconds},affliction:input.affliction,movement:input.movement}).degree;
  },roll,undefined,(stage,rows)=>{
   const owner=campaignSaveOwner(pc,rows,nextHp[pc.id]??pc.currentHp);
   const before=sessionVitality(pc,owner.currentHp,rows);
   const type=stage.packets[0]?.type,amount=!type?0:resolveCombatDamageMitigation([owner],owner,{targetId:id,rawDamage:stage.packets.reduce((n,p)=>n+p.amount,0),damageType:type,extra:{packets:stage.packets,criticalAttack:false,damageSource:traitDamageSource(stage.traits)}}).total;
   const hurt=!type?before:isMassiveDamage(amount,before.maxHp)?{...before,hp:0,dying:0,dead:true}:loseHp(before,amount,false,true,sessionDeathMaximum(pc));
   // Between encounters only Drained lasts; fear and nausea pass within the minute.
   const drained=stage.lasting.find(c=>c.name==='Drained'&&(c.value??1)>hurt.drained&&!explicitConditionImmunity(owner,c));
   const damaged=drained&&!hurt.dead?setDrained(hurt,drained.value!,pc.level):hurt;
   if(drained&&!hurt.dead)rows=[...rows.filter(c=>c.name!=='Drained'||persistentAfflictionCondition(c)),drained];
   nextHp[pc.id]=damaged.dead?0:damaged.hp;
   return {conditions:projectSessionVitality(rows,damaged),dead:damaged.dead};
  },[pc]);
  if(!result.settled)continue;
  next[pc.id]=result.conditions;settled+=result.settled;
  if(result.dead){
   const vitality=sessionVitality(pc,hp[pc.id]??pc.currentHp,result.conditions);
   next[pc.id]=projectSessionVitality(result.conditions,{...vitality,hp:0,dying:0,dead:true});
   nextHp[pc.id]=0;deadIds.push(pc.id);
  }
 }
 return {nowSeconds,conditions:next,hp:nextHp,deadIds,settled};
}

/** Apply to the final accepted lodge transaction, after its reviewed resource
 * and roster changes. Parallel activities only advance the shared maximum.
 * Legacy missing clocks cannot authorize a disease save. */
export function settleDowntimeAfflictions(before:CampaignState,after:CampaignState,roll:DieRoller):CampaignState{
 if(before===after||before.id!==after.id||before.activeSessionId||after.activeSessionId)return after;
 const previous=campaignElapsedSeconds(before),now=campaignElapsedSeconds(after);
 if(previous===undefined||now===undefined||now<=previous)return after;
 const conditions=Object.fromEntries(after.roster.map(pc=>[pc.id,pc.persistentConditions??[]]));
 if(!campaignAfflictionDue(conditions,now))return after;
 const hp=Object.fromEntries(after.roster.map(pc=>[pc.id,pc.currentHp]));
 const plan=planCampaignAfflictionAdvance(after,undefined,previous,after.roster,hp,conditions,roll);
 if(!plan?.settled)return after;
 return {...after,roster:after.roster.map(pc=>plan.conditions[pc.id]===conditions[pc.id]&&plan.hp[pc.id]===pc.currentHp?pc:{...pc,currentHp:plan.hp[pc.id],persistentConditions:plan.conditions[pc.id]})};
}
