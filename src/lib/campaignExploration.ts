import {comebackReady,type CheckPlace} from './rules/exploration/courteousComeback';
import {voiceAllowsMindlessSocial} from './rules/combat/creatureContextClassFeats';
import {wornPassiveValue} from './rules/integration/wornResistanceEquipment';
import {socialCheckSequence,resolveSocialCheckSequence} from './rules/exploration/socialCheckSequence';
import { ancestrySocialCheckDC, ancestryAnimalCommunication, ancestryUndeadCommunication, ancestrySocialModifiers, ancestryPlantCommunication } from './ancestrySocialPassives';
import {authoredInvestigationModifiers,authoredInvestigationRecallAdjustments} from './rules/exploration/investigationCases';
import {classFeatTrapDisableRank} from './rules/combat/classFeatPassives';
import {isDniFeat} from './compendium/contentDni';
import {ownsLowLevelSource} from './rules/exploration/lowLevelSkillFeats';
import {borrowFalseCreatureFact,publishedRecallSubject} from './rules/combat/falseRecall';
import {buildTrueAnswer} from './rules/combat/recallAnswers';
import {familiarSkillSupport} from './rules/exploration/familiarSkillSupport';
import {withOwnedDegrees} from './rules/imports/ownedCheckRules';
import {skillOutcomeContributions} from './rules/exploration/skillOutcomeRules';
import {tacticalAcumenLore,passiveConcealResult,loreMatchesSubject} from './rules/exploration/lowLevelSkillFeats';
import {ownedArchetypeGrant,archetypeCheckModifiers,archetypeRecallDegreeAdjustments} from './rules/imports/archetypeGrants';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {ownsBardicLore} from './rules/integration/bardFeatures';
import type {NumericModifier} from './rules/resolution/modifiers';
import {effectiveExplorationSkillRank,explorationTemporaryLores} from './rules/integration/temporaryMutagenSkills';
import {hasIncapacitatingCondition,sessionSkillModifiers,challengePerceptionModifier} from './campaigns/challengeChecks';
import {resolveCheck,evaluateCheckDegree,applyDegreeAdjustments,type DieRoller} from './rules/resolution/checks';
import {assuranceResult} from './rules/exploration/medicineFeats';
import {explorationSkillModifier,selectedExplorationLoreModifier} from './rules/exploration/untrainedImprovisation';
import {resolveContextualFeatCheck} from './rules/imports/runtimeModifiers';
import {loreApplies} from './rules/exploration/loreSubjects';
import {loreAssuranceResult} from './rules/exploration/skillTrainingFeats';
import {emeraldBoughsEligible,ownsActionSource,actionRequirements,authoredSkillChoices,authoredSkillLabel,authoredSkillDC,authoredDegreeAdjustments,authoredSkillModifiers,authoredLoreSubstitution,baseAuthoredSkillAction,sacredWildsImpressionModifiers} from './rules/exploration/authoredSkillActions';
import {ownedToolkit,toolkitCheckModifier} from './equipmentToolkits';
import {ADVENTURERS_KIT_NAME} from '../data/campaigns/adventurersKit';
import {canPryOpen,ownedPryingTool,pryingCheckModifier} from './rules/exploration/pryingTools';
import type { SqueezeProgress } from './rules/exploration/squeeze';
import type { CharacterSheet, ExplorationHotspot, ExplorationScene, OptionalPuzzle, DialogueOption, SkillKey } from '../types/pf2e';
export const normalizeLore = (name: string) => name.trim().toLowerCase().replace(/\s+lore$/, '').replace(/^lore[: ]+/, '');
export type ExplorationCheck = { actor: CharacterSheet; label: string; modifier: number; dc: number; actionSkill?:SkillKey; /** The skill rolled, whatever the task. */ rolledSkill?:SkillKey; actionLore?:{name:string;rank:number}; socialSequence?:ReturnType<typeof socialCheckSequence> };
export const requiresExplorationCheck=(hotspot:ExplorationHotspot)=>!!(hotspot.skill||hotspot.alternateLore||hotspot.animalEmpathy||hotspot.isSecret||hotspot.checkAction);
/** Explicit authoring establishes the action context, not generic prose. */
const validUndeadContext=(h:ExplorationHotspot)=>{
 const tags=new Set(h.targetTraits?.map(t=>t.trim().toLowerCase())??[]),context=h.undeadEmpathy;
 if(!context)return !(tags.has('undead')&&tags.has('mindless')&&['make-impression','make-impression-noble','request','make-impression-negotiation','request-negotiation'].includes(h.checkAction??''));
 return tags.has('undead')&&tags.has('mindless')&&context.willingToListen===true&&h.skill==='diplomacy'&&
  (h.checkAction==='make-impression'||h.checkAction==='request'&&context.simpleRequest===true)&&
  (context.controllerLevel===undefined||Number.isSafeInteger(context.controllerLevel)&&context.controllerLevel>=-1)&&
  !h.alternateLore&&!h.animalEmpathy&&!h.squeeze&&!h.utilitySpell;
};
const perceptionAction=(action:ExplorationHotspot['checkAction'])=>action==='sense-motive'||action==='seek'||action==='detect-shapechanged-disguise';
const mindlessElemental=(h:ExplorationHotspot)=>h.targetTraits?.some(t=>t.trim().toLowerCase()==='elemental')&&h.targetTraits.some(t=>t.trim().toLowerCase()==='mindless');
const validElementalContext=(h:ExplorationHotspot)=>{
 const social=['make-impression','make-impression-noble','make-impression-negotiation','request','request-negotiation'].includes(h.checkAction??'');
 if(!h.elementalEmpathy)return !(mindlessElemental(h)&&social);
 return mindlessElemental(h)&&h.skill==='diplomacy'&&!h.alternateLore&&!h.animalEmpathy&&!h.undeadEmpathy&&!h.squeeze&&!h.utilitySpell&&
  (h.checkAction==='make-impression'||h.checkAction==='request'&&h.elementalEmpathy.simpleRequest===true);
};
// Channel Elements is at will: a kineticist who keeps no aura up still
// channels for this authored interaction.
const elementalCommunication=(actor:CharacterSheet,h:ExplorationHotspot)=>!h.elementalEmpathy||voiceAllowsMindlessSocial({...actor,side:'pc',playerSpecials:actor.specials,kineticAuraActive:true},h.targetTraits,h.checkAction,h.elementalEmpathy.simpleRequest===true);
const validActionContext=(h:ExplorationHotspot)=>validUndeadContext(h)&&validElementalContext(h)&&
 (h.checkAction!=='conceal-object-passive'||h.isSecret===true&&typeof h.concealObject?.small==='boolean'&&typeof h.concealObject?.lightBulkOrLess==='boolean')&&(perceptionAction(h.checkAction)
 ? h.skill===undefined&&(h.isSecret===true||h.checkAction==='seek')&&!h.alternateLore&&!h.animalEmpathy&&!h.squeeze&&!h.utilitySpell
 : h.checkAction===undefined||
 (Object.hasOwn(actionRequirements,h.checkAction)&&h.skill!==undefined&&actionRequirements[h.checkAction].skills.includes(h.skill)&&
  (h.checkAction!=='recall-knowledge-creature'||h.isSecret===true&&!!h.targetTraits?.length)&&(h.checkAction!=='decipher-writing-numerical'||h.isSecret===true)&&(!h.alternateLore||actionRequirements[h.checkAction].allowAlternateLore===true)&&(!['lie','impersonate-simple','impersonate-noble-simple','recall-knowledge-ancient-history','recall-knowledge-faith-tenets','recall-knowledge-oddity','recall-knowledge-local-rumor','recall-knowledge-forensic','recall-knowledge-material-taste'].includes(baseAuthoredSkillAction(h.checkAction)!)||h.isSecret===true)&&!h.animalEmpathy&&!h.squeeze&&!h.utilitySpell));
