import {GORILLA_POUND,WOLF_DRAG,TIGER_SLASH,ONE_INCH_PUNCH,ONE_INCH_PUNCH_THREE,monkStrikeIds,monkStrikeRequest,monkStrikeAvailable} from './monkStrikeActions';
import {weaponReady} from '../../playerEquipmentRules';
import {MOUNTAIN_STRONGHOLD} from '../combat/monkFeatRules';
import {TRIBUTARY_CIRCULATION,TRIBUTARY_RECOVERY,monkDefenseRequest,tributaryRecoveryAvailable} from './monkDefenseActions';
import {EXPLODE} from './inventorInnovation';
import {explodeRequest,explodeIssue} from './inventorExplode';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {BoardClassContext} from './boardClassActions';
import {TAUNT,tauntIssue} from './guardianActions';
import {tauntRequest} from './guardianTauntAction';
import {OVERDRIVE,overdriveIssue} from './inventorOverdrive';
import {overdriveRequest} from './inventorOverdriveAction';
type Ports=Pick<BoardClassContext,'boardStrikeGeometry'|'selectedTarget'|'encounter'|'tileMap'|'lightSources'|'darknessZones'|'storedCombatants'|'setCombatants'|'pushLog'|'round'|'dispatchBoardTransaction'|'pilotSequence'>;
/** Keep the board adapter separate from class mechanics and the large action dispatcher. */
export function handleAdditionalClassAction(feat:ImportedFeat,activeCombatant:Combatant,{boardStrikeGeometry,selectedTarget,encounter,tileMap,storedCombatants,pushLog,round,dispatchBoardTransaction,pilotSequence}:Ports):boolean {
    if(feat.combatActionKey==='monk_strike'||monkStrikeIds.includes(feat.publishedFeatSourceId??'')){
      if(!selectedTarget)return true;
      const name=feat.name.trim().toLowerCase();
      let id=name==='gorilla pound'?GORILLA_POUND:name==='wolf drag'?WOLF_DRAG:name==='tiger slash'?TIGER_SLASH:ONE_INCH_PUNCH;
      if(id===ONE_INCH_PUNCH&&activeCombatant.actionsRemaining>=3&&window.confirm('Use three actions for twice the extra damage dice? Cancel to use two.'))id=ONE_INCH_PUNCH_THREE;
      const eligible=activeCombatant.weapons.filter(w=>weaponReady(activeCombatant,w)&&monkStrikeAvailable(activeCombatant,w,id));
      if(!eligible.length)return true;
      let weapon=eligible[0];
      if(eligible.length>1){
        const choice=window.prompt('Choose attack: '+eligible.map((w,i)=>(i+1)+'. '+w.name).join(', '),'1');
        const index=Number(choice)-1;if(choice===null||!Number.isInteger(index)||!eligible[index])return true;
        weapon=eligible[index];
      }
      if(id===TIGER_SLASH)pushLog({actorName:activeCombatant.name,side:'pc',action:'Tiger Slash',detail:'Optional 5-ft Shove on hit requires manual adjudication.'});
      dispatchBoardTransaction(monkStrikeRequest('board:monk-strike:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,weapon.id,id),boardStrikeGeometry());
      return true;
    }
    if(feat.combatActionKey==='monk_defense'||feat.publishedFeatSourceId===MOUNTAIN_STRONGHOLD||feat.publishedFeatSourceId===TRIBUTARY_CIRCULATION){
      const geometry=boardStrikeGeometry(),mountain=feat.publishedFeatSourceId===MOUNTAIN_STRONGHOLD||feat.name.trim().toLowerCase()==='mountain stronghold';
      const recovery=!mountain&&activeCombatant.actionsRemaining>=2&&tributaryRecoveryAvailable(activeCombatant,geometry.strike)&&window.confirm('Spend two actions to also attempt DC 10 persistent poison recovery? Cancel to use one action.');
      dispatchBoardTransaction(monkDefenseRequest('board:monk-defense:'+(++pilotSequence.current),activeCombatant.id,mountain?MOUNTAIN_STRONGHOLD:recovery?TRIBUTARY_RECOVERY:TRIBUTARY_CIRCULATION),geometry);
      return true;
    }
    if(feat.publishedFeatSourceId===TAUNT){
      const geometry=boardStrikeGeometry(),g=geometry.strike,target=selectedTarget;
      if(!g||!target)return true;
      const issue=tauntIssue(storedCombatants,activeCombatant.id,target.id,g.turnOwnerId,g,'both');
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Taunt',detail:issue});return true;}
      dispatchBoardTransaction(tauntRequest('board:taunt:'+(++pilotSequence.current),activeCombatant.id,target.id,'both'),geometry);
      return true;
    }
    if(feat.publishedFeatSourceId===EXPLODE){
      const geometry=boardStrikeGeometry(),g=geometry.strike;if(!g)return true;
      const request=explodeRequest('board:explode:'+(++pilotSequence.current),storedCombatants,activeCombatant,g);
      const issue=explodeIssue(storedCombatants,activeCombatant.id,request.targetIds,g);
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Explode',detail:issue});return true;}
      if(window.confirm('Explode: all '+request.targetIds.length+' nearby creatures (including allies) attempt basic Reflex saves. Continue?'))dispatchBoardTransaction(request,geometry);
      return true;
    }
    if(feat.publishedFeatSourceId===OVERDRIVE){
      const turnOwnerId=boardStrikeGeometry().strike?.turnOwnerId;
      const clock={encounterId:encounter.id,round};
      const issue=overdriveIssue(storedCombatants,activeCombatant.id,turnOwnerId,clock,tileMap);
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Overdrive',detail:issue});return true;}
      dispatchBoardTransaction(overdriveRequest('board:overdrive:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return true;
    }
    return false;
}
