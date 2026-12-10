import type {Json} from '../core/contracts';
import {equalJson} from '../core/predicates';
import {durationActivity,type DurationClockContext} from './durations';
import {validateEffectGroups} from './effectGroups';
import {removeCompiledEffect,validateCompiledEffect,type CompiledEffectDefinition,type CompiledEffectState} from './compiledEffects';

/** A trusted effect definition supplies the original penalty and the size of
 * each recovery step. The saved modifier value is the remaining penalty:
 * no separate counter, clock, or cleanup ledger is needed. The caller owns
 * selection, action payment, interruption and transaction replay. */
export interface PenaltyRecoveryBinding {
 groupId:string;
 originId:string;
 recipientId:string;
 definition:CompiledEffectDefinition;
 step:number;
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function recoverCompiledPenalty(state:CompiledEffectState,b:PenaltyRecoveryBinding,clock?:DurationClockContext):CompiledEffectState{
 const def=b.definition,step=b.step;
 if(validateEffectGroups(state.groups)||validateCompiledEffect(def)||def.members.length!==1||!Number.isSafeInteger(step)||step<=0)throw Error('Invalid penalty recovery binding');
 const original=def.members[0];
 if(original.kind!=='modifier'||original.value>=0||(-original.value)%step!==0)throw Error('Expected a divisible negative modifier');
 const groups=state.groups.filter(g=>g.id===b.groupId),group=groups[0];
 if(groups.length!==1||group.auraParent||group.ownerId!==b.originId||group.sourceId!==def.source.id||group.members.length!==1||durationActivity(group.duration,clock)!==true)throw Error('Unbound or inactive penalty');
 const id=JSON.stringify([group.id,b.recipientId,original.id]),link=group.members[0];
 if(link.kind!=='modifier'||link.entityId!==b.recipientId||link.occurrenceId!==id)throw Error('Unbound penalty member');
 const rows=state.modifiers.filter(m=>m.id===id),member=rows[0];
 if(rows.length!==1||member.groupId!==group.id||member.recipientId!==b.recipientId||!equalJson(json(member.source),json(def.source)))throw Error('Unbound penalty occurrence');
 const value=member.member.value;
 if(!Number.isSafeInteger(value)||value<original.value||value>=0||(-value)%step!==0||!equalJson(json({...member.member,value:original.value}),json(original)))throw Error('Invalid remaining penalty');
 const next=value+step;
 if(next===0)return removeCompiledEffect(state,group.id,group.ownerId).state;
 return {...state,modifiers:state.modifiers.map(m=>m.id===id?{...m,member:{...m.member,value:next}}:m)};
}
