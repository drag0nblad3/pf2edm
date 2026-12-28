import {ownsForcedEntry} from './pryingTools';
import {oiledLockDegrees,oiledLockModifiers} from '../effects/compiledUtilityOils';
import {heritageAthleticsDegree} from '../../ancestryHeritageRules';
import {practicedBrawn,strixDefenderCheckModifiers} from '../../ancestryCombatPassives';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat,matchesAncestrySelection} from '../../ancestryFeatSlots';
import {ancestrySocialModifiers,ownsEmpathyIncarnate} from '../../ancestrySocialPassives';
import {hazardPerceptionRank} from './hazardChecks';
import {ownsLowLevelSource,contextualLowLevelSkillModifiers,exhortFaithfulEligible,concealThieveryAllowed,loreMatchesSubject} from './lowLevelSkillFeats';
import {authoredCreatureModifiers} from '../combat/creatureContextClassFeats';
import {socialClassFeatModifiers} from './classFeatSocialChecks';
import {bardAuthoredPerformance} from '../integration/bardFeatures';
import {isDniFeat} from '../../compendium/contentDni';
import {preparedCommanderLoreSource} from '../integration/commanderTacticAuthority';
import {ownedArchetypeGrant,archetypeSocialCheckModifiers} from '../imports/archetypeGrants';
import {effectiveExplorationSkillRank,explorationTemporaryLores} from '../integration/temporaryMutagenSkills';
import type {CharacterSheet,ExplorationHotspot,SkillKey} from '../../../types/pf2e';
import type {ToolkitKind,OwnedToolkit} from '../../equipmentToolkits';
import {canAttemptSkillAction,trainedActionAccessModifiers} from './skillActionAccess';
import links from '../../../data/compendium/feats-source-links.json';
import type {NumericModifier} from '../resolution/modifiers';
import type {DegreeAdjustment} from '../resolution/checks';
import {terrainExpertiseChoice,loreIdentity} from './skillTrainingFeats';
import {skillOutcomeContributions,skillOutcomeRuleBindings} from './skillOutcomeRules';
import {withOwnedDegrees} from '../imports/ownedCheckRules';

export const authoredSkillSources={"numericalWriting":"feats:0N8TtGSk5enoLBZ8","terrainExpertise":"feats:4tTkRyOQ0VuRBac3","trackFullSpeed":"feats:urQZwmzg2kS53vd5","faithTenets":"feats:x7EMZNMavris2aHY","identifyDegree":"feats:XmF4q4rzKWg55vG4"} as const;

