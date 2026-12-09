import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,moveRequest} from './basicCombatActions';
import {hasReviewedWispGlow,isReviewedWispShock,reviewedWispLights,wispGoDarkRequest} from './wispAbilities';
import {ownsWispGoDark,wispDarkState,wispUnseenFor} from './wispVisibility';
import {computeSquareLightLevel,getTargetVisibilityState} from '../combat/visibility';
import {footprintWidth} from '../combat/gridGeometry';
import type {GroundGeometry} from './groundMovement';
import type {CombatantSnapshot} from './basicCombatState';
import type {ActionRequest,RandomSource} from '../core/contracts';

const noDice:RandomSource={next:()=>{throw Error('Visibility toggle rolled dice');}};
const high:RandomSource={next:()=>0.999999};
/** The live light projection and native toggle/Strike/Fly are the authorities.
 * Verify the whole coupled lifecycle before greenlighting either occurrence. */
export function wispVisibilityGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(!hasReviewedWispGlow(actor)||!ownsWispGoDark(actor)||
    !actor.abilities?.some(a=>a.name===ability.name&&a.type===ability.type&&a.actions===ability.actions&&a.description===ability.description))return ['Exact Wisp Glow and Go Dark sources unavailable'];
 const shock=actor.weapons.find(w=>isReviewedWispShock(actor,w));
 if(!shock)return ['Exact Wisp Shock unavailable'];
 const a={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant;
 const target={id:'wisp-visibility-probe',name:'Wisp observer',side:'pc',x:a.x+footprintWidth(a),y:a.y,zFt:0,size:'Small',level:a.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:Math.max(1,shock.attackBonus+10),speedFt:25,vision:'normal',initiative:1,
  saves:{fortitude:0,reflex:0,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const arena={...encounter,gridWidth:14,gridHeight:10,ambientLight:'dark',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map<string,GridTile>();
 const geometry:GroundGeometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const issues:string[]=[];
 const current=(s:CombatantSnapshot)=>s.state.find(c=>c.id===a.id)!;
 const observer=(s:CombatantSnapshot)=>s.state.find(c=>c.id===target.id)!;
 const run=(s:CombatantSnapshot,r:ActionRequest,rng:RandomSource,cost:number)=>{
  const result=dispatchCombatAction(s,r,s.revision,geometry,rng);
  if(result.route.route!=='resolver'||result.route.result.status!=='completed'){issues.push(r.id+': native route did not complete');return;}
  if(current(result.snapshot).actionsRemaining!==current(s).actionsRemaining-cost)issues.push(r.id+': wrong action cost');
  return result.snapshot;
 };
 const lights=(s:CombatantSnapshot)=>reviewedWispLights(s.state);
 const lightAt=(s:CombatantSnapshot,x:number,y:number)=>computeSquareLightLevel(x,y,arena,tileMap,lights(s),[]);
 const visibility=(s:CombatantSnapshot)=>getTargetVisibilityState(observer(s),current(s),arena,tileMap,lights(s),[]);
 try{
  const start=initialCombatantSnapshot([a,target]);
  const l=lights(start);
  if(l.length!==1||l[0].attachedToCombatantId!==a.id||l[0].x!==a.x||l[0].y!==a.y||lightAt(start,a.x+4,a.y)!=='bright'||lightAt(start,a.x+5,a.y)!=='dark'||visibility(start).state!=='observed')issues.push('Glow radius or observed state differs');
  if(reviewedWispLights([{...a,defeated:true}]).length||reviewedWispLights([{...a,abilities:a.abilities?.filter(v=>v.name!=='Glow')}]).length)issues.push('Glow leaked from defeated or unowned creature');
  const dark=run(start,wispGoDarkRequest('wisp-dark',a.id),noDice,1);
  if(!dark)return issues;
  if(lights(dark).length||lightAt(dark,a.x,a.y)!=='dark'||wispDarkState(current(dark))?.value!==1||wispUnseenFor(current(dark),observer(dark))!=='hidden'||visibility(dark).flatCheckDC!==11)issues.push('Go Dark invisibility or light removal differs');
  const restored=run(dark,wispGoDarkRequest('wisp-restore',a.id),noDice,1);
  if(restored&&(wispDarkState(current(restored))||lights(restored).length!==1||visibility(restored).state!=='observed'))issues.push('Second Go Dark did not restore Glow');
  const hit=run(dark,strikeRequest('wisp-shock',a.id,target.id,shock.id),high,1);
  if(!hit)return issues;
  if(wispDarkState(current(hit))?.value!==2||wispUnseenFor(current(hit),observer(hit))!=='hidden'||lights(hit).length||observer(hit).currentHp>=target.currentHp)issues.push('Invisible Shock did not reveal location while retaining invisibility');
  const moved=run(hit,moveRequest('wisp-fly',a.id,'fly',a.x,a.y+1,[a.x+','+a.y,a.x+','+(a.y+1)]),noDice,1);
  if(moved&&(current(moved).y!==a.y+1||wispDarkState(current(moved))?.value!==1||wispUnseenFor(current(moved),observer(moved))!=='undetected'||lights(moved).length))issues.push('Movement did not end Shock location reveal');
 }catch(e){issues.push('Wisp visibility probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}
