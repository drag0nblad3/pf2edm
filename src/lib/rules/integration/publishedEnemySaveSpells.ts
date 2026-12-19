import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {publishedEnemyPreparedSaveSpell,publishedPreparedSaveFact,publishedEnemyCantrip,publishedEnemyInnateSaveSpell,publishedInnateSpellFact} from '../../monsterSpells';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {applySubtierTemplate,projectEnemyTemplate} from '../../pf2eRules';
import {spellAreaShape} from './spellTargeting';
import {spellTargetCount} from './spellTargetSelection';
import {spellActionTraits} from './spellDisruption';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {reviewedSaveAbilityIssue,type ReviewedSaveAbility} from './reviewedSaveAbilityDefinition';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson} from '../core/predicates';
import type {Json} from '../core/contracts';

export const ENEMY_SAVE_CANTRIP_PREFIX='monster-save:cantrip:';
export const enemySaveCantripId=(placementId:string,name:string)=>ENEMY_SAVE_CANTRIP_PREFIX+JSON.stringify([placementId,name]);
export const ENEMY_SAVE_INNATE_PREFIX='monster-save:innate:';
export const ENEMY_SAVE_PREPARED_PREFIX='monster-save:prepared:';
export const isPreparedEnemySave=(a:EnemyAbility)=>a.type==='spell'&&a.spell?.isInnate===false&&a.spell.id.startsWith('prepared-')&&a.frequency!==undefined&&a.frequency!=='unlimited'&&a.frequency.kind==='scope'&&a.frequency.scope==='day';
export const enemySaveSpellId=(placementId:string,ability:EnemyAbility)=>ability.spell?.isCantrip?enemySaveCantripId(placementId,ability.name):(isPreparedEnemySave(ability)?ENEMY_SAVE_PREPARED_PREFIX:ENEMY_SAVE_INNATE_PREFIX)+JSON.stringify([placementId,ability.name]);
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
/** Lower an exact published cantrip or ranked innate spell into the already-running save batch.
 * The spell profile is independently rematerialized, not inferred from the
 * ability label or its legacy text. No new save/damage executor. */
export function bindEnemySaveCantrip(actor:Combatant,id:string,g:StrikeGeometry):ReviewedSaveAbility|undefined{
 const placed=ownedEnemyPlacement(actor,g.encounter);
 const root=placed?.compendiumId?lookupCreature(placed.compendiumId):undefined;
 if(!placed||!root)return;
 const projection=projectEnemyTemplate(actor,g.encounter,root.level);
 if(!projection)return;
 const {effective,template}=projection;
 const prepared=id.startsWith(ENEMY_SAVE_PREPARED_PREFIX),ranked=prepared||id.startsWith(ENEMY_SAVE_INNATE_PREFIX);
 const spellRows=root.spells.filter(s=>(ranked?(prepared?ENEMY_SAVE_PREPARED_PREFIX:ENEMY_SAVE_INNATE_PREFIX)+JSON.stringify([placed.id,s.name]):enemySaveCantripId(placed.id,s.name))===id);
 if(spellRows.length!==1)return;
 const name=spellRows[0].name;
 const canonical=prepared?publishedEnemyPreparedSaveSpell(root.id,name,root.level):ranked?publishedEnemyInnateSaveSpell(root.id,name,root.level):publishedEnemyCantrip(name,root.level,root.notes);
 if(!canonical)return;
 // Rebuild the printed cast before applying the same template as the encounter.
 const expected=applySubtierTemplate({...placed,appliedTemplate:undefined,level:root.level,abilities:[canonical]},template);
 if(actor.level!==expected.level||effective.level!==expected.level)return;
 const owned=actor.abilities?.filter(a=>a.name===name),authored=effective.abilities.filter(a=>a.name===name);
 if(owned?.length!==1||authored.length!==1||!same(expected.abilities[0],owned[0])||!same(expected.abilities[0],authored[0]))return;
 const ability:EnemyAbility=owned[0],spell=canonical.spell;
 if(!spell||Boolean(spell.isCantrip)===ranked||(prepared?spell.isInnate!==false:spell.isInnate!==true)||!ranked&&spell.innateUsesPerDay!==undefined||spell.isSpellAttack||!spell.saveType||!spell.saveOutcomes||
   spell.saveModifiers||spell.saveImmunity||spell.healFormula||spell.persistentDamage||spell.conditionApplied||spell.castVariants||spell.lightEffect||
   spell.summonSubtype||spell.manualOnly||!Array.isArray(spell.traits)||ability.actions!==2||!Number.isSafeInteger(ability.dc))return;
 // The player-profile validator requires a non-innate casting tradition.
 // The actual innate occurrence has already matched both canonical owners.
 // Normalize only casting metadata for the independent mechanical comparison.
 const hit=lookupCompendiumSpell(spell.name);
 const tradition=(['arcane','divine','occult','primal'] as const).find(t=>hit?.tr.includes(t));
 if(!tradition||!hit?.sourceId||spell.publishedSpellSourceId!==hit.sourceId)return;
 const {innateUsesPerDay,...profile}=spell;
 const source=reviewedAtomicDirectSaveSource({...profile,isInnate:false,tradition},root.level);
 if(!source||validateExplicitSaveOutcomes(spell.saveOutcomes))return;
 const count=spellTargetCount(spell),shape=spellAreaShape(spell),size=spell.areaRadiusFt;
 const target:ReviewedSaveAbility['target']|undefined=spell.targetType==='singleEnemy'?{kind:'single-hostile',rangeFt:spell.rangeFt}:
   spell.targetType==='multiEnemy'&&count&&count.min===1&&count.max<=5&&!count.pairwiseWithinFt?{kind:'multi-hostile',rangeFt:spell.rangeFt,min:1,max:count.max}:
   ranked&&shape&&size&&size>0?{kind:'area',shape,rangeFt:shape==='burst'?spell.rangeFt:size,sizeFt:size,includeOrigin:shape==='burst'}:undefined;
 if(!target)return;
 if(spell.damageComponents?.some(p=>p.category&&p.category!=='normal'))return;
 // The canonical source was already projected at spawn and independently
 // compared with both owners. Consume its effective packet representation
 // directly: do not apply the template again when binding a cast.
 const effectiveSpell=ability.spell;
 if(!effectiveSpell)return;
 const damage=effectiveSpell.damageComponents?.map(p=>({formula:p.formula,type:p.type}))??
   (effectiveSpell.damageFormula&&effectiveSpell.damageType?[{formula:effectiveSpell.damageFormula,type:effectiveSpell.damageType}]:[]);
 const d:ReviewedSaveAbility={id,source:{id,kind:'creature',name,origin:source},revision:actor.monsterSaveRoot?.revision??'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
  fingerprint:JSON.stringify([root.id,source,root.level,ability,...(ranked?[prepared?publishedPreparedSaveFact(root.id,name):publishedInnateSpellFact(root.id,name)]:[])]),creatureId:placed.id,nativeAbility:ability,review:'complete',
  frequency:prepared?ability.frequency!:innateUsesPerDay===undefined?'unlimited':{kind:'scope',scope:'day',limit:innateUsesPerDay},actions:2,traits:spellActionTraits(spell),save:spell.saveType,dc:ability.dc!,magical:true,target,damage,outcomes:structuredClone(spell.saveOutcomes)};
 return reviewedSaveAbilityIssue(d)?undefined:d;
}