type Rank=0|2|4|6|8;
type Choice={ancestry?:{trait:string;feat:string};skill:SkillKey;minimumRank:Rank;source?:string;minimumLevel?:number;requiresRanks?:readonly {skill:SkillKey;rank:Rank}[]};
type LoreSubstitution={name:string;source:string;bonusRankSkill?:SkillKey};
type ActionRule={loreSubstitution?:LoreSubstitution;skills:readonly SkillKey[];minimumRank:0|2;label:string;toolkit?:ToolkitKind;allowAlternateLore?:boolean;requiresSource?:string;substitutions?:readonly Choice[]};
const traditions=['arcana','nature','occultism','religion'] as const;
const reverseEngineerSource='feats:Na1qfHd6AFAXoN1A';
const reverseEngineer={skill:'crafting',minimumRank:2,source:reverseEngineerSource,minimumLevel:2} as const;
function classChoiceAllowed(actor:CharacterSheet,choice:Choice):boolean{
 if(choice.ancestry&&(!choice.source||!matchesAncestryFeat([choice.ancestry.trait],actor.ancestry,actor.heritage)||!ownedFixedAncestrySource(actor.feats,actor.level,{feat:choice.ancestry.feat,sourceId:choice.source},links.revision)))return false;
 if(choice.source!==reverseEngineerSource)return true;
 return actor.className.trim().toLowerCase()==='inventor'&&!isDniFeat('Reverse Engineer',reverseEngineerSource)&&
  actor.feats.some(f=>f.category==='Class'&&ownsActionSource({...actor,feats:[f]},reverseEngineerSource,2));
}
const sevenChanges={skill:'performance',minimumRank:0,source:'feats:sleWJp0dtIuZ3DPq',ancestry:{trait:'kitsune',feat:'Seven Changes Performance'}} as const;
const primalDirection={skill:'nature',minimumRank:0,source:'feats:XAsPe0mfxfQpgvCR',ancestry:{trait:'dragonblood',feat:'Primal Dragonblood'}} as const;
const decisiveSwimmer={skill:'athletics',minimumRank:2,source:'feats:QyZ1cheU54Gag800',ancestry:{trait:'athamaru',feat:'Decisive Swimmer'}} as const;
const songOfAbundance={skill:'performance',minimumRank:0,source:'feats:cCSs8U55IaaDrZiJ',ancestry:{trait:'faun',feat:'Song of Abundance'}} as const;
const cityScavenger={feat:'City Scavenger',sourceId:'feats:g388ImzpenYBoiEF'};
const citySurvival={skill:'survival',minimumRank:0,source:cityScavenger.sourceId,ancestry:{trait:'goblin',feat:cityScavenger.feat}} as const;
const ownsCityScavenger=(actor:CharacterSheet)=>matchesAncestryFeat(['goblin'],actor.ancestry,actor.heritage)&&!!ownedFixedAncestrySource(actor.feats,actor.level,cityScavenger,links.revision);
const urbanJungle={feat:'Urban Jungle',sourceId:'feats:qXBSXhgQYY1wVtya'};
const urbanTrack=(h:ExplorationHotspot,actor:CharacterSheet)=>h.inSettlement===true&&matchesAncestryFeat(['awakened-animal'],actor.ancestry,actor.heritage)&&(ownedFixedAncestrySource(actor.feats,actor.level,urbanJungle,links.revision)?.level??0)>=5;
const urbanSociety={skill:'society',minimumRank:2,source:urbanJungle.sourceId,minimumLevel:5,ancestry:{trait:'awakened-animal',feat:urbanJungle.feat}} as const;
const socialCamouflage={skill:'deception',minimumRank:0,source:'feats:ttgv3PPCJLeI5pUL',ancestry:{trait:'vishkanya',feat:'Social Camouflage'}} as const;
const naturalEnvironment=(h:ExplorationHotspot)=>!!h.terrain&&h.inSettlement!==true;
const tricksterRequest={skill:'deception',minimumRank:0,source:'feats:b3IZNsY9nQR8u3Y5',ancestry:{trait:'fadrim',feat:'Trickster Fadrim'}} as const;
const courtly={skill:'society',minimumRank:2,source:'feats:JtjnFsOToBLnSRO9'} as const;
const unified={skill:'arcana',minimumRank:8,source:'feats:hrq3NOpS6148aVY1',minimumLevel:15} as const;
const deceptiveWorship={skill:'occultism',minimumRank:2,source:'feats:r7cgrrHh75R8UEqN'} as const;
const schooledInSecrets={skill:'occultism',minimumRank:2,source:'feats:lEgYzFHransLkSvI'} as const;
const gleanSource='feats:WeQGWvlWdeLeOlCN',odditySource='feats:hDGosy2ZTwnyctEP',stifleSource='feats:TZDQM59QbGDLheEM';
const contractLore={name:'legal',source:'feats:BujTSrQI7o0dZolY',bonusRankSkill:'diplomacy'} as const;
const performer={skill:'performance',minimumRank:2,source:'feats:xqAdXRd2gSQcqp5E'} as const;
export const actionRequirements:Record<NonNullable<ExplorationHotspot['checkAction']>,ActionRule>={
 'recall-knowledge-material-taste':{skills:['nature'],minimumRank:0,label:'Recall Knowledge (taste)'},
 'recall-knowledge-creature':{skills:['arcana','nature','occultism','religion','society'],minimumRank:0,label:'Recall Knowledge (creature)',allowAlternateLore:true},
 'recall-knowledge-ancient-history':{skills:['arcana','nature','occultism','religion','society'],minimumRank:0,label:'Recall Knowledge (ancient history)',allowAlternateLore:true},
 climb:{skills:['athletics'],minimumRank:0,label:'Climb'},
 'sense-direction':{skills:['survival'],minimumRank:0,label:'Sense Direction'},
 subsist:{skills:['society','survival'],minimumRank:0,label:'Subsist'},
 'cover-tracks':{skills:['survival'],minimumRank:2,label:'Cover Tracks'},
 reorient:{skills:['survival'],minimumRank:0,label:'Reorient'},
 // Explicit context: object without an easy grip.
 'force-open-pry':{skills:['athletics'],minimumRank:0,label:'Force Open (pry)'},
 'disable-a-device':{skills:['thievery'],minimumRank:2,label:'Disable a Device',toolkit:'thievery',substitutions:[reverseEngineer,{skill:'crafting',minimumRank:6,source:'feats:TkCy7jZUjhD8IypE',minimumLevel:7}]},
 'pick-a-lock':{skills:['thievery'],minimumRank:2,label:'Pick a Lock',toolkit:'thievery',allowAlternateLore:true,substitutions:[reverseEngineer,{skill:'crafting',minimumRank:6,source:'feats:TkCy7jZUjhD8IypE',minimumLevel:7}]},
 'make-impression':{skills:['diplomacy'],minimumRank:0,label:'Make an Impression',substitutions:[performer]},
 'make-impression-negotiation':{skills:['diplomacy'],minimumRank:0,label:'Make an Impression (negotiation)',substitutions:[performer],loreSubstitution:contractLore},
 'request-negotiation':{skills:['diplomacy'],minimumRank:0,label:'Request (negotiation)',loreSubstitution:contractLore,substitutions:[tricksterRequest,{skill:'deception',minimumRank:4,source:'feats:bmtf49jRKBCfdC5W',minimumLevel:2,requiresRanks:[{skill:'diplomacy',rank:4}]}]},
 'make-impression-noble':{skills:['diplomacy'],minimumRank:0,label:'Make an Impression',substitutions:[performer,courtly]},
 'impersonate-simple':{skills:['deception'],minimumRank:0,label:'Impersonate',allowAlternateLore:true},
 'impersonate-noble-simple':{skills:['deception'],minimumRank:0,label:'Impersonate',substitutions:[courtly]},
 // Typical worshipper only; the Lie context must be a membership claim while impersonating.
 'impersonate-faith':{skills:['deception'],minimumRank:0,label:'Impersonate',substitutions:[deceptiveWorship]},
 'lie-faith-membership':{skills:['deception'],minimumRank:0,label:'Lie',substitutions:[deceptiveWorship,{skill:'diplomacy',minimumRank:4,source:'feats:bmtf49jRKBCfdC5W',minimumLevel:2,requiresRanks:[{skill:'deception',rank:4}]}]},
 'impersonate-secret-society':{skills:['deception'],minimumRank:0,label:'Impersonate',substitutions:[schooledInSecrets]},
 'gather-information-secret-society':{skills:['diplomacy'],minimumRank:0,label:'Gather Information',substitutions:[schooledInSecrets,{skill:'society',minimumRank:2,source:'feats:X2jGFfLU5qI5XVot'}]},
 'decipher-writing-religious':{skills:['religion'],minimumRank:2,label:'Decipher Writing'},
 'recall-knowledge-faith-tenets':{skills:['religion'],minimumRank:0,label:'Recall Knowledge'},
 'extinguish-nonmagical-fire':{skills:['nature','survival','athletics'],minimumRank:0,label:'Extinguish fire'},
 // Author verifies the mental, fortune/misfortune or revelation-family trait.
 'identify-magic-oddity':{skills:traditions,minimumRank:2,label:'Identify Magic',substitutions:[{skill:'occultism',minimumRank:2,source:odditySource},unified]},
 // Glimpsed/reversed writing is not an ordinary deciphering opportunity.
 'decipher-writing-glimpsed':{skills:['society'],minimumRank:2,label:'Decipher Writing',requiresSource:gleanSource},
 'recall-knowledge-forensic':{skills:['medicine'],minimumRank:0,label:'Forensic examination'},
 'recall-knowledge-oddity':{skills:traditions,minimumRank:0,label:'Recall Knowledge',substitutions:[{skill:'occultism',minimumRank:2,source:odditySource}]},
 // Author establishes a familiar settlement and the higher Recall Knowledge DC.
 'recall-knowledge-local-rumor':{skills:['society'],minimumRank:2,label:'Recall Knowledge (local rumor)',requiresSource:'feats:X2jGFfLU5qI5XVot'},
 'track-full-speed':{skills:['survival'],minimumRank:2,label:'Track at full Speed',requiresSource:authoredSkillSources.trackFullSpeed},
 'decipher-writing-numerical':{skills:['arcana','occultism','religion','society'],minimumRank:2,label:'Decipher Writing (numerical)',allowAlternateLore:true,substitutions:[{skill:'occultism',minimumRank:2,source:'feats:CR23F2O59fc70RXM',minimumLevel:4},{skill:'religion',minimumRank:2,source:'feats:CR23F2O59fc70RXM',minimumLevel:4}]},
 'decipher-writing-sealed':{skills:['society'],minimumRank:2,label:'Decipher Writing (sealed letter)',requiresSource:gleanSource},
 'conceal-object-passive':{skills:['stealth'],minimumRank:0,label:'Conceal an Object'},
 'survey-wildlife':{skills:['survival'],minimumRank:2,label:'Survey Wildlife',requiresSource:'feats:tGIXuk0XeWmG04CX'},
 'gather-information':{skills:['diplomacy'],minimumRank:0,label:'Gather Information',substitutions:[{skill:'society',minimumRank:2,source:'feats:X2jGFfLU5qI5XVot'}]},
 request:{skills:['diplomacy'],minimumRank:0,label:'Request',substitutions:[tricksterRequest,{skill:'deception',minimumRank:4,source:'feats:bmtf49jRKBCfdC5W',minimumLevel:2,requiresRanks:[{skill:'diplomacy',rank:4}]}]},
 coerce:{skills:['intimidation'],minimumRank:0,label:'Coerce'},
 'sense-motive':{skills:[],minimumRank:0,label:'Sense Motive'},
 seek:{skills:[],minimumRank:0,label:'Seek'},
 'detect-shapechanged-disguise':{skills:[],minimumRank:0,label:'Seek'},
 lie:{skills:['deception'],minimumRank:0,label:'Lie',substitutions:[{skill:'diplomacy',minimumRank:4,source:'feats:bmtf49jRKBCfdC5W',minimumLevel:2,requiresRanks:[{skill:'deception',rank:4}]}]},
 perform:{skills:['performance'],minimumRank:0,label:'Perform',substitutions:[{skill:'acrobatics',minimumRank:2,source:'feats:f0faBEUPtspdutKx'}]},
 'identify-magic':{skills:traditions,minimumRank:2,label:'Identify Magic',substitutions:[unified]},
 'identify-magic-item':{skills:traditions,minimumRank:2,label:'Identify Magic',substitutions:[{skill:'crafting',minimumRank:2,source:'feats:voYr7ygVcWmlg1f4'},unified]},
 'decipher-writing':{skills:['arcana','occultism','religion','society'],minimumRank:2,label:'Decipher Writing',substitutions:[{skill:'occultism',minimumRank:2,source:'feats:CR23F2O59fc70RXM',minimumLevel:4},{skill:'religion',minimumRank:2,source:'feats:CR23F2O59fc70RXM',minimumLevel:4}]},
 track:{skills:['survival'],minimumRank:2,label:'Track',allowAlternateLore:true},
 'track-settlement':{skills:['survival'],minimumRank:2,label:'Track',substitutions:[
 {skill:'diplomacy',minimumRank:2,source:'feats:IyJyZ1VQxS58Nk6V',minimumLevel:2},
 {skill:'society',minimumRank:2,source:'feats:IyJyZ1VQxS58Nk6V',minimumLevel:2}]},
};
// Special authoring contexts narrow permissions; they do not create new game actions.
const contextualBaseActions:Partial<Record<NonNullable<ExplorationHotspot['checkAction']>,NonNullable<ExplorationHotspot['checkAction']>>>={
 'impersonate-faith':'impersonate-simple','lie-faith-membership':'lie','impersonate-secret-society':'impersonate-simple',
 'make-impression-negotiation':'make-impression','request-negotiation':'request','decipher-writing-numerical':'decipher-writing',
 'gather-information-secret-society':'gather-information','decipher-writing-religious':'decipher-writing',
 'identify-magic-oddity':'identify-magic','decipher-writing-glimpsed':'decipher-writing','decipher-writing-sealed':'decipher-writing','track-full-speed':'track',
};
export function baseAuthoredSkillAction(action:ExplorationHotspot['checkAction']){
 return action===undefined?undefined:contextualBaseActions[action]??action;
}
export function ownsActionSource(actor:Pick<CharacterSheet,'level'>&Partial<Pick<CharacterSheet,'feats'>>,source:string,minimumLevel=1){
 return actor.level>=minimumLevel&&actor.feats?.some(f=>f.level>=minimumLevel&&f.level<=actor.level&&
 (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):
 (f.publishedFeatSourceId??f.id)===source))===true;
}
export function authoredSkillChoices(h:ExplorationHotspot,actor:CharacterSheet,kit:OwnedToolkit|undefined):SkillKey[]{
 if(!h.skill)return [];
 if(!h.checkAction)return actor.skills?.[h.skill]?[h.skill]:[];
 const rule=actionRequirements[h.checkAction];
 if(!rule||rule.toolkit&&!kit||rule.requiresSource&&!(h.checkAction==='track-full-speed'&&urbanTrack(h,actor))&&(!ownsActionSource(actor,rule.requiresSource)||(h.checkAction!=='track-full-speed'&&!h.isSecret)||(effectiveExplorationSkillRank(actor,h.skill)??0)<rule.minimumRank))return [];
 const action=baseAuthoredSkillAction(h.checkAction);
 const bardAction=action==='make-impression'||action==='make-impression-noble'?'make-an-impression':
  action==='impersonate-simple'||action==='impersonate-noble-simple'?'impersonate':action;
 const performance=bardAction&&bardAuthoredPerformance({side:'pc',className:actor.className,level:actor.level,feats:actor.feats,playerSubclass:actor.subclass,playerSpecials:actor.specials},bardAction,h.skill);
 // These substitutions require the actual action and, for wilderness navigation,
 // a declared natural environment rather than a generic settlement check.
 const scholastic=ownedArchetypeGrant({...actor,side:'pc'},'scholasticIdentification')&&(effectiveExplorationSkillRank(actor,'society')??0)>=6;
 const ancestryChoices:Choice[]=[
  ...(scholastic&&(action==='decipher-writing'||(action==='identify-magic'||action==='identify-magic-item')&&h.culturalSignificance===true)?[{skill:'society',minimumRank:6} as const]:[]),
  ...(['track','track-settlement','track-full-speed'].includes(h.checkAction)&&urbanTrack(h,actor)?[urbanSociety]:[]),
  ...(action==='gather-information'&&h.inSettlement===true&&h.socialContext?.localResidentActorIds?.includes(actor.id)?[socialCamouflage]:[]),
  ...(action==='request'&&h.socialContext?.settlingDisputeWithPerson===true&&h.targetTraits?.some(t=>['aquatic','amphibious'].includes(t.trim().toLowerCase()))?[decisiveSwimmer]:[]),
  ...(['impersonate-simple','impersonate-noble-simple','impersonate-faith','impersonate-secret-society'].includes(action??'')?[sevenChanges]:[]),
  ...((action==='sense-direction'||action==='subsist')&&naturalEnvironment(h)?[primalDirection]:[]),
  ...(action==='subsist'&&naturalEnvironment(h)?[songOfAbundance]:[]),
  ...(action==='subsist'&&h.inSettlement===true?[citySurvival]:[]),
 ];
 // Subsist has a published environment-dependent base statistic. Unknown
 // context does not grant wilderness or settlement access.
 if(action==='subsist'&&!naturalEnvironment(h)&&h.inSettlement!==true)return [];
 const ordinarySkill=action==='subsist'?(h.inSettlement===true?'society':'survival'):h.skill;
 if(action==='cover-tracks'&&h.skill!=='survival')return [];
 const choices:Choice[]=[{skill:ordinarySkill,minimumRank:rule.minimumRank},...ancestryChoices,...(performance?[{skill:'performance',minimumRank:0} as const]:[]),...(rule.substitutions??[]),...(concealThieveryAllowed(actor,h)?[{skill:'thievery',minimumRank:2} as const]:[]),...(exhortFaithfulEligible(actor,h)?[{skill:'religion',minimumRank:4} as const]:[])];
 return [...new Set(choices.filter(c=>actor.skills?.[c.skill]&&classChoiceAllowed(actor,c)&&
  (c.requiresRanks??[]).every(r=>(effectiveExplorationSkillRank(actor,r.skill)??0)>=r.rank)&&
  (c.source?((effectiveExplorationSkillRank(actor,c.skill)??0)>=c.minimumRank&&ownsActionSource(actor,c.source,c.minimumLevel)):!c.minimumRank||canAttemptSkillAction(actor,effectiveExplorationSkillRank(actor,c.skill),c.minimumRank))).map(c=>c.skill))];
}
/** An exact owned source can authorize a specific trained Lore statistic in an authored context.
 * Ordinary alternate-Lore routes remain independent of this feat permission.
 */
