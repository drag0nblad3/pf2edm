import type {Combatant} from '../../../types/pf2e';
import {ownedSenseSource} from './publishedSenseSource';
import {reviewedHeldTarget,heldStatisticCandidates} from './monsterGrab';
import type {StrikeGeometry} from './atomicStrike';
import {spaceSquares,canContain,enterContainment,containmentDamage,type ContainmentPolicy} from './internalContainment';
import {maneuverAthleticsActor,maneuverAthleticsBase} from './publishedManeuverSources';
import {resolveCombatSkillCheck,resolveEffectiveSave} from '../combat/statistics';
import {computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatDamage} from './combatDamage';
import {reconcileAquaticBreath} from './aquaticBreath';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {containedById,containmentGrant} from '../effects/internalContainment';
import {compiledEngulfs} from '../imports/compiledCreatureStrikes';
import dni from '../../../data/compendium/content-dni.json';

/** Bind the exact simple one-packet glossary shape. The Warg and Giant
 * Moray Eel share the same resolver; different formulas are source data.
 * One more damage type may be rolled with it. A creature without jaws swallows
 * what it holds in the limb it grabs with (a flytrap's leaf). */
export function publishedSwallowWhole(actor:Combatant):ContainmentPolicy|undefined{
 const root=ownedSenseSource(actor);
 if(!root||dni.archiveRevision!==actor.monsterSaveRoot?.revision||dni.entries.some(e=>e.status==='DNI'&&(e.id===root.id||('root' in e&&e.root===root.id&&'ability' in e&&e.ability==='Swallow Whole'))))return;
 const rows=root.abilities?.filter(a=>a.slug==='swallow-whole')??[],row=rows[0];
 const owned=actor.abilities?.filter(a=>a.ruleSlug==='swallow-whole')??[];
 if(rows.length!==1||owned.length!==1||row.name!=='Swallow Whole'||row.action!=='action'||row.actions!==1||row.traits.join(',')!=='attack'||
   owned[0].name!==row.name||owned[0].actions!==1||owned[0].type!=='manual'||owned[0].traits?.join(',')!=='attack'||owned[0].description!=='Published rule (manual unless separately automated): '+row.text)return;
 const match=/^(Tiny|Small|Medium|Large|Huge|Gargantuan), @Damage\[\((\d+)d(4|6|8|10|12)\+(\d+)\)\[bludgeoning\](?:,(\d+)d(4|6|8|10|12)\[([a-z]+)\])?\], Rupture (\d+)\n\n\n\[Reference: SwallowWhole\]$/.exec(row.text);
 if(!match)return;
 return {source:root.id+'/swallow-whole',maxSize:match[1],rupture:Number(match[8]),damage:{dice:Number(match[2]),die:Number(match[3]),bonus:Number(match[4]),type:'bludgeoning',...(match[7]?{also:{dice:Number(match[5]),die:Number(match[6]),type:match[7]}}:{})}};
}
/** The printed numbers of a creature's Engulf. */
export function publishedEngulf(actor:Combatant):Omit<ContainmentPolicy,'maxSize'>&{save:number}|undefined{
 const engulf=actor.side==='enemy'?compiledEngulfs.get(actor.monsterSaveRoot?.parentId??''):undefined;
 if(!engulf||actor.abilities?.filter(a=>a.name===engulf.name&&a.actions===2).length!==1)return;
 const [dice,die]=engulf.formula.split('d').map(Number);
 return {source:engulf.sourceId,save:engulf.dc,escape:engulf.escape,rupture:engulf.rupture,damage:{dice,die,bonus:0,type:engulf.type},fills:true};
}
export function planSwallowWhole(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,paid=false){
 const held=reviewedHeldTarget(state,actorId,targetId,g),actor=state.find(c=>c.id===actorId);
 if(!actor||!held?.existing||held.w.name!=='Jaws'&&actor.weapons.some(w=>w.name==='Jaws')||g.turnOwnerId!==actorId||maneuverAthleticsBase(actor)===undefined||combatActionRestrictions(actor,{id:'swallow-whole',traits:['attack']}).length)return;
 const policy=publishedSwallowWhole(actor);
 if(!policy||!canContain(state,actor,held.t,held.existing,policy)||held.t.aquaticBreathing!=='air'||held.t.regenerationState||actor.regenerationState||g.regeneration?.grants.length)return;
 const debit=planCombatActionDebit(state,actor.id,paid?0:1,1,'attack');
 if(!debit)return;
 const bonus=heldStatisticCandidates(actor,held.t,'swallow-whole-check');
 const modifier=resolveCombatSkillCheck(maneuverAthleticsActor(actor),'athletics',bonus,undefined,undefined,undefined,{nowSeconds:g.nowSeconds}).total+computeMAP(actor.attacksThisTurn,[]);
 const dc=10+resolveEffectiveSave(held.t,'reflex').total;
 return {actor,target:held.t,hold:held.existing,policy,modifier,dc,debit};
}


