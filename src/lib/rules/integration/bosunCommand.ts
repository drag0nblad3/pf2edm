import {withinCreatureReach} from '../combat/gridGeometry';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {meleeReachFt} from '../combat/sizeEffects';
import type {Combatant,CombatEncounterData,GridTile,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {bosunRootId} from './bosunPike';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption,sensoryConsequences} from '../effects/conditionChecks';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {checkCreatureLine,hasOpenAirSoundPath} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {hasCondition} from '../combat/conditionState';
import type {StrikeGeometry} from './atomicStrike';

export const BOSUN_COMMAND='creature:bosun-command';
const source={id:BOSUN_COMMAND,kind:'creature' as const,name:"Bosun's Command"};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const traits=['auditory','concentrate','emotion','linguistic','mental'];
const frequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const description="Published rule (manual unless separately automated): Frequency once per round\nEffect The bosun orders an ally to attack or to get in position. Until the end of the ally's next turn, they gain the bosun's choice of a +2 status bonus to attack rolls or a +10-foot status bonus to their Speeds.\n\n@UUID[Compendium.pf2e.bestiary-effects.Item.Effect: Bosun's Command]";
export type BosunCommandMode='attack'|'speed';
const condition=(mode:BosunCommandMode):ConditionName=>mode==='attack'?'Bosun Command Attack':'Bosun Command Speed';
const validMode=(mode:unknown):mode is BosunCommandMode=>mode==='attack'||mode==='speed';
/** Pinned NPC Core actor language rows, with no invented default for custom
 * or other creatures. Language import for the full catalog remains separate. */
