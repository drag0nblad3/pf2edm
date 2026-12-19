import type {CombatEncounterData,Combatant,GridTile} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {planGroundMovement} from './groundMovement';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';
import {computeReachableCells} from '../combat/reachability';
import {footprintsOverlap} from '../combat/gridGeometry';
import {reactionStepPlans} from './publishedScuttle';
import {identifiedByRecall} from '../combat/recallKnowledge';
import {rogueRacketName} from './sneakAttack';

/** Clever Gambit (Player Core rogue 2, Mastermind, reaction). Trigger: your
 * Strike critically hits and deals damage to a creature you've identified
 * with Recall Knowledge. You Step or Stride; this movement doesn't trigger
 * reactions from the triggering creature. */
export const CLEVER_GAMBIT_SOURCE='feats:D1o7GUraoFFzjaub';
export const CLEVER_GAMBIT='reaction:clever-gambit';
export const CLEVER_GAMBIT_WINDOW='clever-gambit';
export const CLEVER_GAMBIT_CHANGE='strike.clever-gambit';
const action={id:'stride',traits:['move']};
const source={id:CLEVER_GAMBIT_SOURCE,kind:'feat' as const,name:'Clever Gambit'};
type Geometry={encounter:Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>;nowSeconds?:number};
export type GambitMove={mode:'step'|'stride';x:number;y:number;zFt:number};

export function cleverGambitEligible(a:Combatant|undefined,t:Combatant|undefined):a is Combatant{
 return !!a&&!!t&&a.side==='pc'&&t.side==='enemy'&&!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&
  a.className?.trim().toLowerCase()==='rogue'&&rogueRacketName(a.playerSubclass)==='mastermind'&&
  ownsLowLevelSource(a,CLEVER_GAMBIT_SOURCE,2,'Class')&&combatReactionEligible(a,action)&&identifiedByRecall(t,a.id);
}
/** Every destination the player can pick. The triggering creature can't
 * react to this movement; paths that would provoke anyone else are not
 * offered (the safe planner without Strike authority refuses them). */
export function cleverGambitMoves(state:readonly Combatant[],actorId:string,targetId:string,g:Geometry):GambitMove[]{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!cleverGambitEligible(a,t)||hasMovementTerrain(state))return [];
 const planning=state.map(c=>c.id===t!.id?{...c,reactionAvailable:false}:c);
 const encounter=g.encounter as CombatEncounterData;
 const steps=reactionStepPlans(planning,a,{encounter,tileMap:g.tileMap,nowSeconds:g.nowSeconds}).map(p=>({mode:'step' as const,x:p.x,y:p.y,zFt:p.zFt}));
 const free=(x:number,y:number)=>!state.some(o=>o.id!==a.id&&!(o.side==='enemy'&&o.defeated)&&footprintsOverlap({...a,x,y},o));
 const strides=[...computeReachableCells(a,encounter,g.tileMap,planning,'stride',undefined,false,undefined,5,g.nowSeconds).values()]
  .map(c=>{const [x,y]=c.path.at(-1)!.split(',').map(Number);return {x,y,cost:c.cost};})
  .filter(c=>(c.x!==a.x||c.y!==a.y)&&free(c.x,c.y))
  .sort((p,q)=>p.cost-q.cost||p.y-q.y||p.x-q.x)
  .flatMap(c=>{const p=planGroundMovement(planning,a.id,'stride',c.x,c.y,{encounter,tileMap:g.tileMap,nowSeconds:g.nowSeconds},undefined,false,true);return p.route==='resolver'&&p.path.length>1?[{mode:'stride' as const,x:p.x,y:p.y,zFt:p.zFt}]:[];});
 return [...steps.filter(s=>free(s.x,s.y)),...strides];
}
export function cleverGambitCandidates(state:readonly Combatant[],e:RuleEvent,g:Geometry):ReactionChoice[]{
 if(e.data.window!==CLEVER_GAMBIT_WINDOW||e.targetIds.length!==1)return [];
 return cleverGambitMoves(state,e.actorId,e.targetIds[0],g).map(m=>({id:JSON.stringify([e.id,e.actorId,CLEVER_GAMBIT,m.mode,m.x,m.y]),eventId:e.id,reactorId:e.actorId,actionId:CLEVER_GAMBIT}));
}
export function cleverGambitChange(choice:ReactionChoice,e:RuleEvent):StateChange{
 return {id:choice.id+':move',type:CLEVER_GAMBIT_CHANGE,entityId:choice.reactorId,source,data:{eventId:e.id,targetId:e.targetIds[0]}};
}
/** Pays the reaction and moves to the chosen square, which must still be a
 * replanned legal destination. */
export function applyCleverGambitChange(state:readonly Combatant[],change:StateChange,g:Geometry):Combatant[]{
 const {eventId,targetId}=change.data;
 if(change.type!==CLEVER_GAMBIT_CHANGE||typeof eventId!=='string'||typeof targetId!=='string')throw Error('Invalid Clever Gambit receipt');
 const [ev,actor,id,mode,x,y]=JSON.parse(change.id.replace(/:move$/,'')) as [string,string,string,string,number,number];
 if(ev!==eventId||actor!==change.entityId||id!==CLEVER_GAMBIT)throw Error('Invalid Clever Gambit receipt');
 const move=cleverGambitMoves(state,actor,targetId,g).find(m=>m.mode===mode&&m.x===x&&m.y===y);
 if(!move)throw Error('Clever Gambit no longer available');
 return state.map(c=>c.id===actor?{...spendCombatReaction(c,action),x,y,zFt:move.zFt}:c);
}
