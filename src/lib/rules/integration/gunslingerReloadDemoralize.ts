import {rollSkillDie} from '../combat/attackMisfortune';
import type {Combatant,GridTile} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {hasCondition} from '../combat/conditionState';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {findPreparedAider} from './preparedAid';
import {ordinaryDemoralizeEligible,ordinaryDemoralizeTarget,resolveDemoralizeCheck,settleDemoralize} from './combatDemoralize';

export const RACONTEUR_DEMORALIZE='actions:RADNqsvAt4gP9FOX';
const source={id:RACONTEUR_DEMORALIZE,kind:'feat',name:"Raconteur's Reload (Demoralize)"} as const;
export function hasRaconteurReload(actor:Combatant){
 return actor.side==='pc'&&actor.className==='Gunslinger'&&!actor.masterCombatantId&&ownsClassChoice(actor,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:qRLRrHf0kzaJ7xt0',action:{id:RACONTEUR_DEMORALIZE,cost:1}});
}
function canDemoralize(state:readonly Combatant[],actor:Combatant,target:Combatant){
 return hasRaconteurReload(actor)&&target.side==='enemy'&&ordinaryDemoralizeEligible(actor,target)&&
  !findPreparedAider(state,actor,'intimidation')&&!hasCondition(actor,'Aided')&&!hasCondition(actor,'Guidance');
}
export function raconteurTargetEligible(state:readonly Combatant[],actor:Combatant,target:Combatant|undefined,tiles:Map<string,GridTile>){
 return !!target&&canDemoralize(state,actor,target)&&ordinaryDemoralizeTarget(actor,target,tiles);
}
/** Post-reload subordinate check. The equipment owner still supplies the
 * action cost, acquisition and trigger. The shared Demoralize owner settles it. */
export function raconteurDemoralizeChange(state:readonly Combatant[],actorId:string,targetId:string,tiles:Map<string,GridTile>,id:string,roll:DieRoller){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||!raconteurTargetEligible(state,actor,target,tiles))return;
 const natural=rollSkillDie(actor,sides=>checkedDie(roll,sides)),check=resolveDemoralizeCheck(state,actor,target,()=>natural);
 const change:StateChange={id,type:'equipment.raconteur-demoralize',entityId:actorId,source,data:{targetId,natural}};
 return {change,check};
}
export function applyRaconteurDemoralizeChange(state:readonly Combatant[],change:StateChange){
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const natural=change.data.natural;
 if(change.source.id!==source.id||!actor||!target||typeof natural!=='number'||!canDemoralize(state,actor,target))throw Error('Invalid Raconteur Demoralize receipt');
 return settleDemoralize(state,actor.id,target.id,natural,change.id).state;
}
