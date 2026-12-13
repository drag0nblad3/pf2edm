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
