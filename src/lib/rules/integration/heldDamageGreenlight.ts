import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import type {ActionRequest,RandomSource} from '../core/contracts';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from './basicCombatActions';
import {reviewedGrabWeapon,monsterGrabRequest} from './monsterGrab';
import {wolfWorryRequest,mistConstrictRequest,chooseWolfWorry,chooseMistConstrict,heldPrimaryDamage} from './monsterConstrict';
import {publishedConstrictProfile} from './publishedConstrict';
import {maneuverAthleticsActor} from './publishedManeuverSources';
import {footprintWidth} from '../combat/gridGeometry';
import {getEffectiveSkill} from '../combat/statistics';
import {scaleDamage} from '../resolution/damage';
import type {GroundGeometry} from './groundMovement';
import type {CombatantSnapshot} from './basicCombatState';

const high:RandomSource={next:()=>0.999999};
const noDice:RandomSource={next:()=>{throw Error('Rejected action rolled dice');}};
/** Exercise the existing held-target damage primitive from a real Strike
 * and native Grab, not a synthetic hold. Exact source/weapon checks remain
 * in the production chooser and resolver. */
export function heldDamageGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const worry=ability.name==='Worry';
 if(ability.type!=='manual'||ability.actions!==1||(!worry&&ability.name!=='Constrict'))return ['Nonstandard held damage action'];
 if(actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.actions===ability.actions&&a.type===ability.type).length!==1)return ['Held damage occurrence unavailable'];
 const constrict=worry?undefined:publishedConstrictProfile(actor);
 const w=actor.weapons.find(w=>w.id===(worry?'16mvgME2H3Zp8aMW':constrict?.weaponId)&&reviewedGrabWeapon(actor,w));
 if(!w||!worry&&!constrict)return ['Exact holding weapon unavailable'];
 const delta=worry?w.attackBonus-12:constrict!.delta,dc=(worry?20:constrict!.dc)+delta;
 const dice=constrict?.dice??1,secondary=constrict?.secondary,base=heldPrimaryDamage({dice,die:worry?10:constrict!.die,bonus:worry?2:constrict!.bonus,delta},sides=>Math.floor(sides/2)+1)+(secondary?secondary.dice*(Math.floor(secondary.die/2)+1)+secondary.bonus:0);
 const a={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,lastStrikeHit:undefined,conditions:[]} as Combatant;
 const t={id:'held-damage-probe',name:'Held damage probe',side:'pc',x:a.x+footprintWidth(a),y:a.y,zFt:0,size:'Small',level:a.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:Math.max(1,w.attackBonus+10),speedFt:25,vision:'normal',initiative:1,
  saves:{fortitude:dc-11,reflex:0,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const arena={...encounter,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map<string,GridTile>();
 const strike={encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true};
 const geometry:GroundGeometry={encounter:arena,tileMap,strike};
 const request=(id:string)=>worry?wolfWorryRequest(id,a.id,t.id):mistConstrictRequest(id,a.id,t.id);
 const choose=(s:CombatantSnapshot)=>(worry?chooseWolfWorry:chooseMistConstrict)(s.state.find(c=>c.id===a.id)!,s.state,strike);
 const run=(s:CombatantSnapshot,r:ActionRequest,rng:RandomSource)=>dispatchCombatAction(s,r,s.revision,geometry,rng);
 const completed=(v:ReturnType<typeof run>)=>v.route.route==='resolver'&&v.route.result.status==='completed';
 const issues=new Set<string>();
 try{
  const start=initialCombatantSnapshot([a,t]);
  if(choose(start)||completed(run(start,request('held-no-grip'),noDice)))issues.add('Held damage accepted without hold');
  const hit=run(start,strikeRequest('held-strike',a.id,t.id,w.id),high);
  if(!completed(hit))return [...issues,'Carrying Strike not native'];
  const skill=getEffectiveSkill(maneuverAthleticsActor(a),'athletics'),successNatural=10+t.saves.fortitude-skill;
  // Cover both kinds of source-owned hold. Use exact success where possible
  // and natural 20 for a separate critical-success attempt.
  for(const [holdName,grabRandom] of [['Grabbed',(successNatural-0.5)/20],['Restrained',0.999999]] as const){
   if(grabRandom<0||grabRandom>=1){issues.add('Cannot isolate '+holdName+' with this fixture');continue;}
   const grabbed=run(hit.snapshot,monsterGrabRequest('held-grab-'+holdName,a.id,t.id),{next:()=>grabRandom});
   if(!completed(grabbed)){issues.add('Native Grab did not complete');continue;}
   const before=grabbed.snapshot.state.find(c=>c.id===t.id)!,origin=grabbed.snapshot.state.find(c=>c.id===a.id)!;
   const hold=before.conditions.find(c=>c.name===holdName&&c.sourceId===a.id);
   if(!hold){issues.add('Native Grab did not create '+holdName);continue;}
   if(choose(grabbed.snapshot)!==t.id){issues.add('Tactical chooser did not select held target');continue;}
   for(const [degree,natural,amount] of [['criticalFailure',1,base*2],['failure',10,base],['success',11,scaleDamage(base,0.5)],['criticalSuccess',20,0]] as const){
    const tape=[...Array(dice+(secondary?.dice??0)).fill(0.5),(natural-0.5)/20];
    const result=run(grabbed.snapshot,request('held-'+holdName+'-'+degree),{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Unexpected extra roll');return n;}});
    if(!completed(result)){issues.add('Held damage did not complete: '+degree);continue;}
    const after=result.snapshot.state.find(c=>c.id===t.id)!,attacker=result.snapshot.state.find(c=>c.id===a.id)!;
    const receipt=result.snapshot.receipts.at(-1);
    const check=receipt?.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===t.id);
    if(check?.data.degree!==degree||check.data.dc!==dc||tape.length)issues.add('Incorrect basic save: '+degree);
    if(before.currentHp-after.currentHp!==amount)issues.add('Incorrect damage: '+degree);
    if(attacker.actionsRemaining!==origin.actionsRemaining-1||attacker.attacksThisTurn!==origin.attacksThisTurn+(worry?1:0))issues.add('Incorrect action/MAP debit');
    if(!after.conditions.some(c=>c.name===holdName&&c.sourceId===a.id&&c.durationRounds===hold.durationRounds&&c.expiresOnId===hold.expiresOnId))issues.add('Held damage altered hold ownership or duration');
   }
  }
 }catch(e){issues.add('Held damage probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return [...issues];
}
