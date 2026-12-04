import type { Combatant, PendingReaction, SkillKey } from '../../../types/pf2e';
import { hasCondition, getConditionValue, cannotAct, addOrUpdateCondition, removeCondition } from '../combat/conditionState';
import { isShieldBroken, resolveCombatSkillCheck, statusPenalty } from '../combat/statistics';
import { getPf2eDistanceFt3D } from '../combat/gridGeometry';
import { canOfferReaction, weaponReady } from '../../playerRules';
import { physicalDamage, reduceDamagePackets } from '../../damagePackets';
import { resolveContextualFeatCheck } from '../imports/runtimeModifiers';
import { inheritedActionCheckDegree, receivedAidBonus, waivesAidFailurePenalty } from '../imports/inheritedCheckEffects';
import { evaluateDegreeOfSuccess } from '../../pf2eRules';
import type { DieRoller } from '../resolution/checks';

// Defensive Reactions
/** Legacy reaction path for windows not yet owned by the transactional driver.
 * This function plans the entire response; the board only presents the result.
 * Retains the existing raw-packet mitigation and Champion choice policy. */
export function planDefensiveReaction(state:readonly Combatant[],pr:PendingReaction,accept:boolean){
 const reactor=state.find(c=>c.id===pr.reactorId),targetId=pr.allyProtectedId??pr.reactorId;
 const attacker=state.find(c=>c.id===pr.triggerActorId);
 let damage=pr.incomingDamage??0,packets=pr.damagePackets??[{amount:damage,type:pr.damageType??'slashing',precision:pr.precisionDamage}];
 let kind:'none'|'magic'|'shield'|'champion'='none',hardness=0,shieldDamage=0,resistance=0,detail='',enfeeble=false;
 let protectedUnit:Combatant|undefined,retaliation:Combatant['weapons'][number]|undefined;
 if(accept&&reactor&&canOfferReaction(reactor)&&!cannotAct(reactor)){
  if(pr.type==='magic_shield_block'&&reactor.reactionAvailable&&hasCondition(reactor,'Magic Shield')){
   kind='magic';hardness=getConditionValue(reactor,'Magic Shield');
   packets=reduceDamagePackets(packets,hardness,!pr.magicalDamage);damage=packets.reduce((n,p)=>n+p.amount,0);
   detail='Hardness '+hardness+'; '+damage+' damage remaining. Cannot cast Shield for 10 minutes.';
  }else if(pr.type==='shield_block'&&reactor.shield&&reactor.shieldHeld!==false&&hasCondition(reactor,'Shield Raised')&&!isShieldBroken(reactor.shield)){
   kind='shield';hardness=reactor.shield.hardness;packets=reduceDamagePackets(packets,hardness,true);
   shieldDamage=packets.filter(p=>physicalDamage(p.type)).reduce((n,p)=>n+p.amount,0);damage=packets.reduce((n,p)=>n+p.amount,0);
   detail=`Hardness ${hardness} absorbed damage (${damage} HP to self & ${shieldDamage} HP to shield).`;
  }else if(pr.type==='champions_reaction'){
   kind='champion';const cause=(reactor.championCause??'justice').toLowerCase();resistance=2+reactor.level;
   protectedUnit=state.find(c=>c.id===targetId)??reactor;
   if(cause.includes('redemption')){
    enfeeble=damage-resistance>0;damage=Math.max(0,damage-resistance);
    detail=enfeeble?`Glimpse of Redemption: ${attacker?.name??'the foe'} presses on — ${protectedUnit.name} resists ${resistance} and the foe is Enfeebled 2 until the end of its turn.`:`Glimpse of Redemption: ${attacker?.name??'the foe'} relents — ${protectedUnit.name} takes no damage.`;
   }else{
    damage=Math.max(0,damage-resistance);
    detail=cause.includes('liberation')?`Liberating Step: ${protectedUnit.name} resists ${resistance} damage and may Step as a free action (or attempt to Escape if grabbed, restrained or immobilized).`:cause.includes('justice')||cause===''?`Retributive Strike: ${protectedUnit.name} resists ${resistance} damage.`:`${reactor.championCause} reaction: ${protectedUnit.name} resists ${resistance} damage. Apply the rest of your cause's reaction by hand.`;
   }
   if((cause.includes('justice')||cause==='')&&attacker&&!attacker.defeated){
    const melee=reactor.weapons.find(w=>!w.isRanged&&weaponReady(reactor,w));
    if(melee&&getPf2eDistanceFt3D(reactor.x,reactor.y,reactor.zFt,attacker.x,attacker.y,attacker.zFt)<=melee.reachFt)retaliation=melee;
   }
  }
 }
 if(kind==='champion')packets=reduceDamagePackets(packets,Math.max(0,(pr.incomingDamage??0)-damage));
 return {reactor,attacker,targetId,damage,packets,kind,hardness,shieldDamage,resistance,detail,enfeeble,protectedUnit,retaliation};
}
export function applyDefensiveReactionPlan(state:Combatant[],plan:ReturnType<typeof planDefensiveReaction>):Combatant[]{
 if(plan.kind==='none'||!plan.reactor)return state;
 return state.map(c=>{
  if(c.id===plan.reactor!.id){
   if(plan.kind==='magic')return {...c,reactionAvailable:false,conditions:addOrUpdateCondition(removeCondition(c.conditions,'Magic Shield'),{name:'Shield Spell Immunity',durationRounds:100})};
   if(plan.kind==='shield'&&c.shield)return {...c,reactionAvailable:false,shield:{...c.shield,currentHp:Math.max(0,c.shield.currentHp-plan.shieldDamage)}};
   return {...c,reactionAvailable:false};
  }
  if(plan.enfeeble&&c.id===plan.attacker?.id)return {...c,conditions:addOrUpdateCondition(c.conditions,{name:'Enfeebled',value:2,durationRounds:1,expiresOnId:c.id,expiresAt:'end'})};
  return c;
 });
}

