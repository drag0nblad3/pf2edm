import type {Combatant,GridTile} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {resolveCombatSkillCheck,getEffectiveSave} from '../combat/statistics';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveCheck,checkedDie,type DieRoller} from '../resolution/checks';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {canDemoralizeWhileRaging,demoralizeHasIntimidatingGlare} from '../../playerRules';
import {findPreparedAider} from './preparedAid';

export const RACONTEUR_DEMORALIZE='actions:RADNqsvAt4gP9FOX';
const source={id:RACONTEUR_DEMORALIZE,kind:'feat',name:"Raconteur's Reload (Demoralize)"} as const;
export function hasRaconteurReload(actor:Combatant){
 const req=classLevelFeatureRequirements('Gunslinger',1)?.find(r=>r.sourceId==='class-features:LDqVxLKrwEqSegiu');
 if(!req||actor.side!=='pc'||actor.className!=='Gunslinger'||actor.level<1||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 const prefix='class-edge:'+req.classId+':'+req.edge+':grant:';
 return !!actor.feats?.some(f=>f.id===prefix+RACONTEUR_DEMORALIZE&&f.publishedFeatSourceId===RACONTEUR_DEMORALIZE&&f.level===1&&f.actions===1)&&
  !!actor.feats?.some(f=>f.id===prefix+'class-features:qRLRrHf0kzaJ7xt0'&&f.publishedFeatSourceId==='class-features:qRLRrHf0kzaJ7xt0');
}
const traits=(actor:Combatant)=>['concentrate','emotion','fear','mental',demoralizeHasIntimidatingGlare(actor)?'visual':'auditory'];
function canDemoralize(state:readonly Combatant[],actor:Combatant,target:Combatant){
 return hasRaconteurReload(actor)&&actor.id!==target.id&&target.side==='enemy'&&!actor.defeated&&!target.defeated&&
  Number.isFinite(actor.skills.intimidation)&&Number.isFinite(target.saves.will)&&
  !actor.demoralizedTargetIds?.includes(target.id)&&canDemoralizeWhileRaging(actor)&&
  !combatActionRestrictions(actor,{id:'demoralize',traits:traits(actor)}).length&&
  !actionDisruption(projectCombatConditions(actor),{id:'demoralize',traits:traits(actor)})&&
  !findPreparedAider(state,actor,'intimidation')&&!hasCondition(actor,'Aided')&&!hasCondition(actor,'Guidance')&&
  !explicitEffectTraitImmunities(target,traits(actor)).length&&
  !target.immunities?.some(i=>['emotion',demoralizeHasIntimidatingGlare(actor)?'visual':'auditory'].includes(i.toLowerCase()))&&
  !hasCondition(target,demoralizeHasIntimidatingGlare(actor)?'Blinded':'Deafened');
}
export function raconteurTargetEligible(state:readonly Combatant[],actor:Combatant,target:Combatant|undefined,tiles:Map<string,GridTile>){
 return !!target&&canDemoralize(state,actor,target)&&creatureDistanceFt(actor,target)<=30&&!checkCreatureLine(actor,target,tiles,30).blocked;
}
function checkFor(actor:Combatant,target:Combatant,roll:DieRoller){
 const shared=!!actor.languages?.some(l=>target.languages?.some(t=>t.toLowerCase()===l.toLowerCase()));
 const languagePenalty=demoralizeHasIntimidatingGlare(actor)||shared?0:-4;
 return resolveCheck({baseModifier:resolveCombatSkillCheck(actor,'intimidation',[{source:'No shared language',type:'circumstance',value:languagePenalty}],'rolled-skill').total,dc:10+getEffectiveSave(target,'will')},roll);
}
/** Post-reload subordinate check. Payment and reaction disruption belong to
 * the native equipment owner. Record the natural die, not a mutable total. */
export function raconteurDemoralizeChange(state:readonly Combatant[],actorId:string,targetId:string,tiles:Map<string,GridTile>,id:string,roll:DieRoller){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||!raconteurTargetEligible(state,actor,target,tiles))return;
 const natural=checkedDie(roll,20),check=checkFor(actor,target,()=>natural);
 const change:StateChange={id,type:'equipment.raconteur-demoralize',entityId:actorId,source,data:{targetId,natural}};
 return {change,check};
}
export function applyRaconteurDemoralizeChange(state:readonly Combatant[],change:StateChange){
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const natural=change.data.natural;
 if(change.source.id!==source.id||!actor||!target||typeof natural!=='number'||!canDemoralize(state,actor,target))throw Error('Invalid Raconteur Demoralize receipt');
 const check=checkFor(actor,target,()=>natural);
 const value=check.degree==='criticalSuccess'?2:check.degree==='success'?1:0;
 const next=state.map(c=>c.id===actor.id?{...c,demoralizedTargetIds:[...new Set([...(c.demoralizedTargetIds??[]),target.id])]}:c);
 const condition={name:'Frightened' as const,value};
 return value&&!explicitConditionImmunity(target,condition)?settleCombatConditionGrants(next,target.id,[condition],{sourceId:actor.id,applicationId:change.id}):next;
}
