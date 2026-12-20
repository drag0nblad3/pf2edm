import {templateDamageBonus} from '../core/creatureTemplate';
import type {Combatant,SpellEntry,AttributeKey} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {CastExecutionSelection} from './spellCastResources';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {publishedPreparedSpellFacts,publishedInnateSpellFacts,isDniMonsterAbility} from '../../monsterSpells';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniSpell} from '../../compendium/contentDni';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {ENEMY_SAVE_PREPARED_PREFIX,ENEMY_SAVE_INNATE_PREFIX} from './publishedEnemySaveSpells';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {resolveCastVariant} from './spellCastVariants';
import {allowsPrimitiveSpellEffectChoice,requiresPrimitiveCastChoice,primitiveCastChoices,requiresPrimitiveSecondaryRecipient,requiresPrimitiveWeaponChoice,requiresPrimitiveCasterWeaponChoice} from '../../compendium/primitiveSpellDisplay';

export const preparedCastPrefix='published-prepared:';
/** Source acquisition only. No effect execution here: the normal compiled
 * spell resolver, action economy and recipient primitives own the cast. */
export function ownedPreparedCasts(actor:Combatant,g:StrikeGeometry){
 const placed=ownedEnemyPlacement(actor,g.encounter),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!placed||!root)return [];
 const projection=projectEnemyTemplate(actor,g.encounter,root.level);
 if(!projection)return [];
 const adjustment=projection.template==='weak'?-2:projection.template==='elite'?2:0;
 const prepared=publishedPreparedSpellFacts(root.id),innate=publishedInnateSpellFacts(root.id);
 // Innate entries use the same compiled transaction and original per-spell stock.
 const facts=prepared.length?prepared:innate, innateEntry=!prepared.length;
 const ability:AttributeKey=innateEntry?'cha':'int',stockPrefix=innateEntry?ENEMY_SAVE_INNATE_PREFIX:ENEMY_SAVE_PREPARED_PREFIX;
 const ranked=facts.flatMap(f=>{
  const owned=actor.abilities?.filter(a=>a.name===f.name);
  if(owned?.length!==1||innateEntry&&owned[0].type!=='manual'||projection.effective.abilities.filter(a=>a.name===f.name).length!==1||isDniMonsterAbility(root.id,owned[0])||root.spells.filter(s=>s.name===f.name&&s.rank===f.rank).length!==1||f.dailyUses!==null&&!f.dailyUses||!f.tradition||!['arcane','divine','occult','primal'].includes(f.tradition))return [];
  const hit=lookupCompendiumSpell(f.name);
  const canonicalTradition=innateEntry&&hit&&!hit.tr.includes(f.tradition)?hit.tr[0]:f.tradition;
  if(!canonicalTradition)return [];
  const spell=resolveSpellEntry(f.name,f.rank,canonicalTradition as SpellEntry['tradition'],root.level);
  if(spell.publishedSpellSourceId!==f.spellSourceId||spell.manualOnly)return [];
  // Use the published entry's printed DC/attack and actual casting attribute.
  const statistic={ability,attackBonus:f.attack+adjustment,spellDC:f.dc+adjustment};
  return [{spell,statistic,damageAdjustment:templateDamageBonus(projection.template,true),optionKey:preparedCastPrefix+f.itemId,key:stockPrefix+JSON.stringify([placed.id,f.name]),policy:f.dailyUses===null?'unlimited' as const:{kind:'scope',scope:'day',limit:f.dailyUses} as AbilityFrequency}];
 });
 // A cantrip must occur in the same reviewed casting entry. Cantrips use
 // the ordinary automatic heightening and never expend a preparation.
 const entry=facts[0];
 if(!entry||facts.some(f=>f.entryId!==entry.entryId||f.tradition!==entry.tradition||f.dc!==entry.dc||f.attack!==entry.attack))return ranked;
 const cantrips=root.spells.flatMap(s=>{
  const hit=lookupCompendiumSpell(s.name),owned=actor.abilities?.filter(a=>a.name===s.name);
  if(s.location!==entry.entryId||!hit?.sourceId||!hit.t.includes('cantrip')||isDniSpell(undefined,hit.sourceId)||owned?.length!==1||isDniMonsterAbility(root.id,owned[0])||projection.effective.abilities.filter(a=>a.name===s.name).length!==1||root.spells.filter(a=>a.name===s.name).length!==1)return [];
  const tradition=innateEntry&&!hit.tr.includes(entry.tradition??'')?hit.tr[0]:entry.tradition;
  if(!tradition)return [];
  const base=resolveSpellEntry(s.name,0,tradition as SpellEntry['tradition'],root.level);
  const spell={...base,rank:Math.ceil(root.level/2)};
  if(spell.manualOnly||spell.publishedSpellSourceId!==hit.sourceId||!spell.isCantrip)return [];
  return [{spell,damageAdjustment:templateDamageBonus(projection.template,false),statistic:{ability,attackBonus:entry.attack+adjustment,spellDC:entry.dc+adjustment},optionKey:preparedCastPrefix+entry.entryId+':'+hit.sourceId,key:hit.sourceId,policy:'unlimited' as AbilityFrequency}];
 });
 return [...ranked,...cantrips];
}
export function planPublishedPreparedCast(actor:Combatant,selection:CastExecutionSelection,g:StrikeGeometry){
 const row=ownedPreparedCasts(actor,g).find(r=>r.optionKey===selection.optionKey&&r.spell.rank===selection.rank);
 if(!row)return;
 const clock={encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds};
 if(row.policy!=='unlimited'&&abilityResourceIssue(actor.abilityResources,actor.id,row.key,row.policy,clock))return;
 const variant=resolveCastVariant(row.spell,selection.actionCost,actor.level);
 if(!variant.ok)return;
 const spell=variant.spell,choice=selection.programChoice;
 if(requiresPrimitiveCastChoice(spell)?!primitiveCastChoices(spell)?.some(c=>c.key===choice):requiresPrimitiveSecondaryRecipient(spell)||requiresPrimitiveWeaponChoice(spell)||requiresPrimitiveCasterWeaponChoice(spell)?!choice:choice!==undefined&&(!allowsPrimitiveSpellEffectChoice(spell)||!choice))return;
 return {...row,spell,abilityResources:row.policy==='unlimited'?actor.abilityResources:spendAbilityResource(actor.abilityResources,actor.id,row.key,row.policy,clock)};
}
