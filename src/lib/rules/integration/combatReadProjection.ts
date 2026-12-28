import {projectTemporaryPropertyRunes} from './nativePrimitiveWeaponRuneUpgrade';
import {regaliaBearers,regaliaDamageBonus} from './implementAdept';
import {projectBombMix} from '../combat/loadedShot';
import {projectOwnedLengthMode} from '../../weaponEquipmentFacts';
import {projectWeaponCoatings} from '../effects/compiledCoatings';
import type {NumericModifier} from '../resolution/modifiers';
import {isAffixedMarker,activeAffixedMarker,withAffixedTraits,projectAffixedWeaponRunes} from './affixedWeaponActivation';
import type { Combatant, GridTile } from '../../../types/pf2e';
import { hasCondition, creatureDistanceFt, checkCreatureLine } from '../../combatEngine';
import { effectiveRunicWeapon, withinSpellAura } from '../../playerRules';
import { withMarshalAura } from './dedicationCombatEffects';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actorHandwrapsRunes,applyHandwrapsToUnarmedWeapon,projectWornFundamentalMirror,projectMirroredHandwraps} from './handwrapsRunes';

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

const spellAuraReach=(tileMap:Map<string,GridTile>,c:Combatant)=>(a:Combatant,r:number)=>withinSpellAura(r,creatureDistanceFt(a,c),checkCreatureLine(a,c,tileMap).blocked);
/** What standing in a moving aura adds to one creature: Blessed or Baned, and the marshal's aura. */
export function withAuras(state:readonly Combatant[],c:Combatant,tileMap:Map<string,GridTile>):Combatant{
 if(c.defeated)return c;
 const inAura=spellAuraReach(tileMap,c),pc=c.side==='pc',name=pc?'Blessed' as const:'Baned' as const;
 const source=!hasCondition(c,name)&&projectedSpellAura(state,c,pc?'Bless Aura':'Bane Aura',inAura);
 const lit=source?{...c,conditions:[...c.conditions,{name,...(pc?{}:{value:1}),sourceId:source.id}]}:c;
 if(!pc)return lit;
 const inspired=Math.max(0,...regaliaBearers(state,c,inAura).map(regaliaDamageBonus));
 return withMarshalAura(inspired&&!hasCondition(c,'Regalia Aura')?{...lit,conditions:[...lit.conditions,{name:'Regalia Aura' as const,value:inspired}]}:lit,state,inAura);
}
/** Read-only view of who stands in which aura, for checks that never read a weapon. */
export const projectSpellAuras=(state:readonly Combatant[],tileMap:Map<string,GridTile>):Combatant[]=>state.map(c=>withAuras(state,c,tileMap));
/** Bless on a spell attack roll. */
export const blessAttackModifiers=(state:readonly Combatant[],caster:Combatant,tileMap:Map<string,GridTile>):NumericModifier[]=>
 !hasCondition(caster,'Blessed')&&hasCondition(withAuras(state,caster,tileMap),'Blessed')?[{source:'Blessed',type:'status',value:1}]:[];
/** Everything a Strike reads: runes and coatings on the weapon, Runic Weapon, and the auras. */
export function projectStrikeState(state:readonly Combatant[],tileMap:Map<string,GridTile>):Combatant[]{
 return projectAffixedWeaponRunes(state).map(projectBombMix).map(c=>{
  const runic=c.conditions.filter(k=>k.name==='Runic Weapon'&&k.weaponId&&!isAffixedMarker(k));
  const armed=runic.length?{...c,weapons:c.weapons.map(w=>{const own=runic.filter(k=>k.weaponId===w.id);return own.length?effectiveRunicWeapon(w,Math.max(...own.map(k=>k.value??1))):w;})}:c;
  return withAuras(state,armed,tileMap);
 });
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
    return marshal(projectTemporaryPropertyRunes(projectWornFundamentalMirror(projectMirroredHandwraps({...c,weapons:weapons.map(w=>projectOwnedLengthMode(c,withAffixedTraits(c,w))),conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}))));
  });
}