/** Source-owned basic check, debit and immediate typed damage. Keep this
 * kernel is shared by native receipt planning and application; direct callers
 * may pay locally, while native actions already paid the declared action cost. */
export function resolveSwallowWhole(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,roll:DieRoller,paidAction=false){
 const p=planSwallowWhole(state,actorId,targetId,g,paidAction);
 if(!p)return;
 const natural=checkedDie(roll,20),total=natural+p.modifier,degree=evaluateDegreeOfSuccess(natural,total,p.dc);
 const paid=applyCombatActionDebit([...state],p.debit);
 if(degree!=='success'&&degree!=='criticalSuccess')return {state:paid,natural,total,dc:p.dc,degree,damage:0};
 const target=paid.find(c=>c.id===targetId)!;
 const actualHold=target.conditions.find(c=>c===p.hold)||target.conditions.find(c=>JSON.stringify(c)===JSON.stringify(p.hold));
 const contained=actualHold&&enterContainment(paid,actorId,targetId,actualHold,p.policy);
 if(!contained)throw Error('Swallow Whole hold changed after payment');
 const amount=containmentDamage(contained.find(c=>c.id===targetId)!,roll)!;
 const breathed=contained.map(c=>c.id===targetId?reconcileAquaticBreath(c,g.tileMap):c);
 const result=applyCombatDamage(breathed,{targetId,rawDamage:amount.amount,damageType:amount.type,extra:{attackerId:actorId,physicalAttack:true,...(amount.packets?{packets:amount.packets}:{})}},actorId,roll);
 return {state:result.state,natural,total,dc:p.dc,degree,damage:result.damage};
}

/** Saved state must preserve exact acquired source policy and its sole
 * matching Slowed grant. Reject forged/duplicated containment rather than
 * hiding ordinary actors from targeting. */
export function containmentCheckpointIssue(state:readonly Combatant[]):string|undefined{
 const holders=new Map<string,number>();
 for(const victim of state){
  const any=victim.conditions?.some(c=>c.internalContainment!==undefined);
  if(!any)continue;
  const grant=containmentGrant(victim),holder=grant&&state.find(c=>c.id===grant.sourceId);
  const policy=holder&&[publishedSwallowWhole(holder),publishedEngulf(holder)].find(p=>p?.source===grant.internalContainment!.source);
  const record=grant?.internalContainment;
  if(!grant||!holder||!record||!policy||(policy.fills?(holders.get(holder.id)??0)+spaceSquares(victim)>spaceSquares(holder):holders.has(holder.id))||containedById(holder)||
    record.source!==policy.source||record.rupture!==policy.rupture||grant.spellDC!==policy.escape||JSON.stringify(record.damage)!==JSON.stringify(policy.damage)||
    victim.x!==holder.x||victim.y!==holder.y||victim.zFt!==holder.zFt||
    victim.conditions.filter(c=>c.name==='Slowed'&&c.sourceId===holder.id&&c.value===1&&c.conditionFloor===true&&c.expiresWithCondition?.name==='Grabbed'&&c.expiresWithCondition?.sourceId===holder.id&&c.expiresWithCondition?.applicationId===grant.applicationId).length!==1||
    record.rescueActions>0&&!holder.defeated)return 'Invalid source-owned internal containment';
  holders.set(holder.id,(holders.get(holder.id)??0)+spaceSquares(victim));
 }
}