function actionToolkit(h:ExplorationHotspot,party:readonly CharacterSheet[]){
 const kind=h.checkAction&&actionRequirements[h.checkAction]?.toolkit;
 return kind?ownedToolkit(party,kind):undefined;
}
const validDc=(dc:number|undefined):dc is number=>Number.isSafeInteger(dc)&&dc!>0;
/** The Ranger feat permits Diplomacy with animals, not arbitrary animal
 * control, hostile-combat pacification, or advanced conversation. */
export function hasRangerAnimalEmpathy(actor:CharacterSheet):boolean{
 return !!ownedArchetypeGrant({...actor,side:'pc'},'sacredWilds')||actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=2&&
  actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&/^animal empathy(?: \(ranger\))?$/i.test(f.name.trim()))===true;
}
/** Druid empathy feats, from Voice of Nature or a feat slot. The printed name is
 * shared with imported ranger rows, so other classes need the exact source. */
export function hasDruidEmpathy(actor:CharacterSheet,kind:'animal'|'plant'):boolean{
 const [name,source]=kind==='animal'?['animal empathy','feats:cg816q76S5otM7yD']:['plant empathy','feats:ahyQpMVDIqhvXkQ4'];
 return actor.feats?.some(f=>f.level<=actor.level&&(f.publishedFeatSourceId===source||
  actor.className?.trim().toLowerCase()==='druid'&&f.name.trim().toLowerCase()===name))===true;
}
/** Use only the actual permanent Loremaster Lore, not temporary study or
 * a second imported row. Special access activities (e.g. Glean Contents)
 * retain their own permission and statistic requirements. */
const ordinaryRecall=(h:ExplorationHotspot)=>h.checkAction==='recall-knowledge-creature'||h.checkAction==='recall-knowledge-ancient-history'||h.checkAction==='recall-knowledge-faith-tenets'||h.checkAction==='recall-knowledge-oddity';
function loremasterCheckLore(h:ExplorationHotspot,actor:CharacterSheet){
 const grant=ordinaryRecall(h)?'loremaster':
   baseAuthoredSkillAction(h.checkAction)==='decipher-writing'&&h.checkAction&&!actionRequirements[h.checkAction].requiresSource?'orthographicMastery':undefined;
 if(!grant||!ownedArchetypeGrant({...actor,side:'pc'},grant))return;
 const rows=actor.lores?.filter(l=>normalizeLore(l.name)==='loremaster')??[];
 return rows.length===1&&[2,4,6,8].includes(rows[0].profRank??0)&&Number.isSafeInteger(rows[0].modifier)?rows[0]:undefined;
}
/** Generic knowledge Lore uses the authored ordinary DC, not a discounted
 * specific-Lore DC or the special access to a restricted examination. */
export function campaignKnowledgeLores(h:ExplorationHotspot,actor:CharacterSheet){
 const choices:{lore:CharacterSheet['lores'][number];modifiers:NumericModifier[]}[]=[];
 const loremaster=loremasterCheckLore(h,actor);
 if(loremaster)choices.push({lore:loremaster,modifiers:[]});
 if(!ordinaryRecall(h))return choices;
 const owner={...actor,side:'pc' as const};
 const add=(name:string,modifiers:NumericModifier[],ranks:readonly number[])=>{
  const rows=actor.lores?.filter(l=>normalizeLore(l.name)===name)??[];
  if(rows.length===1&&ranks.includes(rows[0].profRank??0)&&Number.isSafeInteger(rows[0].modifier))choices.push({lore:rows[0],modifiers});
 };
 if(ownsBardicLore({side:owner.side,className:owner.className,level:owner.level,feats:owner.feats})){
  add('bardic',ownedArchetypeGrant(owner,'loremaster')?[{source:'feats:lyD6eXl4wc7Pq61q',type:'circumstance',value:1}]:[],[2,4]);
 }
 if(ownsReviewedClassFeat(owner,{source:'feats:KlqKpeq5OmTRxVHb',name:'Diverse Lore',className:'thaumaturge',level:1},true)){
  // These general authored topics do not establish a creature, curse or
  // haunt target. Use the printed expanded-topic penalty.
  add('esoteric',[{source:'feats:KlqKpeq5OmTRxVHb',type:'untyped',value:-2}],[2,4,6,8]);
 }
 return choices;
}
/** Owned Lores this task is about, at the lower DC a fitting Lore earns (GM Core), where the author named none of them.
 * Only for plain tasks and Recall Knowledge: other actions say which statistics they take. */
