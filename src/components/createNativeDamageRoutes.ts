import {routeNativeAuthoredDamageFeat} from '../lib/rules/integration/nativeAuthoredDamageFeat';
import {routeNativeAuthoredDamageItem} from '../lib/rules/integration/nativeAuthoredDamageItem';
import {routeNativeBlast,type BlastActionChoice} from '../lib/rules/integration/nativeElementalBlast';
import type {Combatant} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';
import {SeededRandom} from '../lib/rules/core/transactionSupport';
import {routeNativeBomb,type BombChoice} from '../lib/rules/integration/nativeBomb';
import {routePlayerSaveAbility,type PlayerSaveChoice} from '../lib/rules/integration/playerSaveAbilities';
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
    if(result.status!=='completed'&&result.status!=='disrupted'){setPilotError('Native activity was not committed.');return false;}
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
