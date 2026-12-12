import type {SpellEntry,SpellSaveOutcomes} from '../../types/pf2e';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import {isRecord} from '../rules/core/predicates';

/** The UI projects only the damage table; the native transaction owns the
 * exact penalty and its independent next-turn boundary. */
export function projectGroupedTimedDisplay(spell:SpellEntry,hit:CompendiumSpell,branches:Record<string,unknown>):SpellEntry{
 const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:2,conditions:[]},failure:{damageMultiplier:1,conditions:[]},success:{damageMultiplier:.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
 let components:NonNullable<SpellEntry['damageComponents']>|undefined;
 if(!Array.isArray(branches.criticalSuccess)||branches.criticalSuccess.length||!hit.dm?.length)return spell;
 for(const degree of ['criticalFailure','failure','success'] as const){
  const leaves=branches[degree];
  if(!Array.isArray(leaves)||leaves.length!==2)return spell;
  const [damage,mod]=leaves;
  if(!isRecord(damage)||damage.primitive!=='damage.combat-application'||!isRecord(damage.input)||damage.input.multiplier!==table[degree].damageMultiplier||damage.input.rounding!=='whole-roll'||!Array.isArray(damage.input.packets)||damage.input.packets.length!==hit.dm.length||damage.input.persistent!==undefined||!damage.input.packets.every((p,i)=>isRecord(p)&&typeof p.formula==='string'&&p.type===hit.dm![i].t))return spell;
  const packets=damage.input.packets.map(p=>({formula:String(p.formula),type:String(p.type)}));
  if(packets[0].formula!==spell.damageFormula||packets[0].type!==spell.damageType||components&&JSON.stringify(components)!==JSON.stringify(packets))return spell;
  components=packets;
  if(!isRecord(mod)||mod.primitive!=='effect.check-modifier'||!isRecord(mod.input)||mod.input.recipient!=='recipient'||mod.input.selector!=='all Speeds'||mod.input.type!=='circumstance'||typeof mod.input.value!=='number'||mod.input.value>=0||!isRecord(mod.input.duration)||mod.input.duration.boundary!=='end'||mod.input.duration.owner!=='origin'||mod.input.duration.turn!=='next')return spell;
 }
 return {...spell,manualOnly:false,damageComponents:components,saveOutcomes:table};
}