/** A shared typed modifier for deciphering, independent of the chosen statistic. */
function cipherModifiers(actor:CharacterSheet,action:ReturnType<typeof baseAuthoredSkillAction>):NumericModifier[]{
 const grant=action==='decipher-writing'&&(actor.skills.society?.profRank??0)>=4&&ownedArchetypeGrant({...actor,side:'pc'},'multilingualCipher');
 return grant?[{source:grant.sourceId,type:'circumstance',value:1}]:[];
}
export function authoredLoreSubstitution(h:ExplorationHotspot,actor:CharacterSheet){
 const action=baseAuthoredSkillAction(h.checkAction);
 // A source-gated special opportunity (e.g. Glean Contents) is not a
 // generic Decipher Writing check. Do not bypass its separate access gate.
 const ordinary=h.checkAction&&!actionRequirements[h.checkAction]?.requiresSource;
 const owner={...actor,side:'pc' as const};
 if(ordinary&&action==='make-impression'&&h.socialContext?.militaryProfessional===true&&
   explorationTemporaryLores(actor).some(l=>loreIdentity(l.name)==='games'&&loreMatchesSubject(actor,l,'warfare')))
  return {name:'games',modifiers:[] as NumericModifier[]};
 if(h.skill&&ordinary&&action==='decipher-writing'&&ownedArchetypeGrant(owner,'orthographicMastery')&&
   actor.lores.filter(l=>loreIdentity(l.name)==='loremaster'&&l.profRank>=2).length===1)
  return {name:'loremaster',modifiers:cipherModifiers(actor,action)};

 if(actor.source==='builder'&&h.skill==='athletics'&&h.checkAction==='climb'&&preparedCommanderLoreSource(actor,'climb'))return {name:'warfare',modifiers:[] as NumericModifier[]};
 const rule=h.checkAction&&actionRequirements[h.checkAction]?.loreSubstitution;
 if(!rule||!ownsActionSource(actor,rule.source))return;
 const rank=rule.bonusRankSkill?effectiveExplorationSkillRank(actor,rule.bonusRankSkill)??0:0;
 const modifiers:NumericModifier[]=rank>=4?[{source:rule.source,type:'circumstance',value:rank>=8?3:rank>=6?2:1}]:[];
 return {name:rule.name,modifiers};
}
/** Explicit noble context, never inferred from narrative. Normal skill bonuses
 * participate in the same typed stack as other circumstance modifiers. */
