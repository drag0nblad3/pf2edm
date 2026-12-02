import type { EnemyAbility } from '../types/pf2e';
import {lookupCompendiumSpell} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
const supported=new Set(['daze','electric arc','telekinetic projectile','void warp','frostbite','needle darts']);
/** A single published spellcasting entry is enough to cast verified at-will cantrips.
 * Do not infer ranked slots, innate frequencies or mixed-entry DC assignments. */
export function publishedEnemyCantrip(name:string,level:number,notes:readonly string[]):EnemyAbility|undefined{
 const hit=lookupCompendiumSpell(name);if(!hit?.t.includes('cantrip')||!supported.has(name.toLowerCase()))return;
 const entries=notes.filter(n=>n.startsWith('Manual spellcasting:'));
 if(entries.length!==1)return;
 const match=entries[0].match(/\(DC (\d+), attack ([+-]?\d+)\)\./);
 if(!match)return;
 const spell=resolveSpellEntry(name,0,'innate',level,false,true);
 if(spell.manualOnly||spell.actions!==2||!spell.damageFormula)return;
 return {name,actions:2,type:'spell',description:spell.description,rangeFt:spell.rangeFt,dc:Number(match[1]),spellAttackBonus:Number(match[2]),spell};
}