// Prepared Aid
export function planPreparedAid(state:readonly Combatant[],helped:Combatant,skill:SkillKey|undefined,roll:DieRoller){
 const aider=state.find(c=>c.preparedAidForId===helped.id&&c.id!==helped.id&&c.reactionAvailable&&!cannotAct(c)&&!(c.side==='pc'&&c.reserveAid));
 if(!aider)return;
 const cooperation=[{source:'recipient:cooperation',type:'circumstance' as const,value:receivedAidBonus(helped)}];
 const mod=skill?resolveCombatSkillCheck(aider,skill,cooperation,'aid').total:resolveContextualFeatCheck(aider,'aid','attack',Math.max(0,...aider.weapons.map(w=>w.attackBonus))-statusPenalty(aider,'attack-melee'),cooperation).total;
 const rank=skill?aider.skillRanks?.[skill]??2:aider.attackProfRank??2;
 const nat=roll(20),degree=inheritedActionCheckDegree(aider,'aid',skill??'attack',evaluateDegreeOfSuccess(nat,nat+mod,15)).degree;
 const value=degree==='criticalSuccess'?(rank>=8?4:rank>=6?3:2):degree==='success'?1:degree==='criticalFailure'&&!waivesAidFailurePenalty(aider)?-1:0;
 return {aider,nat,mod,degree,value};
}
export function consumePreparedAid(state:Combatant[],aiderId:string){
 return state.map(c=>c.id===aiderId?{...c,reactionAvailable:false,preparedAidForId:undefined}:c);
}

/** Pick the explicit ally when valid, otherwise use the existing nearest-ally policy. */
export function selectAidRecipient(actor:Combatant,state:readonly Combatant[],selected?:Combatant|null){
 if(selected&&selected.side==='pc'&&selected.id!==actor.id&&!selected.defeated)return selected;
 return state.filter(c=>c.side==='pc'&&c.id!==actor.id&&!c.defeated&&!hasCondition(c,'Dying')).sort((a,b)=>
  getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,a.x,a.y,a.zFt)-getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,b.x,b.y,b.zFt))[0];
}
export function prepareAidFor(state:Combatant[],actorId:string,recipientId:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,preparedAidForId:recipientId}:c);
}
