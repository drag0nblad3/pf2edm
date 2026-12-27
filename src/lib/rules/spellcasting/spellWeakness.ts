import type {Combatant,ConditionInstance,SpellEntry} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {CastingTradition} from '../../monsterSpells';
import {effectCheckModifiers} from '../effects/conditions';
import {castTradition} from './castTradition';

type Caster=Partial<Pick<Combatant,'spellcasters'|'focusSpells'|'monsterSaveRoot'>>;
type SpellRef=Partial<Pick<SpellEntry,'id'|'name'|'publishedSpellSourceId'|'tradition'|'traits'|'isCantrip'|'itemActivation'>>;
const TRADITIONS:readonly CastingTradition[]=['arcane','divine','occult','primal'];
const isTradition=(t:unknown):t is CastingTradition=>TRADITIONS.includes(t as CastingTradition);

/** The tradition of a spell as this creature casts it. A spell named only by its
 * published ID is found among the caster's own; one from an item is of the
 * tradition the caster casts with. */
export function spellTradition(caster:Caster,ref:SpellRef):CastingTradition|undefined{
 if(isTradition(ref.tradition))return ref.tradition;
 const same=(s:SpellEntry)=>ref.publishedSpellSourceId!==undefined&&s.publishedSpellSourceId===ref.publishedSpellSourceId;
 for(const sc of caster.spellcasters??[])for(const s of sc.spells??[])if(same(s)){
  const found=castTradition(caster,s)??(isTradition(sc.tradition)?sc.tradition:undefined);
  if(found)return found;
 }
 const focus=caster.focusSpells?.find(same),known=castTradition(caster,{id:'',...(focus??ref)});
 if(known)return known;
 const own=[...new Set((caster.spellcasters??[]).map(sc=>sc.tradition).filter(isTradition))];
 return own.length===1?own[0]:undefined;
}
/** A weakness to every spell of one tradition, written as its damage type. */
export const traditionWeakness=(tradition:CastingTradition)=>tradition+' spells';
export const weaknessTradition=(type:string):CastingTradition|undefined=>TRADITIONS.find(t=>traditionWeakness(t)===type.trim().toLowerCase());

/** A −2 status penalty to AC and saves against spells of the traditions the creature is weak to. */
export function exposedWeakness(target:Pick<Combatant,'weaknesses'>,sourceId:string):ConditionInstance|undefined{
 const traditions=(target.weaknesses??[]).flatMap(w=>weaknessTradition(w.type)??[]);
 if(!traditions.length)return;
 const row={type:'status' as const,value:-2,anyEffectTraits:traditions};
 return {name:'Item Effect',sourceId,checkModifiers:[{kind:'check',selector:'save',...row},{kind:'check',selector:'reflex',...row},{kind:'dc',selector:'ac',...row}]};
}
/** What the target's effects say about spells of this tradition alone. Effects
 * that also hold against other spells are left to the ordinary owners. */
export function spellTraditionModifiers(target:Partial<Pick<Combatant,'conditions'>>,caster:Caster,spell:SpellRef,against:'ac'|'save'|'reflex'):NumericModifier[]{
 const scoped=(target.conditions??[]).flatMap(c=>{
  const rows=c.checkModifiers?.filter(m=>m.anyEffectTraits?.some(isTradition));
  return rows?.length?[{name:'exposed weakness',checkModifiers:rows}]:[];
 });
 if(!scoped.length)return [];
 const tradition=spellTradition(caster,spell);
 return tradition&&!spell.traits?.some(t=>t.toLowerCase()===tradition)?effectCheckModifiers(scoped,{kind:against==='ac'?'dc':'check',selector:against,effectTraits:[tradition]}):[];
}
