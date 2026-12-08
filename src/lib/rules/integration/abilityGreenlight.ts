import type {Combatant,CombatEncounterData,EnemyAbility,WeaponAttack} from '../../../types/pf2e';
import type {RandomSource} from '../core/contracts';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from './basicCombatActions';
import {strikeGreenlightIssues} from './strikeGreenlight';
import {monsterAbilityRuleKey,monsterStrikeRiders,publishedMonsterStrikeRider} from '../../monsterRules';

/** Automatic greenlight by execution for placed enemy abilities, grouped by
 * native primitive rather than by creature. An ability is turned on only when
 * a primitive family claims it AND its effect is observed in real native
 * execution from the production-spawned actor. `undefined` means no family
 * claims the ability yet (census keeps its prior disposition); an empty list
 * means greenlit; otherwise the issues block it.
 *
 * Family 1 — passive Strike damage riders (Sneak Attack, Pack Attack): the
 * whole published text must be the single rider clause the native Strike
 * damage plan consumes (`publishedMonsterStrikeRider`), every carrying Strike
 * must already be greenlit, and a native Strike with the rider's predicate
 * satisfied must deal exactly the rider's extra dice more than the same
 * Strike with the predicate unsatisfied. */
const PREFIX=/^Published rule \(manual unless separately automated\):\s*/i;
const RIDER_FAMILY=new Set(['sneak-attack','pack-attack']);

/** Every die rolls its maximum and every d20 is a natural 20, so both runs
 * critically hit and the damage difference is exactly twice the rider's
 * maximum. No sequence dependence between the compared runs. */
const maxRandom:RandomSource={next:()=>0.999999};

const probeTarget=(actor:Combatant,x:number,offGuard:boolean):Combatant=>({
 id:'greenlight-probe',name:'Greenlight probe',side:'pc',x,y:actor.y,zFt:actor.zFt??0,level:actor.level,
 actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:offGuard?[{name:'Off-Guard'}]:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1,
} as unknown as Combatant);

function arena(encounter:CombatEncounterData){
 const a={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map();
 return {encounter:a,tileMap,strike:{encounter:a,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'',defensiveWindows:true,outcomeWindows:true}};
}

/** Damage dealt by one native Strike, or an issue string. */
function strikeDamage(attacker:Combatant,weapon:WeaponAttack,others:Combatant[],target:Combatant,encounter:CombatEncounterData):number|string{
 const g=arena(encounter);g.strike.turnOwnerId=attacker.id;
 try{
  const {route,snapshot}=dispatchCombatAction(initialCombatantSnapshot([attacker,target,...others]),strikeRequest('ability-greenlight',attacker.id,target.id,weapon.id),0,g as never,maxRandom);
  if(route.route!=='resolver')return 'Strike routed to '+route.route;
  if(route.result.status!=='completed')return 'Native Strike '+route.result.status;
  const after=snapshot.state.find(c=>c.id===target.id);
  return after?target.currentHp-after.currentHp:'Probe target missing';
 }catch(e){return 'Native Strike threw: '+(e instanceof Error?e.message:String(e)).slice(0,120);}
}

function riderIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData,key:string):string[]{
 const text=ability.description.replace(PREFIX,'').trim();
 const rider=publishedMonsterStrikeRider(ability);
 if(!rider)return ['Rider clause not recognized'];
 if(text.split(/\.\s+(?=\S)/).length!==1)return ['Text beyond the rider clause'];
 if(!monsterStrikeRiders(actor).some(r=>r.formula===rider.formula&&r.predicate===rider.predicate))return ['Rider not projected on the spawned actor'];
 const melee=actor.weapons.filter(w=>!w.isRanged);
 const weapons=rider.predicate==='pack'?melee:actor.weapons;
 if(!weapons.length)return ['No Strike carries the rider'];
 const [count,sides]=rider.formula.split('d').map(Number);
 const expected=2*count*sides;
 const issues=new Set<string>();
 for(const w of weapons){
  const gate=strikeGreenlightIssues(actor,w.id,encounter);
  if(gate.length){issues.add('Carrying Strike not greenlit: '+gate[0]);continue;}
  const attacker={...actor,x:0,y:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant;
  const dx=w.isRanged?2:1;
  // Two allies within reach of the target, not flanking with the attacker.
  const allies=rider.predicate==='pack'?[0,1].map(i=>({...actor,id:actor.id+'-pack-probe-'+i,x:dx-1+i,y:1,conditions:[],actionsRemaining:3,attacksThisTurn:0}) as Combatant):[];
  const off=strikeDamage(attacker,w,[],probeTarget(attacker,dx,false),encounter);
  const on=rider.predicate==='pack'?strikeDamage(attacker,w,allies,probeTarget(attacker,dx,false),encounter):strikeDamage(attacker,w,[],probeTarget(attacker,dx,true),encounter);
  if(typeof off==='string'||typeof on==='string'){issues.add(typeof off==='string'?off:on as string);continue;}
  if(on-off!==expected)issues.add(key+' rider delta '+(on-off)+', expected '+expected);
 }
 return [...issues];
}

export function abilityGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const key=monsterAbilityRuleKey(ability);
 if(ability.type==='passive'&&RIDER_FAMILY.has(key))return riderIssues(actor,ability,encounter,key);
 return undefined;
}