export function reviewedNpcLanguages(parentId?:string):string[]|undefined{
 if(parentId==='pathfinder-npc-core:GPRL88DEmTVn0jkY')return ['common','halfling'];
 return [bosunRootId,'pathfinder-npc-core:FBq4bqtKUBpJUCMU','pathfinder-npc-core:Wv4jaiD6X8negvH2','pathfinder-npc-core:Aktz95gNNzfAiTzk','pathfinder-npc-core:bMKM6SKTBN8M4I8K','pathfinder-npc-core:55Hb1FTqRGtoGuJt','pathfinder-npc-core:liMzj39g48s8ZtIf'].includes(parentId??'')?['common']:undefined;
}
function ownsCommand(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||actor.defeated||root?.parentId!==bosunRootId||root.revision!==revision||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return false;
 return actor.abilities?.filter(a=>a.name==="Bosun's Command"&&a.actions===1&&a.description===description&&a.traits?.length===traits.length&&traits.every(t=>a.traits!.includes(t))).length===1;
}
function eligibleRecipient(actor:Combatant,target:Combatant):boolean{
 if(target.side!==actor.side||actor.id===target.id||target.defeated||target.mergedFamiliar||hasCondition(target,'Unconscious')||hasCondition(target,'Dying'))return false;
 if(!actor.languages?.some(l=>target.languages?.includes(l)))return false;
 if(sensoryConsequences(projectCombatConditions(target),{visionOnlyPrecise:false,incomingTraits:traits}).auditoryImmune||explicitEffectTraitImmunities(target,traits).length)return false;
 if(target.immunities?.some(t=>['emotion','auditory','linguistic'].includes(t.toLowerCase())))return false;
 return true;
}
export function bosunCommandIssue(actor:Combatant,target:Combatant,mode:unknown,clock:AbilityClock,tileMap:Map<string,GridTile>,board:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>):string|undefined{
 if(!ownsCommand(actor)||!validMode(mode))return 'Exact Bosun command source or choice unavailable';
 if(combatActionRestrictions(actor,{id:BOSUN_COMMAND,traits,relatedToFascination:false}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||hasCondition(actor,'Controlled')||hasCondition(actor,'Raging'))return 'Cannot command';
 if(!eligibleRecipient(actor,target))return 'No eligible hearing, language-sharing ally';
 if(!hasOpenAirSoundPath(actor,target,tileMap,board))return 'No open-air sound path';
 return abilityResourceIssue(actor.abilityResources,actor.id,BOSUN_COMMAND,frequency,clock);
}
export function chooseBosunCommand(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>,board:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>){
 if(actor.actionsRemaining<1||!ownsCommand(actor))return;
 const opponents=state.filter(c=>c.side!==actor.side&&!c.defeated);
 for(const target of state.filter(c=>c.side===actor.side&&c.id!==actor.id&&!c.defeated)){
  const inReach=opponents.some(c=>target.weapons.some(w=>!w.isRanged&&withinCreatureReach(target,c,meleeReachFt(target,w))&&!checkCreatureLine(target,c,tileMap).blocked));
  const mode:BosunCommandMode=inReach?'attack':'speed';
  // Redundant grants are legal; only the tactical chooser avoids them.
  if(!hasCondition(target,condition(mode))&&!bosunCommandIssue(actor,target,mode,clock,tileMap,board))return {targetId:target.id,mode};
 }
}
export const bosunCommandDefinition:ActionDefinition={id:BOSUN_COMMAND,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:BOSUN_COMMAND+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:BOSUN_COMMAND+':effect',type:BOSUN_COMMAND,data:{}}]};
export function bosunCommandRequest(id:string,actorId:string,targetId:string,mode:BosunCommandMode):ActionRequest{return {id,actorId,actionId:BOSUN_COMMAND,targetIds:[targetId],choices:{mode}};}
export function createBosunCommandHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:geometry.encounter.id,round:geometry.round};
 const context=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['begin']>[1])=>{
  const c=i.action.context,actor=state.find(a=>a.id===c.actorId),target=state.find(a=>a.id===c.targetIds[0]),mode=c.facts['command.mode'];
  const issue=!actor||!target||geometry.turnOwnerId!==actor.id?'Invalid command actor/target':bosunCommandIssue(actor,target,mode,clock,geometry.tileMap,geometry.encounter);
  return {actor,target,mode,issue};
 };
 return {type:BOSUN_COMMAND,validate(state,i):RuleIssue[]{const {issue}=context(state,i);return issue?[{code:'command-unavailable',ruleId:BOSUN_COMMAND,message:issue,source}]:[];},
  begin(state,i,random){
   const {actor,target,mode,issue}=context(state,i);
   if(issue||!actor||!target||!validMode(mode))throw Error(issue??'Invalid command');
   const changes:StateChange[]=[{id:i.occurrenceId+':use',type:'bosun.command-use',entityId:actor.id,source,data:{encounterId:clock.encounterId,round:clock.round}}];
   const requirement=actionDisruption(projectCombatConditions(actor),{id:BOSUN_COMMAND,traits});
   if(requirement&&!resolveFlatCheck(requirement.dc,dieRollerFromRandom(random)).success)return {status:'disrupted',changes,events:[],trace:[]};
   changes.push({id:i.occurrenceId+':benefit',type:'bosun.command-benefit',entityId:target.id,source,data:{actorId:actor.id,mode}});
   return {status:'continue',changes,events:[],trace:[{phase:'effect',ruleId:BOSUN_COMMAND,outcome:'applied',detail:mode==='attack'?'+2 status to attack rolls':'+10-foot status to Speed',source}]};
  }};
}
export function applyBosunCommandChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type==='bosun.command-use'){
  const actor=state.find(c=>c.id===change.entityId);
  if(!actor||!ownsCommand(actor)||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid command use');
  const resources=spendAbilityResource(actor.abilityResources,actor.id,BOSUN_COMMAND,frequency,{encounterId:d.encounterId,round:d.round});
  return state.map(c=>c.id===actor.id?{...c,abilityResources:resources}:c);
 }
 if(change.type==='bosun.command-benefit'){
  const actor=state.find(c=>c.id===d.actorId),target=state.find(c=>c.id===change.entityId);
  if(!actor||!target||!ownsCommand(actor)||!validMode(d.mode)||!eligibleRecipient(actor,target))throw Error('Invalid command recipient');
  return settleCombatConditionGrants(state,target.id,[{name:condition(d.mode as BosunCommandMode),value:d.mode==='attack'?2:10,durationRounds:1,expiresOnId:target.id,expiresAt:'end',sourceId:actor.id,applicationId:BOSUN_COMMAND}]);
 }
 throw Error('Unknown command change');
}
