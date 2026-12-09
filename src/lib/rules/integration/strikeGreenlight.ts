import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {SeededRandom} from '../core/transactionSupport';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from './basicCombatActions';
import {strikeWeaponNativeIssues} from './strikeWeaponCapability';

/** Automatic greenlight by execution. A placed Strike is turned on only when
 * it passes every static native gate AND a real native Strike settles through
 * the resolver from the production-projected actor, for several seeds covering
 * different d20 outcomes. No per-item human review. The probe target is a
 * plain, reaction-free hostile target so the result reflects the attacker's Strike only. */
export const GREENLIGHT_SEEDS=[1,7,42,1337] as const;
const probeTarget=(actor:Combatant,x:number):Combatant=>({
 id:'greenlight-probe',name:'Greenlight probe',side:actor.side==='enemy'?'pc':'enemy',x,y:actor.y,zFt:actor.zFt??0,level:actor.level,
 actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1,
} as unknown as Combatant);

export function strikeGreenlightIssues(actor:Combatant,weaponId:string,encounter:CombatEncounterData):string[]{
 const weapon=actor.weapons.find(w=>w.id===weaponId);
 if(!weapon)return ['Weapon not projected'];
 const staticIssues=strikeWeaponNativeIssues(actor,weapon,encounter);
 if(staticIssues.length)return staticIssues;
 // Adjacent for melee; one square further for ranged (within first increment).
 const attacker={...actor,x:0,y:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],...(actor.side==='pc'?{heroPoints:0}: {})} as Combatant;
 const target=probeTarget(attacker,weapon.isRanged?2:1);
 const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map();
 const geometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,defensiveWindows:true,outcomeWindows:true}};
 const issues=new Set<string>();
 for(const seed of GREENLIGHT_SEEDS){
  try{
   const {route,snapshot}=dispatchCombatAction(initialCombatantSnapshot([attacker,target]),strikeRequest('greenlight:'+seed,attacker.id,target.id,weapon.id),0,geometry as never,new SeededRandom(seed));
   if(route.route!=='resolver')issues.add('Strike routed to '+route.route);
   else if(route.result.status!=='completed')issues.add('Native Strike '+route.result.status+((route.result as {issues?:{message?:string}[]}).issues?.[0]?.message?': '+(route.result as {issues?:{message?:string}[]}).issues![0].message:''));
   else if(snapshot.state.find(c=>c.id===attacker.id)?.actionsRemaining!==2)issues.add('Native Strike did not debit one action');
  }catch(e){issues.add('Native Strike threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 }
 return [...issues];
}
