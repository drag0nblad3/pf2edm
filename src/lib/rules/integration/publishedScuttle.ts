import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPath} from './movementWindows';
import type {GroundGeometry} from './groundMovement';
import {planGroundMovement,projectGroundMove} from './groundMovement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {creatureDistanceFt,creatureSizeRank,footprintsOverlap,isNear} from '../combat/gridGeometry';
import {lookupCreature} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';

import dni from '../../../data/compendium/content-dni.json';
import {safeDelegatedMove} from './delegatedTacticMovement';
import {computeReachableCells,movementAllowanceFt} from '../combat/reachability';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';

/** Exact pinned Goblin Scuttle occurrences; all share the same trigger and
 * Step effect. The occurrence belongs to the reactor, not the mover. */
const profiles:Readonly<Record<string,{item:string;level:number;subject:string}>>={
 'pathfinder-monster-core:fLLKuOXwPq1Iq0U4':{item:'czwGWW73rkPW7vBg',level:-1,subject:'warrior'},
 'pathfinder-monster-core:sA2dFdRUwiapo69Z':{item:'YdD2kpKW2TNfcupL',level:1,subject:'commando'},
 'pathfinder-monster-core:Ky5eNRvN71O0tY9l':{item:'otqsXx9gjh7rnOpU',level:1,subject:'pyro'},
 'pathfinder-monster-core:wepiUEi2Lxl8j1BH':{item:'VcfZ8SToykQ7MnHU',level:1,subject:'war chanter'},
};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const actionId='reaction:goblin-scuttle';
export const SCUTTLE_STEP='movement.scuttle-step';
const action={id:'step',traits:['move']};
const goblin=(a:Combatant)=>a.traits?.some(t=>t.toLowerCase()==='goblin');
const ordinary=(a:Combatant)=>!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&!a.masterCombatantId&&!a.companionKind;
function ownedSource(a:Combatant,g:GroundGeometry):string|undefined{
 if(a.side!=='enemy')return;
 const placed=(g.encounter.enemies??[]).filter(e=>e.id===a.sourceEnemyId);
 const rootId=placed.length===1?placed[0].compendiumId:undefined;
 if(!rootId||dni.archiveRevision!==revision||dni.entries.some(e=>e.status==='DNI'&&(e.id===rootId||('root' in e&&e.root===rootId&&'ability' in e&&e.ability==='Goblin Scuttle'))))return;
 const p=profiles[rootId];
 if(!p)return;
 const ruleText="Trigger A goblin ally ends a move action adjacent to the goblin.\n\n\nEffect The goblin "+p.subject+" Steps.";
 const root=lookupCreature(rootId),source=root?.abilities.filter(v=>v.name==='Goblin Scuttle'&&v.action==='reaction'&&v.text===ruleText&&v.traits.length===0);
 const owned=a.abilities?.filter(v=>v.name==='Goblin Scuttle')??[];
 const exact=(v:typeof owned[number])=>v.actions==='reaction'&&v.type==='manual'&&v.description==='Published rule (manual unless separately automated): '+ruleText&&v.traits?.length===0;
 const projection=projectEnemyTemplate(a,g.encounter,p.level);
 if(projection&&ordinary(a)&&goblin(a)&&source?.length===1&&owned.length===1&&exact(owned[0])&&projection.effective.abilities.filter(v=>v.name==='Goblin Scuttle'&&exact(v)).length===1)return rootId+'/item:'+p.item;
}
export const isScuttleCompletion=(e:RuleEvent)=>e.type==='movement.completed'&&e.data.movementCompleted===true;
function options(state:readonly Combatant[],moverId:string,reactorId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),a=state.find(c=>c.id===reactorId);
 if(!mover||!a||mover.id===a.id||mover.side!==a.side||!ordinary(mover)||!goblin(mover)||!ownedSource(a,g)||!combatReactionEligible(a,action)||mover.zFt!==a.zFt||creatureDistanceFt(a,mover)!==5)return [];
 return reactionStepPlans(state,a,g);
}
/** Shared safe Step planner for triggered movement. */
export function reactionStepPlans(state:readonly Combatant[],a:Combatant,g:GroundGeometry){
 // Hazard, fall and special terrain entry require the general subordinate entry
 // transaction; do not offer those destinations through the safe Step subset.
 if(hasMovementTerrain(state))return [];
 return [-1,0,1].flatMap(dx=>[-1,0,1].flatMap(dy=>{
  if(!dx&&!dy)return [];
  const p=planGroundMovement(state,a.id,'step',a.x+dx,a.y+dy,{...g,movementConsequences:undefined},undefined,false,true);
  return p.route==='resolver'&&p.suppressReactions&&p.path.length===2&&p.zFt===a.zFt&&p.cost<=5?[p]:[];
 }));
}
const teamworkSource='feats:5XwTj6DBX2a2q97E',teamworkAction='reaction:tumbling-teamwork';
const ownsTeamwork=(a:Combatant)=>a.side==='pc'&&ordinary(a)&&(effectiveCombatSkillRank(a,'acrobatics')??0)>=4&&ownsActionSource(a,teamworkSource,2);
function teamworkOptions(state:readonly Combatant[],moverId:string,enemyId:string,allyId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),enemy=state.find(a=>a.id===enemyId),ally=state.find(a=>a.id===allyId);
 if(!mover||!enemy||!ally||!ownsTeamwork(mover)||!ordinary(enemy)||!ordinary(ally)||ally.id===mover.id||ally.side!==mover.side||enemy.side===mover.side||
  creatureDistanceFt(ally,enemy)!==5||!combatReactionEligible(ally,action))return [];
 return reactionStepPlans(state,ally,g).filter(p=>(creatureDistanceFt({...ally,x:p.x,y:p.y,zFt:p.zFt},enemy)===5&&isNear({...ally,x:p.x,y:p.y,zFt:p.zFt},enemy,5)));
}
/** Freeze one eligible ally in the existing completion event. No Step
 * is granted on a failed or incomplete crossing. */
