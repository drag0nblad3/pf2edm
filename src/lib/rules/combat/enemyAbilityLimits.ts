import type { Combatant, EnemyAbility } from '../../../types/pf2e';
import { abilityResourceIssue, rollAbilityRecharge, spendAbilityResource, type AbilityFrequency } from '../integration/abilityResources';
import type { DieRoller } from '../resolution/checks';
import { creatureDistanceFt, getPf2eDistanceFt3D } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import type { GridTile } from '../../../types/pf2e';

const targetPolicy: AbilityFrequency = { kind: 'scope', scope: 'encounter', limit: 1 };
export const authoredEnemyAbilityResourceKey=(ab:EnemyAbility,index:number)=>JSON.stringify(['authored-enemy',index,ab.name]);
function policies(ab: EnemyAbility, index: number, targetId?: string): {key:string;policy:AbilityFrequency}[] {
  const key=authoredEnemyAbilityResourceKey(ab,index);
  const result: {key:string;policy:AbilityFrequency}[]=[];
  if(ab.frequency && ab.frequency!=='unlimited') result.push({key,policy:ab.frequency});
  if(ab.oncePerTargetPerEncounter && targetId) result.push({key:JSON.stringify([key,targetId]),policy:targetPolicy});
  return result;
}
export function enemyAbilityIssue(actor:Combatant,ab:EnemyAbility,index:number,encounterId:string,round:number,targetId?:string):string|undefined {
  if(ab.oncePerTargetPerEncounter&&!targetId)return 'Target required';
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
export function areaCatchesAlly(enemy:Combatant,ab:EnemyAbility,target:Combatant,all:readonly Combatant[]):boolean{
  const center=ab.areaShape==='emanation'?enemy:target;
  return all.some(c=>c.id!==enemy.id&&c.side===enemy.side&&!c.defeated&&c.currentHp>0&&
    getPf2eDistanceFt3D(center.x,center.y,center.zFt,c.x,c.y,c.zFt)<=(ab.areaRadiusFt??0));
}
