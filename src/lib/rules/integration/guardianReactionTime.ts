import type {Combatant} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {grantRestrictedReaction,restrictedReactionEligible,spendRestrictedReaction,type RestrictedReactionPolicy} from './combatReactionDebit';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {ConditionAction} from '../effects/conditions';

const sourceId='class-features:qgEIQPhtEV6d1zB2';
const everReadySource='class-features:uSRq2tneVCknhI0P';
const supportedActions=['actions:vhO1f7oTD2s3Ncg9','reaction:shield-block'] as const;
/** Exact mandatory level-seven acquisition. This is the currently wired
 * subset of Guardian reaction triggers, not a second unrestricted reaction. */
function policy(actor:Combatant,encounterId:string|undefined,kind:'turn'|'initiative'='turn'):RestrictedReactionPolicy|undefined{
 const level=kind==='turn'?7:1,id=kind==='turn'?sourceId:everReadySource;
 if(!encounterId||actor.side!=='pc'||actor.className!=='Guardian'||actor.level<level||actor.masterCombatantId||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return;
 const edge=classLevelFeatureRequirements('Guardian',level)?.find(g=>g.sourceId===id);
 if(!edge||actor.feats?.filter(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===id&&f.level===level&&f.category==='Feature'&&f.actions==='passive'&&!f.isFreeArchetype&&!f.dailyChoice).length!==1)return;
 return {grantorId:actor.id,recipientId:actor.id,sourceId:id,occurrenceId:kind==='turn'?'turn-start':'initiative',actionIds:supportedActions,encounterId,scope:{kind:'recipient-start'}};
}
function shieldPolicy(actor:Combatant,encounterId:string|undefined):RestrictedReactionPolicy|undefined{
 const sourceId='feats:pRqcm5P2ZFihSpVI';
 if(!encounterId||!['champion','fighter'].some(className=>ownsReviewedClassFeat(actor,{source:sourceId,name:'Quick Shield Block',className,level:8},true)))return;
 return {grantorId:actor.id,recipientId:actor.id,sourceId,occurrenceId:'turn-start',actionIds:['reaction:shield-block'],encounterId,scope:{kind:'recipient-start'}};
}
/** The first initiative slot is already starting its turn. Later Guardians
 * have Ever Ready instead of a general reaction before their first turn;
 * level-seven Reaction Time also grants its independent limited reaction. */
export function grantGuardianInitiativeReactions(actor:Combatant,encounterId:string):Combatant{
 const p=policy(actor,encounterId,'initiative');
 if(actor.defeated)return actor;
 if(!p)return actor.firstTurnStarted?grantGuardianTurnReaction(actor,encounterId):actor;
 if(actor.firstTurnStarted)return grantGuardianTurnReaction(actor,encounterId);
 const ready=grantRestrictedReaction({...actor,reactionAvailable:false},p,{encounterId});
 return grantGuardianTurnReaction(ready,encounterId);
}
function eligiblePolicy(actor:Combatant,action:ConditionAction,encounterId:string|undefined){
 const policies=[policy(actor,encounterId,'initiative'),policy(actor,encounterId),shieldPolicy(actor,encounterId)];
 return policies.find(p=>p&&restrictedReactionEligible(actor,action,p,{encounterId:p.encounterId}));
}
/** Called after native start-duration expiry at the authoritative turn boundary. */
export function grantGuardianTurnReaction(actor:Combatant,encounterId:string|undefined):Combatant{
 if(actor.defeated)return actor;
 return [policy(actor,encounterId),shieldPolicy(actor,encounterId)].reduce<Combatant>((a,p)=>p?grantRestrictedReaction(a,p,{encounterId:p.encounterId}):a,actor);
}
export function guardianRestrictedReactionEligible(actor:Combatant,action:ConditionAction,encounterId:string|undefined):boolean{
 return !!eligiblePolicy(actor,action,encounterId);
}
export function spendGuardianRestrictedReaction(actor:Combatant,action:ConditionAction,encounterId:string|undefined):Combatant{
 const p=eligiblePolicy(actor,action,encounterId);
 if(!p)throw Error('Unowned Guardian reaction grant');
 return spendRestrictedReaction(actor,action,p,{encounterId:p.encounterId});
}
