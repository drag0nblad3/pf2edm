import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';

import {apparitionAuthority,apparitionStateIssue,circleIssue,applyCircleChange,CIRCLE_OF_SPIRITS} from '../src/lib/rules/integration/animistCircle';
import type {Combatant} from '../src/types/pf2e';
{
 const draft=createRecommendedDraft('Animist',1);
 const lit=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:'Liturgist'}:c)});
 const authority=apparitionAuthority(lit)!;assert.ok(authority);
 assert.equal(lit.focusPointsMax,2);
 const actor={id:'comb-pc-'+lit.id,sourceCharacterId:lit.id,side:'pc',className:'Animist',level:1,feats:lit.feats,conditions:[],animistApparitions:lit.animistApparitions,focusSpells:lit.focusSpells,focusPointsCurrent:1,focusPointsMax:2,actionsRemaining:2} as Combatant;
 const next=authority.ids[1],clock={encounterId:'circle',round:1};
 assert.equal(circleIssue(actor,next,clock,actor.id),undefined);
 assert.ok(circleIssue(actor,'foreign',clock,actor.id));
 const changed=applyCircleChange([actor],{id:'circle:1',type:'class.primary-apparition',entityId:actor.id,source:{id:CIRCLE_OF_SPIRITS,kind:'feat',name:'Circle of Spirits'},data:{primary:next,...clock}})[0];
 assert.equal(changed.animistApparitions?.[0],next);assert.equal(changed.focusPointsCurrent,1);
 assert.notEqual(changed.focusSpells?.[0].publishedSpellSourceId,actor.focusSpells?.[0].publishedSpellSourceId);
 assert.equal(apparitionStateIssue(changed,authority),undefined);
 assert.ok(apparitionStateIssue({...changed,focusSpells:actor.focusSpells},authority));
 assert.ok(circleIssue(changed,authority.ids[0],clock,actor.id));
 assert.equal(circleIssue(changed,authority.ids[0],{...clock,round:2},actor.id),undefined);
}
