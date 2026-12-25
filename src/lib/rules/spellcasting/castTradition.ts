import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {CombatEncounterData} from '../../../types/pf2e';
import {ownedEnemyPlacement,lookupCreature} from '../../bestiary';
import {creatureCastings,publishedEnemySpellTradition,type CastingTradition} from '../../monsterSpells';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';

/** Focus spells are of the tradition of the class that gives them. Classes whose
 * tradition their players choose are read from their own spellcasting. */
const CLASS_TRADITION:Readonly<Record<string,CastingTradition>>={cleric:'divine',champion:'divine',oracle:'divine',animist:'divine',druid:'primal',ranger:'primal',bard:'occult',psychic:'occult',wizard:'arcane',magus:'arcane'};
const ranked=(t:unknown):t is CastingTradition=>t==='arcane'||t==='divine'||t==='occult'||t==='primal';
type Spell=Pick<SpellEntry,'id'>&Partial<Pick<SpellEntry,'name'|'isCantrip'|'publishedSpellSourceId'|'tradition'|'traits'|'itemActivation'>>;
/** How a published creature casts this spell, by its own stat block. */
function printedTradition(root:string,spell:Spell):CastingTradition|undefined{
 const own=[...new Set(creatureCastings(root).filter(s=>s.spellSourceId===spell.publishedSpellSourceId||s.name===spell.name).map(s=>s.tradition))];
 if(own.length)return own.length===1&&ranked(own[0])?own[0]:undefined;
 return spell.name?publishedEnemySpellTradition(root,spell.name,!!spell.isCantrip,lookupCreature(root)?.notes??[]):undefined;
}
/** What tradition a creature casts a spell with; undefined when nothing says it. */
export function castTradition(caster:Partial<Pick<Combatant,'spellcasters'|'monsterSaveRoot'>>,spell:Spell):CastingTradition|undefined{
 if(spell.itemActivation)return;
 const printed=caster.monsterSaveRoot&&printedTradition(caster.monsterSaveRoot.parentId,spell);
 if(printed)return printed;
 if(ranked(spell.tradition))return spell.tradition;
 const named=spell.traits?.map(t=>CLASS_TRADITION[t.toLowerCase()]).find(Boolean);
 if(named)return named;
 if(spell.tradition==='focus'){const own=caster.spellcasters?.find(sc=>sc.castingSource!=='archetype'&&ranked(sc.tradition))?.tradition;return ranked(own)?own:undefined;}
 const lists=(spell.name?lookupCompendiumSpell(spell.name)?.tr:undefined)?.filter(ranked)??[];
 return lists.length===1?lists[0]:undefined;
}
/** Whether a creature can cast divine spells: from slots, a focus pool or on its own. */
export function castsDivineSpells(creature:Combatant,encounter?:Pick<CombatEncounterData,'enemies'>):boolean{
 if(creature.spellcasters?.some(sc=>sc.spells.some(s=>castTradition(creature,s.tradition==='innate'&&ranked(sc.tradition)?{...s,tradition:sc.tradition}:s)==='divine')||sc.tradition==='divine'&&Object.values(sc.slotsMax??{}).some(n=>n>0)))return true;
 if(creature.focusSpells?.some(s=>castTradition(creature,s)==='divine'))return true;
 const root=encounter&&ownedEnemyPlacement(creature,encounter)?.compendiumId;
 return !!root&&(creatureCastings(root).some(s=>s.tradition==='divine')||!!lookupCreature(root)?.notes?.some(n=>/^Manual spellcasting: divine\b/i.test(n)));
}