function fittingLores(hotspot:ExplorationHotspot,actor:CharacterSheet){
 const {skill,dc,checkAction:action}=hotspot,recall=action?.startsWith('recall-knowledge')&&actionRequirements[action].allowAlternateLore;
 if(!skill||!validDc(dc)||dc<=2||action&&!recall||hotspot.utilitySpell||hotspot.squeeze||hotspot.animalEmpathy||hotspot.undeadEmpathy||hotspot.elementalEmpathy)return [];
 const text=[recall&&'Recall Knowledge:',hotspot.label,hotspot.description,...recall?hotspot.targetTraits??[]:[]].filter(Boolean).join('. ');
 const lores=explorationTemporaryLores(actor);
 return lores.filter(l=>[2,4,6,8].includes(l.profRank??0)&&l.profRank!>=(hotspot.requiredRank??1)*2&&Number.isSafeInteger(l.modifier)&&loreApplies(l.name,skill,text)&&
  lores.filter(o=>normalizeLore(o.name)===normalizeLore(l.name)).length===1&&!hotspot.alternateLore?.names.some(n=>loreMatchesSubject(actor,l,n))&&!tacticalAcumenLore(actor,l,hotspot.targetTraits)).map(lore=>({lore,dc:dc-2}));
}
/** Shared selection and settlement permission. Explicit plant scenes never
 * inherit Ranger Animal Empathy or an unrelated animal communication feat. */
