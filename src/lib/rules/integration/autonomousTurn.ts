import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {canStandInFootprint,getPf2eDistanceFt} from '../combat/gridGeometry';
import {computeReachableCells} from '../combat/reachability';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {moveRequest,strikeRequest,standRequest,type CombatantSnapshot} from './basicCombatActions';
import {planGroundMovement,type GroundGeometry} from './groundMovement';
import {strikePilotIssues} from './atomicStrike';

/** Something that can still hurt the party, unlike a bare object. */
export const threatens=(t:Combatant)=>t.side==='enemy'&&!t.defeated&&t.currentHp>0&&(t.weapons.length>0||!!t.abilities?.length);
const live=(a:Combatant)=>!a.defeated&&a.currentHp>0;
const distance=(a:Pick<Combatant,'x'|'y'>,b:Pick<Combatant,'x'|'y'>)=>getPf2eDistanceFt(a.x,a.y,b.x,b.y);
/** What someone nobody is steering does next besides casting: a deliberately
 * modest policy for simulated heroes and for allies the game runs.
 * No tactical reaction acceptance, equipment swapping or
 * resource replenishment is invented. Unsupported requests stop the run. */
export function autonomousRequest(s:CombatantSnapshot,a:Combatant,g:GroundGeometry,id:string):ActionRequest|undefined{
 if(!g.strike||cannotAct(a)||a.actionsRemaining<=0)return;
 // Whoever is held or stuck cannot stand, and fights on from the ground.
 if(hasCondition(a,'Prone')&&!(['Grabbed','Restrained','Immobilized'] as const).some(c=>hasCondition(a,c))){
  // Like enemyAI: Stand needs an unshared space, otherwise Crawl out first.
  if(canStandInFootprint(a,s.state))return standRequest(id,a.id);
  const dest=[...computeReachableCells(a,g.encounter,g.tileMap,s.state,'crawl').keys()].map(k=>k.split(',').map(Number)).find(([x,y])=>canStandInFootprint({...a,x,y},s.state));
  return dest&&planGroundMovement(s.state,a.id,'crawl',dest[0],dest[1],g).route==='resolver'?moveRequest(id,a.id,'crawl',dest[0],dest[1]):undefined;
 }
 const enemies=s.state.filter(threatens).sort((x,y)=>distance(a,x)-distance(a,y));
 for(const target of enemies){
  const weapons=[...a.weapons].sort((x,y)=>y.attackBonus-x.attackBonus);
  const weapon=weapons.find(w=>strikePilotIssues(s.state,a.id,target.id,w.id,g.strike!,'ordinary',1).length===0);
  if(weapon)return strikeRequest(id,a.id,target.id,weapon.id);
 }
 const target=enemies[0];if(!target)return;
 const cells=[...computeReachableCells(a,g.encounter,g.tileMap,s.state,'stride')].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  return cell.cost>0&&distance({x,y},target)<distance(a,target)?[{x,y,cell}]:[];
 }).sort((x,y)=>distance(x,target)-distance(y,target)||x.cell.cost-y.cell.cost);
 for(const {x,y,cell} of cells){
  if(planGroundMovement(s.state,a.id,'stride',x,y,g,cell.path).route==='resolver')return moveRequest(id,a.id,'stride',x,y,cell.path);
 }
 return;
}
