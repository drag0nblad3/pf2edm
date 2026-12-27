import {PINCER_ATTACK,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from './commanderTacticIds';
export {PINCER_ATTACK,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from './commanderTacticIds';
import {COMMANDERS_COMPANION_SOURCE,ownsCommandersCompanion} from '../../pf2eCompanions';
import {expandedCommanderTacticGranted} from '../../commanderTactics';
import type {Combatant,CharacterSheet} from '../../../types/pf2e';
import {classLevelFeatureRequirements,characterSourceRevision} from '../../characterSourceFacts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {isValidScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

type TacticOwner=Pick<Combatant,'className'|'level'|'feats'>;
function hasTacticGrant(a:TacticOwner,id:string,cost:number){
 if(a.className!=='Commander'||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 if(expandedCommanderTacticGranted({source:'builder',className:'Commander',level:a.level,feats:a.feats??[]},id,cost))return true;
 return [1,7].some(level=>{
  if(a.level<level)return false;
  const edge=classLevelFeatureRequirements('Commander',level)?.find(g=>g.sourceId===(level===1?'class-features:2IysodKQuf62jmd7':'class-features:ZvsiPWL9mVZk5Tz1'));
  if(!edge)return false;
  const key='class-edge:'+edge.classId+':'+edge.edge;
  const owns=(instance:string,document:string|undefined,actions:number|'passive')=>a.feats?.filter(f=>f.id===instance&&f.publishedFeatSourceId===document&&f.level===level&&f.actions===actions&&f.category==='Feature'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===document&&f.sourceLink.revision===characterSourceRevision)).length===1;
  return owns(key,edge.sourceId,'passive')&&owns(key+':grant:'+id,id,cost);
 });
}
export function ownsCommanderTacticGrant(a:Combatant,id:string,cost:number){return a.side==='pc'&&!a.masterCombatantId&&hasTacticGrant(a,id,cost);}
export function isCommanderCompanion(owner:Combatant,recipient:Combatant):boolean{
 return owner.side==='pc'&&!owner.masterCombatantId&&recipient.side==='pc'&&recipient.companionKind==='animal_companion'&&!recipient.purchasedMount&&!recipient.isSummoned&&recipient.masterCombatantId===owner.id&&recipient.companionGrantSourceId===COMMANDERS_COMPANION_SOURCE&&ownsCommandersCompanion(owner.className,owner.level,owner.feats??[]);
}
export function isCommanderSquadmate(owner:Combatant,recipient:Combatant):boolean{
 return recipient.side==='pc'&&(isCommanderCompanion(owner,recipient)||!recipient.masterCombatantId&&(recipient.id===owner.id||!!recipient.sourceCharacterId&&!!owner.daily?.commanderSquadmateIds?.includes(recipient.sourceCharacterId)));
}
export function commanderCompanionReactionKey(recipient:Combatant){return COMMANDERS_COMPANION_SOURCE+':reaction:'+recipient.id;}
export function commanderCompanionReactionReady(owner:Combatant,recipient:Combatant,turnOwnerId:string|undefined){
 return turnOwnerId===owner.id&&isCommanderCompanion(owner,recipient)&&!!recipient.commandedThisTurn&&!!owner.turnSourceUses?.includes(commanderCompanionReactionKey(recipient));
}
export function pincerAuthority(pc:CharacterSheet){return pc.source==='builder'&&hasTacticGrant(pc,PINCER_ATTACK,1)?[...(pc.daily?.commanderSquadmateIds??[])].sort():undefined;}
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
  isCommanderSquadmate(a,attacker)&&
  a.sourceScopedEffects?.some(e=>isValidScopedEffect(e)&&e.ownerId===a.id&&e.sourceId===PINCER_ATTACK&&e.targetId===target.id&&e.option===attacker.id&&e.duration.kind==='turns'&&e.duration.actorId===a.id&&e.duration.boundary==='start'&&e.duration.remaining===1));
}