function creatureCommunication(actor:CharacterSheet,h:ExplorationHotspot){
 const context=h.animalEmpathy;
 if(!context||h.skill!=='diplomacy'||!Number.isFinite(context.minutes)||context.minutes<1||
  !['make-impression','simple-request'].includes(context.action)||!actor.skills?.diplomacy)return;
 if(context.kind==='plant'){
  if(ancestryPlantCommunication(actor,h.targetTraits))return 'Plant Communication';
  return h.targetTraits?.some(t=>/^(plant|fungus)$/i.test(t.trim()))&&hasDruidEmpathy(actor,'plant')?'Plant Empathy':undefined;
 }
 if(context.kind!==undefined&&context.kind!=='animal')return;
 if(ancestryAnimalCommunication(actor,h.targetTraits))return 'Animal Communication';
 return hasRangerAnimalEmpathy(actor)||hasDruidEmpathy(actor,'animal')?'Animal Empathy':undefined;
}
/** The scene as the party sees it: options that wait on a flag stay out of sight until it is set. */
export function revealedScene<T extends {type:string}|undefined>(node:T,flags:readonly string[]):T{
  const scene=node as unknown as ExplorationScene|undefined;
  if(scene?.type!=='exploration'||!scene.hotspots.some(h=>h.requiresFlag&&!flags.includes(h.requiresFlag)))return node;
  return {...scene,hotspots:scene.hotspots.filter(h=>!h.requiresFlag||flags.includes(h.requiresFlag))} as unknown as T;
}
const RANK_NAMES={1:'trained',2:'expert',3:'master',4:'legendary'} as const;
export const requiredRankLabel=(h:ExplorationHotspot)=>`Needs ${RANK_NAMES[h.requiredRank??1]} ${h.skill??'skill'}${h.checkAction==='disable-a-device'?' and a thieves’ toolkit':''}`;
/** Some tasks need more than talent: a trap may ask for an expert or a master. */
export function meetsRequiredRank(actor:CharacterSheet,hotspot:ExplorationHotspot,skill:SkillKey):boolean{
  if(hotspot.requiredRank===undefined)return true;
  const rank=effectiveExplorationSkillRank(actor,skill)??actor.skills[skill]?.profRank??0;
  return classFeatTrapDisableRank({...actor,side:'pc'},hotspot.targetTraits,rank)>=hotspot.requiredRank*2;
}
export function resolveExplorationCheck(hotspot: ExplorationHotspot, party: CharacterSheet[], selectedPcId: string): ExplorationCheck | undefined {
  if(!validActionContext(hotspot))return undefined;
  const actors = selectedPcId === 'auto' ? party : party.filter(pc => pc.id === selectedPcId);
  const checks: ExplorationCheck[] = [];
  const kit=actionToolkit(hotspot,party);
  for (const actor of actors) {
    if(actor.currentHp<=0||hasIncapacitatingCondition(actor)||hotspot.checkAction==='force-open-pry'&&!canPryOpen(actor))continue;
    const investigation=authoredInvestigationModifiers(actor,hotspot.investigationTopicId);
    const creatureRecall=hotspot.checkAction==='recall-knowledge-creature'?archetypeCheckModifiers({...actor,side:'pc'},'recall-knowledge',{target:hotspot.targetTraits}):[];
    if(hotspot.undeadEmpathy&&!ancestryUndeadCommunication(actor)||!elementalCommunication(actor,hotspot))continue;
    if(hotspot.checkAction==='sense-motive'||hotspot.checkAction==='seek'||hotspot.checkAction==='detect-shapechanged-disguise'){
      const modifier=challengePerceptionModifier(actor,hotspot.checkAction,[...investigation,...ancestrySocialModifiers(actor,'perception',hotspot.checkAction,hotspot.targetTraits,hotspot.socialContext)],false,hotspot.targetTraits);
      if(validDc(hotspot.dc)&&Number.isSafeInteger(modifier))checks.push({actor,label:hotspot.checkAction==='sense-motive'?'Perception · Sense Motive':'Perception · Seek',modifier,dc:hotspot.dc});
      continue;
    }
    if(hotspot.animalEmpathy){
      const context=hotspot.animalEmpathy;
      const permission=creatureCommunication(actor,hotspot);
      const action=context.action==='make-impression'?'make-impression':'request';
      if(permission&&validDc(hotspot.dc))
        checks.push({actor,label:'Diplomacy · '+permission,modifier:explorationSkillModifier(actor,'diplomacy',action,{targetTraits:hotspot.targetTraits,extra:[...sessionSkillModifiers(actor,'diplomacy'),...familiarSkillSupport(actor,'diplomacy',context.action==='make-impression'?'make-impression':undefined),...ancestrySocialModifiers(actor,'diplomacy',action,hotspot.targetTraits),...sacredWildsImpressionModifiers(actor,'diplomacy',action,hotspot.targetTraits)]}),dc:ancestrySocialCheckDC(actor,'diplomacy',action,hotspot.dc!),actionSkill:'diplomacy'});
      continue; // Lore and unqualified Diplomacy cannot bypass the permission.
    }
    if(validDc(hotspot.dc))for(const skill of authoredSkillChoices(hotspot,actor,kit)){
      if((hotspot.undeadEmpathy||hotspot.elementalEmpathy)&&skill!=='diplomacy')continue;
      if(!meetsRequiredRank(actor,hotspot,skill))continue;
      const action=baseAuthoredSkillAction(hotspot.checkAction);
      const context={targetTraits:hotspot.targetTraits,performanceSpecialty:hotspot.performanceSpecialty};
      const base=explorationSkillModifier(actor,skill,action,context);
      if(!Number.isSafeInteger(base))continue;
      const support=familiarSkillSupport(actor,skill,action);
      const authored=authoredSkillModifiers(hotspot,actor,skill);
      const contextual=action==='climb'||action==='gather-information'||action==='decipher-writing'||action==='perform'
        ?resolveContextualFeatCheck(actor,action,skill,0).trace.map(t=>t.modifier):[];
      const extra=[...authored,...support,...(skill==='thievery'?authoredInvestigationModifiers(actor,hotspot.investigationTopicId,skill):investigation),...contextual,...creatureRecall];
      const modifiers=[...sessionSkillModifiers(actor,skill),...extra];
      const modifier=action==='force-open-pry'?pryingCheckModifier(actor,undefined,extra):kit
        ?toolkitCheckModifier(actor,skill,kit,extra,action,context)
        :explorationSkillModifier(actor,skill,action,{...context,extra:modifiers});
      const tool=action==='force-open-pry'?ownedPryingTool(actor):undefined;
      const label=authoredSkillLabel(hotspot,skill)+(action==='force-open-pry'?(tool?(tool.bonus?' · Levered crowbar':' · '+ADVENTURERS_KIT_NAME):' · No kit or levered crowbar'):'');
      const dc=authoredSkillDC(hotspot,actor,skill,ancestrySocialCheckDC(actor,skill,action,hotspot.dc));
      const socialSequence=socialCheckSequence(hotspot,actor,skill,dc,modifier,(value,source)=>explorationSkillModifier(actor,skill,action,{...context,extra:[...modifiers,{source,type:'circumstance',value}]}));
      checks.push({actor,label,modifier,dc,rolledSkill:skill,...(hotspot.checkAction?{actionSkill:skill}:{}),...(socialSequence?{socialSequence}:{})});
    }
    if(validDc(hotspot.dc))for(const {lore,modifiers} of campaignKnowledgeLores(hotspot,actor)){
      const modifier=selectedExplorationLoreModifier(actor,lore,baseAuthoredSkillAction(hotspot.checkAction),[...sessionSkillModifiers(actor,'lore'),...investigation,...modifiers,...creatureRecall]);
      checks.push({actor,label:lore.name,modifier,dc:hotspot.dc,actionLore:{name:lore.name,rank:lore.profRank??0}});
    }
    const substitution=authoredLoreSubstitution(hotspot,actor);
    if(substitution&&validDc(hotspot.dc)){
      const lores=explorationTemporaryLores(actor).filter(l=>loreMatchesSubject(actor,l,substitution.name));
      for(const lore of lores.filter(l=>[2,4,6,8].includes(l.profRank??0)&&Number.isSafeInteger(l.modifier)&&lores.filter(x=>normalizeLore(x.name)===normalizeLore(l.name)).length===1)){
        const modifier=selectedExplorationLoreModifier(actor,lore,baseAuthoredSkillAction(hotspot.checkAction),[...sessionSkillModifiers(actor,'lore'),...substitution.modifiers,...investigation]);
        checks.push({actor,label:lore.name,modifier,dc:hotspot.dc,actionLore:{name:lore.name,rank:lore.profRank??0}});
      }
    }
    if (hotspot.alternateLore&&validDc(hotspot.alternateLore.dc)) for (const lore of explorationTemporaryLores(actor)) {
      if (typeof lore.profRank==='number' && lore.profRank > 0 && Number.isSafeInteger(lore.modifier)&&hotspot.alternateLore.names.some(name => loreMatchesSubject(actor,lore,name))) checks.push({ actor, label: lore.name.toLowerCase().endsWith('lore') ? lore.name : lore.name + ' Lore', modifier: selectedExplorationLoreModifier(actor,lore,hotspot.checkAction,[...sessionSkillModifiers(actor,'lore'),...investigation,...creatureRecall]), dc: hotspot.alternateLore.dc,actionLore:{name:lore.name,rank:lore.profRank} });
    }
    for(const {lore,dc} of fittingLores(hotspot,actor)){
      const modifier=selectedExplorationLoreModifier(actor,lore,hotspot.checkAction,[...sessionSkillModifiers(actor,'lore'),...investigation,...creatureRecall]);
      checks.push({actor,label:lore.name,modifier,dc,actionLore:{name:lore.name,rank:lore.profRank??0}});
    }
    // The printed feat makes expert Warfare Lore applicable even when the author did not list it.
    if(hotspot.checkAction==='recall-knowledge-creature'&&validDc(hotspot.dc)&&hotspot.dc>2){
      const lores=explorationTemporaryLores(actor).filter(l=>tacticalAcumenLore(actor,l,hotspot.targetTraits));
      for(const lore of lores.filter(l=>lores.filter(o=>normalizeLore(o.name)===normalizeLore(l.name)).length===1)){
        if(typeof lore.profRank==='number'&&Number.isSafeInteger(lore.modifier)&&!hotspot.alternateLore?.names.some(n=>loreMatchesSubject(actor,lore,n))){
          const modifier=selectedExplorationLoreModifier(actor,lore,'recall-knowledge',[...sessionSkillModifiers(actor,'lore'),...investigation,...creatureRecall]);
          checks.push({actor,label:lore.name,modifier,dc:hotspot.dc-2,actionLore:{name:lore.name,rank:lore.profRank}});
        }
      }
    }
  }
  const guaranteed=(c:ExplorationCheck)=>passiveConcealResult(c.actor,hotspot,c.actionSkill).automaticSuccess?1:0;
  return checks.sort((a,b) => guaranteed(b)-guaranteed(a)||(hotspot.isSecret?b.modifier-a.modifier:(b.modifier-b.dc)-(a.modifier-a.dc)))[0];
}
/** Fixed-result choices include eligible alternate Lore. Secret checks
 * select a candidate without consulting hidden DCs, preventing the choice
 * label from leaking which actor would succeed. */
