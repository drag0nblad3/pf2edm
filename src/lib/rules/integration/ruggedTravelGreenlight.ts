import {ignoresMonsterTerrain} from './monsterTerrain';
import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import {hasReviewedRuggedTravel} from './ruggedTravel';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from './basicCombatActions';
import {planGroundMovement,type GroundGeometry} from './groundMovement';
import type {CombatantSnapshot} from './basicCombatState';

const noDice={next:()=>{throw Error('Ordinary terrain movement rolled dice');}};
/** Run the same exact-path planner and transaction as the live board.
 * The allowance belongs to a single movement action, not to the turn. */
export function ruggedTravelGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(!hasReviewedRuggedTravel(actor)||ability.type!=='passive'||ability.actions!=='free'||
    !actor.abilities?.some(a=>a.name===ability.name&&a.description===ability.description))return ['Exact Rugged Travel source unavailable'];
 const a={...actor,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[],diagonalStepsThisTurn:0} as Combatant;
 const arena={...encounter,gridWidth:8,gridHeight:5,ambientLight:'bright',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map<string,GridTile>();
 for(const x of [2,3,4])tileMap.set(x+',1',{x,y:1,terrain:'difficult',elevationFt:0} as GridTile);
 const geometry:GroundGeometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const issues:string[]=[];
 const move=(snap:CombatantSnapshot,mode:'stride'|'step',x:number,path:string[],cost:number,id:string)=>{
  const before=snap.state.find(c=>c.id===a.id)!;
  const plan=planGroundMovement(snap.state,a.id,mode,x,1,geometry,path);
  if(plan.route!=='resolver'||plan.cost!==cost){issues.push(id+': expected native path cost '+cost+', got '+(plan.route==='resolver'?plan.cost:plan.route));return;}
  const result=dispatchCombatAction(snap,moveRequest(id,a.id,mode,x,1,path),snap.revision,geometry,noDice);
  if(result.route.route!=='resolver'||result.route.result.status!=='completed'){issues.push(id+': native movement did not complete');return;}
  const after=result.snapshot.state.find(c=>c.id===a.id);
  if(!after||after.x!==x||after.y!==1||after.zFt!==0||after.actionsRemaining!==before.actionsRemaining-1||after.currentHp!==before.currentHp){issues.push(id+': incorrect movement settlement');return;}
  return result.snapshot;
 };
 try{
  const start=initialCombatantSnapshot([a]);
  const stride=move(start,'stride',3,['1,1','2,1','3,1'],15,'rugged-stride');
  if(stride)move(stride,'step',4,['3,1','4,1'],5,'rugged-next-action');
  move(start,'step',2,['1,1','2,1'],5,'rugged-step');
  // Negative control: remove only the source ability, not base speed or size.
  const unowned={...a,abilities:a.abilities?.filter(v=>v.name!=='Rugged Travel')};
  const control=planGroundMovement([unowned],a.id,'step',2,1,geometry,['1,1','2,1']);
  if(control.route!=='rejected')issues.push('Unowned Step into difficult terrain was allowed');
  const ordinary=planGroundMovement([unowned],a.id,'stride',3,1,geometry,['1,1','2,1','3,1']);
  if(ordinary.route!=='resolver'||ordinary.cost!==20)issues.push('Unowned Stride did not pay both difficult terrain costs');
  const greater=new Map(tileMap);greater.set('2,1',{x:2,y:1,terrain:'greater_difficult',elevationFt:0} as GridTile);
  const greaterPlan=planGroundMovement([a],a.id,'step',2,1,{...geometry,tileMap:greater},['1,1','2,1']);
  if(greaterPlan.route!=='rejected')issues.push('Rugged Travel incorrectly permits Step into greater difficult terrain');
 }catch(e){issues.push('Rugged Travel probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** The shared path planner and transaction both see the source-owned
 * terrain exemption, without treating unrelated difficult squares as plants. */
export function forestPassageGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const a={...actor,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[],diagonalStepsThisTurn:0};
 const foliage:GridTile={x:2,y:1,terrain:'difficult',ancestryTerrainCause:'foliage'};
 if(ability.type!=='passive'||ability.actions!=='free'||!ignoresMonsterTerrain(a,foliage))return ['Exact plant terrain exemption unavailable'];
 const tileMap=new Map<string,GridTile>([['2,1',foliage],['3,1',{x:3,y:1,terrain:'difficult',ancestryTerrainCause:'stone'}]]);
 const arena={...encounter,gridWidth:8,gridHeight:5,ambientLight:'bright' as const,terrainTiles:[...tileMap.values()],terrainModifications:[]};
 const geometry:GroundGeometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const issues:string[]=[];
 const p=['1,1','2,1','3,1'];
 const plan=planGroundMovement([a],a.id,'stride',3,1,geometry,p);
 if(plan.route!=='resolver'||plan.cost!==15)return ['Forest Passage did not remove only foliage cost'];
 const control={...a,abilities:a.abilities?.filter(v=>v!==ability)};
 const normal=planGroundMovement([control],a.id,'stride',3,1,geometry,p);
 if(normal.route!=='resolver'||normal.cost!==20)issues.push('Foliage exemption leaked without source');
 const result=dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('forest-passage',a.id,'stride',3,1,p),0,geometry,noDice);
 if(result.route.route!=='resolver'||result.route.result.status!=='completed'||result.snapshot.state[0]?.x!==3||result.snapshot.state[0]?.actionsRemaining!==2)issues.push('Forest Passage native movement did not settle');
 return issues;
}
