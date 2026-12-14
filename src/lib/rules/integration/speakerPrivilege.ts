import type {Combatant,DamagePacket} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {lookupCreature} from '../../bestiary';
import {animalShieldCover} from './animalShield';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {redirectDamageRecipient,rawPhysicalRedirectPackets} from './damageRedirection';

export const SPEAKERS_PRIVILEGE='reaction:sedacthy-speakers-privilege';
const root='pathfinder-monster-core:NAKHn3jzuaZTerir';
const source={id:SPEAKERS_PRIVILEGE,kind:'creature' as const,name:"Speaker's Privilege",origin:root};
const text="Trigger The sedacthy speaker takes damage\n\nRequirements The sedacthy speaker has cover from an animal ally\n\n\nEffect The animal takes the damage instead.";
const action={id:SPEAKERS_PRIVILEGE,traits:[],reaction:true};
function owns(a:Combatant){
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||r?.parentId!==root||r.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name===source.name&&v.action==='reaction'&&v.actions===null&&v.text===text&&!v.traits.length)??[];
 const owned=a.abilities?.filter(v=>v.name===source.name)??[];
 return rows.length===1&&owned.length===1&&owned[0].actions==='reaction'&&owned[0].type==='manual'&&owned[0].traits?.length===0&&owned[0].description==='Published rule (manual unless separately automated): '+text;
}
function recipient(state:readonly Combatant[],speakerId:string,packets:readonly DamagePacket[]){
 const speaker=state.find(a=>a.id===speakerId);
 if(!speaker||!owns(speaker)||speaker.currentHp<=0||speaker.defeated||!combatReactionEligible(speaker,action)||speaker.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||animalShieldCover(speaker,state)!==2)return;
 const animalId=speaker.conditions.find(c=>c.name==='Animal Shield')?.sourceId;
 const animal=state.find(a=>a.id===animalId);
 if(!animal||animal.currentHp<=0||!redirectDamageRecipient(state,{targetId:speakerId,packets},animal.id))return;
 return {speaker,animal};
}
const choiceId=(eventId:string,speakerId:string,animalId:string)=>JSON.stringify([eventId,speakerId,SPEAKERS_PRIVILEGE,animalId]);
/** Reviewed direct physical Strike window only. Animal Shield identifies the
 * actual cover provider, rather than selecting any nearby creature. */
export function speakerPrivilegeCandidates(state:readonly Combatant[],event:RuleEvent):ReactionChoice[]{
 if(event.type!=='damage.before'||event.data.window!=='redirect'||event.data.speakerPrivilegeEligible!==true||event.targetIds.length!==1||!Array.isArray(event.data.packets))return [];
 const packets=event.data.packets as unknown as DamagePacket[];
 const p=recipient(state,event.targetIds[0],packets);
 return p?[{id:choiceId(event.id,p.speaker.id,p.animal.id),eventId:event.id,reactorId:p.speaker.id,actionId:SPEAKERS_PRIVILEGE}]:[];
}
export function speakerPrivilegeChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent):StateChange{
 const valid=speakerPrivilegeCandidates(state,event).find(c=>c.id===choice.id&&c.eventId===choice.eventId&&c.reactorId===choice.reactorId&&c.actionId===choice.actionId);
 if(!valid)throw Error('Speaker\'s Privilege unavailable');
 const p=recipient(state,choice.reactorId,event.data.packets as unknown as DamagePacket[])!;
 // Recipient identity is the animal, but reaction expenditure belongs to the speaker.
 return {id:choice.id+':redirect',type:'strike.redirect-recipient',entityId:p.animal.id,source,data:{eventId:event.id,originalTargetId:p.speaker.id,packets:event.data.packets}};
}
export function applySpeakerPrivilegeChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,packets=d.packets as unknown as DamagePacket[];
 if(change.type!=='strike.redirect-recipient'||JSON.stringify(change.source)!==JSON.stringify(source)||Object.keys(d).length!==3||typeof d.eventId!=='string'||typeof d.originalTargetId!=='string'||!rawPhysicalRedirectPackets(packets))throw Error('Invalid Speaker\'s Privilege receipt');
 const p=recipient(state,d.originalTargetId,packets);
 if(!p||p.animal.id!==change.entityId||change.id!==choiceId(d.eventId,p.speaker.id,p.animal.id)+':redirect')throw Error('Stale Speaker\'s Privilege recipient');
 return state.map(a=>a.id===p.speaker.id?spendCombatReaction(a,action):a);
}
