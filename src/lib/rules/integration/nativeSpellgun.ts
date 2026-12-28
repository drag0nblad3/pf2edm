import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {checkCreatureLine,checkLineAndCover,getEffectiveAC,getEffectiveAttackBonus,getTargetVisibilityState} from '../../combatEngine';
import {heldConsumableLink,releaseHeldConsumable} from '../../combatCarriedItems';
import {compiledSpellgun,isSpellgun,type CompiledSpellgun} from '../effects/compiledSpellguns';
import {hasVoidHealing} from '../effects/compiledAmmunition';
import {spendItemUse} from '../resolution/itemUses';
import {dieRollerFromRandom} from '../resolution/checks';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {applyCombatActionDebit,planCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {damageReactionCandidate} from './damageReactionEligibility';
import {gearAbsorbed} from './battleFormState';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {strikePush} from './criticalSpecializationFollowups';
import {routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';

/** Spellguns: one shot with the shooter's spell attack or firearm attack
 * modifier, whichever is better, and the item is gone. */
export const FIRE_SPELLGUN='basic:fire-spellgun';
const source={id:FIRE_SPELLGUN,kind:'basic',name:'Fire Spellgun'} as const;
const itemFor=(a:Combatant,id:string)=>a.consumables?.find(i=>i.id===id&&i.quantity>i.usedThisSession);
/** The better of the two attack modifiers the text offers. */
export function spellgunAttack(a:Combatant):{bonus:number;with:'spell'|'firearm'}{
 const rank=a.className?Math.max(...(['simple','martial'] as const).map(c=>getClassWeaponRank(a.className!,a.level,c,'firearm',undefined,a.playerSubclass))):0;
 const firearm=(a.playerAttributes?.dex??0)+(rank?a.level+rank:0),spell=Math.max(...(a.spellcasters??[]).map(s=>s.attackBonus),-Infinity);
 return spell>firearm?{bonus:spell,with:'spell'}:{bonus:firearm,with:'firearm'};
}
/** The shot as the attack roll sees it: a ranged weapon with no runes. */
const profile=(a:Combatant,itemId:string,gun:CompiledSpellgun)=>({id:'spellgun-'+itemId,name:gun.name,group:'firearm',attackBonus:spellgunAttack(a).bonus,damageDice:1,damageDie:6,damageBonus:0,damageType:gun.damage.type,propertyRunes:[],traits:[...gun.traits],isRanged:true,attackAttribute:'dex',rangeIncrementFt:gun.rangeFt,reachFt:5,reload:0}) as unknown as WeaponAttack;
export function spellgunIssue(state:readonly Combatant[],actorId:string,targetId:string|undefined,itemId:string,g:StrikeGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||cannotAct(a)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing'))return 'This is not your turn to act';
 if(!t||t.defeated||t.side===a.side)return 'Choose an enemy to shoot';
 const item=itemFor(a,itemId),gun=isSpellgun(item)?compiledSpellgun(item!.equipmentSourceId):undefined;
 if(!item||!gun)return 'Choose an owned spellgun';
 if(!heldConsumableLink(a,item))return 'Draw the spellgun first';
 if(gearAbsorbed(a)||combatActionRestrictions(a,{id:'strike',traits:gun.traits}).length||!planCombatActionDebit(state,a.id,gun.actions,1))return 'You cannot spend two actions on an attack now';
 if(creatureDistanceFt(a,t)>6*gun.rangeFt||checkCreatureLine(a,t,g.tileMap).blocked)return 'The target is out of range or out of sight';
 if(hasCondition(t,'Undetected'))return 'You do not know where the target is';
 if(reactiveStrikeCandidates(a,a,state,'ranged',(x,p)=>!checkLineAndCover(x.x,x.y,p.x,p.y,g.tileMap).blocked).length)return 'Step away first: an enemy next to you would react to this shot';
 if(!g.defensiveWindows&&damageReactionCandidate(state,t.id,true))return 'Damage reaction not migrated';
}
const effective=(target:Combatant,gun:CompiledSpellgun)=>gun.damage.type!=='void'||!hasVoidHealing(target)&&!target.traits?.some(t=>t.trim().toLowerCase()==='construct');
function plan(state:readonly Combatant[],r:ActionRequest,itemId:string,night:boolean,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const a=state.find(c=>c.id===r.actorId)!,targetId=r.targetIds[0],target=state.find(c=>c.id===targetId)!,item=itemFor(a,itemId)!,gun=compiledSpellgun(item.equipmentSourceId)!;
 const debit=planCombatActionDebit(state,a.id,gun.actions,1);if(!debit)throw Error('Spellgun debit unavailable');
 const working=applyCombatActionDebit(state,debit).map(c=>c.id===a.id?releaseHeldConsumable(spendItemUse(c,item.id),item):c);
 const roll=dieRollerFromRandom(random),seen=getTargetVisibilityState(a,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones),flat=seen.flatCheckDC;
 if(flat){const natural=roll(20);if(natural<flat)return {state:working,label:gun.name,skipped:'Flat check '+natural+' vs DC '+flat+': the shot misses',damage:[]};}
 const natural=roll(20),total=natural+getEffectiveAttackBonus(a,profile(a,itemId,gun),target).bonus;
 const ac=getEffectiveAC(target,a,[...state],g.tileMap,{ranged:true}).ac,degree=evaluateDegreeOfSuccess(natural,total,ac),hit=degree==='criticalSuccess'||degree==='success'?gun[degree]:undefined;
 const amount=hit?rollReviewedFormula(night&&gun.night?gun.night:gun.damage.formula,roll)*hit.times:0;
 return {state:working,label:gun.name,check:{natural,total,ac,degree},damage:hit&&effective(target,gun)?[{targetId,type:gun.damage.type,amount,isCrit:degree==='criticalSuccess',magical:true,damageSource:{magical:true,directEffectTraits:gun.traits,...(gun.material?{materials:[gun.material],explicitMaterialDamage:true as const}:{})}}]:[]};
}
/** What a hit leaves on its target, after the damage. */
function after(state:readonly Combatant[],p:PlannedAttackOutcome,r:ActionRequest,gun:CompiledSpellgun,g:StrikeGeometry,roll:ReturnType<typeof dieRollerFromRandom>):Combatant[]{
 const degree=p.check?.degree,hit=degree==='criticalSuccess'||degree==='success'?gun[degree]:undefined,targetId=r.targetIds[0],target=state.find(c=>c.id===targetId);
 if(!hit||!target||target.defeated||!effective(target,gun)||explicitEffectTraitImmunities(target,gun.traits,'limited').length)return [...state];
 const base={sourceId:r.actorId,applicationId:r.id},timed=(rounds:number)=>({durationRounds:rounds,expiresOnId:r.actorId,expiresAt:'start' as const}),grants:ConditionInstance[]=[];
 if(gun.persistent)grants.push({name:'Persistent Damage',damageFormula:gun.persistent.formula,damageType:gun.persistent.type,...(hit.times===2?{persistentMultiplier:2 as const}:{}),...base});
 if(hit.blindedRounds)grants.push({name:'Blinded',...base,...timed(hit.blindedRounds)});
 if(hit.dazzled)grants.push({name:'Dazzled',...base,...(hit.dazzled==='one-round'?timed(1):{expiresWithCondition:{name:'Persistent Damage' as const,...base,damageType:gun.persistent!.type}})});
 if(hit.enfeebledIfWeak&&target.weaknesses?.some(w=>w.type.trim().toLowerCase()===gun.material))grants.push({name:'Enfeebled',value:hit.enfeebledIfWeak,...base,...timed(10)});
 if(hit.doomed)grants.push({name:'Doomed',value:hit.doomed,...base});
 if(hit.drained)grants.push({name:'Drained',value:target.currentHp*2<target.maxHp?hit.drainedBelowHalf!:hit.drained,...base});
 const working=[...settleCombatConditionGrants(state,targetId,grants.filter(k=>!explicitConditionImmunity(target,k)),undefined,false,g.nowSeconds)];
 return hit.pushFt?[...strikePush(working,r.actorId,targetId,{feet:hit.pushFt},g,roll).state]:working;
}
export function routeNativeSpellgun(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,choice:{itemId:string;night?:boolean},g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:FIRE_SPELLGUN,choices:{itemId:choice.itemId,...(choice.night?{night:true}:{})}};
 const owned=snapshot.state.find(c=>c.id===actorId)?.consumables?.find(i=>i.id===choice.itemId),gun=compiledSpellgun(owned?.equipmentSourceId);
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:2,traits:gun?.traits??['attack'],damageWindows:!!g.defensiveWindows,issue:s=>spellgunIssue(s,actorId,targetId,choice.itemId,g),
  plan:(s,rng)=>plan(s,r,choice.itemId,!!choice.night,g,rng),afterEffects:(s,p,roll)=>after(s,p,r,gun!,g,roll)},random,decision);
}