export function teamworkCompletionFacts(state:readonly Combatant[],i:EffectInvocation,path:MovementPath,events:readonly RuleEvent[],g:GroundGeometry):Record<string,string>{
 const mover=state.find(a=>a.id===i.action.context.actorId);
 const enemyId=i.action.context.facts['movement.passedEnemyId'];
 const enemy=typeof enemyId==='string'?state.find(a=>a.id===enemyId):undefined;
 const end=path.points.at(-1);
 if(!mover||!enemy||!end||!ownsTeamwork(mover)||i.action.definition.id!=='basic:tumble'||mover.x!==end.x||mover.y!==end.y||mover.zFt!==end.zFt||
  footprintsOverlap(mover,enemy)||!events.some(e=>e.type==='check.degree'&&e.data.kind==='movement-skill'&&e.data.label==='Tumble Through'&&['success','criticalSuccess'].includes(String(e.data.degree)))||
  !path.points.slice(1,-1).some(p=>footprintsOverlap({...mover,...p},enemy)))return {};
 const ally=state.find(a=>teamworkOptions(state,mover.id,enemy.id,a.id,g).length>0);
 return ally?{teamworkEnemyId:enemy.id,teamworkAllyId:ally.id}:{};
}
export function teamworkChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 const {teamworkEnemyId,teamworkAllyId}=event.data;
 if(!isScuttleCompletion(event)||event.actionId!=='basic:tumble'||typeof teamworkEnemyId!=='string'||typeof teamworkAllyId!=='string')return [];
 return teamworkOptions(state,event.actorId,teamworkEnemyId,teamworkAllyId,g).map(p=>({id:JSON.stringify([event.id,teamworkAllyId,p.x,p.y]),eventId:event.id,reactorId:teamworkAllyId,actionId:teamworkAction}));
}
/** Ancestry feats that Step when someone else's move ends beside their owner. */
interface FeatStep {source:string;name:string;action:string;when(mover:Combatant,owner:Combatant):boolean;/** The Step ends beside the mover too. */stays?:true;
 /** The feat that makes it a Stride of up to half Speed. */strides?:string}
