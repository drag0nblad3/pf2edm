import {creatureDistanceFt} from '../combat/gridGeometry';
import {spendItemUse} from '../resolution/itemUses';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {rollFormula,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {burnItSpellBonus} from '../../spellEffects';
import {cannotAct,hasCondition,checkLineAndCover,getTargetVisibilityState,getEffectiveAttackBonus,getEffectiveAC} from '../../combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {splashRecipients} from '../combat/splashTargets';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {attackDamageReactionIssue,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';

export const USE_AUTHORED_DAMAGE_ITEM='basic:use-authored-damage-item';
const source={id:USE_AUTHORED_DAMAGE_ITEM,kind:'basic',name:'Use damage consumable'} as const;
const itemFor=(a:Combatant,id:string)=>a.consumables?.find(i=>i.id===id&&i.quantity>i.usedThisSession);
/** Compatibility with explicitly authored one-action damage payloads. The
 * old attack-item estimate is preserved as a bounded profile, not a RAW scroll
 * casting implementation; imported spells still need their own native cast. */
function issue(state:readonly Combatant[],r:ActionRequest,itemId:string,g:StrikeGeometry){
 const a=state.find(x=>x.id===r.actorId),t=state.find(x=>x.id===r.targetIds[0]);
 if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||!t||t.side!=='enemy'||t.defeated||r.targetIds.length!==1||new Set(state.map(x=>x.id)).size!==state.length)return 'Invalid consumable actor or target';
 const item=itemFor(a,itemId);
 if(!item?.damageFormula||item.scrollSpell||item.category==='bomb'||item.appliesConditionToSelf||item.healFormula||item.partyBuffCondition||item.removesConditions?.length||item.autoHit&&(item.persistentDamage||item.appliesConditionToTarget||item.splashDamage))return 'Unsupported authored damage item';
 if(cannotAct(a)||hasCondition(a,'Grabbed')||hasCondition(a,'Restrained')||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||!planCombatActionDebit(state,a.id,1,item.autoHit?0:1)||!item.autoHit&&a.finisherUsed||combatActionRestrictions(a,{id:r.actionId,traits:item.autoHit?['manipulate']:['attack','manipulate']}).length)return 'Consumable action unavailable';
 if(creatureDistanceFt(a,t)>(item.autoHit?60:25)||checkLineAndCover(a.x,a.y,t.x,t.y,g.tileMap).blocked)return 'Consumable target out of reach';
 const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.state==='hidden'||visibility.flatCheckDC)return 'Consumable targeting not migrated';
 if(state.some(x=>x.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effects not migrated';
 const line=(x:Combatant,p:Pick<Combatant,'x'|'y'|'zFt'>)=>!checkLineAndCover(x.x,x.y,p.x,p.y,g.tileMap).blocked;
 const recipients=splashRecipients(state,t,'success',!item.splashDamage,g.tileMap);
 if(!g.defensiveWindows&&recipients.some(v=>attackDamageReactionIssue(state,v,false))||reactiveStrikeCandidates(a,a,state,'manipulate',line).length||!item.autoHit&&reactiveStrikeCandidates(a,a,state,'ranged',line).length)return 'Consumable reaction not migrated';
}
function plan(state:readonly Combatant[],r:ActionRequest,itemId:string,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const a=state.find(x=>x.id===r.actorId)!,item=itemFor(a,itemId)!;
 const debit=planCombatActionDebit(state,a.id,1,item.autoHit?0:1);if(!debit)throw Error('Consumable debit unavailable');
 const working=applyCombatActionDebit(state,debit).map(x=>x.id===a.id?spendItemUse(x,item.id):x);
 const roll=dieRollerFromRandom(random),type=item.damageType||'force',targetId=r.targetIds[0];
 if(item.autoHit)return {state:working,label:item.name,damage:[{targetId,type,amount:rollFormula(item.damageFormula!,roll).total,isCrit:false}]};
 const target=state.find(c=>c.id===targetId)!;
 // Preserve the authored legacy profile until the item is bound to an exact
 // spell or activation source. All damage and inventory settlement is native.
 const weapon:WeaponAttack={id:'bomb-'+item.id,name:item.name,group:'other',attackBonus:Math.max(a.weapons.reduce((m,w)=>Math.max(m,w.attackBonus),5),a.level+5),damageDice:1,damageDie:6,damageBonus:0,damageType:type,propertyRunes:[],traits:['Alchemical','Bomb','Splash'],isRanged:true,rangeIncrementFt:20,reachFt:5,reload:0};
 const natural=roll(20),total=natural+getEffectiveAttackBonus(a,weapon,target).bonus;
 const ac=getEffectiveAC(target,a,[...state],g.tileMap,{ranged:true}).ac,degree=evaluateDegreeOfSuccess(natural,total,ac);
 const isCrit=degree==='criticalSuccess',hit=isCrit||degree==='success',splash=item.splashDamage??0;
 const burn=burnItSpellBonus(a,0,[{type,amount:1}]);
 const base=hit?rollFormula(item.damageFormula!,roll).total+burn:0;
 const persistent=hit&&item.persistentDamage?{...item.persistentDamage,formula:burn&&item.persistentDamage.type.toLowerCase()==='fire'?item.persistentDamage.formula+'+1':item.persistentDamage.formula}:undefined;
 const damage:PlannedAttackOutcome['damage'][number][]=hit?[{targetId,type,amount:base*(isCrit?2:1)+splash,isCrit,persistent,...(splash?{splashAmount:splash}:{})}]:degree==='failure'&&splash>0?[{targetId,type,amount:splash,isCrit:false,splash:true}]:[];
 if(splash>0)for(const victim of splashRecipients(state,target,degree,false,g.tileMap)){
  if(victim.id!==targetId)damage.push({targetId:victim.id,type,amount:splash,isCrit:false,splash:true});
 }
 return {state:working,label:item.name,check:{natural,total,ac,degree},damage,...(hit&&item.appliesConditionToTarget?{condition:{targetId,condition:item.appliesConditionToTarget}}:{})};
}
export function routeNativeAuthoredDamageItem(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,itemId:string,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:USE_AUTHORED_DAMAGE_ITEM,choices:{itemId}};
 const item=snapshot.state.find(c=>c.id===actorId)?.consumables?.find(i=>i.id===itemId);
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:1,traits:item?.autoHit?['manipulate']:['attack','manipulate'],damageWindows:!!g.defensiveWindows,issue:s=>issue(s,r,itemId,g),plan:(s,rng)=>plan(s,r,itemId,g,rng)},random,decision);
}
