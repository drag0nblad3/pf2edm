import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {checkedDie,evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {reviewedAuraCheckClock,settleReviewedAuraBoundary} from './reviewedAuraBoundary';
import {removeReviewedAuraApplication,type ReviewedAuraAuthority} from './reviewedAuraEffects';

/** Exact review and independently produced native casting/target facts.
 * Not a player command: the enclosing paid cast must establish legality,
 * chosen effect, range/line policy, casting statistic and target cast DC.
 * This slice does not invent those facts from current actor level or names. */
export interface CounteractSourceStamp {
 readonly id:string;
 readonly revision:string;
 readonly fingerprint:string;
}
export interface ReviewedAuraCounteractPolicy {
 readonly reviewId:string;
 readonly sourceSpell:CounteractSourceStamp;
 /** The document that states the aura of the counteracting spell. */
 readonly sourceParent:CounteractSourceStamp;
 readonly targetSpell:CounteractSourceStamp;
 readonly targetParent:CounteractSourceStamp;
}
export interface NativeCounteractCastFacts {
 readonly actorId:string;
 readonly spell:CounteractSourceStamp;
 readonly rank:number;
 readonly modifier:number;
}
export interface NativeAuraCounteractTargetFacts {
 readonly groupId:string;
 readonly originId:string;
 readonly spell:CounteractSourceStamp;
 readonly parent:CounteractSourceStamp;
 readonly rank:number;
 readonly dc:number;
}
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const rank=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1&&n<=10;
const validStamp=(s:CounteractSourceStamp)=>nonempty(s.id)&&nonempty(s.revision)&&/^[a-f0-9]{64}$/.test(s.fingerprint);
const same=(a:CounteractSourceStamp,b:CounteractSourceStamp)=>a.id===b.id&&a.revision===b.revision&&a.fingerprint===b.fingerprint;
/** Validate the exact active parent and perform the ordinary native
 * counteract rank/degree check. If successful, remove the selected parent
 * and all its linked children; other instances are independent. The caller
 * owns the single native cast receipt and atomic publication of both stores.
 * Never invoke as a free secondary action or from guessed persisted facts. */
export function settleReviewedAuraCounteract(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,
 authority:ReviewedAuraAuthority,policy:ReviewedAuraCounteractPolicy,source:NativeCounteractCastFacts,target:NativeAuraCounteractTargetFacts,roll:DieRoller){
 if(!nonempty(policy.reviewId)||![policy.sourceSpell,policy.targetSpell,policy.targetParent,source.spell,target.spell,target.parent].every(validStamp)||
    !policy.sourceSpell.id.startsWith('spells:')||!policy.targetSpell.id.startsWith('spells:')||
    policy.sourceSpell.id===policy.targetSpell.id||!same(source.spell,policy.sourceSpell)||!same(target.spell,policy.targetSpell)||!same(target.parent,policy.targetParent)||
    !nonempty(source.actorId)||!nonempty(target.originId)||!nonempty(target.groupId)||!rank(source.rank)||!rank(target.rank)||
    !Number.isSafeInteger(source.modifier)||Math.abs(source.modifier)>100||!Number.isSafeInteger(target.dc)||target.dc<0||target.dc>100)
  throw Error('Unsupported or stale reviewed counteract facts');
 reviewedAuraCheckClock(actors,encounter,tiles,authority);
 const caster=actors.find(a=>a.id===source.actorId);
 const entry=authority.applications.find(e=>e.application.groupId===target.groupId);
 const group=authority.groups.find(g=>g.id===target.groupId);
 const app=entry?.application;
 if(!caster||caster.defeated||!entry||!group||!app||group.ownerId!==target.originId||app.originId!==target.originId||
    group.sourceId!==target.parent.id||app.definition.occurrence.source.id!==target.parent.id||
    app.definition.occurrence.revision!==target.parent.revision||app.definition.sourceFingerprint!==target.parent.fingerprint||
    app.source.acquisition.kind!=='effect'||app.source.acquisition.instanceId!==group.id||app.source.acquisition.originId!==target.originId)
  throw Error('Exact active cast-owned counteract parent required');
 const natural=checkedDie(roll,20),total=natural+source.modifier,degree=evaluateCheckDegree(natural,total,target.dc);
 const resolution=counteract(source.rank,{kind:'spell',rank:target.rank,dc:target.dc},degree);
 const outcome={reviewId:policy.reviewId,sourceSpellId:source.spell.id,targetSpellId:target.spell.id,
  targetGroupId:group.id,targetOriginId:target.originId,natural,total,modifier:source.modifier,degree,sourceRank:source.rank,...resolution};
 if(!resolution.counteracted)return {actors:[...actors],authority,outcome};
 const removed=removeReviewedAuraApplication(actors,encounter,tiles,authority.groups,app,entry.bindings);
 const settled=settleReviewedAuraBoundary(removed.actors,encounter,tiles,{...authority,groups:removed.groups,applications:authority.applications.filter(e=>e!==entry)});
 return {...settled,outcome};
}
