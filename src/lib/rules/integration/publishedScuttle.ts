import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import type {GroundGeometry} from './groundMovement';
import {planGroundMovement,projectGroundMove} from './groundMovement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {lookupCreature} from '../../bestiary';
import {templateForCreature} from '../../pf2eRules';
import dni from '../../../data/compendium/content-dni.json';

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
 const placed=g.encounter.enemies.filter(e=>e.id===a.sourceEnemyId);
 const rootId=placed.length===1?placed[0].compendiumId:undefined;
 if(!rootId||dni.archiveRevision!==revision||dni.entries.some(e=>e.status==='DNI'&&(e.id===rootId||('root' in e&&e.root===rootId&&'ability' in e&&e.ability==='Goblin Scuttle'))))return;
 const p=profiles[rootId];
 if(!p)return;
 const ruleText="Trigger A goblin ally ends a move action adjacent to the goblin.\n\n\nEffect The goblin "+p.subject+" Steps.";
 const root=lookupCreature(rootId),source=root?.abilities.filter(v=>v.name==='Goblin Scuttle'&&v.action==='reaction'&&v.text===ruleText&&v.traits.length===0);
 const owned=a.abilities?.filter(v=>v.name==='Goblin Scuttle')??[];
 const exact=(v:typeof owned[number])=>v.actions==='reaction'&&v.type==='manual'&&v.description==='Published rule (manual unless separately automated): '+ruleText&&v.traits?.length===0;
 if(a.side==='enemy'&&ordinary(a)&&goblin(a)&&a.level===p.level&&source?.length===1&&placed[0].level===p.level&&!placed[0].appliedTemplate&&templateForCreature(placed[0],g.encounter.creatureTemplates,'none')==='none'&&a.id==='comb-en-'+placed[0].id+'-'+g.encounter.enemies.indexOf(placed[0])&&owned.length===1&&exact(owned[0])&&placed[0].abilities.filter(v=>v.name==='Goblin Scuttle'&&exact(v)).length===1)return rootId+'/item:'+p.item;
}
export const isScuttleCompletion=(e:RuleEvent)=>e.type==='movement.completed'&&e.data.movementCompleted===true;
function options(state:readonly Combatant[],moverId:string,reactorId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),a=state.find(c=>c.id===reactorId);
 if(!mover||!a||mover.id===a.id||mover.side!==a.side||!ordinary(mover)||!goblin(mover)||!ownedSource(a,g)||!combatReactionEligible(a,action)||mover.zFt!==a.zFt||creatureDistanceFt(a,mover)!==5)return [];
 // Hazard, fall and special terrain entry require the general subordinate entry
 // transaction; do not offer those destinations through the safe Step subset.
 if(state.some(c=>c.temporaryTerrain?.length))return [];
 return [-1,0,1].flatMap(dx=>[-1,0,1].flatMap(dy=>{
  if(!dx&&!dy)return [];
  const p=planGroundMovement(state,a.id,'step',a.x+dx,a.y+dy,{...g,movementConsequences:undefined},undefined,false,true);
  return p.route==='resolver'&&p.suppressReactions&&p.path.length===2&&p.zFt===a.zFt&&p.cost<=5?[p]:[];
 }));
}
export function scuttleChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 if(!isScuttleCompletion(event)||!event.instance||event.instance.mode!=='ordinary'||!['basic:stride','basic:step','basic:crawl'].includes(event.actionId))return [];
 return state.flatMap(a=>options(state,event.actorId,a.id,g).map(p=>({id:JSON.stringify([event.id,a.id,p.x,p.y]),eventId:event.id,reactorId:a.id,actionId})));
}
export function scuttleChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,g:GroundGeometry):StateChange{
 if(!scuttleChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId&&c.actionId===choice.actionId))throw Error('Unbound Scuttle reaction');
 const reactor=state.find(a=>a.id===choice.reactorId);
 const sourceId=reactor&&ownedSource(reactor,g);
 if(!sourceId)throw Error('Unbound Scuttle source');
 const [, ,x,y]=JSON.parse(choice.id);
 return {id:choice.id+':step',type:SCUTTLE_STEP,entityId:choice.reactorId,source:{id:sourceId,kind:'creature',name:'Goblin Scuttle'},data:{moverId:event.actorId,x,y}};
}
export function applyScuttleChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry){
 const {moverId,x,y}=change.data;
 const reactor=state.find(a=>a.id===change.entityId),sourceId=reactor&&ownedSource(reactor,g);
 if(!sourceId||change.type!==SCUTTLE_STEP||change.source.id!==sourceId||change.source.kind!=='creature'||typeof moverId!=='string'||typeof x!=='number'||typeof y!=='number')throw Error('Invalid Scuttle step receipt');
 const p=options(state,moverId,change.entityId,g).find(p=>p.x===x&&p.y===y);
 if(!p)throw Error('Scuttle destination or reaction unavailable');
 const paid=state.map(a=>a.id===change.entityId?spendCombatReaction(a,action):a);
 return projectGroundMove(paid,change.entityId,p,g);
}
