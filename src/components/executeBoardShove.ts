import type {Combatant,DegreeOfSuccess} from '../types/pf2e';
import {classFeatPunishingShoveDamage} from '../lib/rules/combat/classFeatPassives';
import {settleRadialForcedMovement} from '../lib/rules/combat/legacyBoardMovement';
import {enteredHazardTiles} from '../lib/rules/integration/movementEntryConsequences';
import {ancestryFallingDamage} from '../lib/ancestryHeritageRules';
import {resolveRolledEffectSave} from '../lib/rules/combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../lib/rules/resolution/damage';
import {getLevelDC,rollD20,rollFormula} from '../lib/pf2eRules';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

type ShovePorts=Pick<TacticalBoardViewContext,'combatants'|'encounter'|'tileMap'|'encounterLevel'|'boardStrikeGeometry'|'setAdjNote'|'setShowAdjudicate'|'triggerUnitSlide'|'setCombatants'|'applyDamageToCombatant'>;

/** The Athletics check has already been paid and resolved by the action owner.
 * Displacement does not spend target actions or provoke movement reactions.
 * Until general forced damage continuations are available, stop at the first
 * ground consequence, rather than moving beyond it before resolving damage. */
export function executeBoardShove(ports:ShovePorts,activeCombatant:Combatant,target:Combatant,deg:DegreeOfSuccess,total:number,natural:number){
 const {combatants,encounter,tileMap,encounterLevel,boardStrikeGeometry,setAdjNote,setShowAdjudicate,triggerUnitSlide,setCombatants,applyDamageToCombatant}=ports;
 const displacement={direction:'away' as const,feet:deg==='criticalSuccess'?10:5};
 const options={stopAtGroundConsequence:true,forceCheck:{total,natural}};
 const preview=settleRadialForcedMovement(combatants,activeCombatant.id,target.id,displacement,encounter,tileMap,options);
 const dest=preview.state.find(c=>c.id===target.id);
 let extraNote='',appliedLabel:string|undefined;
 if(preview.status==='manual'){
   extraNote=' GM adjudication: '+preview.reason;
   setAdjNote('Shove: '+preview.reason);setShowAdjudicate(true);
 }else if(preview.status==='moved'&&dest){
   triggerUnitSlide([target.id],target.x,target.y,dest.x,dest.y,target.side);
   setCombatants(prev=>settleRadialForcedMovement(prev,activeCombatant.id,target.id,displacement,encounter,tileMap,options).state);
   appliedLabel='SHOVED '+preview.distanceFt+'FT';
   extraNote=' Pushed back to ('+dest.x+', '+dest.y+')!';
   const dropFt=target.zFt-dest.zFt;
   if(dropFt>=5){
     const amount=ancestryFallingDamage(target,dropFt);
     if(amount>0){applyDamageToCombatant(target.id,amount,'bludgeoning',false,'Shove Fall',{falling:true});extraNote+=' Dropped '+dropFt+' ft ('+amount+' raw falling damage).';}
   }
   const before=preview.path&&preview.path.length>1?preview.path[preview.path.length-2]:target;
   if(!boardStrikeGeometry().movementConsequences?.hazardsDisabled){
     for(const {tile} of enteredHazardTiles(target,before,dest,tileMap)){
       const dc=tile.hazardDC??getLevelDC(encounterLevel);
       const save=resolveRolledEffectSave(dest,'reflex',rollD20(),dc,tile.hazardKind==='trap'?['trap']:[]);
       const amount=scaleDamage(Math.max(0,rollFormula(tile.hazardDamage??'1d8').total),basicSaveMultiplier(save.degree));
       if(amount>0){applyDamageToCombatant(target.id,amount,'force',save.degree==='criticalFailure',tile.label??'Hazard');extraNote+=' Triggered '+(tile.label??'Hazard')+' ('+amount+' dmg)!';}
     }
   }
 }else extraNote=' Blocked from moving further back.';
 // This is a successful-check rider, even if a wall prevents displacement.
 const rider=classFeatPunishingShoveDamage(activeCombatant,deg);
 if(rider){applyDamageToCombatant(target.id,rider,'bludgeoning',false,'Punishing Shove',{attackerId:activeCombatant.id});extraNote+=' Punishing Shove: '+rider+' raw bludgeoning damage.';}
 return {extraNote,appliedLabel};
}