/** The same source-owned generic disguise permission is shared by the check and clock. */
export function unassumingLaborerEligible(actor:CharacterSheet,action:ExplorationHotspot['checkAction'],genericLaborer:boolean|undefined,skill:SkillKey|undefined){
 return action==='impersonate-simple'&&genericLaborer===true&&skill==='deception'&&(effectiveExplorationSkillRank(actor,'deception')??0)>=4&&!!ownedArchetypeGrant({...actor,side:'pc'},'unassumingLaborer');
}
export function authoredSkillModifiers(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey):NumericModifier[]{
 const requirement=h.checkAction?actionRequirements[h.checkAction]:undefined;
 const access=skill===h.skill&&requirement&&!requirement.requiresSource?trainedActionAccessModifiers(actor,effectiveExplorationSkillRank(actor,skill),requirement.minimumRank):[];
 const owner={side:'pc' as const,sourceCharacterId:actor.id,playerAncestry:actor.ancestry,playerHeritage:actor.heritage,level:actor.level,feats:actor.feats};
 const orcSocial=aurochsSocialModifiers(h,actor,skill);
 const base=baseAuthoredSkillAction(h.checkAction);
 const languageCipher=base==='decipher-writing'&&(effectiveExplorationSkillRank(actor,'society')??0)>=4&&ownedArchetypeGrant({...actor,side:'pc'},'multilingualCipher');
 const laborer=unassumingLaborerEligible(actor,h.checkAction,h.genericLaborer,skill);
 const spellmaster=(base==='identify-magic'||base==='identify-magic-item')&&
   (effectiveExplorationSkillRank(actor,skill)??0)>=2&&ownedArchetypeGrant({...actor,side:'pc'},'spellmaster');
 const taste:NumericModifier[]=h.checkAction==='recall-knowledge-material-taste'&&h.isSecret===true&&(hazardPerceptionRank(actor)??0)>=6&&ownsLowLevelSource(actor,'feats:fOIUmDGa9gkeCHA0',7,'General')?[{source:'feats:fOIUmDGa9gkeCHA0',type:'circumstance',value:2}]:[];
 return [...taste,...oiledLockModifiers(actor,h.id,h.checkAction,skill),...(skill==='athletics'?practicedBrawn(owner,h.checkAction):[]),...(h.checkAction?strixDefenderCheckModifiers(owner,skill,h.targetTraits):[]),...baseAuthoredSkillModifiers(h,actor,skill),...ancestrySubjectModifiers(h,actor,skill),...(languageCipher?[{source:languageCipher.sourceId,type:'circumstance' as const,value:1}]:[]),...(laborer?[{source:'feats:tHORuuSEUZEE5S1N',type:'circumstance' as const,value:2}]:[]),...(spellmaster?[{source:spellmaster.sourceId,type:'circumstance' as const,value:2}]:[]),...socialClassFeatModifiers(actor,h,skill),...archetypeSocialCheckModifiers(owner,base,skill,h.targetTraits),...authoredCreatureModifiers(actor,skill,h.checkAction,h.targetTraits,!!h.elementalEmpathy),...ancestrySocialModifiers(actor,skill,baseAuthoredSkillAction(h.checkAction),h.targetTraits,h.socialContext),...access,...orcSocial,...contextualLowLevelSkillModifiers(actor,h,skill)];
}
// Aurochs-Headed: source-owned, target-specific social clause only. The
// combat-start initiative penalty needs separate observer/initiative authority.
function aurochsSocialModifiers(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey):NumericModifier[]{
 const source='feats:nTHhkHfAItjrO9d9';
 const impression=['make-impression','make-impression-noble','make-impression-negotiation'].includes(h.checkAction??'');
 if(!(impression&&skill==='diplomacy'||h.checkAction==='coerce'&&skill==='intimidation')||
  !h.targetTraits?.some(t=>t.trim().toLowerCase()==='orc')||
  !(['diplomacy','intimidation'] as const).some(k=>(effectiveExplorationSkillRank(actor,k)??0)>=2)||
  isDniFeat('Aurochs-Headed',source)||!actor.feats.some(f=>f.category==='Skill'&&ownsActionSource({...actor,feats:[f]},source,3)))return [];
 return [{source,type:'circumstance',value:1}];
}
/** Both ordinary Diplomacy and the special animal communication route use
 * this exact source-owned, target-qualified modifier candidate. */
