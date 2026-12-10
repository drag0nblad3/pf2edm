import type {CharacterSheet,ExplorationHotspot,SkillKey} from '../../../types/pf2e';
import type {ToolkitKind,OwnedToolkit} from '../../equipmentToolkits';
import {canAttemptSkillAction} from './skillActionAccess';
import links from '../../../data/compendium/feats-source-links.json';
import type {DegreeAdjustment} from '../resolution/checks';
import {skillOutcomeContributions} from './skillOutcomeRules';

type Choice={skill:SkillKey;minimumRank:0|2;source?:string;minimumLevel?:number};
type ActionRule={skills:readonly SkillKey[];minimumRank:0|2;label:string;toolkit?:ToolkitKind;allowAlternateLore?:boolean;substitutions?:readonly Choice[]};
const traditions=['arcana','nature','occultism','religion'] as const;
export const actionRequirements:Record<NonNullable<ExplorationHotspot['checkAction']>,ActionRule>={
 climb:{skills:['athletics'],minimumRank:0,label:'Climb'},
 'disable-a-device':{skills:['thievery'],minimumRank:2,label:'Disable a Device',toolkit:'thievery'},
 'pick-a-lock':{skills:['thievery'],minimumRank:2,label:'Pick a Lock',toolkit:'thievery',allowAlternateLore:true},
 'make-impression':{skills:['diplomacy'],minimumRank:0,label:'Make an Impression',substitutions:[{skill:'performance',minimumRank:2,source:'feats:xqAdXRd2gSQcqp5E'}]},
 'gather-information':{skills:['diplomacy'],minimumRank:0,label:'Gather Information',substitutions:[{skill:'society',minimumRank:2,source:'feats:X2jGFfLU5qI5XVot'}]},
 request:{skills:['diplomacy'],minimumRank:0,label:'Request'},
 coerce:{skills:['intimidation'],minimumRank:0,label:'Coerce'},
 perform:{skills:['performance'],minimumRank:0,label:'Perform',substitutions:[{skill:'acrobatics',minimumRank:2,source:'feats:f0faBEUPtspdutKx'}]},
 'identify-magic':{skills:traditions,minimumRank:2,label:'Identify Magic'},
 'identify-magic-item':{skills:traditions,minimumRank:2,label:'Identify Magic',substitutions:[{skill:'crafting',minimumRank:2,source:'feats:voYr7ygVcWmlg1f4'}]},
 'decipher-writing':{skills:['arcana','occultism','religion','society'],minimumRank:2,label:'Decipher Writing'},
 track:{skills:['survival'],minimumRank:2,label:'Track',allowAlternateLore:true},
 'track-settlement':{skills:['survival'],minimumRank:2,label:'Track',substitutions:[
 {skill:'diplomacy',minimumRank:2,source:'feats:IyJyZ1VQxS58Nk6V',minimumLevel:2},
 {skill:'society',minimumRank:2,source:'feats:IyJyZ1VQxS58Nk6V',minimumLevel:2}]},
};
export function ownsActionSource(actor:CharacterSheet,source:string,minimumLevel=1){
 return actor.level>=minimumLevel&&actor.feats?.some(f=>f.level>=minimumLevel&&f.level<=actor.level&&
 (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):
 (f.publishedFeatSourceId??f.id)===source))===true;
}
export function authoredSkillChoices(h:ExplorationHotspot,actor:CharacterSheet,kit:OwnedToolkit|undefined):SkillKey[]{
 if(!h.skill)return [];
 if(!h.checkAction)return actor.skills?.[h.skill]?[h.skill]:[];
 const rule=actionRequirements[h.checkAction];
 if(!rule||rule.toolkit&&!kit)return [];
 const choices:Choice[]=[{skill:h.skill,minimumRank:rule.minimumRank},...(rule.substitutions??[])];
 return choices.filter(c=>actor.skills?.[c.skill]&&
  (c.source?(actor.skills[c.skill].profRank>=c.minimumRank&&ownsActionSource(actor,c.source,c.minimumLevel)):!c.minimumRank||canAttemptSkillAction(actor,actor.skills[c.skill].profRank,c.minimumRank))).map(c=>c.skill);
}
export function authoredSkillLabel(h:ExplorationHotspot,skill:SkillKey){
 return h.checkAction?skill.charAt(0).toUpperCase()+skill.slice(1)+' · '+actionRequirements[h.checkAction].label:skill;
}
export function authoredDegreeAdjustments(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey|undefined):DegreeAdjustment[]{
 if(!h.checkAction||!skill)return [];
 const shared=skillOutcomeContributions(actor,h.checkAction,skill,actor.skills?.[skill]?.profRank).degreeAdjustments;
 return (h.checkAction==='identify-magic'||h.checkAction==='identify-magic-item')&&traditions.some(t=>t===skill)&&ownsActionSource(actor,'feats:XmF4q4rzKWg55vG4',2)
  ?[...shared,{source:'feats:XmF4q4rzKWg55vG4',from:'criticalFailure',to:'failure'}]:shared;
}
