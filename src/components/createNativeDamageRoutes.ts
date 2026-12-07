import {routeNativeAuthoredDamageFeat} from '../lib/rules/integration/nativeAuthoredDamageFeat';
import {resumeDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {routeNativeAuthoredDamageItem,USE_AUTHORED_DAMAGE_ITEM} from '../lib/rules/integration/nativeAuthoredDamageItem';
import {routeNativeBlast,ELEMENTAL_BLAST,type BlastActionChoice} from '../lib/rules/integration/nativeElementalBlast';
import type {ReactionDecision} from '../lib/rules/core/contracts';
import type {StrikeGeometry} from '../lib/rules/integration/atomicStrike';
import type {Combatant} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';
import {SeededRandom} from '../lib/rules/core/transactionSupport';
import {routeNativeBomb,THROW_BOMB,QUICK_BOMBER,type BombChoice} from '../lib/rules/integration/nativeBomb';
import {routePlayerSaveAbility,type PlayerSaveChoice} from '../lib/rules/integration/playerSaveAbilities';
import {DRAGONBLOOD_BREATH_KEY} from '../lib/rules/integration/ancestryAuthority';
import {isAlchemistInfusion} from '../lib/rules/integration/boardConsumableActions';
interface Ports {
 activeCombatant:Combatant|null|undefined;turnOwner:Combatant|undefined;
 combatantSnapshot:RuleSnapshot<Combatant[]>;boardStrikeGeometry:()=>GroundGeometry;
 blocked:()=>boolean;pilotSequence:{current:number};pilotBusyRef:{current:boolean};pilotOwnerRef:{current:string|undefined};
 setPilotError:(s:string)=>void;setSpellshapeActive:(v:null)=>void;
 setCombatantSnapshot:(fn:(prev:RuleSnapshot<Combatant[]>)=>RuleSnapshot<Combatant[]>)=>void;
 setConsumablesUsedByPc:(fn:(prev:Record<string,string[]>)=>Record<string,string[]>)=>void;
}
export function createNativeDamageRoutes({activeCombatant,turnOwner,combatantSnapshot,boardStrikeGeometry,blocked,pilotSequence,pilotBusyRef,pilotOwnerRef,setPilotError,setSpellshapeActive,setCombatantSnapshot,setConsumablesUsedByPc}:Ports){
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
      const item=choice.kind==='held'?activeCombatant.consumables?.find(i=>i.id===choice.itemId):undefined;
      const pc=activeCombatant.sourceCharacterId;
      if(item&&pc&&!isAlchemistInfusion(item))setConsumablesUsedByPc(prev=>({...prev,[pc]:[...(prev[pc]??[]),item.name]}));
    }
    return true;
  };
  const tryNativeAbility=(choice:PlayerSaveChoice)=>{
    const g=boardStrikeGeometry().strike;
    if(!g||!activeCombatant)return false;
    const route=routePlayerSaveAbility(combatantSnapshot,'board:ability:'+(++pilotSequence.current),activeCombatant.id,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    const result=route.result;
    publishNativeActivity(result);
    return true;
  };
 const tryNativeBlast=(choice:BlastActionChoice,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeBlast(combatantSnapshot,'board:blast:'+(++pilotSequence.current),activeCombatant.id,targetId,choice,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    publishNativeActivity(route.result);return true;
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
 const tryNativeDamageFeat=(featId:string,targetId:string)=>{
    const g=boardStrikeGeometry().strike;if(!g||!activeCombatant||blocked())return false;
    const route=routeNativeAuthoredDamageFeat(combatantSnapshot,'board:feat-damage:'+(++pilotSequence.current),activeCombatant.id,targetId,featId,g,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(route.kind==='unsupported')return false;
    publishNativeActivity(route.result);return true;
 };
 return {tryNativeBomb,tryNativeAbility,tryNativeBlast,tryNativeDamageItem,tryNativeDamageFeat};
}

/** Reconstruct only known native binders from the original committed state
 * and request. Pending item expenditure is recorded on completion, not offer. */
export function resumeNativeAttackRoute(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:StrikeGeometry){
 const request=snapshot.pending?.request;if(!request)return;
 const {id,actorId,actionId,targetIds,choices}=request;
 const targetId=targetIds[0],random=new SeededRandom(0);
 let route:ReturnType<typeof routeNativeBomb>,itemId:string|undefined;
 if(actionId===THROW_BOMB||actionId===QUICK_BOMBER){
   const c=choices?.bomb as unknown as BombChoice;
   if(!c||!['held','quick'].includes(c.kind))throw Error('Invalid pending bomb choice');
   if(c.kind==='held')itemId=c.itemId;
   route=routeNativeBomb(snapshot,id,actorId,targetId,c,g,random,decision);
 }else if(actionId===USE_AUTHORED_DAMAGE_ITEM){
   itemId=typeof choices?.itemId==='string'?choices.itemId:undefined;
   if(!itemId)throw Error('Invalid pending damage item');
   route=routeNativeAuthoredDamageItem(snapshot,id,actorId,targetId,itemId,g,random,decision);
 }else if(actionId===ELEMENTAL_BLAST){
   const c=choices?.blast as unknown as BlastActionChoice;
   if(!c)throw Error('Invalid pending blast choice');
   route=routeNativeBlast(snapshot,id,actorId,targetId,c,g,random,decision);
 }else if(actionId===DRAGONBLOOD_BREATH_KEY){
   if(typeof choices?.aimX!=='number'||typeof choices?.aimY!=='number')throw Error('Invalid pending breath aim');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'breath',aim:{x:choices.aimX,y:choices.aimY}},g,random,decision);
 }else if(actionId==='feats:ryBj7phZqASQSEjV'){
   if(choices?.damageMode!=='mental'&&choices?.damageMode!=='bludgeoning')throw Error('Invalid pending Psi Burst mode');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'psi',mode:choices.damageMode,targetId},g,random,decision);
 }else if(actionId.startsWith('spell:direct-save:')){
   route={kind:'native',result:resumeDirectSaveSpell(snapshot,request,decision,g,random)};
 }else return;
 const actor=snapshot.state.find(a=>a.id===actorId),item=actor?.consumables?.find(i=>i.id===itemId);
 return {route,consumed:route.kind==='native'&&route.result.status==='completed'&&actor?.sourceCharacterId&&item&&!isAlchemistInfusion(item)?{pc:actor.sourceCharacterId,name:item.name}:undefined};
}

/** Board publication uses the same revision lease as ordinary resolver
 * responses. Only the committed item debit affects campaign use tracking. */
export function resumeNativeBoardDamage(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:StrikeGeometry,ports:Pick<Ports,'pilotBusyRef'|'setPilotError'|'setCombatantSnapshot'|'setConsumablesUsedByPc'>){
 try{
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