export function sacredWildsImpressionModifiers(actor:CharacterSheet,skill:SkillKey,action:string|undefined,traits:readonly string[]|undefined):NumericModifier[]{
 if(skill!=='diplomacy'||!['make-impression','make-impression-noble'].includes(action??'')||
    !traits?.some(t=>['beast','fey','kami'].includes(t.trim().toLowerCase())))return [];
 const oath=ownedArchetypeGrant({...actor,side:'pc'},'sacredWilds');
 return oath?[{source:oath.sourceId,type:'circumstance',value:2}]:[];
}
/** Explicit authored subjects, not descriptions, creature names, or generic terrain. */
function ancestrySubjectModifiers(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey):NumericModifier[]{
 const tags=new Set(h.targetTraits?.map(t=>t.trim().toLowerCase())??[]);
 const action=baseAuthoredSkillAction(h.checkAction);
 const rows=[
  {feat:'Wilderness Born',sourceId:'feats:uUPc3k9a6gExLOnN',value:1,
   applies:naturalEnvironment(h)&&action==='sense-direction'&&(skill==='survival'||skill==='nature')},
  {feat:'Eye for Masonry',sourceId:'feats:ULa46pgES3yWw3NJ',trait:'minotaur',value:1,
   applies:skill==='athletics'&&action==='force-open-pry'&&tags.has('stone-door')||skill==='thievery'&&action==='disable-a-device'&&tags.has('stone-device')},
  {feat:'Traditional Ways',sourceId:'feats:XMPUFhCUC9OILIJH',trait:'elf',value:2,
   applies:(skill==='nature'||skill==='society')&&(tags.has('kyonin')||tags.has('kyonin-elf'))&&action?.startsWith('recall-knowledge-')===true},
  {feat:'Warren Friend',sourceId:'feats:jmW8aZ5JGH3m6dL6',trait:'ratfolk',value:1,
   applies:skill==='diplomacy'&&action==='gather-information'&&h.inSettlement===true&&h.socialContext?.ratfolkEnclaveContactActorIds?.includes(actor.id)===true},
 ] as const;
 return rows.filter(row=>row.applies&&matchesAncestrySelection({sourceId:row.sourceId,t:'trait' in row?[row.trait]:[]},actor.ancestry,actor.heritage)&&
 !!ownedFixedAncestrySource(actor.feats,actor.level,row,links.revision)).map(row=>({source:row.sourceId,type:'circumstance',value:row.value}));
}
function baseAuthoredSkillModifiers(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey):NumericModifier[]{
 const rank=effectiveExplorationSkillRank(actor,skill)??0;
 // Acrobatic Performer: the bonus requires training in both skills and
 // only applies when actually performing with Acrobatics.
 if(h.checkAction==='perform'&&skill==='acrobatics'&&rank>=2&&(effectiveExplorationSkillRank(actor,'performance')??0)>=2&&
  actor.feats.some(f=>f.category==='Skill'&&ownsActionSource({...actor,feats:[f]},'feats:f0faBEUPtspdutKx'))&&!isDniFeat('Acrobatic Performer','feats:f0faBEUPtspdutKx'))
  return [{source:'feats:f0faBEUPtspdutKx',type:'circumstance',value:1}];
 if(h.checkAction==='subsist'&&(h.inSettlement===true||naturalEnvironment(h))&&
    (skill==='survival'||skill==='society'&&h.inSettlement===true)&&ownsCityScavenger(actor))
  return [{source:cityScavenger.sourceId,type:'circumstance',value:actor.heritage.trim().toLowerCase()==='irongut goblin'?2:1}];
 if(h.checkAction==='decipher-writing-numerical'&&h.isSecret===true&&(effectiveExplorationSkillRank(actor,'society')??0)>=2&&ownsActionSource(actor,authoredSkillSources.numericalWriting))
  return [{source:authoredSkillSources.numericalWriting,type:'circumstance',value:2}];
 const terrain:NumericModifier[]=skill==='survival'&&rank>=2&&h.terrain&&actor.feats?.some(f=>ownsActionSource({...actor,feats:[f]},authoredSkillSources.terrainExpertise)&&terrainExpertiseChoice(f.name,f.extra)===h.terrain)?[{source:authoredSkillSources.terrainExpertise,type:'circumstance',value:1}]:[];
 if(h.checkAction==='track-full-speed'&&!urbanTrack(h,actor)&&skill==='survival'&&rank>=2&&rank<6&&ownsActionSource(actor,authoredSkillSources.trackFullSpeed))
  return [...terrain,{source:authoredSkillSources.trackFullSpeed,type:'untyped',value:-5}];
 if(h.checkAction==='extinguish-nonmagical-fire'&&ownsActionSource(actor,stifleSource)&&(['nature','survival'] as const).some(k=>(effectiveExplorationSkillRank(actor,k)??0)>=2))
  return [...terrain,{source:stifleSource,type:'circumstance',value:2}];
 if((h.checkAction==='identify-magic-oddity'||h.checkAction==='recall-knowledge-oddity')&&skill==='occultism'&&rank>=2&&ownsActionSource(actor,odditySource))
  return [{source:odditySource,type:'circumstance',value:2}];
 if(h.checkAction==='decipher-writing-glimpsed'&&skill==='society'&&rank>=2&&ownsActionSource(actor,gleanSource))
  return [{source:gleanSource,type:'circumstance',value:1}];
 if(h.checkAction==='recall-knowledge-ancient-history'&&h.isSecret===true&&actionRequirements[h.checkAction].skills.includes(skill)&&ownedArchetypeGrant({...actor,side:'pc'},'archaeologist'))
  return [{source:'feats:PRKe5rWYZMZgEpFU',type:'circumstance',value:1}];
 const oath=sacredWildsImpressionModifiers(actor,skill,baseAuthoredSkillAction(h.checkAction),h.targetTraits);
 if(oath.length)return [...terrain,...oath];
 const normal=h.checkAction==='make-impression-noble'?'diplomacy':h.checkAction==='impersonate-noble-simple'?'deception':undefined;
 return skill===normal&&(actor.skills?.society?.profRank??0)>=2&&ownsActionSource(actor,courtly.source)
  ?[...terrain,{source:courtly.source,type:'circumstance',value:1}]:terrain;
}
export function authoredSkillLabel(h:ExplorationHotspot,skill:SkillKey){
 return h.checkAction?skill.charAt(0).toUpperCase()+skill.slice(1)+' · '+actionRequirements[h.checkAction].label:skill;
}
const nativeDegreeSources:ReadonlySet<string>=new Set([...skillOutcomeRuleBindings.map(r=>r.source),authoredSkillSources.identifyDegree,'feats:uwJQUFLymAWtJu1a']);
export function authoredSkillDC(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey,dc:number):number{
 const surcharge=h.socialContext?.outrageousRequestDcIncrease;
 return baseAuthoredSkillAction(h.checkAction)==='request'&&skill==='diplomacy'&&Number.isSafeInteger(surcharge)&&surcharge!>0&&surcharge!<dc&&
  (effectiveExplorationSkillRank(actor,skill)??0)>=6&&ownsActionSource(actor,'feats:KIK2Eza9TK47MEb2',7)?dc-Math.min(2,surcharge!):dc;
}
export function emeraldBoughsEligible(actor:CharacterSheet):boolean{
 const owner={...actor,side:'pc' as const};
 return (effectiveExplorationSkillRank(actor,'society')??0)>=4&&!!ownedArchetypeGrant(owner,'emeraldBoughsAccustomation')&&
  ownedArchetypeGrant(owner,'magaambyan')?.feat.extra?.trim().toLowerCase()==='emerald boughs';
}
export function authoredDegreeAdjustments(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey|undefined):DegreeAdjustment[]{
 if(!h.checkAction||!skill)return [];
 return withOwnedDegrees({...actor,side:'pc'},{kind:'skill',statistic:skill,action:baseAuthoredSkillAction(h.checkAction),targetTraits:h.targetTraits,targetLevel:h.targetLevel,
  rank:effectiveExplorationSkillRank(actor,skill)},nativeDegreeAdjustments(h,actor,skill),nativeDegreeSources);
}
function nativeDegreeAdjustments(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey):DegreeAdjustment[]{
 if(!h.checkAction)return [];
 const rank=effectiveExplorationSkillRank(actor,skill);
 const shared=[...skillOutcomeContributions(actor,baseAuthoredSkillAction(h.checkAction)!,skill,rank).degreeAdjustments.filter(a=>a.source!=='feats:uwJQUFLymAWtJu1a'),...oiledLockDegrees(actor,h.id,h.checkAction,skill)];
 if(h.checkAction==='force-open-pry'&&skill==='athletics'&&ownsForcedEntry(actor))shared.push({source:'feats:uwJQUFLymAWtJu1a',from:'success',to:'criticalSuccess'});
 if(skill==='society'&&emeraldBoughsEligible(actor)){
  const source='feats:EZ24QwnFteLCrgLg';
  if(h.checkAction==='subsist')shared.push({source,from:'success',to:'criticalSuccess'},{source,from:'criticalFailure',to:'failure'});
  else if(h.checkAction.startsWith('recall-knowledge-')&&h.culturalPractices===true)shared.push({source,from:'criticalFailure',to:'failure'});
 }
 const woodcraft={feat:'Woodcraft',sourceId:'feats:Y1bEisU8jVCsIYk3'};
 if(['sense-direction','subsist','cover-tracks'].includes(h.checkAction)&&skill==='survival'&&h.terrain==='forest'&&h.inSettlement!==true&&matchesAncestryFeat(['elf'],actor.ancestry,actor.heritage)&&ownedFixedAncestrySource(actor.feats,actor.level,woodcraft,links.revision)){
  shared.push({source:woodcraft.sourceId,from:'criticalFailure',to:'failure'},{source:woodcraft.sourceId,from:'success',to:'criticalSuccess'});
 }
 const action=baseAuthoredSkillAction(h.checkAction);
 // Reuse the actual heritage/ancestry Climb outcome resolver used in combat.
 if(action==='climb'&&skill==='athletics'&&heritageAthleticsDegree({side:'pc',sourceCharacterId:actor.id,playerAncestry:actor.ancestry,playerHeritage:actor.heritage,level:actor.level,feats:actor.feats},'climb','success')==='criticalSuccess')
  shared.push({source:'ancestry:climb-degree',from:'success',to:'criticalSuccess'});
 const warren={feat:'Warren Navigator',sourceId:'feats:9Orkgjgfx8AILuqD'};
 if(action==='sense-direction'&&skill==='survival'&&matchesAncestryFeat(['ratfolk'],actor.ancestry,actor.heritage)&&ownedFixedAncestrySource(actor.feats,actor.level,warren,links.revision))
  shared.push({source:warren.sourceId,shift:1}); // one step better; chained from/to rows would compound
 const ancestryDegreeRows=[
  {feat:'Spelunker',sourceId:'feats:6ZNSMR0lRSLwBJBe',trait:'shisk',applies:action==='sense-direction'&&skill==='survival',from:'success',to:'criticalSuccess'},
  {feat:'Adroit Manipulation',sourceId:'feats:Ugw1zZStQhg6iz8h',trait:'halfling',applies:action==='pick-a-lock'&&skill==='thievery',from:'success',to:'criticalSuccess'},
  {feat:'Pelagic Aptitude',sourceId:'feats:Y8c8hAyjNAiqgxAO',trait:'azarketi',applies:(action==='sense-direction'||action==='subsist')&&skill==='survival'&&h.terrain==='aquatic'&&h.inSettlement!==true,from:'criticalFailure',to:'failure'},
  {feat:'Earned Glory',sourceId:'feats:nfERPRCITBp970HO',trait:'aiuvarin',applies:['make-impression','make-impression-noble'].includes(action??'')&&skill==='performance'&&h.targetTraits?.some(t=>t.trim().toLowerCase()==='elf')===true,from:'criticalFailure',to:'failure'},
 ] as const;
 for(const row of ancestryDegreeRows)if(row.applies&&matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)&&ownedFixedAncestrySource(actor.feats,actor.level,row,links.revision))
  shared.push({source:row.sourceId,from:row.from,to:row.to});
 const visitor={feat:'Esteemed Visitor',sourceId:'feats:gC5EnlP38t1vTlWt'};
 if(skill==='diplomacy'&&h.inSettlement===true&&['make-impression','make-impression-noble','gather-information'].includes(action??'')&&matchesAncestryFeat(['shoony'],actor.ancestry,actor.heritage)&&ownedFixedAncestrySource(actor.feats,actor.level,visitor,links.revision))
  shared.push({source:visitor.sourceId,from:'criticalFailure',to:'failure'});
 if(skill==='diplomacy'&&ownsEmpathyIncarnate(actor)){
  if(action==='gather-information')shared.push({source:'feats:9USZSLGG4zmdZquw',from:'criticalFailure',to:'failure'});
  if(['make-impression','make-impression-noble','request'].includes(action??'')&&Number.isSafeInteger(h.targetLevel)&&h.targetLevel!>=-1&&h.targetLevel!<actor.level)
   shared.push({source:'feats:9USZSLGG4zmdZquw',from:'success',to:'criticalSuccess'});
 }
 const orienteering={feat:'Natural Orienteering',sourceId:'feats:JC5mUJssZQKslLct'};
 if(['track','track-settlement','sense-direction'].includes(baseAuthoredSkillAction(h.checkAction)??'')&&skill==='survival'&&matchesAncestryFeat(['minotaur'],actor.ancestry,actor.heritage)&&(ownedFixedAncestrySource(actor.feats,actor.level,orienteering,links.revision)?.level??0)>=5)
  shared.push({source:orienteering.sourceId,from:'success',to:'criticalSuccess'});
 // The religious subject is explicitly authored, never inferred from text or from a skill alone.
 if((h.checkAction==='decipher-writing-religious'||h.checkAction==='recall-knowledge-faith-tenets')&&skill==='religion'&&(rank??0)>=2&&ownsActionSource(actor,authoredSkillSources.faithTenets)){
  const source=authoredSkillSources.faithTenets;
  // For an authored faith-tenets check, the shared-faith actor list identifies
  // whose own faith is the subject. Descending order prevents a double upgrade.
  const ownFaith=h.checkAction==='recall-knowledge-faith-tenets'&&h.sameFaithActorIds?.includes(actor.id);
  return [...shared,...(ownFaith?[{source,from:'success',to:'criticalSuccess'},{source,from:'failure',to:'success'}] as const:[]),{source,from:'criticalFailure',to:'failure'}];
 }
 const identification=(baseAuthoredSkillAction(h.checkAction)==='identify-magic'||h.checkAction==='identify-magic-item')&&traditions.some(t=>t===skill)&&ownsActionSource(actor,authoredSkillSources.identifyDegree,2);
 if(!identification)return shared;
 // Secret cursed-item checks with distinct authored critical-success
 // information establish the ordinary-success misidentification outcome.
 const cursedItem=h.checkAction==='identify-magic-item'&&h.isSecret===true&&h.targetTraits?.some(t=>t.trim().toLowerCase()==='curse')&&
  !!h.outcomes.criticalSuccess&&h.outcomes.criticalSuccess!==h.outcomes.success;
 return [...shared,...(cursedItem?[{source:authoredSkillSources.identifyDegree,from:'success' as const,to:'failure' as const}]:[]),
  {source:authoredSkillSources.identifyDegree,from:'criticalFailure',to:'failure'}];
}

export const authoredExistingSkillSources={glean:gleanSource,oddity:odditySource,stifle:stifleSource,courtly:courtly.source} as const;
