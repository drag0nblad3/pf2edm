import {publishedManeuverWeapon} from './publishedManeuverSources';
import {publishedSenseSource,ownedSenseSource,impreciseRange} from './publishedSenseSource';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {strikeFollowupEffect,pronePolicy} from './strikeFollowupDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {meleeReachFt} from '../combat/sizeEffects';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity} from './creatureImmunity';
import {hasActionGrant} from '../imports/actionGrants';
import {canOfferReaction} from '../../playerRules';

export const wolfRootId='pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL';
export const guardDogRootId='pathfinder-monster-core:KHTYbQgR5hnFZdGL';
export const direWolfRootId='pathfinder-monster-core:AFWmiIBJ7ypgydQD';
export const giantRatRootId='pathfinder-monster-core:iIJPJcDT8wlJ8z5M';
export const giantMorayRootId='pathfinder-monster-core:WamGnH8v0QHz8NFr';
/** A published structured imprecise sense is independently acquired. */
export const isReviewedScentRoot=(id:string)=>impreciseRange(publishedSenseSource(id),'scent')!==undefined;
export const DIRE_WOLF_JAWS_ID='16mvgME2H3Zp8aMW';
export const isPackAnimalRoot=(id:string)=>id===wolfRootId||id===guardDogRootId||id===direWolfRootId;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
function owned(actor:Combatant,parentId:string){
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===parentId&&root.revision===revision&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
/** Source-bound ordinary scent, not an animal-name or root allowlist. */
export function publishedScentRange(actor:Combatant):number|undefined{return impreciseRange(ownedSenseSource(actor),'scent');}
export function hasReviewedPackScent(actor:Combatant):boolean{return publishedScentRange(actor)!==undefined;}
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
 return publishedManeuverWeapon(actor,w,'knockdown')||reviewedDireWolfJaws(actor,w)||owned(actor,wolfRootId)&&actor.abilities?.filter(a=>a.name==='Knockdown'&&a.actions===1&&a.description===prefix+'[Reference: Knockdown]'&&a.traits?.length===0).length===1&&
 actor.weapons.filter(v=>v.id==='NX0owCPUZbsVJ4az').length===1&&w.id==='NX0owCPUZbsVJ4az'&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===6&&w.traits.length===1&&w.traits[0]==='unarmed'&&w.attackEffects?.length===1&&w.attackEffects[0]==='knockdown';
}
export const WOLF_KNOCKDOWN='creature:wolf-knockdown';
const source={id:WOLF_KNOCKDOWN,kind:'creature' as const,name:'Knockdown'};
export const wolfKnockdownDefinition:ActionDefinition={id:WOLF_KNOCKDOWN,source,automation:'automated',traits:{action:[]},costs:[{id:WOLF_KNOCKDOWN+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[strikeFollowupEffect(WOLF_KNOCKDOWN+':effect',pronePolicy)]};
export function wolfKnockdownRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:WOLF_KNOCKDOWN,targetIds:[targetId]};}
export function wolfKnockdownIssue(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId);
 if(!a||!t||!w||!reviewedWolfJaws(a,w)||a.lastStrikeHit?.targetId!==t.id||g.turnOwnerId!==a.id||t.side==='enemy'||t.defeated||t.currentHp<=0||hasCondition(t,'Prone'))return 'Requires an exact reviewed preceding successful Knockdown Strike';
 if(cannotAct(a)||combatActionRestrictions(a,{id:'trip',traits:['attack']}).length||!Number.isFinite(a.skills.athletics)||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Creature cannot attempt Knockdown';
 // Knockdown uses Trip, including its maximum target-size restriction.
 if(creatureSizeRank(t.size)>creatureSizeRank(a.size)+1||a.zFt!==t.zFt||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return 'Unsupported Knockdown geometry or linked HP';
 if(!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked||explicitConditionImmunity(t,{name:'Prone'}))return 'Target cannot be tripped';
 if(canOfferReaction(t)&&(hasActionGrant(t,'reaction:shield-block')||hasCondition(t,'Magic Shield'))||state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return 'Knockdown damage reaction window not migrated';
}
