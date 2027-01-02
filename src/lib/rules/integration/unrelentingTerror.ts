import type {Combatant} from '../../../types/pf2e';
import {hasScopedEffect,refreshScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';

/** Unrelenting Terror: a creature you frighten is immune to your Demoralize for 1 round, not 10 minutes. A failure keeps the usual immunity. */
const UNRELENTING_TERROR='feats:sErxep5wDeMZt2xS',mark=(ownerId:string,targetId:string)=>({ownerId,targetId,sourceId:UNRELENTING_TERROR,option:'frightened'});
export const markUnrelentingTerror=(actor:Combatant,targetId:string):Combatant=>!ownsPublishedFeat(actor,UNRELENTING_TERROR,['Ancestry'])?actor:
 {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],mark(actor.id,targetId),{kind:'turns',actorId:actor.id,boundary:'end',remaining:2})};
/** As its owner's turn starts, those creatures can be demoralized again. */
export const renewTerror=(actor:Combatant):Combatant=>!actor.demoralizedTargetIds?.some(id=>hasScopedEffect(actor.sourceScopedEffects??[],mark(actor.id,id)))?actor:
 {...actor,demoralizedTargetIds:actor.demoralizedTargetIds.filter(id=>!hasScopedEffect(actor.sourceScopedEffects??[],mark(actor.id,id))),
  sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,UNRELENTING_TERROR)};