export function resolveExplorationAssurance(hotspot:ExplorationHotspot,party:CharacterSheet[],selectedPcId:string){
 if(!validActionContext(hotspot)||hotspot.utilitySpell||hotspot.squeeze||hotspot.animalEmpathy)return undefined; // special permission path requires explicit reviewed fixed-check support
 const checks:Array<ExplorationCheck&{fixedTotal:number}>=[];
 const kit=actionToolkit(hotspot,party);
 for(const actor of party){
   if(selectedPcId!=='auto'&&actor.id!==selectedPcId||actor.currentHp<=0||hasIncapacitatingCondition(actor)||hotspot.checkAction==='force-open-pry'&&!canPryOpen(actor))continue;
   if(hotspot.undeadEmpathy&&!ancestryUndeadCommunication(actor)||!elementalCommunication(actor,hotspot))continue;
   if(validDc(hotspot.dc))for(const skill of authoredSkillChoices(hotspot,actor,kit)){
     if((hotspot.undeadEmpathy||hotspot.elementalEmpathy)&&skill!=='diplomacy')continue;
     const fixedTotal=assuranceResult(actor,skill,actor.level,effectiveExplorationSkillRank(actor,skill)??0);
     if(fixedTotal!==undefined)checks.push({actor,label:authoredSkillLabel(hotspot,skill),modifier:0,dc:authoredSkillDC(hotspot,actor,skill,ancestrySocialCheckDC(actor,skill,baseAuthoredSkillAction(hotspot.checkAction),hotspot.dc)),fixedTotal,...(hotspot.checkAction?{actionSkill:skill}:{})});
   }
   if(validDc(hotspot.dc))for(const {lore} of campaignKnowledgeLores(hotspot,actor)){
     const fixedTotal=loreAssuranceResult(actor,lore.name);
     if(fixedTotal!==undefined)checks.push({actor,label:lore.name,modifier:0,dc:hotspot.dc,fixedTotal});
   }
   for(const {lore,dc} of fittingLores(hotspot,actor)){
     const fixedTotal=loreAssuranceResult({...actor,lores:explorationTemporaryLores(actor)},lore.name);
     if(fixedTotal!==undefined)checks.push({actor,label:lore.name,modifier:0,dc,fixedTotal});
   }
   const substitution=authoredLoreSubstitution(hotspot,actor);
   if(substitution&&validDc(hotspot.dc)){
     const lores=explorationTemporaryLores(actor).filter(l=>loreMatchesSubject(actor,l,substitution.name));
     for(const lore of lores.filter(l=>lores.filter(x=>normalizeLore(x.name)===normalizeLore(l.name)).length===1)){
       const fixedTotal=loreAssuranceResult({...actor,lores},lore.name);
       if(fixedTotal!==undefined)checks.push({actor,label:lore.name,modifier:0,dc:hotspot.dc,fixedTotal});
     }
   }
   if(hotspot.checkAction==='recall-knowledge-creature'&&validDc(hotspot.dc)&&hotspot.dc>2){
     const lores=explorationTemporaryLores(actor).filter(l=>tacticalAcumenLore(actor,l,hotspot.targetTraits));
     for(const lore of lores.filter(l=>lores.filter(o=>normalizeLore(o.name)===normalizeLore(l.name)).length===1&&!hotspot.alternateLore?.names.some(n=>loreMatchesSubject(actor,l,n)))){
       const fixedTotal=loreAssuranceResult({...actor,lores:explorationTemporaryLores(actor)},lore.name);
       if(fixedTotal!==undefined)checks.push({actor,label:lore.name,modifier:0,dc:hotspot.dc-2,fixedTotal});
     }
   }
   if(hotspot.alternateLore&&validDc(hotspot.alternateLore.dc))for(const lore of explorationTemporaryLores(actor)){
     if(!hotspot.alternateLore.names.some(n=>loreMatchesSubject(actor,lore,n)))continue;
     const fixedTotal=loreAssuranceResult({...actor,lores:explorationTemporaryLores(actor)},lore.name);
     if(fixedTotal!==undefined)checks.push({actor,label:/ lore$/i.test(lore.name)?lore.name:lore.name+' Lore',modifier:0,dc:hotspot.alternateLore.dc,fixedTotal});
   }
 }
 return checks.sort((a,b)=>hotspot.isSecret?b.fixedTotal-a.fixedTotal:(b.fixedTotal-b.dc)-(a.fixedTotal-a.dc))[0];
}
/** One attempt, and Courteous Comeback's second where it applies; `comeback` asks the caller to record that use. */
export function resolveExplorationAttempt(hotspot:ExplorationHotspot,check:ExplorationCheck|undefined,roll:DieRoller,fixedTotal?:number,place?:CheckPlace):(NonNullable<ReturnType<typeof attemptOnce>>&{comeback?:CheckPlace})|undefined{
 const first=attemptOnce(hotspot,check,roll,fixedTotal);
 if(fixedTotal!==undefined||!first?.check||!check||!comebackReady(check.actor,check.rolledSkill??check.actionSkill,first.check.degree,place))return first;
 const again=attemptOnce(hotspot,check,roll)!;
 return {...again,comeback:place,...(hotspot.isSecret?{}:{narrative:'Courteous Comeback: a second try after a critical failure. '+again.narrative})};
}
/** Shared authored outcome resolution. An absent check never turns an
 * actual skill gate into an automatic success. Secret presentation receives
 * narrative separately from GM-only numerical details. */
