import {projectOwnedLengthMode} from '../../weaponEquipmentFacts';
import {projectWeaponCoatings} from '../effects/compiledCoatings';
import {isAffixedMarker,activeAffixedMarker,withAffixedTraits} from './affixedWeaponActivation';
import type { Combatant, GridTile } from '../../../types/pf2e';
import { hasCondition, creatureDistanceFt, checkCreatureLine } from '../../combatEngine';
import { effectiveRunicWeapon, withinSpellAura } from '../../playerRules';
import { withMarshalAura } from './dedicationCombatEffects';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actorHandwrapsRunes,applyHandwrapsToUnarmedWeapon,projectWornFundamentalMirror} from './handwrapsRunes';

/** Transitional legacy effects still need source-owned lifetime migration.
 * This predicate is an admission boundary, not a new effect registry.
 * Paths that never read weapons pass weapons=false: Runic Weapon changes
 * only the projected weapon of a Strike. */
export function hasLegacyDynamicEffects(state:readonly Combatant[],weapons=true):boolean {
  return state.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura',...(weapons?['Runic Weapon']:[])].includes(k.name)&&!isAffixedMarker(k)));
}

/** Shared read-only selection for the existing fixed-duration moving spell
 * auras. The source marker owns lifetime and radius, while the recipient
 * must pass the actual current spatial and trait-immunity gates. */
function projectedSpellAura(state:readonly Combatant[],recipient:Combatant,name:'Bless Aura'|'Bane Aura',
 inAura:(source:Combatant,radius:number)=>boolean):Combatant|undefined{
 if(recipient.defeated||explicitEffectTraitImmunities(recipient,['mental']).length)return;
 return state.find(a=>a.side==='pc'&&!a.defeated&&
   (name==='Bless Aura'?recipient.side==='pc':recipient.side==='enemy')&&
   a.conditions.some(k=>{
    if(k.name!==name||k.sourceId!==undefined&&k.sourceId!==a.id||
       k.durationRounds!==undefined&&(!Number.isSafeInteger(k.durationRounds)||k.durationRounds<=0)||
       name==='Bane Aura'&&!k.affectedIds?.includes(recipient.id))return false;
    const radius=k.auraRadiusFt??(name==='Bless Aura'?15:10);
    return Number.isSafeInteger(radius)&&radius>0&&inAura(a,radius);
   }));
}

/** Read-only view of existing board effects. Always project from raw combatant
 * state. Never publish this view as authoritative state or apply it twice.
 * The source conditions remain owned by their existing lifetime paths. */
export function projectCombatReadState(storedCombatants:readonly Combatant[],tileMap:Map<string,GridTile>):Combatant[]{
  return storedCombatants.map(raw=>{
    if(raw.defeated)return raw;
    const c=projectWeaponCoatings(raw);
    const inAura=(a:Combatant,r:number)=>withinSpellAura(r,creatureDistanceFt(a,c),checkCreatureLine(a,c,tileMap).blocked);
    const bane=!hasCondition(c,'Baned')&&projectedSpellAura(storedCombatants,c,'Bane Aura',inAura);
    if(c.side!=='pc')return bane?{...c,conditions:[...c.conditions,{name:'Baned' as const,value:1,sourceId:bane.id}]}:c;
    const marshal=(x:Combatant)=>withMarshalAura(x,storedCombatants,inAura);
    const aura=!hasCondition(c,'Blessed')&&projectedSpellAura(storedCombatants,c,'Bless Aura',inAura);
    const handwraps=actorHandwrapsRunes(c);
    const runic=c.conditions.filter(k=>k.name==='Runic Weapon'&&(!isAffixedMarker(k)||activeAffixedMarker(c,k)));
    const weapons=handwraps||runic.length?c.weapons.map(w=>{
      let next=handwraps?applyHandwrapsToUnarmedWeapon(w,handwraps):w;
      const effects=runic.filter(k=>k.weaponId===next.id);
      if(effects.length)next=effectiveRunicWeapon(next,Math.max(...effects.map(k=>k.value??1)));
      return next;
    }):c.weapons;
    return marshal(projectWornFundamentalMirror({...c,weapons:weapons.map(w=>projectOwnedLengthMode(c,withAffixedTraits(c,w))),conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}));
  });
}
