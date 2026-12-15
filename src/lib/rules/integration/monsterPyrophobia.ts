import {applyCombatConditionGrants} from './combatConditionGrants';
import type {Combatant} from '../../../types/pf2e';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {activeIllumination,illuminationGrant,TORCH_SOURCE} from './illumination';
import {explicitConditionImmunity} from './creatureImmunity';

const rootId='pathfinder-monster-core-2:RGxxXsAMHngLOsCk';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const name='Pyrophobia';
const text='Published rule (manual unless separately automated): If the shriezyx takes fire damage or starts its turn within 30 feet of a fire at least the size of a torch, it becomes Frightened 1.';
export function ownedPyrophobia(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.parentId!==rootId||root.revision!==revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return false;
 const entries=actor.abilities?.filter(a=>a.name===name||a.ruleSlug==='pyrophobia')??[];
 return entries.length===1&&entries[0].name===name&&entries[0].ruleSlug==='pyrophobia'&&entries[0].type==='passive'&&entries[0].actions==='free'&&entries[0].description===text&&entries[0].traits?.length===0;
}
/** Shared ordinary Frightened grant: never lower a stronger existing value,
 * and let normal end-of-turn recovery and condition immunity apply. */
export function triggerPyrophobia(actor:Combatant,nowSeconds?:number):Combatant{
 if(!ownedPyrophobia(actor)||actor.defeated||actor.currentHp<=0||explicitConditionImmunity(actor,{name:'Frightened',value:1}))return actor;
 return applyCombatConditionGrants(actor,[{name:'Frightened',value:1,sourceId:actor.id,applicationId:rootId+'/pyrophobia'}],undefined,undefined,false,nowSeconds);
}
/** Only a live, source-owned, unexpired torch establishes an actual flame.
 * Unknown illumination (including the Light spell) is not evidence of fire. */
export function applyPyrophobiaTurnStart(actor:Combatant,state:readonly Combatant[],nowSeconds:number|undefined):Combatant{
 if(!ownedPyrophobia(actor)||nowSeconds===undefined)return actor;
 const nearby=state.some(b=>!b.defeated&&!b.mergedFamiliar&&b.currentHp>0&&!b.conditions.some(c=>c.name==='Unconscious')&&creatureDistanceFt(actor,b)<=30&&
  activeIllumination(b.conditions,nowSeconds).some(c=>{const g=illuminationGrant(c);return g?.sourceId===TORCH_SOURCE&&g.ownerId===b.id&&c.sourceId===TORCH_SOURCE;}));
 return nearby?triggerPyrophobia(actor,nowSeconds):actor;
}
