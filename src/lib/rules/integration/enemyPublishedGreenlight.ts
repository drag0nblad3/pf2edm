import type {Combatant,CombatEncounterData,ConditionInstance,EnemyStatblock} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {getTargetVisibilityState} from '../combat/visibility';
import {movementAllowanceFt,reviewedFlySpeed,reviewedHorizontalFlightCells} from '../combat/reachability';
import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {publishedSenseSource,publishedSenseRange,publishedMotionSenseRange} from './publishedSenseSource';
import {packSeekCandidates,packSeekRequest} from './packAnimalSeek';
import {groundSenseReaches,publishedTremorsenseRange,publishedPreciseTremorsenseRange} from './impreciseGroundSense';
import {burrowDestinations,burrowRequest} from './burrowMovement';
import {unseenStateFor} from '../combat/conditionState';
import {footprintWidth} from '../combat/gridGeometry';
import {planStrikeDamage} from './strikeDamage';
import {publishedPhysicalThrowBinding,publishedPhysicalThrowPlacementIssue} from './physicalWeaponModes';
import {swigIssues} from './dockhandActionGreenlight';
import {npcCombatStock} from './npcCombatInventory';
import {reviewedCarriedThrowBinding} from './dockhandBottle';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from './basicCombatActions';
import {ownedMonsterClimbSpeed,ownedMonsterSwimSpeed,ownedMonsterFlySpeed,ownedMonsterBurrowSpeed} from './publishedMonsterSpeeds';

/** Evidence for a published enemy's senses and alternate Speeds, by
 * execution of the shared owners on the production-spawned actor. Each probe
 * compares the actor with a control that lacks only the published fact; a
 * fact whose owner does not change the outcome earns no evidence. */
export type PublishedEvidence={domain:'senses';occurrence:string;type:string}|{domain:'movement';type:string;value:number}|{domain:'secondary-damage';weaponId:string}|{domain:'physical-mode';itemId:string;meleeId:string;thrownId:string;quantity:number}|{domain:'carried-throw';itemId:string;thrownId:string;quantity:number}|{domain:'consumable-stock';itemId:string;quantity:number};

const probeTarget=(x:number,y:number,conditions:ConditionInstance[]=[]):Combatant=>({
 id:'published-greenlight-target',name:'Greenlight target',side:'pc',x,y,zFt:0,level:1,size:'Medium',traits:['humanoid'],
 actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions,weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,
 perception:4,saves:{fortitude:4,reflex:4,will:4},skills:{stealth:4},
} as unknown as Combatant);

function arena(encounter:CombatEncounterData,ambientLight:'bright'|'dim'|'dark'):CombatEncounterData{
 return {...encounter,terrainTiles:[],terrainModifications:[],gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight} as CombatEncounterData;
}
const clean=(actor:Combatant):Combatant=>({...actor,x:0,y:0,zFt:0,conditions:[],defeated:false,currentHp:actor.maxHp});

/** Vision: the target stands in the light level this vision overcomes. */
function visionProbe(actor:Combatant,encounter:CombatEncounterData,light:'dim'|'dark'):boolean{
 const enc=arena(encounter,light),tiles=new Map(),target=probeTarget(2,0);
 const state=(a:Combatant)=>getTargetVisibilityState(a,target,enc,tiles,[],[]).state;
 const control=state({...actor,vision:'normal'});
 return state(actor)==='observed'&&control!=='observed';
}
/** Scent: a Blinded observer Seeks an Undetected living creature. */
function motionProbe(actor:Combatant,encounter:CombatEncounterData,range:number):boolean{
 const enc=arena(encounter,'dark'),tiles=new Map();
 const visible=(x:number)=>getTargetVisibilityState(actor,probeTarget(x,0),enc,tiles,[],[]).state==='observed';
 return publishedMotionSenseRange(actor)===range&&visible(range/5)&&!visible(range/5+1);
}
function scentProbe(actor:Combatant,encounter:CombatEncounterData,range:number):boolean{
 const enc=arena(encounter,'bright'),target=probeTarget(2,0,[{name:'Undetected',vsId:actor.id} as ConditionInstance]);
 const g={encounter:enc,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0} as StrikeGeometry;
 const found=(a:Combatant)=>packSeekCandidates(a,[a,target],g).find(c=>c.target.id===target.id);
 const blind=(a:Combatant)=>({...a,conditions:[{name:'Blinded'} as ConditionInstance]});
 const withScent=found(blind(actor)),control=found(blind({...actor,monsterSaveRoot:undefined,senseRanges:undefined}));
 return range>=10&&!!withScent&&!withScent.precise&&withScent.nonvisual&&!control;
}

