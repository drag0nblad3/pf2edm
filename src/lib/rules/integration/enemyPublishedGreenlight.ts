import type {Combatant,CombatEncounterData,ConditionInstance,EnemyStatblock} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {getTargetVisibilityState} from '../combat/visibility';
import {movementAllowanceFt} from '../combat/reachability';
import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {publishedSenseSource,publishedSenseRange} from './publishedSenseSource';
import {packSeekCandidates} from './packAnimalSeek';
import {ownedMonsterClimbSpeed,ownedMonsterSwimSpeed} from './publishedMonsterSpeeds';

/** Evidence for a published enemy's senses and alternate Speeds, by
 * execution of the shared owners on the production-spawned actor. Each probe
 * compares the actor with a control that lacks only the published fact; a
 * fact whose owner does not change the outcome earns no evidence. */
export type PublishedEvidence={domain:'senses';occurrence:string;type:string}|{domain:'movement';type:string;value:number};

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
function scentProbe(actor:Combatant,encounter:CombatEncounterData,range:number):boolean{
 const enc=arena(encounter,'bright'),target=probeTarget(2,0,[{name:'Undetected',vsId:actor.id} as ConditionInstance]);
 const g={encounter:enc,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0} as StrikeGeometry;
 const found=(a:Combatant)=>packSeekCandidates(a,[a,target],g).find(c=>c.target.id===target.id);
 const blind=(a:Combatant)=>({...a,conditions:[{name:'Blinded'} as ConditionInstance]});
 const withScent=found(blind(actor)),control=found(blind({...actor,monsterSaveRoot:undefined,senseRanges:undefined}));
 return range>=10&&!!withScent&&!withScent.precise&&withScent.nonvisual&&!control;
}

export function publishedEnemyGreenlight(authored:EnemyStatblock,actor:Combatant|undefined,encounter:CombatEncounterData):PublishedEvidence[]{
 // The placement's published root; engine owners that need source-owned
 // authority (scent, Speeds) still check the actor's own root themselves.
 const source=authored.compendiumId?publishedSenseSource(authored.compendiumId):undefined;
 if(!actor||!source||actor.sourceEnemyId!==authored.id||actor.defeated||actor.currentHp<=0)return [];
 const base=clean(actor),evidence:PublishedEvidence[]=[];
 for(const [i,sense] of (source.senses??[]).entries()){
  try{
   const ok=sense.type==='low-light-vision'?visionProbe(base,encounter,'dim'):
    sense.type==='darkvision'?visionProbe(base,encounter,'dark'):
    sense.type==='scent'?(()=>{const range=publishedSenseRange(source,'scent','imprecise');return range!==undefined&&scentProbe(base,encounter,range);})():false;
   if(ok)evidence.push({domain:'senses',occurrence:'sense:'+i,type:sense.type});
  }catch{/* No proof for an unsupported sensory context. */}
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
 return evidence;
}
