import type { Combatant, GridTile } from '../../../types/pf2e';
import { hasCondition, creatureDistanceFt, checkCreatureLine } from '../../combatEngine';
import { effectiveRunicWeapon, withinSpellAura } from '../../playerRules';
import { withMarshalAura } from './dedicationCombatEffects';

/** Transitional legacy effects still need source-owned lifetime migration.
 * This predicate is an admission boundary, not a new effect registry. */
export function hasLegacyDynamicEffects(state:readonly Combatant[]):boolean {
  return state.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name)));
}

/** Read-only view of existing board effects. Always project from raw combatant
 * state. Never publish this view as authoritative state or apply it twice.
 * The source conditions remain owned by their existing lifetime paths. */
export function projectCombatReadState(storedCombatants:readonly Combatant[],tileMap:Map<string,GridTile>):Combatant[]{
  return storedCombatants.map(c=>{
    if(c.defeated)return c;
    const inAura=(a:Combatant,r:number)=>withinSpellAura(r,creatureDistanceFt(a,c),checkCreatureLine(a,c,tileMap).blocked);
    const bane=storedCombatants.find(a=>a.side==='pc'&&c.side==='enemy'&&!a.defeated&&a.conditions.some(k=>k.name==='Bane Aura'&&k.affectedIds?.includes(c.id)&&inAura(a,k.auraRadiusFt??10)));
    if(c.side!=='pc')return bane?{...c,conditions:[...c.conditions,{name:'Baned' as const,value:1,sourceId:bane.id}]}:c;
    const marshal=(x:Combatant)=>withMarshalAura(x,storedCombatants,inAura);
    const aura=!hasCondition(c,'Blessed')&&storedCombatants.find(a=>a.side==='pc'&&!a.defeated&&a.conditions.some(k=>k.name==='Bless Aura'&&inAura(a,k.auraRadiusFt??15)));
    const runic=c.conditions.filter(k=>k.name==='Runic Weapon');
    const weapons=runic.length?c.weapons.map(w=>{const effects=runic.filter(k=>k.weaponId===w.id);return effects.length?effectiveRunicWeapon(w,Math.max(...effects.map(k=>k.value??1))):w;}):c.weapons;
    return marshal(aura||runic.length?{...c,weapons,conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}:c);
  });
}
