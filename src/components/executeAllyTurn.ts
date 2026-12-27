import {SeededRandom} from '../lib/rules/core/transactionSupport';
import {isEncounterGuest} from '../lib/campaigns/encounterGuests';
import {ENEMY_PACE_SCALE,isEnemyPace,readMapPreference} from '../lib/battleMapPreferences';
import {autonomousRequest} from '../lib/rules/integration/autonomousTurn';
import {beginOffensiveSpell,chooseOffensiveSpell} from '../lib/rules/integration/autonomousSpells';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

type Ports=Pick<TacticalBoardViewContext,'encounter'|'combatantSnapshot'|'setCombatantSnapshot'|'pilotSequence'|'pilotBusyRef'|'pilotOwnerRef'|'resolverPending'|'pendingReaction'|'pendingHeroReroll'|'battleOutcome'|'checkpointBlocked'|'activeCombatant'|'enemyStepDelayRef'|'boardStrikeGeometry'|'dispatchBoardTransaction'|'handleEndTurn'>;

/** One paced step of a turn the game runs for a friend of the party: heal the
 * badly hurt, cast, Strike, or close in. Heroes' own reactions still ask. */
export function executeAllyTurn(ports:Ports):void|(()=>void){
 const {encounter,combatantSnapshot:snapshot,setCombatantSnapshot,pilotSequence,pilotBusyRef,pilotOwnerRef,resolverPending,pendingReaction,pendingHeroReroll,battleOutcome,checkpointBlocked,activeCombatant:actor,enemyStepDelayRef,boardStrikeGeometry,dispatchBoardTransaction,handleEndTurn}=ports;
 if(checkpointBlocked||battleOutcome!=='active'||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current)return;
 if(!actor||actor.defeated||!isEncounterGuest(encounter,actor))return;
 const delay=enemyStepDelayRef.current*ENEMY_PACE_SCALE[readMapPreference('enemyPace','normal',isEnemyPace)];
 enemyStepDelayRef.current=620;
 const timer=setTimeout(()=>{
  const geometry=boardStrikeGeometry(),id='board:ally:'+(++pilotSequence.current);
  const cast=geometry.strike&&chooseOffensiveSpell(snapshot,actor,geometry.strike,id);
  if(cast){
   const result=beginOffensiveSpell(snapshot,cast,geometry.strike!,new SeededRandom(Math.floor(Math.random()*0x100000000)));
   if(['completed','disrupted','pending'].includes(result.status)){
    pilotBusyRef.current=true;pilotOwnerRef.current=actor.id;
    setCombatantSnapshot(previous=>previous.revision===snapshot.revision?result.snapshot:previous);
    return;
   }
  }
  const request=autonomousRequest(snapshot,actor,geometry,id);
  if(!request||!dispatchBoardTransaction(request,geometry))handleEndTurn();
 },delay);
 return ()=>clearTimeout(timer);
}
