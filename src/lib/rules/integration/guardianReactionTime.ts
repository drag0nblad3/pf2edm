import type {Combatant} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {grantRestrictedReaction,restrictedReactionEligible,spendRestrictedReaction,type RestrictedReactionPolicy} from './combatReactionDebit';
import type {ConditionAction} from '../effects/conditions';

const sourceId='class-features:qgEIQPhtEV6d1zB2';
const supportedActions=['actions:vhO1f7oTD2s3Ncg9','reaction:shield-block'] as const;
/** Exact mandatory level-seven acquisition. This is the currently wired
 * subset of Guardian reaction triggers, not a second unrestricted reaction. */
function policy(actor:Combatant,encounterId:string|undefined):RestrictedReactionPolicy|undefined{
 if(!encounterId||actor.side!=='pc'||actor.className!=='Guardian'||actor.level<7||actor.masterCombatantId||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return;
 const edge=classLevelFeatureRequirements('Guardian',7)?.find(g=>g.sourceId===sourceId);
 if(!edge||actor.feats?.filter(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===sourceId&&f.level===7&&f.category==='Feature'&&f.actions==='passive'&&!f.isFreeArchetype&&!f.dailyChoice).length!==1)return;
 return {grantorId:actor.id,recipientId:actor.id,sourceId,occurrenceId:'turn-start',actionIds:supportedActions,encounterId,scope:{kind:'recipient-start'}};
}
/** Called after native start-duration expiry at the authoritative turn boundary. */
export function grantGuardianTurnReaction(actor:Combatant,encounterId:string|undefined):Combatant{
 const p=policy(actor,encounterId);
 return p&&!actor.defeated?grantRestrictedReaction(actor,p,{encounterId:p.encounterId}):actor;
}
export function guardianRestrictedReactionEligible(actor:Combatant,action:ConditionAction,encounterId:string|undefined):boolean{
 const p=policy(actor,encounterId);
 return !!p&&restrictedReactionEligible(actor,action,p,{encounterId:p.encounterId});
}
export function spendGuardianRestrictedReaction(actor:Combatant,action:ConditionAction,encounterId:string|undefined):Combatant{
 const p=policy(actor,encounterId);
 if(!p)throw Error('Unowned Guardian reaction grant');
 return spendRestrictedReaction(actor,action,p,{encounterId:p.encounterId});
}
