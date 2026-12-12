import type {Combatant} from '../../../types/pf2e';
import type {Json,RuleEvent} from '../core/contracts';
import type {StrikeInput} from './strikeWindows';
import {STRIKE} from './atomicStrike';

export const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
export const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
export const event=(input:StrikeInput,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
 id:input.instance.id+':window:'+type+':'+String(data.window),type,transactionId:input.instance.rootId,actorId:input.instance.actorId,actionId:STRIKE,targetIds:[input.targetId],instance:input.instance,
 ...(input.parentEventId?{parentEventId:input.parentEventId}:{}),data,
});
