import type {Combatant} from '../../../types/pf2e';
import {classLevelFeatureRequirements,characterSourceRevision} from '../../characterSourceFacts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {isValidScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

export const PINCER_ATTACK='actions:zLFfwNmmPTND6OMO';
export function ownsCommanderTacticGrant(a:Combatant,id:string,cost:number){
 if(a.side!=='pc'||a.className!=='Commander'||a.masterCombatantId||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 return [1,7].some(level=>{
  if(a.level<level)return false;
  const edge=classLevelFeatureRequirements('Commander',level)?.find(g=>g.sourceId===(level===1?'class-features:2IysodKQuf62jmd7':'class-features:ZvsiPWL9mVZk5Tz1'));
  if(!edge)return false;
  const key='class-edge:'+edge.classId+':'+edge.edge;
  return a.feats?.some(f=>f.id===key&&f.publishedFeatSourceId===edge.sourceId)&&a.feats.some(f=>f.id===key+':grant:'+id&&f.publishedFeatSourceId===id&&f.actions===cost);
 });
}
/** Adjacent allies establish individual target/attacker pairs. The triggering
 * ally doesn't grant themselves the benefit; a second adjacent ally can.
 * The Commander always benefits. Neither range nor current adjacency is a
 * continuing requirement after settlement. */
export function settlePincerAttack(state:readonly Combatant[],commanderId:string,responders:readonly string[]):Combatant[]{
 const owner=state.find(a=>a.id===commanderId);
 if(!owner||!ownsCommanderTacticGrant(owner,PINCER_ATTACK,1))throw Error('Unowned Pincer Attack');
 const allies=state.filter(a=>a.id!==owner.id&&responders.includes(a.id)&&a.side==='pc'&&!a.defeated);
 let effects=owner.sourceScopedEffects??[];
 for(const ally of allies)for(const foe of state.filter(a=>a.side==='enemy'&&!a.defeated&&creatureDistanceFt(ally,a)<=5)){
  for(const id of new Set([owner.id,...responders.filter(id=>id!==ally.id)])){
   effects=refreshScopedEffect(effects,{ownerId:owner.id,sourceId:PINCER_ATTACK,targetId:foe.id,option:id},{kind:'turns',actorId:owner.id,boundary:'start',remaining:1});
  }
 }
 return state.map(a=>a.id===owner.id?{...a,sourceScopedEffects:effects}:a);
}
export function pincerAttackOffGuard(target:Combatant,attacker:Combatant,state:readonly Combatant[]){
 if(target.side!=='enemy'||attacker.side!=='pc')return false;
 return state.some(a=>ownsCommanderTacticGrant(a,PINCER_ATTACK,1)&&
  (a.id===attacker.id||!!attacker.sourceCharacterId&&a.daily?.commanderSquadmateIds?.includes(attacker.sourceCharacterId))&&
  a.sourceScopedEffects?.some(e=>isValidScopedEffect(e)&&e.ownerId===a.id&&e.sourceId===PINCER_ATTACK&&e.targetId===target.id&&e.option===attacker.id&&e.duration.kind==='turns'&&e.duration.actorId===a.id&&e.duration.boundary==='start'&&e.duration.remaining===1));
}