export function pincerCheckpointIssue(state:readonly Combatant[],owner:Combatant,trusted?:readonly string[],requireTrusted=false):string|undefined{
 const marks=(owner.sourceScopedEffects??[]).filter(e=>e.sourceId===PINCER_ATTACK);
 if(!marks.length)return;
 if(!ownsCommanderTacticGrant(owner,PINCER_ATTACK,1)||requireTrusted&&!trusted)return 'Unowned Pincer Attack effect';
 for(const e of marks){
  const foe=state.find(a=>a.id===e.targetId),recipient=state.find(a=>a.id===e.option);
  if(!isValidScopedEffect(e)||e.ownerId!==owner.id||!foe||foe.side!=='enemy'||!recipient||!isCommanderSquadmate(owner,recipient)||
     e.duration.kind!=='turns'||e.duration.actorId!==owner.id||e.duration.boundary!=='start'||e.duration.remaining!==1||
     recipient.id!==owner.id&&!isCommanderCompanion(owner,recipient)&&requireTrusted&&(!recipient.sourceCharacterId||!trusted?.includes(recipient.sourceCharacterId)))return 'Invalid Pincer Attack target, beneficiary or duration';
 }
}

export const trainingTactic=(id:string)=>id===NAVAL_TRAINING||id===MOUNTAINEERING_TRAINING;
export const trainingTacticName=(id:string)=>id===NAVAL_TRAINING?'Naval Training':'Mountaineering Training';
function validTrainingMark(actor:Combatant,e:NonNullable<Combatant['sourceScopedEffects']>[number]){
 return actor.side==='pc'&&trainingTactic(e.sourceId)&&isValidScopedEffect(e)&&e.ownerId===actor.id&&e.targetId===actor.id&&e.duration.kind==='turns'&&e.duration.actorId===e.option&&e.duration.boundary==='end'&&[1,2].includes(e.duration.remaining);
}
/** Speed grants are recipient-owned; the duration counts the actual
 * commander's turn boundaries. They replace neither intrinsic speed nor
 * greater acquired alternatives. */
export function commanderTrainingSpeed(actor:Combatant,id:string):number|undefined{
 return actor.sourceScopedEffects?.some(e=>e.sourceId===id&&validTrainingMark(actor,e))?20:undefined;
}
export function settleCommanderTraining(state:readonly Combatant[],commanderId:string,id:string,recipients:readonly string[]){
 const commander=state.find(a=>a.id===commanderId);
 if(!commander||!trainingTactic(id)||!ownsCommanderTacticGrant(commander,id,1)||!commander.daily?.preparedTactics?.includes(trainingTacticName(id)))throw Error('Unowned training tactic');
 return state.map(a=>recipients.includes(a.id)?{...a,sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,sourceId:id,targetId:a.id,option:commanderId},{kind:'turns',actorId:commanderId,boundary:'end',remaining:2})}:a);
}
export function commanderTrainingCheckpointIssue(state:readonly Combatant[],actor:Combatant):string|undefined{
 for(const e of actor.sourceScopedEffects??[]){
  if(!trainingTactic(e.sourceId))continue;
  const owner=state.find(c=>c.id===e.option);
  if(!validTrainingMark(actor,e)||!owner||!ownsCommanderTacticGrant(owner,e.sourceId,1)||!owner.daily?.preparedTactics?.includes(trainingTacticName(e.sourceId))||!isCommanderSquadmate(owner,actor))return 'Invalid Commander training speed grant';
 }
}

/** Prepared tactic specials apply independently of signaling, banner state,
 * temporary movement grants, or remaining actions. Only exact acquired
 * tactic grants and current preparation can authorize the alternative. */
export const SHADOWS_IN_MOONLIGHT='actions:EZcykqDJzQyZmJ7E';
const preparedLoreRules:Readonly<Record<string,{id:string;name:string}>>={
 climb:{id:MOUNTAINEERING_TRAINING,name:'Mountaineering Training'},
 swim:{id:NAVAL_TRAINING,name:'Naval Training'},
 hide:{id:SHADOWS_IN_MOONLIGHT,name:'Shadows in the Moonlight'},
 sneak:{id:SHADOWS_IN_MOONLIGHT,name:'Shadows in the Moonlight'},
};
export function preparedCommanderLoreSource(owner:TacticOwner&Partial<Pick<Combatant,'daily'>>,action:string):string|undefined{
 const rule=preparedLoreRules[action];
 if(rule&&hasTacticGrant(owner,rule.id,1)&&owner.daily?.preparedTactics?.includes(rule.name))return rule.id;
}