function attemptOnce(hotspot:ExplorationHotspot,check:ExplorationCheck|undefined,roll:DieRoller,fixedTotal?:number){
 if(!validActionContext(hotspot)||hotspot.utilitySpell||hotspot.squeeze)return undefined;
 if(!check){
   if(requiresExplorationCheck(hotspot)||fixedTotal!==undefined)return undefined;
   return {succeeded:true,narrative:hotspot.outcomes.success,check:undefined,attemptMinutes:undefined as number|undefined};
 }
 if(check.actor.currentHp<=0||hasIncapacitatingCondition(check.actor)||!validDc(check.dc)||!Number.isSafeInteger(check.modifier))return undefined;
 if(fixedTotal!==undefined&&!Number.isSafeInteger(fixedTotal))return undefined;
 if(hotspot.undeadEmpathy&&(!ancestryUndeadCommunication(check.actor)||check.actionSkill!=='diplomacy'))return undefined;
 if(hotspot.elementalEmpathy&&(!elementalCommunication(check.actor,hotspot)||check.actionSkill!=='diplomacy'))return undefined;
 if(hotspot.animalEmpathy&&(!creatureCommunication(check.actor,hotspot)||check.actionSkill!=='diplomacy'||fixedTotal!==undefined))return undefined;
 const conceal=fixedTotal===undefined?passiveConcealResult(check.actor,hotspot,check.actionSkill):{};
 if(conceal.automaticSuccess)return {succeeded:true,narrative:hotspot.outcomes.success,check:undefined,attemptMinutes:undefined as number|undefined};
 const sequence=fixedTotal===undefined?resolveSocialCheckSequence(check.socialSequence,check.modifier,check.dc,roll,conceal.minimumDieResult):undefined;
 const result=fixedTotal===undefined?sequence!.check:{natural:10,total:fixedTotal,degree:evaluateCheckDegree(10,fixedTotal,check.dc)};
 const degreeContext=hotspot.animalEmpathy?{...hotspot,checkAction:hotspot.animalEmpathy.action==='make-impression'?'make-impression' as const:'request' as const}:hotspot;
 const recall=ordinaryRecall(degreeContext)||degreeContext.checkAction==='recall-knowledge-local-rumor'||degreeContext.checkAction==='recall-knowledge-forensic';
 const loreDegrees=recall&&check.actionLore?skillOutcomeContributions(check.actor,'recall-knowledge','lore',check.actionLore.rank,{loreName:check.actionLore.name,rolled:true}).degreeAdjustments:[];
 const creatureDegrees=degreeContext.checkAction==='recall-knowledge-creature'?archetypeRecallDegreeAdjustments({...check.actor,side:'pc'},degreeContext.targetTraits):[];
 const degree=fixedTotal===undefined?applyDegreeAdjustments(result.degree,[...authoredDegreeAdjustments(degreeContext,check.actor,check.actionSkill),...(!check.actionSkill&&!check.actionLore&&perceptionAction(degreeContext.checkAction)?withOwnedDegrees({...check.actor,side:'pc'},{kind:'perception',statistic:'perception',action:degreeContext.checkAction,targetTraits:degreeContext.targetTraits,targetLevel:degreeContext.targetLevel},[]):[]),...loreDegrees,...creatureDegrees,...authoredInvestigationRecallAdjustments(check.actor,degreeContext),...(sequence?.adjustments??[])]).degree:result.degree;
 const requiresCritical=hotspot.undeadEmpathy?.controllerLevel!==undefined&&hotspot.undeadEmpathy.controllerLevel>check.actor.level;
 const succeeded=degree==='criticalSuccess'||degree==='success'&&!requiresCritical;
 const narrative=degree==='criticalSuccess'?(hotspot.outcomes.criticalSuccess??hotspot.outcomes.success):
  degree==='success'&&succeeded?hotspot.outcomes.success:
  degree==='criticalFailure'?(hotspot.outcomes.criticalFailure??hotspot.outcomes.failure??'The investigation reveals nothing conclusive.'):
  (hotspot.outcomes.failure??'The investigation reveals nothing conclusive.');
 // Half-Truths changes what the listener notices when the attempt fails.
 const outcome=baseAuthoredSkillAction(hotspot.checkAction)==='lie'&&check.actionSkill==='diplomacy'&&!succeeded
  ?`${narrative} The listener realizes you were twisting words rather than outright lying.`:
  degree==='criticalFailure'&&check.actionSkill==='society'&&['decipher-writing-glimpsed','decipher-writing-sealed'].includes(hotspot.checkAction??'')&&!hotspot.outcomes.criticalFailure
    ?`${narrative} The owner notices your attempt to read the message.`:narrative;
 const dubious=recall&&hotspot.isSecret===true&&degree==='failure'&&ownsLowLevelSource(check.actor,'feats:1Bt7uCW2WI4sM84P',1,'Skill');
 const context=hotspot.checkAction==='recall-knowledge-creature'&&hotspot.isSecret===true?hotspot.creatureRecall:undefined;
 const creature=context?publishedRecallSubject(context.sourceId):undefined;
 const falseFact=context&&creature&&(dubious||degree==='criticalFailure')?borrowFalseCreatureFact(creature,context.question):undefined;
 let facts=hotspot.dubiousFacts;
 if(dubious&&falseFact&&creature&&context){
  const truth=buildTrueAnswer(creature,context.question,false).text;
  // A separate secret die chooses order, even for a fixed Assurance check.
  facts=roll(20)<=10?[truth,falseFact.text]:[falseFact.text,truth];
 }
 const pair=dubious&&Array.isArray(facts)&&facts.length===2&&facts.every(f=>typeof f==='string'&&f.trim())&&facts[0].trim()!==facts[1].trim();
 const authoredAction=baseAuthoredSkillAction(hotspot.checkAction);
 const additional=authoredAction==='subsist'&&degree==='criticalSuccess'?
  check.actionSkill==='survival'?Math.max(1,wornPassiveValue(check.actor,'subsistMultiplier')):
  check.actionSkill==='society'&&emeraldBoughsEligible(check.actor)?2:undefined:undefined;
 const retryMinutes=authoredAction==='track'&&degree==='failure'?(wornPassiveValue(check.actor,'trackRetryMinutes')||60):undefined;
 const resultNarrative=pair?'You recall two conflicting possibilities; you cannot tell which is correct: '+facts!.join(' / '):degree==='criticalFailure'&&falseFact?falseFact.text:sequence?.note?`${sequence.note} ${outcome}`:outcome;
 return {succeeded,narrative:additional!==undefined&&additional>1?resultNarrative+' On this critical success you can also feed '+additional+' additional creatures.':resultNarrative,attemptMinutes:sequence?.minutes,trackRetryAfterMinutes:retryMinutes,subsistAdditionalCreatures:additional,check:{natural:result.natural,total:result.total,degree,modifier:sequence?.modifier??check.modifier,dc:check.dc}};
}
/** One shared immediate secret Recall Knowledge check after an authored activity.
 * The author supplies an appropriate skill and actual clue; no invented knowledge. */
