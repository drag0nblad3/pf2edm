import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {BoardClassContext} from './boardClassActions';
import {TAUNT,planGuardianTaunt} from './guardianActions';
import {OVERDRIVE,overdriveIssue} from './inventorOverdrive';
import {overdriveRequest} from './inventorOverdriveAction';
type Ports=Pick<BoardClassContext,'boardStrikeGeometry'|'selectedTarget'|'encounter'|'tileMap'|'lightSources'|'darknessZones'|'storedCombatants'|'setCombatants'|'pushLog'|'round'|'dispatchBoardTransaction'|'pilotSequence'>;
/** Keep the board adapter separate from class mechanics and the large action dispatcher. */
export function handleAdditionalClassAction(feat:ImportedFeat,activeCombatant:Combatant,{boardStrikeGeometry,selectedTarget,encounter,tileMap,lightSources,darknessZones,storedCombatants,setCombatants,pushLog,round,dispatchBoardTransaction,pilotSequence}:Ports):boolean {
    if(feat.publishedFeatSourceId===TAUNT){
      const owner=boardStrikeGeometry().strike?.turnOwnerId;
      const target=selectedTarget;
      if(!owner||!target||boardStrikeGeometry().strike?.regeneration?.grants.length)return true;
      const geometry={encounter,tileMap,lightSources,darknessZones};
      const plan=planGuardianTaunt(storedCombatants,activeCombatant.id,target.id,owner,geometry,'both');
      if(!plan){pushLog({actorName:activeCombatant.name,side:'pc',action:'Taunt',detail:'Choose an enemy within 30 feet who can see or hear the Guardian.'});return true;}
      setCombatants(prev=>planGuardianTaunt(prev,activeCombatant.id,target.id,owner,geometry,'both')??prev);
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Taunt',detail:target.name+' is taunted until your next turn.'});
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
