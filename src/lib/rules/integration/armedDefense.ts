import type {Combatant,ConditionName} from '../../../types/pf2e';
import type {ActionRequest,RuleSource,StateChange} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {NumericModifier} from '../resolution/modifiers';

export const repelSource={id:'actions:SN3sVsU7rD2eBfkf',kind:'feat',name:'Repel Ambient Magic'} as const;
export function repelRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:repelSource.id,targetIds:[]};
}
type Trigger='magical-attack'|'targeted-spell';
type Defense={marker:ConditionName;grant:Parameters<typeof ownedArchetypeGrant>[1];triggers:readonly Trigger[];source:RuleSource;amount:number;upgrade?:{level:number;amount:number}};
const defenses:readonly Defense[]=[
 {marker:repelSource.name,source:repelSource,grant:'ostilli',triggers:['magical-attack','targeted-spell'],amount:1,upgrade:{level:12,amount:2}},
];
/** Read the same benefit for every check of one event. Only the enclosing
 * transaction consumes it, even when a larger circumstance bonus wins. */
function matching(actor:Combatant,trigger:Trigger){
 return defenses.filter(d=>d.triggers.includes(trigger)&&actor.conditions.some(c=>c.name===d.marker&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&c.durationRounds===1)&&ownedArchetypeGrant(actor,d.grant));
}
export function armedDefenseModifiers(actor:Combatant,trigger:Trigger):NumericModifier[]{
 return matching(actor,trigger).map(d=>({source:d.source.id,type:'circumstance',value:d.upgrade&&actor.level>=d.upgrade.level?d.upgrade.amount:d.amount}));
}
export function consumeArmedDefense(actor:Combatant,trigger:Trigger):Combatant{
 const used=matching(actor,trigger);
 return used.length?{...actor,conditions:actor.conditions.filter(c=>!used.some(d=>d.marker===c.name))}:actor;
}
export const CONSUME_SPELL_DEFENSE='spell.consume-target-defense';
export function spellDefenseChanges(state:readonly Combatant[],request:ActionRequest,source:RuleSource):StateChange[]{
 return state.filter(c=>request.targetIds.includes(c.id)&&matching(c,'targeted-spell').length).map(c=>({
  id:request.id+':defense:'+c.id,entityId:c.id,type:CONSUME_SPELL_DEFENSE,source,data:{}
 }));
}
export function consumeSpellDefense(state:readonly Combatant[],change:StateChange,request:ActionRequest,source:RuleSource){
 if(!spellDefenseChanges(state,request,source).some(c=>c.id===change.id&&c.entityId===change.entityId&&source.id===change.source.id))throw Error('Unbound defense consumption');
 return state.map(c=>c.id===change.entityId?consumeArmedDefense(c,'targeted-spell'):c);
}
