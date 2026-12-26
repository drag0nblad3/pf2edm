import {markLanding} from '../lib/rules/integration/conditionResponses';
import type {Combatant,DegreeOfSuccess} from '../types/pf2e';
import {classFeatPunishingShoveDamage} from '../lib/rules/combat/classFeatPassives';
import {settleRadialForcedMovement} from '../lib/rules/combat/legacyBoardMovement';
import {enteredHazardTiles,tileHazardProfile} from '../lib/rules/integration/movementEntryConsequences';
import {ancestryFallingDamage} from '../lib/ancestryHeritageRules';
import {resolveRolledEffectSave} from '../lib/rules/combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../lib/rules/resolution/damage';
import {rollDie,rollFormula} from '../lib/pf2eRules';
import type {DieRoller} from '../lib/rules/resolution/checks';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

type ShovePorts=Pick<TacticalBoardViewContext,'combatants'|'encounter'|'tileMap'|'encounterLevel'|'boardStrikeGeometry'|'setAdjNote'|'setShowAdjudicate'|'triggerUnitSlide'|'setCombatants'|'applyDamageToCombatant'>;

/** The Athletics check has already been paid and resolved by the action owner.
 * Displacement does not spend target actions or provoke movement reactions.
 * Until general forced damage continuations are available, stop at the first
 * ground consequence, rather than moving beyond it before resolving damage. */
export function executeBoardShove(ports:ShovePorts,activeCombatant:Combatant,target:Combatant,deg:DegreeOfSuccess,total:number,natural:number,roll:DieRoller=rollDie){
 const {combatants,encounter,tileMap,encounterLevel,boardStrikeGeometry,setAdjNote,setShowAdjudicate,triggerUnitSlide,setCombatants,applyDamageToCombatant}=ports;
 const displacement={direction:'away' as const,feet:deg==='criticalSuccess'?10:5};
 const hazardsDisabled=boardStrikeGeometry().movementConsequences?.hazardsDisabled===true;
 const options={stopAtGroundConsequence:true,hazardsDisabled,forceCheck:{total,natural}};
 const preview=settleRadialForcedMovement(combatants,activeCombatant.id,target.id,displacement,encounter,tileMap,options);
 const dest=preview.state.find(c=>c.id===target.id);
 const before=preview.path&&preview.path.length>1?preview.path[preview.path.length-2]:target;
 const entries=preview.status==='moved'&&dest&&!hazardsDisabled?enteredHazardTiles(target,before,dest,tileMap).map(({tile})=>({tile,profile:tileHazardProfile(tile,encounterLevel)})):[];
 const unsupported=entries.some(e=>!e.profile);
 let extraNote='',appliedLabel:string|undefined;
 if(unsupported){
   extraNote=' GM adjudication: unsupported authored tile hazard profile.';
   setAdjNote('Shove: unsupported authored tile hazard profile');setShowAdjudicate(true);
 }else if(preview.status==='manual'){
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
     if(!amount)setCombatants(prev=>markLanding(prev,target.id,dropFt));
     if(amount>0){applyDamageToCombatant(target.id,amount,'bludgeoning',false,'Shove Fall',{falling:true});extraNote+=' Dropped '+dropFt+' ft ('+amount+' raw falling damage).';}
   }
   for(const {tile,profile} of entries){
     const {dc,saveType,damageType,formula}=profile!;
     const save=resolveRolledEffectSave(dest,saveType,roll(20),dc,tile.hazardKind==='trap'?['trap']:[],[],undefined,{damaging:true});
     const amount=scaleDamage(Math.max(0,rollFormula(formula,roll).total),basicSaveMultiplier(save.degree,dest,saveType));
     if(amount>0){applyDamageToCombatant(target.id,amount,damageType,save.degree==='criticalFailure',tile.label??'Hazard');extraNote+=' Triggered '+(tile.label??'Hazard')+' ('+amount+' dmg)!';}
   }
 }else extraNote=' Blocked from moving further back.';
 // This is a successful-check rider, even if a wall prevents displacement.
 const rider=classFeatPunishingShoveDamage(activeCombatant,deg);
 if(rider){applyDamageToCombatant(target.id,rider,'bludgeoning',false,'Punishing Shove',{attackerId:activeCombatant.id});extraNote+=' Punishing Shove: '+rider+' raw bludgeoning damage.';}
 return {extraNote,appliedLabel};
}
