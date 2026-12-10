import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {BoardClassContext} from './boardClassActions';
import {TAUNT,planGuardianTaunt} from './guardianActions';
import {OVERDRIVE,planOverdrive,overdriveIssue} from './inventorOverdrive';
import {rollDie,degreeLabel} from '../../pf2eRules';
type Ports=Pick<BoardClassContext,'boardStrikeGeometry'|'selectedTarget'|'encounter'|'tileMap'|'lightSources'|'darknessZones'|'storedCombatants'|'setCombatants'|'pushLog'|'round'>;
/** Keep the board adapter separate from class mechanics and the large action dispatcher. */
export function handleAdditionalClassAction(feat:ImportedFeat,activeCombatant:Combatant,{boardStrikeGeometry,selectedTarget,encounter,tileMap,lightSources,darknessZones,storedCombatants,setCombatants,pushLog,round}:Ports):boolean {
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
      const dice:number[]=[];
      const plan=planOverdrive(storedCombatants,activeCombatant.id,turnOwnerId,clock,tileMap,sides=>{const n=rollDie(sides);dice.push(n);return n;});
      if(!plan.ok)return true;
      setCombatants(prev=>{
        let i=0;
        const replay=planOverdrive(prev,activeCombatant.id,turnOwnerId,clock,tileMap,()=>dice[i++]);
        return replay.ok?replay.state:prev;
      });
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Overdrive',detail:degreeLabel(plan.check.degree)+(plan.recharge?'; '+plan.damage+' HP lost; '+plan.recharge+' round cooldown.':'.')});
      return true;
    }
    return false;
}
