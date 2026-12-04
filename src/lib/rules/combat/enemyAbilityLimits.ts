import type { Combatant, EnemyAbility } from '../../../types/pf2e';
import { abilityResourceIssue, rollAbilityRecharge, spendAbilityResource, type AbilityFrequency } from '../integration/abilityResources';
import type { DieRoller } from '../resolution/checks';
import { getPf2eDistanceFt3D } from './gridGeometry';
import { checkLineAndCover } from './visibility';
import type { GridTile } from '../../../types/pf2e';

const targetPolicy: AbilityFrequency = { kind: 'scope', scope: 'encounter', limit: 1 };
function policies(ab: EnemyAbility, index: number, targetId?: string): {key:string;policy:AbilityFrequency}[] {
  const key=JSON.stringify(['authored-enemy',index,ab.name]);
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
export function enemyMendingTargets(actor:Combatant,ab:EnemyAbility,combatants:Combatant[],tiles:Map<string,GridTile>):Combatant[]{
  return combatants.filter(c=>c.id!==actor.id&&c.side===actor.side&&!c.defeated&&c.currentHp>0&&c.maxHp-c.currentHp>=15
    &&c.traits?.some(t=>t.toLowerCase()==='construct')
    &&getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,c.x,c.y,c.zFt)<=(ab.rangeFt??30)
    &&!checkLineAndCover(actor.x,actor.y,c.x,c.y,tiles).blocked)
    .sort((a,b)=>(b.maxHp-b.currentHp)-(a.maxHp-a.currentHp));
}