const FEAT_STEPS:readonly FeatStep[]=[
 {source:'feats:UwH0sGIthv8kiPUt',name:'Goblin Scuttle',action:'reaction:feat-goblin-scuttle',when:(m,a)=>m.side===a.side,strides:'feats:dtmLxbSy2H8h8e4N'}, // Skittering Scuttle
 {source:'feats:l3PosipTLXANeoT8',name:'Step Lively',action:'reaction:step-lively',when:(m,a)=>m.side!==a.side&&creatureSizeRank(m.size)>=creatureSizeRank('large'),stays:true},
];
export const featStepName=(actionId:string)=>FEAT_STEPS.find(r=>r.action===actionId)?.name;
const MOVES:ReadonlySet<string>=new Set(['basic:stride','basic:step','basic:crawl','basic:tumble','basic:climb','basic:swim','basic:fly','basic:burrow']);
function featStepPlans(row:FeatStep,state:readonly Combatant[],moverId:string,ownerId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),a=state.find(c=>c.id===ownerId);
 if(!mover||!a||mover.id===a.id||a.side!=='pc'||mover.defeated||mover.currentHp<=0||!ordinary(a)||!row.when(mover,a)||!ownsPublishedFeat(a,row.source,['Ancestry'])||!combatReactionEligible(a,action)||creatureDistanceFt(a,mover)!==5)return [];
 return reactionStepPlans(state,a,g).filter(p=>!row.stays||creatureDistanceFt({...a,x:p.x,y:p.y,zFt:p.zFt},mover)===5).concat(strides(row,state,a,g));
}
/** Squares past a Step. A Stride that a foe could answer is not offered: this window can't stop halfway. */
function strides(row:FeatStep,state:readonly Combatant[],a:Combatant,g:GroundGeometry){
 const strike=g.strike;
 if(!row.strides||!strike||hasMovementTerrain(state)||!ownsPublishedFeat(a,row.strides,['Ancestry']))return [];
 const half=Math.floor(movementAllowanceFt(a,state,'stride',undefined,5,strike.nowSeconds)/2);
 return [...computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride')].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number),route=creatureDistanceFt(a,{...a,x,y})>5?safeDelegatedMove(state,a.id,'stride',x,y,strike,cell.path):undefined;
  return route&&route.cost<=half?[route]:[];
 });
}
export function featStepChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 if(!isScuttleCompletion(event)||!MOVES.has(event.actionId))return [];
 return FEAT_STEPS.flatMap(row=>state.flatMap(a=>featStepPlans(row,state,event.actorId,a.id,g).map(p=>({id:JSON.stringify([event.id,a.id,p.x,p.y,row.action]),eventId:event.id,reactorId:a.id,actionId:row.action}))));
}
export function scuttleChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 if(!isScuttleCompletion(event)||!event.instance||event.instance.mode!=='ordinary'||!['basic:stride','basic:step','basic:crawl'].includes(event.actionId))return [];
 return state.flatMap(a=>options(state,event.actorId,a.id,g).map(p=>({id:JSON.stringify([event.id,a.id,p.x,p.y]),eventId:event.id,reactorId:a.id,actionId})));
}
export function scuttleChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,g:GroundGeometry):StateChange{
 if(choice.actionId===teamworkAction){
  if(!teamworkChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId))throw Error('Unbound allied Step reaction');
  const [,,x,y]=JSON.parse(choice.id);
  return {id:choice.id+':step',type:SCUTTLE_STEP,entityId:choice.reactorId,source:{id:teamworkSource,kind:'feat',name:'Tumbling Teamwork'},data:{moverId:event.actorId,enemyId:event.data.teamworkEnemyId!,x,y}};
 }
 const row=FEAT_STEPS.find(r=>r.action===choice.actionId);
 if(row){
  if(!featStepChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId))throw Error('Unbound Step reaction');
  const [,,x,y]=JSON.parse(choice.id);
  return {id:choice.id+':step',type:SCUTTLE_STEP,entityId:choice.reactorId,source:{id:row.source,kind:'feat',name:row.name},data:{moverId:event.actorId,x,y}};
 }
 if(!scuttleChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId&&c.actionId===choice.actionId))throw Error('Unbound Scuttle reaction');
 const reactor=state.find(a=>a.id===choice.reactorId);
 const sourceId=reactor&&ownedSource(reactor,g);
 if(!sourceId)throw Error('Unbound Scuttle source');
 const [, ,x,y]=JSON.parse(choice.id);
 return {id:choice.id+':step',type:SCUTTLE_STEP,entityId:choice.reactorId,source:{id:sourceId,kind:'creature',name:'Goblin Scuttle'},data:{moverId:event.actorId,x,y}};
}
export function applyScuttleChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry){
 const {moverId,x,y}=change.data;
 if(change.type!==SCUTTLE_STEP||typeof moverId!=='string'||typeof x!=='number'||typeof y!=='number')throw Error('Invalid reaction Step receipt');
 const enemyId=change.data.enemyId;
 const reactor=state.find(a=>a.id===change.entityId),sourceId=reactor&&ownedSource(reactor,g);
 const row=change.source.kind==='feat'?FEAT_STEPS.find(r=>r.source===change.source.id):undefined;
 const plans=row?featStepPlans(row,state,moverId,change.entityId,g):change.source.id===teamworkSource&&change.source.kind==='feat'&&typeof enemyId==='string'?teamworkOptions(state,moverId,enemyId,change.entityId,g):
  sourceId&&change.source.id===sourceId&&change.source.kind==='creature'?options(state,moverId,change.entityId,g):[];
 const p=plans.find(p=>p.x===x&&p.y===y);
 if(!p)throw Error('Scuttle destination or reaction unavailable');
 const paid=state.map(a=>a.id===change.entityId?spendCombatReaction(a,action):a);
 return projectGroundMove(paid,change.entityId,p,g);
}
