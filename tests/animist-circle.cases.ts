import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';

import {apparitionAuthority,apparitionStateIssue,circleIssue,applyCircleChange,CIRCLE_OF_SPIRITS} from '../src/lib/rules/integration/animistCircle';
import type {Combatant} from '../src/types/pf2e';
{
 const draft=createRecommendedDraft('Animist',1);
 const lit=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:'Liturgist'}:c)});
 const authority=apparitionAuthority(lit)!;assert.ok(authority);
 assert.equal(lit.focusPointsMax,2);
 const actor:Combatant={id:'comb-pc-'+lit.id,sourceCharacterId:lit.id,name:lit.name,side:'pc',className:'Animist',level:1,
  vision:'normal',x:0,y:0,zFt:0,maxHp:20,currentHp:20,tempHp:0,ac:15,speedFt:25,perception:5,initiative:10,
  saves:{fortitude:5,reflex:5,will:5},skills:{},weapons:[],hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,
  hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],
  sneakAttackDice:0,reactionAvailable:true,attacksThisTurn:0,heroPoints:0,tokenColor:'#fff',subtitle:'Animist',defeated:false,
  feats:lit.feats,conditions:[],animistApparitions:lit.animistApparitions,focusSpells:lit.focusSpells,focusPointsCurrent:1,focusPointsMax:2,actionsRemaining:2};
 const next=authority.ids[1],clock={encounterId:'circle',round:1};
 assert.equal(circleIssue(actor,next,clock,actor.id),undefined);
 assert.ok(circleIssue(actor,'foreign',clock,actor.id));
 assert.ok(circleIssue({...actor,feats:[]},next,clock,actor.id));
 assert.ok(circleIssue(actor,next,clock,'another-turn-owner'));
 assert.ok(circleIssue(actor,authority.ids[0],clock,actor.id));
 const changed=applyCircleChange([actor],{id:'circle:1',type:'class.primary-apparition',entityId:actor.id,source:{id:CIRCLE_OF_SPIRITS,kind:'feat',name:'Circle of Spirits'},data:{primary:next,...clock}})[0];
 assert.equal(changed.animistApparitions?.[0],next);assert.equal(changed.focusPointsCurrent,1);
 assert.notEqual(changed.focusSpells?.[0].publishedSpellSourceId,actor.focusSpells?.[0].publishedSpellSourceId);
 assert.equal(apparitionStateIssue(changed,authority),undefined);
 assert.ok(apparitionStateIssue({...changed,focusSpells:actor.focusSpells},authority));
 assert.ok(circleIssue(changed,authority.ids[0],clock,actor.id));
 assert.equal(circleIssue(changed,authority.ids[0],{...clock,round:2},actor.id),undefined);
}

import {ownsShamanPractice,SPIRIT_FAMILIAR,shamanEnhancedFamiliar} from '../src/lib/animistPractices';
import {familiarAbilityCountFor} from '../src/lib/restTracking';
import {familiarOwnerStatistics} from '../src/lib/characterCompanionStats';
import {reconcileClassFamiliarGrant} from '../src/lib/pf2eCompanions';
for(const level of [1,2,5]){
 const draft=createRecommendedDraft('Animist',level);
 const pc=buildCharacterSheetFromDraft({...draft,attachCompanion:false,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:'Shaman'}:c)});
 assert.ok(ownsShamanPractice(pc.className,pc.level,pc.feats));
 assert.equal(pc.companions?.filter(c=>c.kind==='familiar').length,1);
 const fam=pc.companions!.find(c=>c.kind==='familiar')!;
 assert.ok(familiarOwnerStatistics(fam,pc).traits.includes('spirit'));
 assert.equal(familiarAbilityCountFor(pc),level===1?2:4);
 assert.equal(shamanEnhancedFamiliar(pc.className,level,pc.feats).length,0);
 assert.equal(ownsShamanPractice(pc.className,level,pc.feats.filter(f=>f.publishedFeatSourceId!==SPIRIT_FAMILIAR)),false);
 assert.equal(familiarOwnerStatistics(fam,{...pc,feats:[]}).traits.includes('spirit'),false);
 if(level===1){const advanced=reconcileClassFamiliarGrant({...pc,level:2});
 assert.equal(familiarAbilityCountFor(advanced),4);
 assert.equal(advanced.companions?.length,pc.companions?.length);}
}
