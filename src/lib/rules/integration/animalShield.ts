import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {conditionTransition} from './conditionTransitionDefinitions';
import {lookupCreature} from '../../bestiary';
import {creatureDistanceFt,creatureSizeRank} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import type {StrikeGeometry} from './atomicStrike';

export const ANIMAL_SHIELD='creature:sedacthy-animal-shield';
const root='pathfinder-monster-core:NAKHn3jzuaZTerir';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const text="Requirements The sedacthy speaker is adjacent to a Large or larger animal ally\n\n\nEffect The speaker gains cover until the start of their next turn or when they're no longer adjacent to the animal, whichever comes first.";
export function ownsAnimalShield(a:Combatant):boolean{
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||r?.parentId!==root||r.revision!==revision||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name==='Animal Shield'&&v.action==='action'&&v.actions===1&&!v.traits.length&&v.text===text)??[];
 const owned=a.abilities?.filter(v=>v.name==='Animal Shield')??[];
 return rows.length===1&&owned.length===1&&owned[0].type==='manual'&&owned[0].actions===1&&owned[0].description==='Published rule (manual unless separately automated): '+text&&owned[0].traits?.length===0;
}
const living=(a:Combatant)=>!a.defeated&&a.currentHp>0;
function adjacentAnimal(a:Combatant,b:Combatant){
 return a.id!==b.id&&living(a)&&living(b)&&a.side===b.side&&!a.mountedOnId&&!b.mountedOnId&&!a.mergedFamiliar&&!b.mergedFamiliar&&!!b.traits?.some(t=>t.toLowerCase()==='animal')&&creatureSizeRank(b.size)>=creatureSizeRank('Large')&&(a.zFt??0)===(b.zFt??0)&&creatureDistanceFt(a,b)<=5;
}
const marker=(a:Combatant,c:ConditionInstance)=>c.name==='Animal Shield'&&c.value===2&&c.durationRounds===1&&c.expiresOnId===a.id&&c.expiresAt==='start'&&!!c.sourceId;
export function animalShieldReach(a:Combatant,c:ConditionInstance,state:readonly Combatant[]):boolean{
 const b=state.find(t=>t.id===c.sourceId);
 return ownsAnimalShield(a)&&marker(a,c)&&!!b&&adjacentAnimal(a,b);
}
/** The live source-bound marker is removed at separation. When a caller
 * supplies all combatants, also check the selected animal's live geometry. */
export function animalShieldCover(a:Combatant,state?:readonly Combatant[]):number{
 const rows=a.conditions.filter(c=>c.name==='Animal Shield');
 return ownsAnimalShield(a)&&living(a)&&rows.length===1&&marker(a,rows[0])&&(!state||animalShieldReach(a,rows[0],state))?2:0;
}
export function animalShieldRecipient(state:readonly Combatant[],actorId:string,animalId:string,g?:StrikeGeometry):boolean{
 const a=state.find(c=>c.id===actorId),b=state.find(c=>c.id===animalId);
 return !!a&&!!b&&ownsAnimalShield(a)&&adjacentAnimal(a,b)&&!a.conditions.some(c=>c.name==='Animal Shield')&&!combatActionRestrictions(a,{id:ANIMAL_SHIELD,traits:[]}).length&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&(!g||g.turnOwnerId===a.id&&!checkCreatureLine(a,b,g.tileMap,5,true).blocked);
}
export function chooseAnimalShield(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 return a.actionsRemaining>=1?state.find(b=>animalShieldRecipient(state,a.id,b.id,g))?.id:undefined;
}
export const animalShieldDefinition:ActionDefinition={id:ANIMAL_SHIELD,source:{id:ANIMAL_SHIELD,kind:'creature',name:'Animal Shield',origin:root},automation:'automated',traits:{action:[]},costs:[{id:ANIMAL_SHIELD+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[conditionTransition(ANIMAL_SHIELD+':effect',{operation:'grant-target',name:'Animal Shield',rounds:1,recipient:'origin',sourceTag:'selected',exclusive:'reject',value:2})]};
export function animalShieldRequest(id:string,actorId:string,animalId:string):ActionRequest{return {id,actorId,actionId:ANIMAL_SHIELD,targetIds:[animalId]};}
