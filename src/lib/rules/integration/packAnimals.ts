import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {getEffectiveSkill,getEffectiveSave} from '../combat/statistics';
import {addOrUpdateCondition,cannotAct,hasCondition} from '../combat/conditionState';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {meleeReachFt} from '../combat/sizeEffects';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity} from './creatureImmunity';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {hasActionGrant} from '../imports/actionGrants';
import {canOfferReaction} from '../../playerRules';

export const wolfRootId='pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL';
export const guardDogRootId='pathfinder-monster-core:KHTYbQgR5hnFZdGL';
export const direWolfRootId='pathfinder-monster-core:AFWmiIBJ7ypgydQD';
export const giantRatRootId='pathfinder-monster-core:iIJPJcDT8wlJ8z5M';
export const giantMorayRootId='pathfinder-monster-core:WamGnH8v0QHz8NFr';
export const isReviewedScentRoot=(id:string)=>isPackAnimalRoot(id)||id===giantRatRootId||id===giantMorayRootId;
export const DIRE_WOLF_JAWS_ID='16mvgME2H3Zp8aMW';
export const isPackAnimalRoot=(id:string)=>id===wolfRootId||id===guardDogRootId||id===direWolfRootId;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
function owned(actor:Combatant,parentId:string){
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===parentId&&root.revision===revision&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
/** Exact pinned records explicitly carry imprecise scent 30 ft. */
export function hasReviewedPackScent(actor:Combatant):boolean{return owned(actor,wolfRootId)||owned(actor,guardDogRootId)||owned(actor,direWolfRootId)||owned(actor,giantRatRootId)||owned(actor,giantMorayRootId);}
export function reviewedPackAttack(actor:Combatant):boolean{
 const dog=owned(actor,guardDogRootId),wolf=owned(actor,wolfRootId),dire=owned(actor,direWolfRootId);
 if(!dog&&!wolf&&!dire)return false;
 const description=prefix+(dire?"The dire wolf's Strikes deal 1d6 extra damage to creatures within reach of at least two of the wolf's allies.":dog?"The dog's Strikes deal 1d4 extra damage to creatures within the reach of at least two of the dog's allies.":"The wolf's Strikes deal 1d4 extra damage to creatures within reach of at least two of the wolf's allies.");
 return actor.abilities?.filter(a=>a.name==='Pack Attack'&&a.type==='passive'&&a.actions==='free'&&a.description===description&&a.traits?.length===0).length===1;
}
/** Monster Core Dire Wolf: exact Jaws and both published follow-up records. */
export function reviewedDireWolfJaws(actor:Combatant,w:WeaponAttack):boolean{
 return owned(actor,direWolfRootId)&&actor.abilities?.filter(a=>a.name==='Grab'&&a.actions===1&&a.description===prefix+'[Reference: Grab]'&&a.traits?.length===0).length===1&&
 actor.abilities?.filter(a=>a.name==='Knockdown'&&a.actions===1&&a.description===prefix+'[Reference: Knockdown]'&&a.traits?.length===0).length===1&&
 actor.weapons.filter(v=>v.id===DIRE_WOLF_JAWS_ID).length===1&&w.id===DIRE_WOLF_JAWS_ID&&!w.isRanged&&w.reachFt===10&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===10&&w.traits.length===2&&w.traits.includes('reach-10')&&w.traits.includes('unarmed')&&w.attackEffects?.length===2&&w.attackEffects.includes('grab')&&w.attackEffects.includes('knockdown');
}
export function reviewedWolfJaws(actor:Combatant,w:WeaponAttack):boolean{
 return reviewedDireWolfJaws(actor,w)||owned(actor,wolfRootId)&&actor.abilities?.filter(a=>a.name==='Knockdown'&&a.actions===1&&a.description===prefix+'[Reference: Knockdown]'&&a.traits?.length===0).length===1&&
 actor.weapons.filter(v=>v.id==='NX0owCPUZbsVJ4az').length===1&&w.id==='NX0owCPUZbsVJ4az'&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===6&&w.traits.length===1&&w.traits[0]==='unarmed'&&w.attackEffects?.length===1&&w.attackEffects[0]==='knockdown';
}
export const WOLF_KNOCKDOWN='creature:wolf-knockdown';
const source={id:WOLF_KNOCKDOWN,kind:'creature' as const,name:'Knockdown'};
export const wolfKnockdownDefinition:ActionDefinition={id:WOLF_KNOCKDOWN,source,automation:'automated',traits:{action:[]},costs:[{id:WOLF_KNOCKDOWN+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:WOLF_KNOCKDOWN+':effect',type:WOLF_KNOCKDOWN,data:{}}]};
export function wolfKnockdownRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:WOLF_KNOCKDOWN,targetIds:[targetId]};}
export function wolfKnockdownIssue(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId);
 if(!a||!t||!w||!reviewedWolfJaws(a,w)||a.lastStrikeHit?.targetId!==t.id||g.turnOwnerId!==a.id||t.side==='enemy'||t.defeated||t.currentHp<=0||hasCondition(t,'Prone'))return 'Requires the exact preceding successful Wolf Jaws Strike';
 if(cannotAct(a)||combatActionRestrictions(a,{id:'trip',traits:['attack']}).length||!Number.isFinite(a.skills.athletics)||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Wolf cannot attempt Knockdown';
 // Knockdown uses Trip, including its maximum target-size restriction.
 if(creatureSizeRank(t.size)>creatureSizeRank(a.size)+1||a.zFt!==t.zFt||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return 'Unsupported Knockdown geometry or linked HP';
 if(!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked||explicitConditionImmunity(t,{name:'Prone'}))return 'Target cannot be tripped';
 if(canOfferReaction(t)&&(hasActionGrant(t,'reaction:shield-block')||hasCondition(t,'Magic Shield'))||state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return 'Knockdown damage reaction window not migrated';
}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,roll:DieRoller){
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:'bludgeoning',isCrit:false,extra:{attackerId:actorId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},actorId,roll);
}
export function applyWolfKnockdownChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.source.id!==WOLF_KNOCKDOWN||change.type!=='wolf.knockdown'||typeof d.targetId!=='string'||!['criticalSuccess','success','failure','criticalFailure','flatFailure'].includes(String(d.degree))||typeof d.amount!=='number'||!Number.isInteger(d.amount)||d.amount<0||d.amount>6||!Array.isArray(d.recoveryDice))throw Error('Invalid Knockdown delta');
 const a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId),w=a?.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId);
 if(!a||!t||!w||!reviewedWolfJaws(a,w)||a.lastStrikeHit?.targetId!==t.id||((d.degree==='criticalSuccess')!==(d.amount>0)))throw Error('Invalid Knockdown source or result');
 const success=d.degree==='success'||d.degree==='criticalSuccess';
 const next=state.map(c=>c.id===a.id?{...c,lastStrikeHit:undefined,conditions:d.degree==='criticalFailure'&&!explicitConditionImmunity(c,{name:'Prone'})?addOrUpdateCondition(c.conditions,{name:'Prone'}):c.conditions}:c.id===t.id&&success?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c);
 const tape=[...d.recoveryDice];
 if(!d.amount){if(tape.length)throw Error('Unexpected Knockdown dice');return next;}
 const result=damage(next,a.id,t.id,d.amount,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Knockdown recovery die');return n;});
 if(tape.length)throw Error('Unused Knockdown dice');
 return result.state;
}
export function createWolfKnockdownHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>wolfKnockdownIssue(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 return {type:WOLF_KNOCKDOWN,validate(state,i){const message=read(state,i);return message?[{code:'knockdown-unavailable',ruleId:WOLF_KNOCKDOWN,message,source}]:[];},
 begin(state,i,random){
  const issue=read(state,i);if(issue)throw Error(issue);
  const a=state.find(c=>c.id===i.action.context.actorId)!,t=state.find(c=>c.id===i.action.context.targetIds[0])!,roll=dieRollerFromRandom(random);
  const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
  const flat=visibility.flatCheckDC?resolveFlatCheck(visibility.flatCheckDC,roll):undefined;
  const dc=10+getEffectiveSave(t,'reflex'),natural=flat&&!flat.success?0:roll(20),total=natural+getEffectiveSkill(a,'athletics');
  const degree=natural?evaluateCheckDegree(natural,total,dc):'flatFailure';
  const amount=degree==='criticalSuccess'?roll(6):0,recoveryDice:number[]=[];
  const preview=amount?damage(state,a.id,t.id,amount,sides=>{const n=roll(sides);recoveryDice.push(n);return n;}):undefined;
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:WOLF_KNOCKDOWN,targetIds:[t.id],data});
  const events:RuleEvent[]=natural?[event('check','check.degree',{degree,natural,total,dc})]:[event('flat','check.after',{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false})];
  if(preview)events.push(event('damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage}));
  return {status:'continue',changes:[{id:i.occurrenceId+':result',type:'wolf.knockdown',entityId:a.id,source,data:{targetId:t.id,degree,amount,recoveryDice}}],events,trace:[{phase:'effect',ruleId:WOLF_KNOCKDOWN,outcome:'applied',detail:'Knockdown '+degree+'; no MAP applied or increased',source}]};
 }};
}
