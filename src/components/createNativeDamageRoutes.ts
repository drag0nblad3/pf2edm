import {resumeDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {routeForceFling} from '../lib/rules/integration/nativeForceFling';
import {routeThunderousStrike} from '../lib/rules/integration/magusThunderousStrike';
import {attemptedAction,lockBefore} from '../lib/rules/spellcasting/forbiddenThought';
import type {ActionRequest} from '../lib/rules/core/contracts';
import {routeForceFang} from '../lib/rules/integration/magusForceFang';
import type {CastSelection} from '../lib/rules/integration/spellCastResources';
import {routeNativeAuthoredDamageFeat} from '../lib/rules/integration/nativeAuthoredDamageFeat';
import {routeNativeDamageRequest,chooseNativeEnemyActivity} from '../lib/rules/integration/nativeDamageRequest';
import {isNativeDrinkConsumable,routeNativeHealingConsumable} from '../lib/rules/integration/nativeHealingConsumable';
import {routeNativeAuthoredDamageItem} from '../lib/rules/integration/nativeAuthoredDamageItem';
import {routeNativeBlast,type BlastActionChoice} from '../lib/rules/integration/nativeElementalBlast';
import {routeAnimatedTreeStrike,type AnimatedTreeChoice} from '../lib/rules/integration/animatedTreeStrike';
import type {ReactionDecision} from '../lib/rules/core/contracts';
import type {StrikeGeometry} from '../lib/rules/integration/atomicStrike';
import type {Combatant} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';
import {SeededRandom} from '../lib/rules/core/transactionSupport';
import {isCompiledEffectSpellAction,resumeCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';
import {routeNativeSpellgun,spellgunIssue} from '../lib/rules/integration/nativeSpellgun';
import {compiledSpellgun} from '../lib/rules/effects/compiledSpellguns';
import {routeNativeBomb,type BombChoice} from '../lib/rules/integration/nativeBomb';
import {routePlayerSaveAbility,type PlayerSaveChoice} from '../lib/rules/integration/playerSaveAbilities';
import {isAlchemistInfusion} from '../lib/rules/integration/boardConsumableActions';
import {counteractDoseChoices,counteractDoseChoiceLabel} from '../lib/rules/integration/conditionCounteractDose';
import type {EnemyBattleMemory} from '../lib/rules/combat/enemyBattleMemory';
import type {BoardChoice} from './useTacticalBoardPresentationState';
interface Ports {
 /** Commits an ordinary action of the creature whose turn it is. */
 dispatchBoardTransaction?:(request:ActionRequest,geometry:GroundGeometry)=>boolean;
 activeCombatant:Combatant|null|undefined;turnOwner:Combatant|undefined;
 combatantSnapshot:RuleSnapshot<Combatant[]>;boardStrikeGeometry:()=>GroundGeometry;
 blocked:()=>boolean;pilotSequence:{current:number};pilotBusyRef:{current:boolean};pilotOwnerRef:{current:string|undefined};
 setPilotError:(s:string)=>void;setSpellshapeActive:(v:null)=>void;
 setCombatantSnapshot:(fn:(prev:RuleSnapshot<Combatant[]>)=>RuleSnapshot<Combatant[]>)=>void;
 setConsumablesUsedByPc:(fn:(prev:Record<string,string[]>)=>Record<string,string[]>)=>void;
 setBoardChoice?:(choice:BoardChoice)=>void;
 /** What the enemies have seen of the party so far. */
 enemyBattleMemoryRef?:{readonly current:EnemyBattleMemory};
}
export function createNativeDamageRoutes({dispatchBoardTransaction,activeCombatant,turnOwner,combatantSnapshot,boardStrikeGeometry,blocked,pilotSequence,pilotBusyRef,pilotOwnerRef,setPilotError,setSpellshapeActive,setCombatantSnapshot,setConsumablesUsedByPc,setBoardChoice,enemyBattleMemoryRef}:Ports){
  const publishNativeActivity=(result:import('../lib/rules/core/resolverContracts').ExecutionResult<Combatant[]>)=>{
    if(result.status!=='completed'&&result.status!=='disrupted'&&result.status!=='pending'){setPilotError('Native activity was not committed.');return false;}
    pilotBusyRef.current=true;pilotOwnerRef.current=turnOwner?.id;setPilotError('');setSpellshapeActive(null);
    setCombatantSnapshot(prev=>prev.revision===combatantSnapshot.revision?result.snapshot:prev);
    return true;
  };
  const tryNativeBomb=(choice:BombChoice,targetId:string)=>{
    const g=boardStrikeGeometry().strike;
    if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeBomb(combatantSnapshot,'board:bomb:'+(++pilotSequence.current),activeCombatant.id,targetId,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    const result=route.result;
    if(publishNativeActivity(result)&&result.status==='completed'){
      const item=choice.kind!=='quick'?activeCombatant.consumables?.find(i=>i.id===choice.itemId):undefined;
      const pc=activeCombatant.sourceCharacterId;
      if(item&&pc&&!isAlchemistInfusion(item))setConsumablesUsedByPc(prev=>({...prev,[pc]:[...(prev[pc]??[]),item.name]}));
    }
    return true;
  };
  const tryNativeAbility=(choice:PlayerSaveChoice)=>{
    const g=boardStrikeGeometry().strike;
    if(!g||!activeCombatant||blocked())return false;
    const route=routePlayerSaveAbility(combatantSnapshot,'board:ability:'+(++pilotSequence.current),activeCombatant.id,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    publishNativeActivity(route.result);
    return true;
  };
 const tryAnimatedTree=(choice:AnimatedTreeChoice)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeAnimatedTreeStrike(combatantSnapshot,'board:tree:'+(++pilotSequence.current),activeCombatant.id,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported'){setPilotError(route.reason);return false;}
    return publishNativeActivity(route.result);
 };
 const tryNativeForceFling=(request:ActionRequest)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked()||request.actorId!==activeCombatant.id)return false;
    const route=routeForceFling(combatantSnapshot,request,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported'){setPilotError(route.reason);return false;}
    return publishNativeActivity(route.result);
 };
 const tryNativeThunderousStrike=(request:ActionRequest)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked()||request.actorId!==activeCombatant.id)return false;
    const route=routeThunderousStrike(combatantSnapshot,request,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported'){setPilotError(route.reason);return false;}
    return publishNativeActivity(route.result);
 };
 const tryNativeForceFang=(selection:CastSelection,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeForceFang(combatantSnapshot,'board:force-fang:'+(++pilotSequence.current),activeCombatant.id,targetId,selection,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported'){setPilotError(route.reason);return false;}
    return publishNativeActivity(route.result);
 };
 const tryNativeBlast=(choice:BlastActionChoice,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeBlast(combatantSnapshot,'board:blast:'+(++pilotSequence.current),activeCombatant.id,targetId,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    publishNativeActivity(route.result);return true;
 };
 /** Shoot a spellgun; a string says why it cannot be shot. */
 const tryFireSpellgun=(itemId:string,targetId:string|undefined,night?:boolean):string|undefined=>{
    const g=boardStrikeGeometry().strike,item=activeCombatant?.consumables?.find(i=>i.id===itemId);
    if(!g||!activeCombatant||!item||blocked())return 'Finish the current choice first';
    const reason=spellgunIssue(combatantSnapshot.state,activeCombatant.id,targetId,itemId,g);
    if(reason||!targetId)return reason;
    if(compiledSpellgun(item.equipmentSourceId)?.night&&night===undefined&&setBoardChoice){setBoardChoice({title:item.name,text:'Moonlight is stronger at night. Is it night?',options:[{label:'Night'},{label:'Any other time'}],onPick:i=>{const late=tryFireSpellgun(itemId,targetId,i===0);if(late)setPilotError(late);}});return;}
    const route=routeNativeSpellgun(combatantSnapshot,'board:spellgun:'+(++pilotSequence.current),activeCombatant.id,targetId,{itemId,...(night?{night}:{})},g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return route.reason;
    const pc=activeCombatant.sourceCharacterId;
    if(publishNativeActivity(route.result)&&route.result.status==='completed'&&pc)setConsumablesUsedByPc(prev=>({...prev,[pc]:[...(prev[pc]??[]),item.name]}));
    return;
 };
 const tryNativeDamageItem=(itemId:string,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeAuthoredDamageItem(combatantSnapshot,'board:item:'+(++pilotSequence.current),activeCombatant.id,targetId,itemId,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    const result=route.result;
    if(publishNativeActivity(result)&&result.status==='completed'){
      const item=activeCombatant.consumables?.find(i=>i.id===itemId),pc=activeCombatant.sourceCharacterId;
      if(item&&pc&&!isAlchemistInfusion(item))setConsumablesUsedByPc(prev=>({...prev,[pc]:[...(prev[pc]??[]),item.name]}));
    }
    return true;
 };
 const tryNativeHealingItem=(itemId:string,recipientId?:string,mutagenSkill?:string,counteractCondition?:string|null)=>{
    const item=activeCombatant?.consumables?.find(i=>i.id===itemId);
    if(!item||!isNativeDrinkConsumable(item))return false;
    const g=boardStrikeGeometry().strike;
    if(!g||!activeCombatant||blocked())return true;
    // Invigorating Elixir: the imbiber chooses which condition's effect to counteract.
    const recipient=combatantSnapshot.state.find(c=>c.id===(recipientId??activeCombatant.id));
    const choices=counteractCondition===undefined&&recipient&&setBoardChoice?counteractDoseChoices(item,recipient,combatantSnapshot.state,g.nowSeconds):[];
    if(choices.length){setBoardChoice!({title:'Invigorating Elixir',text:'Choose a condition to counteract.',options:[...choices.map(c=>({label:'Counteract '+counteractDoseChoiceLabel(c,combatantSnapshot.state)})),{label:'No counteract'}],onPick:i=>tryNativeHealingItem(itemId,recipientId,mutagenSkill,choices[i]??null)});return true;}
    const route=routeNativeHealingConsumable(combatantSnapshot,'board:healing-item:'+(++pilotSequence.current),activeCombatant.id,itemId,g,new SeededRandom(Math.floor(Math.random()*0x100000000)),undefined,recipientId,mutagenSkill,counteractCondition??undefined)
    if(route.kind==='unsupported'){setPilotError(route.reason);return true;}
    const result=route.result,pc=activeCombatant.sourceCharacterId;
    if(publishNativeActivity(result)&&result.status==='completed'&&pc&&!isAlchemistInfusion(item))
      setConsumablesUsedByPc(prev=>({...prev,[pc]:[...(prev[pc]??[]),item.name]}));
    return true;
 };
 const tryNativeDamageFeat=(featId:string,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeAuthoredDamageFeat(combatantSnapshot,'board:feat-damage:'+(++pilotSequence.current),activeCombatant.id,targetId,featId,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    publishNativeActivity(route.result);return true;
 };
 const tryNativeMonsterAbility=()=>{
    const g=boardStrikeGeometry().strike;
    if(!g||!activeCombatant||activeCombatant.side!=='enemy'||blocked())return false;
    const id='board:monster-ability:'+(pilotSequence.current+1);
    const request=chooseNativeEnemyActivity(combatantSnapshot,activeCombatant.id,id,g,{memory:enemyBattleMemoryRef?.current});
    if(!request)return false;
    // A forbidden thought is surmounted first; the foe's turn then goes on.
    const lock=lockBefore(activeCombatant,attemptedAction(request),g.turnOwnerId,id+':surmount');
    if(lock&&dispatchBoardTransaction)return dispatchBoardTransaction(lock,boardStrikeGeometry());
    ++pilotSequence.current;
    const native=routeNativeDamageRequest(combatantSnapshot,request,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(native?.route.kind!=='native')return false;
    return publishNativeActivity(native.route.result);
 };
 return {tryAnimatedTree,tryFireSpellgun,tryNativeBomb,tryNativeAbility,tryNativeBlast,tryNativeForceFling,tryNativeThunderousStrike,tryNativeForceFang,tryNativeDamageItem,tryNativeHealingItem,tryNativeDamageFeat,tryNativeMonsterAbility};
}

/** Reconstruct only known native binders from the original committed state
 * and request. Pending item expenditure is recorded on completion, not offer. */
export function resumeNativeAttackRoute(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:StrikeGeometry){
 const request=snapshot.pending?.request;if(!request)return;
 const native=routeNativeDamageRequest(snapshot,request,g,new SeededRandom(0),decision);
 if(!native)return;
 const {route,itemId}=native,actorId=request.actorId;
 const actor=snapshot.state.find(a=>a.id===actorId),item=actor?.consumables?.find(i=>i.id===itemId);
 return {route,consumed:route.kind==='native'&&route.result.status==='completed'&&actor?.sourceCharacterId&&item&&!isAlchemistInfusion(item)?{pc:actor.sourceCharacterId,name:item.name}:undefined};
}

/** Board publication uses the same revision lease as ordinary resolver
 * responses. Only the committed item debit affects campaign use tracking. */
export function resumeNativeBoardDamage(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:StrikeGeometry,ports:Pick<Ports,'pilotBusyRef'|'setPilotError'|'setCombatantSnapshot'|'setConsumablesUsedByPc'>){
 try{
  if(snapshot.pending?.request.actionId.startsWith('spell:direct-save:gusting:')){
   const cast=resumeDirectSaveSpell(snapshot,snapshot.pending.request,decision,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
   if(cast.status==='rejected'){ports.setPilotError(cast.issues.map(i=>i.message).join('; '));return true;}
   ports.pilotBusyRef.current=true;ports.setPilotError('');
   ports.setCombatantSnapshot(previous=>previous.revision===snapshot.revision?cast.snapshot:previous);
   return true;
  }
  if(snapshot.pending&&isCompiledEffectSpellAction(snapshot.pending.request.actionId)){
   // Native spell attack Hero Point window on a compiled cast.
   const cast=resumeCompiledEffectSpell(snapshot,decision,snapshot.revision,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
   if(cast.status==='rejected'){ports.setPilotError(cast.issues.map(i=>i.message).join('; '));return true;}
   ports.pilotBusyRef.current=true;ports.setPilotError('');
   ports.setCombatantSnapshot(previous=>previous.revision===snapshot.revision?cast.snapshot:previous);
   return true;
  }
  const native=resumeNativeAttackRoute(snapshot,decision,g);
  if(!native)return false;
  const {route,consumed}=native;
  if(route.kind==='unsupported'){ports.setPilotError(route.reason);return true;}
  const result=route.result;
  if(result.status==='rejected'){ports.setPilotError(result.issues.map(i=>i.message).join('; '));return true;}
  ports.pilotBusyRef.current=true;ports.setPilotError('');
  ports.setCombatantSnapshot(previous=>previous.revision===snapshot.revision?result.snapshot:previous);
  if(consumed)ports.setConsumablesUsedByPc(prev=>({...prev,[consumed.pc]:[...(prev[consumed.pc]??[]),consumed.name]}));
  return true;
 }catch(error){ports.setPilotError(String(error));return true;}
}
