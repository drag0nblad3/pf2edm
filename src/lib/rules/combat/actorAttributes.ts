import type {AttributeKey,Combatant,SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {lookupCreature} from '../../bestiary';
import {creatureTemplateModifier,validCreatureTemplate} from '../core/creatureTemplate';
const keys=['str','dex','con','int','wis','cha'] as const satisfies readonly AttributeKey[];
/** Preserve only explicit integral PF2e modifiers. Missing, invalid, and
 * foreign keys stay absent; zero and negative modifiers are meaningful. */
export function projectEnemyAttributes(raw?:Readonly<Record<string,number>>):Partial<Record<AttributeKey,number>>|undefined{
 if(!raw||typeof raw!=='object')return;
 const entries=keys.flatMap(key=>Number.isSafeInteger(raw[key])?[[key,raw[key]] as const]:[]);
 return entries.length?Object.fromEntries(entries):undefined;
}
export function recordedActorAttribute(actor:Pick<Combatant,'side'|'playerAttributes'|'enemyAttributes'>,key:AttributeKey):number|undefined{
 const value=actor.side==='enemy'?actor.enemyAttributes?.[key]:actor.playerAttributes?.[key];
 return Number.isSafeInteger(value)?value:undefined;
}

/** An omitted monster skill is untrained, not a zero-modifier skill. The
 * attribute itself is never modified by Weak/Elite. Project the template
 * only when using that attribute as the base of an unlisted skill check.
 * Preserve listed skill values (already projected at spawn). A missing
 * printed skill or mismatched published attribute is not evidence of an
 * untrained statistic. Legacy snapshots without template authority retain
 * their existing specialized admission/fallback. */
export function enemyUnlistedSkillBase(actor:Combatant,skill:SkillKey):number|undefined{
 if(actor.side!=='enemy'||actor.skills[skill]!==undefined||!validCreatureTemplate(actor.effectiveCreatureTemplate))return;
 const attribute=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 if(!attribute)return;
 const value=recordedActorAttribute(actor,attribute);
 if(value===undefined)return;
 const root=actor.monsterSaveRoot;
 const sourceId=actor.recallCreatureId??root?.parentId;
 if(root&&(root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||sourceId!==root.parentId))return;
 if(sourceId){
  const source=lookupCreature(sourceId);
  if(!source||source.skills?.[skill]!==undefined||source.attributes?.[attribute]!==value)return;
 }
 return value+creatureTemplateModifier(actor.effectiveCreatureTemplate);
}
