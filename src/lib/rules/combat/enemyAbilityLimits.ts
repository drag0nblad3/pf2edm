import {charmedBy} from './charmed';
import {isDniMonsterAbility} from '../../monsterSpells';
import type { Combatant, EnemyAbility } from '../../../types/pf2e';
import { abilityResourceIssue, rollAbilityRecharge, spendAbilityResource, type AbilityFrequency } from '../integration/abilityResources';
import type { DieRoller } from '../resolution/checks';
import { creatureDistanceFt } from './gridGeometry';
import { checkCreatureLine, checkLineAndCover, getTargetVisibilityState } from './visibility';
import { hasCondition, unseenStateFor } from './conditionState';
import type { CombatEncounterData, DarknessZone, MapLightSource } from '../../../types/pf2e';
import type { GridTile } from '../../../types/pf2e';

/** Target selection only, never a damage-recipient restriction: an area
 * aimed at an active hostile may still affect unconscious creatures and allies. */
/** `enemy` leaves out whoever charmed it. */
export function ordinaryEnemyHostileTarget(target:Combatant,enemy?:Combatant):boolean{
 return !charmedBy(enemy,target.id)&&(target.side==='pc'||target.side==='ally')&&!target.mergedFamiliar&&!target.defeated&&target.currentHp>0&&!hasCondition(target,'Dying')&&!hasCondition(target,'Unconscious');
}
const targetPolicy: AbilityFrequency = { kind: 'scope', scope: 'encounter', limit: 1 };
const targetRoundPolicy: AbilityFrequency = { kind: 'scope', scope: 'round', limit: 1 };
export const authoredEnemyAbilityResourceKey=(ab:EnemyAbility,index:number)=>JSON.stringify(['authored-enemy',index,ab.name]);
function policies(ab: EnemyAbility, index: number, targetId?: string): {key:string;policy:AbilityFrequency}[] {
  const key=authoredEnemyAbilityResourceKey(ab,index);
  const result: {key:string;policy:AbilityFrequency}[]=[];
  if(ab.frequency && ab.frequency!=='unlimited') result.push({key,policy:ab.frequency});
  if(ab.oncePerTargetPerEncounter && targetId) result.push({key:JSON.stringify([key,targetId]),policy:targetPolicy});
  if(ab.oncePerTargetPerRound && targetId) result.push({key:JSON.stringify([key,targetId,'round']),policy:targetRoundPolicy});
  return result;
}
export function enemyAbilityIssue(actor:Combatant,ab:EnemyAbility,index:number,encounterId:string,round:number,targetId?:string):string|undefined {
  if(isDniMonsterAbility(actor.monsterSaveRoot?.parentId??actor.recallCreatureId,ab))return 'DNI: excluded from gameplay';
  if((ab.oncePerTargetPerEncounter||ab.oncePerTargetPerRound)&&!targetId)return 'Target required';
  // Current board gives each enemy one turn per round. Recharge is ready at the start of the due round.
  const clock={encounterId,round,actorTurnIndex:round};
  for(const {key,policy} of policies(ab,index,targetId)){
    const issue=abilityResourceIssue(actor.abilityResources,actor.id,key,policy,clock);
    if(issue)return issue;
  }
}
export function spendEnemyAbility(actor:Combatant,ab:EnemyAbility,index:number,encounterId:string,round:number,targetId:string|undefined,roll:DieRoller):Combatant {
  const issue=enemyAbilityIssue(actor,ab,index,encounterId,round,targetId);
  if(issue)throw Error(issue);
  let state=actor.abilityResources;
  const clock={encounterId,round,actorTurnIndex:round};
  for(const {key,policy} of policies(ab,index,targetId))
    state=spendAbilityResource(state,actor.id,key,policy,clock,rollAbilityRecharge(policy,roll));
  return state===actor.abilityResources?actor:{...actor,abilityResources:state};
}
/** Missing HP threshold is tactical, not recipient legality. */
export function enemyHealingRecipient(actor:Combatant,ab:EnemyAbility,c:Combatant,tiles:Map<string,GridTile>):boolean{
  const trait=ab.healingTarget?ab.healingTarget.trait:'construct';
  return c.id!==actor.id&&c.side===actor.side&&!c.defeated&&c.currentHp>0
    &&(!trait||!!c.traits?.some(t=>t.toLowerCase()===trait.toLowerCase()))
    &&creatureDistanceFt(actor,c)<=(ab.rangeFt??30)&&!checkCreatureLine(actor,c,tiles).blocked;
}
export function enemyMendingTargets(actor:Combatant,ab:EnemyAbility,combatants:Combatant[],tiles:Map<string,GridTile>):Combatant[]{
  return combatants.filter(c=>enemyHealingRecipient(actor,ab,c,tiles)&&c.maxHp-c.currentHp>=15)
    .sort((a,b)=>(b.maxHp-b.currentHp)-(a.maxHp-a.currentHp));
}

/** Same policy as the native monster-save candidate: don't aim an area
 * (a burst on the target, an emanation on the caster) where it catches an ally. */
/** Hitting allies is allowed but discouraged: only when at least two foes
 * are caught and they outnumber the caught allies two to one. */
export function areaAllyRiskAcceptable(foes:number,allies:number):boolean{
  return allies===0||foes>=2&&foes>=2*allies;
}
export function areaCatchesAlly(enemy:Combatant,ab:EnemyAbility,target:Combatant,all:readonly Combatant[]):boolean{
  return areaCount(enemy,ab,target,all,true)>0;
}
/** Whether an area aimed at target is worth using, given who it catches. */
export function areaAimAcceptable(enemy:Combatant,ab:EnemyAbility,target:Combatant,all:readonly Combatant[]):boolean{
  return areaAllyRiskAcceptable(areaCount(enemy,ab,target,all,false),areaCount(enemy,ab,target,all,true));
}
function areaCount(enemy:Combatant,ab:EnemyAbility,target:Combatant,all:readonly Combatant[],allies:boolean):number{
  // Footprint-aware, like the area plan: an emanation spreads from the
  // caster's whole space, a burst from the aimed square.
  const center=ab.areaShape==='emanation'?enemy:{x:target.x,y:target.y,zFt:target.zFt};
  return all.filter(c=>c.id!==enemy.id&&(c.side===enemy.side)===allies&&!c.defeated&&c.currentHp>0&&
    creatureDistanceFt(center,c)<=(ab.areaRadiusFt??0)).length;
}

/** Nearest legal debuff recipient: in range and line, not already affected,
 * and observed (direct targeting of a hidden or undetected foe is not offered). */
export function debuffTarget(enemy:Combatant,ab:EnemyAbility,i:number,sorted:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,round:number,light:MapLightSource[],dark:DarknessZone[]):Combatant|undefined{
  return sorted.find(pc=>creatureDistanceFt(enemy,pc)<=(ab.rangeFt??30)&&(!ab.conditionApplied&&!!ab.saveOutcomes||!hasCondition(pc,ab.conditionApplied?.name??'Frightened'))&&
    !checkLineAndCover(enemy.x,enemy.y,pc.x,pc.y,tileMap).blocked&&getTargetVisibilityState(enemy,pc,encounter,tileMap,light,dark).state!=='hidden'&&
    unseenStateFor(pc,enemy)!=='undetected'&&!enemyAbilityIssue(enemy,ab,i,encounter.id,round,pc.id));
}