/** The source-owned sense must change a real Seek's detection, rather than
 * merely exist on the sheet. Check acuity, range, medium and unowned control. */
function tremorProbe(base:Combatant,encounter:CombatEncounterData,range:number,acuity:'precise'|'imprecise'):boolean{
 const enc=arena(encounter,'dark'),tileMap=new Map(),a:Combatant={...base,x:1,y:1,actionsRemaining:3,conditions:[{name:'Blinded'}]};
 const t:Combatant={...probeTarget(a.x+footprintWidth(a),a.y,[{name:'Undetected',vsId:a.id}]),skills:{stealth:-20}};
 const read=acuity==='precise'?publishedPreciseTremorsenseRange:publishedTremorsenseRange;
 const control={...a,monsterSaveRoot:undefined,senseRanges:undefined,abilities:[]};
 const g={encounter:enc,tileMap,strike:{encounter:enc,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
 const run=(observer:Combatant,target:Combatant)=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([observer,target]),packSeekRequest('published-tremor',observer.id),0,g,{next:()=>.99});
  const next=r.snapshot.state.find(c=>c.id===target.id)!;
  return r.route.route==='resolver'&&r.route.result.status==='completed'&&r.snapshot.state[0].actionsRemaining===2?unseenStateFor(next,observer):'rejected';
 };
 return read(a)===range&&read(control)===undefined&&groundSenseReaches(a,t,tileMap,range)&&
  !groundSenseReaches(a,{...t,x:a.x+footprintWidth(a)+Math.floor(range/5)},tileMap,range)&&
  !groundSenseReaches(a,{...t,conditions:[{name:'Flying'}]},tileMap,range)&&
  run(a,t)===(acuity==='precise'?null:'hidden')&&run(control,t)==='undetected';
}
/** Prove the native owned soil movement, not sheet Speed alone. */
function burrowProbe(base:Combatant,encounter:CombatEncounterData,speed:number):boolean{
 const enc=arena(encounter,'bright'),tileMap=new Map(),a={...base,x:1,y:1,actionsRemaining:3,attacksThisTurn:0};
 const g={encounter:enc,tileMap,strike:{encounter:enc,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
 const control={...a,monsterSaveRoot:undefined,alternateSpeeds:undefined};
 const options=burrowDestinations([a],a,g);
 if(ownedMonsterBurrowSpeed(a)!==speed||burrowDestinations([control],control,g).length||!options.length||options.some(d=>d.cost>speed))return false;
 const dest=options.find(d=>d.x===2&&d.y===2&&!d.surface)??options.find(d=>!d.surface);
 if(!dest)return false;
 const initial=initialCombatantSnapshot([a]),first=dispatchCombatAction(initial,burrowRequest('published-burrow',a.id,dest.x,dest.y,false),0,g,{next:()=>.99});
 const below=first.snapshot.state[0];
 if(first.route.route!=='resolver'||first.route.result.status!=='completed'||below.burrowDepthFt!==5||below.actionsRemaining!==2||below.x!==dest.x||below.y!==dest.y)return false;
 const second=dispatchCombatAction(first.snapshot,burrowRequest('published-surface',a.id,below.x,below.y,true),first.snapshot.revision,g,{next:()=>.99});
 const above=second.snapshot.state[0];
 return second.route.route==='resolver'&&second.route.result.status==='completed'&&above.burrowDepthFt===undefined&&above.actionsRemaining===1;
}

export function publishedEnemyGreenlight(authored:EnemyStatblock,actor:Combatant|undefined,encounter:CombatEncounterData):PublishedEvidence[]{
 // The placement's published root; engine owners that need source-owned
 // authority (scent, Speeds) still check the actor's own root themselves.
 const source=authored.compendiumId?publishedSenseSource(authored.compendiumId):undefined;
 if(!actor||!source||actor.sourceEnemyId!==authored.id||actor.defeated||actor.currentHp<=0)return [];
 const base=clean(actor),evidence:PublishedEvidence[]=[];
 // Owning an inventory row is not proof of its use. The native consumable
 // probe must settle the actual carried-stock debit and effect.
 const stock=npcCombatStock.whiskey;
 if(authored.compendiumId===stock.parentId&&!swigIssues(base,encounter).length)
  evidence.push({domain:'consumable-stock',itemId:stock.itemId,quantity:stock.quantity});
 for(const [i,sense] of (source.senses??[]).entries()){
  try{
   const ok=sense.type==='low-light-vision'?visionProbe(base,encounter,'dim'):
    sense.type==='darkvision'?visionProbe(base,encounter,'dark'):
    sense.type==='motion-sense'&&sense.acuity==='precise'&&sense.range!==undefined?motionProbe(base,encounter,sense.range):
    sense.type==='tremorsense'&&sense.range!==undefined&&(sense.acuity==='imprecise'||sense.acuity==='precise')?tremorProbe(base,encounter,sense.range,sense.acuity):
    sense.type==='scent'?(()=>{const range=publishedSenseRange(source,'scent','imprecise');return range!==undefined&&scentProbe(base,encounter,range);})():false;
   if(ok)evidence.push({domain:'senses',occurrence:'sense:'+i,type:sense.type});
  }catch{/* No proof for an unsupported sensory context. */}
 }
 // Native horizontal flight is shared with all actor kinds. Source-bound
 // ownership must supply the speed, and free-air movement must be available.
 const fly=ownedMonsterFlySpeed(base);
 if(fly!==undefined){
  try{
   const enc=arena(encounter,'bright'),speeds={...base.alternateSpeeds};delete speeds.fly;
   const control={...base,alternateSpeeds:speeds,monsterSaveRoot:undefined};
   const cells=reviewedHorizontalFlightCells(base,enc,new Map(),[base]),dest=[...cells.entries()].find(([k,v])=>k!=='0,0'&&v.cost>0);
   if(reviewedFlySpeed(base)===fly&&reviewedFlySpeed(control)===undefined&&dest&&
      !reviewedHorizontalFlightCells(control,enc,new Map(),[control]).size){
    const a={...base,actionsRemaining:3,attacksThisTurn:0},[x,y]=dest[0].split(',').map(Number),tileMap=new Map();
    const g={encounter:enc,tileMap,strike:{encounter:enc,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
    const run=dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('published-fly',a.id,'fly',x,y),0,g,{next:()=>0.5});
    const moved=run.snapshot.state.find(c=>c.id===a.id);
    if(run.route.route==='resolver'&&run.route.result.status==='completed'&&moved?.x===x&&moved.y===y&&moved.actionsRemaining===2)evidence.push({domain:'movement',type:'fly',value:fly});
   }
  }catch{/* unsupported context */}
 }
 for(const mode of ['climb','swim'] as const){
  const value=(mode==='climb'?ownedMonsterClimbSpeed:ownedMonsterSwimSpeed)(base);
  if(value===undefined)continue;
  try{
   const speeds={...base.alternateSpeeds};delete speeds[mode];
   const control={...base,alternateSpeeds:speeds,monsterSaveRoot:undefined};
   // The native (check-free) route turns on only with a Speed of this type.
   const speed=mode==='climb'?reviewedClimbSpeed:reviewedSwimSpeed;
   if(movementAllowanceFt(base,[base],mode)===value&&speed(base)===value&&speed(control)===undefined)evidence.push({domain:'movement',type:mode,value});
  }catch{/* No proof for an unsupported movement context. */}
 }
 const burrow=ownedMonsterBurrowSpeed(base);
 if(burrow!==undefined){try{if(burrowProbe(base,encounter,burrow))evidence.push({domain:'movement',type:'burrow',value:burrow});}catch{/* unsupported context */}}
 const binding=publishedPhysicalThrowBinding(actor);
 if(binding?.meleeId&&!publishedPhysicalThrowPlacementIssue(actor,binding,encounter)){
  evidence.push({domain:'physical-mode',itemId:binding.itemId,meleeId:binding.meleeId,thrownId:binding.thrownId,quantity:binding.quantity});
 }
 const carried=reviewedCarriedThrowBinding(actor);
 if(carried&&!carried.explicitGrip&&!carried.meleeId)evidence.push({domain:'carried-throw',itemId:carried.itemId,thrownId:carried.thrownId,quantity:carried.quantity});
 // Historical shared melee/thrown inventory still uses a stock receipt,
 // and both native Strike modes must be proven (census checks the melee ID).
 if(carried&&!carried.explicitGrip&&carried.meleeId)evidence.push({domain:'physical-mode',itemId:carried.itemId,meleeId:carried.meleeId,thrownId:carried.thrownId,quantity:carried.quantity});
 for(const w of base.weapons){
  const parts=w.damageComponents;
  if(parts?.length!==2||parts.some(p=>p.category)||w.attackEffects?.length||!/^1d\d+$/.test(parts[1].formula))continue;
  try{
   const target=probeTarget(1,0),plan=planStrikeDamage(base,target,w,[base,target],1,false,false,false,{tileMap:new Map()},()=>1);
   if(plan.extraPackets.some(p=>p.type===parts[1].type&&p.amount===1))evidence.push({domain:'secondary-damage',weaponId:w.id});
  }catch{/* unsupported context */}
 }
 return evidence;
}