export function resolveKnowledgeFollowUp(hotspot:ExplorationHotspot,check:ExplorationCheck|undefined,degree:import('../types/pf2e').DegreeOfSuccess|undefined,roll:DieRoller){
 const wildlife=hotspot.checkAction==='survey-wildlife';
 const follow=wildlife?hotspot.wildlifeFollowUp:hotspot.forensicFollowUp,actor=check?.actor;
 const source=wildlife?'feats:tGIXuk0XeWmG04CX':'feats:Ws9JlysHcFoz6WAQ',skill=wildlife?'survival':'medicine',name=wildlife?'Survey Wildlife':'Forensic Acumen';
 if(!follow||!actor||hotspot.isSecret!==true||!wildlife&&hotspot.checkAction!=='recall-knowledge-forensic'||check?.actionSkill!==skill||!['success','criticalSuccess'].includes(degree??'')||!ownsLowLevelSource(actor,source,1,'Skill')||!actor.skills?.[follow.skill]||!validDc(follow.dc))return;
 const rank=effectiveExplorationSkillRank(actor,skill)??0;
 if(rank<2||!['arcana','crafting','medicine','nature','occultism','religion','society'].includes(follow.skill))return;
 const value=wildlife?(rank>=6?0:-2):Math.max(2,rank/2);
 const modifier=explorationSkillModifier(actor,follow.skill,'recall-knowledge',{extra:[...sessionSkillModifiers(actor,follow.skill),...familiarSkillSupport(actor,follow.skill,undefined),{source,type:wildlife?'untyped':'circumstance',value}]});
 const clue:ExplorationHotspot={id:hotspot.id+':knowledge-follow-up',label:name+' follow-up',description:'Immediate Recall Knowledge',skill:follow.skill,dc:follow.dc,isSecret:true,outcomes:follow.outcomes};
 const result=resolveExplorationAttempt(clue,{actor,label:follow.skill,modifier,dc:follow.dc},roll);
 return result?.check?{...result,check:result.check,skill:follow.skill,flag:follow.setFlagOnSuccess,seed:follow.noticesSeedId,name}:undefined;
}
/** Compatibility for existing consumers of the forensic-only helper. */
export function resolveForensicFollowUp(hotspot:ExplorationHotspot,check:ExplorationCheck|undefined,degree:import('../types/pf2e').DegreeOfSuccess|undefined,roll:DieRoller){
 return hotspot.checkAction==='recall-knowledge-forensic'?resolveKnowledgeFollowUp(hotspot,check,degree,roll):undefined;
}
export const APPROACH_UNAVAILABLE = 'Unavailable: the party already committed to another approach.';
/** A sprung trap yields nothing; otherwise a failure pays out only where the scene says it does. */
export function hotspotYieldsLoot(hs:Pick<ExplorationHotspot,'lootOnFailure'>,succeeded:boolean,sprung:boolean){ return !sprung&&(succeeded||!!hs.lootOnFailure); }
export function hotspotAttempted(results: Record<string,string>, id: string) { return Boolean(results[id] && results[id] !== APPROACH_UNAVAILABLE); }
export function explorationLock(scene: ExplorationScene, results: Record<string,string>, squeezeProgress:Record<string,SqueezeProgress>={}) {
  if(scene.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return 'Free the stuck Pathfinder before leaving this scene.';
  const resolved = scene.hotspots.filter(h => hotspotAttempted(results,h.id)).length;
  const missingGroups = (scene.requiredAttemptGroups ?? []).filter(group => !scene.hotspots.some(h => h.exclusiveGroup === group && hotspotAttempted(results,h.id)));
  if (missingGroups.length || resolved < (scene.minHotspotsRequired ?? 0)) return scene.minHotspotsHint ?? 'Complete the required investigations before continuing.';
  return null;
}
export function commitHotspotResult(scene: ExplorationScene, results: Record<string,string>, hotspot: ExplorationHotspot, result: string) {
  if(!scene.hotspots.some(h=>h.id===hotspot.id)||results[hotspot.id]||hotspot.exclusiveGroup&&scene.hotspots.some(h=>h.id!==hotspot.id&&h.exclusiveGroup===hotspot.exclusiveGroup&&hotspotAttempted(results,h.id)))return results;
  const next = {...results,[hotspot.id]:result};
  if (hotspot.exclusiveGroup) for (const other of scene.hotspots) if (other.id !== hotspot.id && other.exclusiveGroup === hotspot.exclusiveGroup && !next[other.id]) next[other.id] = APPROACH_UNAVAILABLE;
  return next;
}

/** Puzzle bypasses are ordinary authored skill checks, not a separate dice
 * engine. Keep the authored DC and one-attempt policy in the puzzle owner. */
export function puzzleBypassHotspot(puzzle:OptionalPuzzle):ExplorationHotspot|undefined{
 if(!puzzle.bypassSkill||!validDc(puzzle.bypassDc))return undefined;
 return {id:puzzle.id,label:puzzle.title,description:puzzle.prompt,skill:puzzle.bypassSkill,dc:puzzle.bypassDc,
  outcomes:{success:puzzle.solveNarration,failure:puzzle.failNarration}};
}
export function puzzleBypassChoices(puzzle:OptionalPuzzle,party:CharacterSheet[]){
 const hotspot=puzzleBypassHotspot(puzzle);
 return hotspot?{rolled:resolveExplorationCheck(hotspot,party,'auto'),fixed:resolveExplorationAssurance(hotspot,party,'auto')}:{};
}
export function resolvePuzzleBypass(puzzle:OptionalPuzzle,party:CharacterSheet[],roll:DieRoller,useAssurance=false){
 const hotspot=puzzleBypassHotspot(puzzle);
 if(!hotspot)return undefined;
 const chosen=useAssurance?resolveExplorationAssurance(hotspot,party,'auto'):resolveExplorationCheck(hotspot,party,'auto');
 if(!chosen)return undefined;
 const result=resolveExplorationAttempt(hotspot,chosen,roll,'fixedTotal' in chosen?chosen.fixedTotal as number:undefined);
 return result?.check?{actor:chosen.actor,check:result.check}:undefined;
}

/** Dialogue skill checks use the same owned proficiency and check degree
 * logic as exploration. Background ties remain narrative, not a bonus. */
export function dialogueCheckHotspot(opt:DialogueOption):ExplorationHotspot{
 return {id:opt.id,label:opt.label,description:opt.label,skill:opt.skill,checkAction:opt.checkAction,targetTraits:opt.targetTraits,socialContext:opt.socialContext,inSettlement:opt.inSettlement,targetLevel:opt.targetLevel,undeadEmpathy:opt.undeadEmpathy,elementalEmpathy:opt.elementalEmpathy,claimedTerritoryOwnerIds:opt.claimedTerritoryOwnerIds,sameFaithActorIds:opt.sameFaithActorIds,physicallyMenacingActorIds:opt.physicallyMenacingActorIds,performanceSpecialty:opt.performanceSpecialty,waresCritiqueDc:opt.waresCritiqueDc,crimeInvestigation:opt.crimeInvestigation,investigationTopicId:opt.investigationTopicId,opensInvestigation:opt.opensInvestigation,timeMinutes:opt.timeMinutes,dc:opt.dc,isSecret:opt.isSecret,outcomes:opt.outcomes};
}
export function resolveDialogueCheck(opt:DialogueOption,party:CharacterSheet[],selectedPcId:string){
 return resolveExplorationCheck(dialogueCheckHotspot(opt),party,selectedPcId);
}
export function resolveDialogueAttempt(opt:DialogueOption,party:CharacterSheet[],selectedPcId:string,roll:DieRoller,place?:CheckPlace){
 const hotspot=dialogueCheckHotspot(opt);
 if((!opt.skill&&!perceptionAction(opt.checkAction))||!validDc(opt.dc))return undefined;
 const check=resolveExplorationCheck(hotspot,party,selectedPcId);
 if(!check)return undefined;
 const attempt=resolveExplorationAttempt(hotspot,check,roll,undefined,place);
 return attempt?.check?{actor:check.actor,...attempt,check:attempt.check,skillLabel:check.label,actionSkill:check.actionSkill}:undefined;
}

import {formatSecretRollText,degreeLabel} from './pf2eRules';
export function resolveDialogueNarration(opt:DialogueOption,actor:CharacterSheet,party:CharacterSheet[],selectedPcId:string,roll:DieRoller,place?:CheckPlace){
    let comeback:CheckPlace|undefined;
    let text = opt.outcomes.success;
    let succeeded = true;
    const secret = Boolean(opt.isSecret);
    let gmDetail: string | undefined;
    let actionSkill:SkillKey|undefined;
    let attemptMinutes:number|undefined;
    let degree:import('../types/pf2e').DegreeOfSuccess|undefined;

    if (opt.skill || opt.isSecret || opt.dc!==undefined) {
      const attempt=resolveDialogueAttempt(opt,party,selectedPcId,roll,place);
      if(!attempt||attempt.actor.id!==actor.id)return;
      const check=attempt.check;
      degree=check.degree;
      actionSkill=attempt.actionSkill;
      attemptMinutes=attempt.attemptMinutes;
      succeeded=attempt.succeeded;
      comeback=attempt.comeback;
      text=attempt.narrative;
      if(secret)gmDetail=`${actor.name} · ${attempt.skillLabel}: ${formatSecretRollText(check)}${check.degree==='criticalFailure'?' (impression may be misleading)':''}`;
      else text=`[${actor.name}: ${attempt.skillLabel} ${check.total} vs DC ${check.dc} → ${degreeLabel(check.degree)}] ${text}`;
    }

 return {text,succeeded,secret,gmDetail,actionSkill,attemptMinutes,degree,comeback};
}
