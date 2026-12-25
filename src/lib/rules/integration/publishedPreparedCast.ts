import {templateDamageBonus} from '../core/creatureTemplate';
import type {Combatant,SpellEntry,AttributeKey} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {CastExecutionSelection} from './spellCastResources';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {creatureCastings,publishedPooledSpell,isDniMonsterAbility,type CreatureCasting} from '../../monsterSpells';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniSpell} from '../../compendium/contentDni';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {ENEMY_SAVE_PREPARED_PREFIX,ENEMY_SAVE_INNATE_PREFIX} from './publishedEnemySaveSpells';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {resolveCastVariant} from './spellCastVariants';
import {allowsPrimitiveSpellEffectChoice,requiresPrimitiveCastChoice,primitiveCastChoices,primitiveCastChoiceOptional,requiresPrimitiveSecondaryRecipient,requiresPrimitiveWeaponChoice,requiresPrimitiveCasterWeaponChoice} from '../../compendium/primitiveSpellDisplay';

export const preparedCastPrefix='published-prepared:';
const poolPrefix='monster-cast:pool:';
const note=/ \((?:at will|self only)(?:, (?:at will|self only))*\)/gi,selfOnly=/self only/i;
/** The attribute a creature casts with. Stat blocks print only its results, so
 * this follows the classes: it matters where a spell adds the modifier itself. */
const castingAttribute=(f:CreatureCasting):AttributeKey=>f.kind==='prepared'?f.tradition==='divine'||f.tradition==='primal'?'wis':'int':'cha';
interface CreatureCastSpell {fact:CreatureCasting;spell:SpellEntry;selfOnly?:true}
const spells=new Map<string,readonly CreatureCastSpell[]>();
/** The published creature's spells that the shared resolver can cast. A constant
 * spell is always on, never cast, and a note such as "(animals only)" limits a
 * spell in a way nothing checks, so both stay with the Game Master. */
function creatureSpells(root:string,level:number):readonly CreatureCastSpell[]{
 const key=root+'@'+level,known=spells.get(key);if(known)return known;
 const pooled=publishedPooledSpell(root,lookupCreature(root)?.level??level),taken=pooled&&creatureCastings(root).find(f=>f.name===pooled)?.pool?.id;
 const rows=creatureCastings(root).flatMap((fact):CreatureCastSpell[]=>{
  const name=fact.name.replace(note,''),hit=lookupCompendiumSpell(name);
  if(!hit||name.includes('(')||hit.sourceId!==fact.spellSourceId||fact.pool&&(fact.pool.limit<1||fact.pool.id===taken)||isDniSpell(undefined,fact.spellSourceId))return [];
  // Creatures cast some spells from outside their tradition's list.
  const tradition=fact.kind==='focus'?'focus':fact.tradition&&hit.tr.includes(fact.tradition)?fact.tradition:hit.tr[0]??fact.tradition;
  if(!tradition||fact.rank===0&&!hit.t.includes('cantrip')&&fact.kind!=='focus')return [];
  const own=Math.max(1,Math.ceil(level/2)),cantrip=hit.t.includes('cantrip');
  const spell=resolveSpellEntry(name,fact.kind==='focus'&&!cantrip?own:fact.rank,tradition as SpellEntry['tradition'],level,fact.kind==='focus');
  return spell.publishedSpellSourceId!==fact.spellSourceId||spell.manualOnly||cantrip!==!!spell.isCantrip?[]:[{fact,spell,...(selfOnly.test(fact.name)?{selfOnly:true as const}:{})}];
 });
 spells.set(key,rows);
 return rows;
}
/** Source acquisition only. No effect execution here: the normal compiled
 * spell resolver, action economy and recipient primitives own the cast. */
export function ownedPreparedCasts(actor:Combatant,g:StrikeGeometry){
 const placed=ownedEnemyPlacement(actor,g.encounter),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!placed||!root)return [];
 const projection=projectEnemyTemplate(actor,g.encounter,root.level);
 if(!projection)return [];
 const adjustment=projection.template==='weak'?-2:projection.template==='elite'?2:0,all=creatureCastings(root.id);
 return creatureSpells(root.id,actor.level).flatMap(({fact:f,spell,selfOnly})=>{
  const owned=actor.abilities?.filter(a=>a.name===f.name)??[],alike=all.filter(o=>o.name===f.name&&o.kind===f.kind);
  if(f.tradition==='divine'&&actor.conditions.some(c=>c.name==='No Divine Spells'))return [];
  // A save spell the creature already uses as an ability of its own is not offered twice.
  if(!owned.length||!projection.effective.abilities.some(a=>a.name===f.name)||f.kind==='innate'&&!spell.isCantrip&&!owned.some(a=>a.type==='manual')||isDniMonsterAbility(root.id,owned[0]))return [];
  // Use the published entry's printed DC/attack and actual casting attribute.
  // An entry that prints no attack modifier leaves it to the rule: 10 less than its DC.
  const statistic={ability:castingAttribute(f),attackBonus:(f.attack||f.dc-10)+adjustment,spellDC:f.dc+adjustment};
  const stock=JSON.stringify([placed.id,...(f.pool?[f.pool.id]:alike.length===1?[f.name]:[f.name,f.itemId,f.rank])]);
  const limit=f.pool?.limit??f.dailyUses;
  return [{spell,statistic,selfOnly:!!selfOnly,damageAdjustment:templateDamageBonus(projection.template,limit!==null),
   // The same item may be prepared at more than one rank; the selection names the rank too.
   optionKey:preparedCastPrefix+(spell.isCantrip?f.entryId+':'+f.spellSourceId:f.itemId),
   key:(f.pool?poolPrefix:f.kind==='innate'?ENEMY_SAVE_INNATE_PREFIX:ENEMY_SAVE_PREPARED_PREFIX)+stock,
   policy:limit===null?'unlimited' as const:{kind:'scope',scope:'day',limit} as AbilityFrequency}];
 });
}
export function planPublishedPreparedCast(actor:Combatant,selection:CastExecutionSelection,g:StrikeGeometry){
 const row=ownedPreparedCasts(actor,g).find(r=>r.optionKey===selection.optionKey&&r.spell.rank===selection.rank);
 if(!row)return;
 const clock={encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds};
 if(row.policy!=='unlimited'&&abilityResourceIssue(actor.abilityResources,actor.id,row.key,row.policy,clock))return;
 const variant=resolveCastVariant(row.spell,selection.actionCost,actor.level);
 if(!variant.ok)return;
 const spell=variant.spell,choice=selection.programChoice;
 if(requiresPrimitiveCastChoice(spell)?!(choice===undefined&&primitiveCastChoiceOptional(spell))&&!primitiveCastChoices(spell)?.some(c=>c.key===choice):requiresPrimitiveSecondaryRecipient(spell)||requiresPrimitiveWeaponChoice(spell)||requiresPrimitiveCasterWeaponChoice(spell)?!choice:choice!==undefined&&(!allowsPrimitiveSpellEffectChoice(spell)||!choice))return;
 return {...row,spell,abilityResources:row.policy==='unlimited'?actor.abilityResources:spendAbilityResource(actor.abilityResources,actor.id,row.key,row.policy,clock)};
}
