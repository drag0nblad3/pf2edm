import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import {lookupCreature} from '../../bestiary';
import {publishedEnemyCantrip} from '../../monsterSpells';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {applySubtierTemplate,templateForCreature} from '../../pf2eRules';
import {spellTargetCount} from './spellTargetSelection';
import {spellActionTraits} from './spellDisruption';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {reviewedSaveAbilityIssue,type ReviewedSaveAbility} from './reviewedSaveAbilityDefinition';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson} from '../core/predicates';
import type {Json} from '../core/contracts';

export const ENEMY_SAVE_CANTRIP_PREFIX='monster-save:cantrip:';
export const enemySaveCantripId=(placementId:string,name:string)=>ENEMY_SAVE_CANTRIP_PREFIX+JSON.stringify([placementId,name]);
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
/** Lower an exact at-will published spell into the already-running save batch.
 * The spell profile is independently rematerialized, not inferred from the
 * ability label or its legacy text. No new save/damage executor. */
export function bindEnemySaveCantrip(actor:Combatant,id:string,g:StrikeGeometry):ReviewedSaveAbility|undefined{
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const rows=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId),placed=rows[0];
 const root=placed?.compendiumId?lookupCreature(placed.compendiumId):undefined;
 if(rows.length!==1||!root||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed)||
   (placed.appliedTemplate!==undefined&&!['weak','elite'].includes(placed.appliedTemplate)))return;
 const effective=applySubtierTemplate(placed,templateForCreature(placed,g.encounter.creatureTemplates,'none'));
 const spellRows=root.spells.filter(s=>enemySaveCantripId(placed.id,s.name)===id);
 if(spellRows.length!==1)return;
 const name=spellRows[0].name;
 const canonical=publishedEnemyCantrip(name,root.level,root.notes);
 if(!canonical)return;
 // Rebuild the printed cast before applying the same template as the encounter.
 const expected=applySubtierTemplate({...placed,appliedTemplate:undefined,level:root.level,abilities:[canonical]},effective.appliedTemplate??'none');
 if(actor.level!==expected.level||effective.level!==expected.level)return;
 const owned=actor.abilities?.filter(a=>a.name===name),authored=effective.abilities.filter(a=>a.name===name);
 if(owned?.length!==1||authored.length!==1||!same(expected.abilities[0],owned[0])||!same(expected.abilities[0],authored[0]))return;
 const ability:EnemyAbility=owned[0],spell=canonical.spell;
 if(!spell||spell.isCantrip!==true||spell.isInnate!==true||spell.innateUsesPerDay!==undefined||spell.isSpellAttack||!spell.saveType||!spell.saveOutcomes||
   spell.saveModifiers||spell.saveImmunity||spell.healFormula||spell.persistentDamage||spell.conditionApplied||spell.castVariants||spell.lightEffect||
   spell.summonSubtype||spell.manualOnly||!Array.isArray(spell.traits)||ability.actions!==2||!Number.isSafeInteger(ability.dc))return;
 // The player-profile validator requires a non-innate casting tradition.
 // The actual innate occurrence has already matched both canonical owners.
 // Normalize only casting metadata for the independent mechanical comparison.
 const hit=lookupCompendiumSpell(spell.name);
 const tradition=(['arcane','divine','occult','primal'] as const).find(t=>hit?.tr.includes(t));
 if(!tradition||!hit?.sourceId||spell.publishedSpellSourceId!==hit.sourceId)return;
 const source=reviewedAtomicDirectSaveSource({...spell,isInnate:false,tradition},root.level);
 if(!source||validateExplicitSaveOutcomes(spell.saveOutcomes))return;
 const count=spellTargetCount(spell);
 const target:ReviewedSaveAbility['target']|undefined=spell.targetType==='singleEnemy'?{kind:'single-hostile',rangeFt:spell.rangeFt}:
   spell.targetType==='multiEnemy'&&count&&count.min===1&&count.max===2&&!count.pairwiseWithinFt?{kind:'multi-hostile',rangeFt:spell.rangeFt,min:1,max:2}:undefined;
 if(!target)return;
 const damage=spell.damageComponents?.map(p=>({formula:p.formula,type:p.type}))??(spell.damageFormula&&spell.damageType?[{formula:spell.damageFormula,type:spell.damageType}]:[]);
 if(spell.damageComponents?.some(p=>p.category&&p.category!=='normal'))return;
 // The template adjusts the total once, not every component. Only
 // single-packet casts can safely use the adjusted aggregate formula.
 if(effective.appliedTemplate){
  const adjusted=ability.spell?.damageFormula;
  if(!adjusted||damage.length!==1||damage[0].formula!==spell.damageFormula)return;
  damage[0].formula=adjusted;
 }
 const d:ReviewedSaveAbility={id,source:{id,kind:'creature',name,origin:source},revision:actor.monsterSaveRoot?.revision??'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
  fingerprint:JSON.stringify([root.id,source,root.level,ability]),creatureId:placed.id,nativeAbility:ability,review:'complete',
  frequency:'unlimited',actions:2,traits:spellActionTraits(spell),save:spell.saveType,dc:ability.dc!,magical:true,target,damage,outcomes:structuredClone(spell.saveOutcomes)};
 return reviewedSaveAbilityIssue(d)?undefined:d;
}
