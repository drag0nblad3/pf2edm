import {comebackReady,type CheckPlace} from '../rules/exploration/courteousComeback';
import {ownedCheckModifiers} from '../rules/imports/ownedCheckRules';
import {explorationCompiledModifiers} from '../rules/integration/portableCompiledEffects';
import {timedConsumablePerceptionModifiers,timedConsumablePerceptionPenalties} from '../rules/integration/timedConsumableEffects';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {lowHpSkillModifiers} from '../rules/exploration/lowLevelSkillFeats';
import {senseMotiveClassFeatModifiers} from '../rules/exploration/classFeatSocialChecks';
import {forebearModifiers} from '../rules/combat/creatureContextClassFeats';
import {ancestrySourceCheckModifiers} from '../ancestryFeatEffects';
import {ancestrySenseMotiveModifiers,strixDefenderCheckModifiers} from '../ancestryCombatPassives';
import {nativeArmorCheckProfile,armorSkillCandidates} from '../armorCheckRules';
import {wornArmorPropertyRunes} from '../inventoryArmor';
import {armorPropertySkillCandidates} from '../rules/integration/propertyRuneCatalog';
import type { CharacterSheet, SkillKey } from '../../types/pf2e';
import { explorationSkillModifier } from '../rules/exploration/untrainedImprovisation';
import { resolveCheck, type DieRoller } from '../rules/resolution/checks';
import {ALL_SKILLS} from '../pf2eRules';
import {conditionModifiers,effectiveConditions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {activeWornItems,resolveWornItemModifier} from '../rules/imports/wornItemModifiers';
import {stackModifiers} from '../rules/resolution/modifiers';
import {ownedArchetypeGrant} from '../rules/imports/archetypeGrants';
import {auraKeptUp} from '../rules/exploration/standingEffects';
import {kineticistSkillJunctionModifiers} from '../rules/integration/kineticistSkillJunctions';

const effects=(pc:CharacterSheet)=>projectCombatConditions({conditions:pc.persistentConditions??[]});
export function hasIncapacitatingCondition(pc:CharacterSheet):boolean{
 const active=effectiveConditions(effects(pc));
 return ['dead','unconscious','dying','paralyzed','petrified'].some(name=>active.has(name));
}
export function sessionSkillModifiers(pc:CharacterSheet,skill:SkillKey|'lore',actionScope?:string){
 const attribute=skill==='lore'?'int':ALL_SKILLS.find(s=>s.key===skill)?.ability;
 return [...conditionModifiers(effects(pc),{kind:'check',selector:'skill',attribute}),...lowHpSkillModifiers(pc,skill),...armorSkillCandidates(nativeArmorCheckProfile(pc),pc.attributes?.str,skill),...armorPropertySkillCandidates(wornArmorPropertyRunes(pc),skill,actionScope),
  ...(skill!=='lore'&&auraKeptUp(pc)?kineticistSkillJunctionModifiers({id:pc.id,side:'pc',className:pc.className,level:pc.level,feats:pc.feats,playerSubclass:pc.subclass,playerSpecials:pc.specials,kineticAuraActive:true,defeated:false,currentHp:pc.currentHp,conditions:pc.persistentConditions??[]},skill):[])];
}
export function projectSessionParty(party:readonly CharacterSheet[],hp:Record<string,number>,conditions:Record<string,NonNullable<CharacterSheet['persistentConditions']>>){
 return party.map(pc=>({...pc,currentHp:hp[pc.id]??pc.currentHp,persistentConditions:conditions[pc.id]??pc.persistentConditions}));
}

export function canParticipate(pc:CharacterSheet):boolean {
 return pc.currentHp>0 && !hasIncapacitatingCondition(pc);
}
/** Perception is a separate statistic, not a trained skill or Lore. */
export function challengePerceptionModifier(pc:CharacterSheet,action?:'sense-motive'|'detect-shapechanged-disguise'|'seek',extra:readonly NumericModifier[]=[],discovery=false,targetTraits?:readonly string[]):number{
 const oath=action==='detect-shapechanged-disguise'&&ownedArchetypeGrant({...pc,side:'pc'},'tricksterbane');
 const owner={...pc,side:'pc' as const,sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage};
 const scoped=action?[...ownedCheckModifiers(owner,{kind:'perception',statistic:'perception',action:action==='sense-motive'?action:'seek',targetTraits}),...forebearModifiers(owner,targetTraits),...ancestrySourceCheckModifiers(owner,targetTraits),...strixDefenderCheckModifiers(owner,'perception',targetTraits),...ancestrySenseMotiveModifiers(owner,action)]:[];
 const candidates=[...scoped,...conditionModifiers(effects(pc),{kind:'check',selector:'perception',attribute:'wis'}),...senseMotiveClassFeatModifiers(pc,action==='sense-motive'?action:undefined),...timedConsumablePerceptionModifiers(pc.persistentConditions??[],discovery),...explorationCompiledModifiers(pc,'perception'),...(oath?[{source:oath.sourceId,type:'circumstance' as const,value:4}]:[]),...extra];
 return activeWornItems(pc).active.length
  ?resolveWornItemModifier(pc,'perception',pc.perception,candidates,{action:action==='detect-shapechanged-disguise'?'seek':action}).total
  :pc.perception+stackModifiers(candidates).total;
}
/** Opposed checks use the patient's actual Perception DC, not a
 * Search/Seek or Sense Motive check bonus. */
export function challengePerceptionDC(pc:CharacterSheet,againstActorId?:string):number{
 const candidates=[...conditionModifiers(effects(pc),{kind:'dc',selector:'perception',attribute:'wis',againstActorId}),...timedConsumablePerceptionPenalties(pc.persistentConditions??[],true),
  ...ownedCheckModifiers({...pc,side:'pc',playerAncestry:pc.ancestry,playerHeritage:pc.heritage},{kind:'defense',statistic:'perception'})];
 const total=activeWornItems(pc).active.length
  ?resolveWornItemModifier(pc,'perception',pc.perception,candidates).total
  :pc.perception+stackModifiers(candidates).total;
 return 10+total;
}
export function challengeModifier(pc:CharacterSheet,skill:SkillKey,extra:readonly NumericModifier[]=[],action?:string):number {
 return explorationSkillModifier(pc,skill,action,{extra:[...sessionSkillModifiers(pc,skill),...extra]});
}
export function bestChallengeActor(party:readonly CharacterSheet[],skill:SkillKey):CharacterSheet|undefined {
 return party.filter(pc=>canParticipate(pc)&&pc.skills?.[skill]).sort((a,b)=>challengeModifier(b,skill)-challengeModifier(a,skill))[0];
}
export function resolveChallengeCheck(pc:CharacterSheet,skill:SkillKey,dc:number,roll:DieRoller,place?:CheckPlace,extra:readonly NumericModifier[]=[]):(ReturnType<typeof resolveCheck>&{comeback?:CheckPlace})|undefined{
 if(!canParticipate(pc)||!pc.skills?.[skill]||!Number.isSafeInteger(dc)||dc<=0)return;
 const baseModifier=challengeModifier(pc,skill,extra);
 if(!Number.isSafeInteger(baseModifier))return;
 const first=resolveCheck({baseModifier,dc},roll);
 return comebackReady(pc,skill,first.degree,place)?{...resolveCheck({baseModifier,dc},roll),comeback:place}:first;
}

/** Common session actor selection, preserving explicit selection and background preference. */
export function sessionChallengeActor(party:readonly CharacterSheet[],selectedId:string|undefined,auto:boolean,skill?:SkillKey,bgKeyword?:string){
 if(!auto)return party.find(pc=>pc.id===selectedId&&canParticipate(pc));
 if(skill)return bestChallengeActor(party,skill);
 const eligible=party.filter(canParticipate);
 const keyword=bgKeyword?.toLowerCase();
 return (keyword?eligible.find(pc=>`${pc.background} ${pc.backgroundSummary} ${pc.personalHooks} ${pc.className}`.toLowerCase().includes(keyword)):undefined)??eligible[0];
}
