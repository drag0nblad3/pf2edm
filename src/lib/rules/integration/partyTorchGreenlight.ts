import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {sessionTorchPlan} from '../../campaigns/sessionIllumination';
import {exactConsumableUse,projectSessionConsumables} from '../../campaigns/sessionConsumables';
import {availableHands} from '../../playerEquipmentRules';
import {advanceElapsedConditions} from './elapsedConditions';
import {TORCH_SOURCE,activeIllumination,carriedIlluminationLights,illuminationGrant,lightHandCount} from './illumination';
import type {ConsumableProbe} from './partyConsumableGreenlight';

export const TORCH_ROUTE='native-torch-illumination';
/** Exercise the expedition torch end to end through the runtime used by the
 * session view and encounter start: ignition needs a reachable fire starter
 * and a free hand, debits one exact torch, the held emitter follows its
 * bearer and occupies a hand, and the light ends after one hour. */
export function probeTorchIllumination(pc:CharacterSheet,party:readonly CharacterSheet[],actor:Combatant):ConsumableProbe|undefined{
 const stock=(actor.consumables??[]).filter(i=>i.equipmentSourceId===TORCH_SOURCE);
 if(!stock.length)return;
 const item=stock[0],issues:string[]=[];
 const result:ConsumableProbe={itemId:item.id,sourceId:TORCH_SOURCE,route:TORCH_ROUTE,activationVerified:false,issues};
 const source=lookupEquipment(TORCH_SOURCE);
 if(stock.length!==1||!source||source.n!=='Torch'||source.type!=='equipment'||item.name!=='Torch'){issues.push('bind:torch-source-or-instance-unverified');return result;}
 // Ignition is checked with empty hands: the bearer stows what it held.
 const bearer:CharacterSheet={...pc,weapons:[],shield:undefined,...(pc.inventory?{inventory:pc.inventory.map(i=>({...i,carryState:i.carryState==='held'?'stowed' as const:i.carryState}))}:{})};
 const others=party.filter(p=>p.id!==pc.id);
 const plan=sessionTorchPlan(bearer,[bearer,...others],[item],0);
 if(!plan){issues.push('probe:torch-ignition-unavailable');return result;}
 const g=illuminationGrant(plan.grant);
 if(plan.item.id!==item.id||!g||g.ownerId!==pc.id||g.heldHands!==1||plan.grant.expiresAtSeconds!==3606)issues.push('probe:torch-grant');
 const after=projectSessionConsumables([item],[exactConsumableUse(item)])[0];
 if(after.usedThisSession!==item.usedThisSession+1||after.quantity!==item.quantity)issues.push('probe:torch-stock-debit');
 const bearerActor={...actor,x:3,y:4,currentHp:Math.max(1,actor.currentHp),defeated:false,conditions:[plan.grant],heldWeaponHands:{},shieldHeld:false} as Combatant;
 const lights=carriedIlluminationLights([bearerActor]),moved=carriedIlluminationLights([{...bearerActor,x:7}]);
 if(lights.length!==1||lights[0].brightRadiusFt!==20||lights[0].dimRadiusFt!==40||lights[0].magical||lights[0].x!==3||moved[0]?.x!==7)issues.push('probe:torch-emitter');
 if(lightHandCount([plan.grant])!==1||availableHands(bearerActor)!==availableHands({...bearerActor,conditions:[]})-1)issues.push('probe:torch-hand');
 if(carriedIlluminationLights([{...bearerActor,currentHp:0}]).length)issues.push('probe:torch-dropped-when-down');
 if(activeIllumination([plan.grant],3605).length!==1||activeIllumination([plan.grant],3606).length||advanceElapsedConditions([plan.grant],3606).length)issues.push('probe:torch-duration');
 result.activationVerified=!issues.length;
 return result;
}
/** Replace the generic consumable evidence for the torch stock. */
export function withTorchProbe(probes:ConsumableProbe[],pc:CharacterSheet|undefined,party:readonly CharacterSheet[],actor:Combatant):ConsumableProbe[]{
 const torch=pc&&probeTorchIllumination(pc,party,actor);
 return torch?[...probes.filter(p=>p.sourceId!==TORCH_SOURCE),torch]:probes;
}
