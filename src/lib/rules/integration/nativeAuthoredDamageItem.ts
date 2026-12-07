import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {rollFormula} from '../../pf2eRules';
import {cannotAct,hasCondition,checkLineAndCover,getTargetVisibilityState,getPf2eDistanceFt3D} from '../../combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {attackDamageReactionIssue,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';

export const USE_AUTHORED_DAMAGE_ITEM='basic:use-authored-damage-item';
const source={id:USE_AUTHORED_DAMAGE_ITEM,kind:'basic',name:'Use damage consumable'} as const;
const itemFor=(a:Combatant,id:string)=>a.consumables?.find(i=>i.id===id&&i.quantity>i.usedThisSession);
/** Compatibility with an explicitly authored one-action automatic-hit payload.
 * This is not a general scroll-casting implementation or a RAW claim. */
function issue(state:readonly Combatant[],r:ActionRequest,itemId:string,g:StrikeGeometry){
 const a=state.find(x=>x.id===r.actorId),t=state.find(x=>x.id===r.targetIds[0]);
 if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||!t||t.side!=='enemy'||t.defeated||r.targetIds.length!==1||new Set(state.map(x=>x.id)).size!==state.length)return 'Invalid consumable actor or target';
 const item=itemFor(a,itemId);
 if(!item?.autoHit||!item.damageFormula||item.category==='bomb'||item.persistentDamage||item.appliesConditionToTarget||item.appliesConditionToSelf||item.healFormula||item.partyBuffCondition||item.removesConditions?.length||item.splashDamage)return 'Unsupported authored damage item';
 if(cannotAct(a)||hasCondition(a,'Grabbed')||hasCondition(a,'Restrained')||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||!planCombatActionDebit(state,a.id,1)||combatActionRestrictions(a,{id:r.actionId,traits:['manipulate']}).length)return 'Consumable action unavailable';
 if(getPf2eDistanceFt3D(a.x,a.y,a.zFt,t.x,t.y,t.zFt)>60||checkLineAndCover(a.x,a.y,t.x,t.y,g.tileMap).blocked)return 'Consumable target out of reach';
 const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.state==='hidden'||visibility.flatCheckDC)return 'Consumable targeting not migrated';
 if(state.some(x=>x.regenerationState||x.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effects not migrated';
 if(attackDamageReactionIssue(state,t,true)||reactiveStrikeCandidates(a,a,state,'manipulate',(x,p)=>!checkLineAndCover(x.x,x.y,p.x,p.y,g.tileMap).blocked).length)return 'Consumable reaction not migrated';
}
function plan(state:readonly Combatant[],r:ActionRequest,itemId:string,random:RandomSource):PlannedAttackOutcome{
 const a=state.find(x=>x.id===r.actorId)!,item=itemFor(a,itemId)!;
 const debit=planCombatActionDebit(state,a.id,1);if(!debit)throw Error('Consumable debit unavailable');
 const working=applyCombatActionDebit(state,debit).map(x=>x.id===a.id?{...x,consumables:x.consumables?.map(i=>i.id===item.id?{...i,usedThisSession:i.usedThisSession+1}:i)}:x);
 return {state:working,label:item.name,damage:[{targetId:r.targetIds[0],type:item.damageType||'force',amount:rollFormula(item.damageFormula!,dieRollerFromRandom(random)).total,isCrit:false}]};
}
export function routeNativeAuthoredDamageItem(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,itemId:string,g:StrikeGeometry,random:RandomSource){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:USE_AUTHORED_DAMAGE_ITEM,choices:{itemId}};
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:1,traits:['manipulate'],issue:s=>issue(s,r,itemId,g),plan:(s,rng)=>plan(s,r,itemId,rng)},random);
}
