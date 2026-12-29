import {normalizeTraits} from '../traits/traitRegistry';
import {primitivePropertyRuneChoices,requiresHeldWeaponAreaChoice,heldWeaponAreaSelection} from '../../compendium/primitiveSpellDisplay';
import {propertyRuneGrantChoices} from './nativePrimitiveWeaponRuneUpgrade';
import type {AttributeKey,Combatant,WeaponAttack} from '../../../types/pf2e';
import {weaponReady} from '../../playerEquipmentRules';
import {weaponAttributeContribution} from '../../inventoryWeapon';
import {getCritSpecDescription} from '../../compendium/characterRules';
import {rogueRacketName} from './sneakAttack';
import {grantedCriticalSpecializationSupported,criticalDisplacementOptions} from './criticalSpecialization';

/** "Deal the weapon's damage as if you had hit with a melee Strike" inside a
 * declarative spell program (Hand of the Apprentice). The caster's chosen
 * held weapon is lowered into the damage.weapon-strike leaf, which settles
 * through the shared Strike damage planner (runes, deadly/fatal, property
 * damage, critical specialization), plus away-only push leaves. Anything
 * the leaves cannot express fails closed (no weapon offered). */
export type WeaponStrikeAttribute='spellcasting';
export interface WeaponStrikeRow {readonly weaponChoice:'origin-held-weapon';readonly weaponStrike:WeaponStrikeAttribute}
type Leaf={primitive:string;input:Record<string,unknown>;result?:string};

const unarmed=(w:WeaponAttack)=>w.traits.some(t=>t.trim().toLowerCase()==='unarmed')||w.group==='brawling';
function contribution(a:Combatant,w:WeaponAttack){
 if(!a.playerAttributes)return;
 const thief=a.className==='Rogue'&&rogueRacketName(a.playerSubclass??'')==='thief';
 return weaponAttributeContribution(w,a.playerAttributes,thief,w.attackAttribute);
}
/** Trained: the baked attack bonus still carries a proficiency bonus of at
 * least level + 2 after its attribute and potency item bonus are removed. */
function trained(a:Combatant,w:WeaponAttack){
 const c=contribution(a,w);
 if(!c)return false;
 return w.attackBonus-c.attack-(Number.isSafeInteger(w.potency)?w.potency!:0)>=a.level+2;
}
/** "A held melee weapon with which you are trained." */
export function heldTrainedMeleeWeapon(a:Combatant,weaponId:string|undefined){
 const matches=a.weapons.filter(w=>w.id===weaponId);
 if(a.side!=='pc'||matches.length!==1)return;
 const w=matches[0];
 if(w.isRanged||unarmed(w)||(a.heldWeaponHands?.[w.id]??0)<1||!weaponReady(a,w)||!trained(a,w))return;
 return w;
}
/** The weapon with its damage attribute replaced by the casting attribute. */
export function weaponWithAttribute(a:Combatant,w:WeaponAttack,attribute:AttributeKey):WeaponAttack|undefined{
 const c=contribution(a,w),mod=a.playerAttributes?.[attribute];
 if(!c||!Number.isSafeInteger(mod))return;
 return {...w,damageBonus:w.damageBonus-c.damage+mod!};
}
/** Critical specialization the shared Strike planner settles, plus pushes as
 * separate forced-movement leaves gated by a shared post-critical choice.
 * The axe splash is settled by the damage leaf itself from the
 * attack total. Bow pinning (adjacent surface) is not offered. */
function pushLeaves(a:Combatant,w:WeaponAttack):Leaf[]|undefined{
 const spec=getCritSpecDescription(w.group),choices=criticalDisplacementOptions(w.group);
 if(choices.length){
  const options=choices.map((c,n)=>({key:'option-'+(n+1),label:c.label}));
  const branches:Leaf[]=choices.flatMap((c,n)=>{
   const value=c.value;
   const feet='pushFt' in value?value.pushFt:5;
   if(!feet)return [];
   const move={primitive:'movement.forced',input:{recipient:'recipient',direction:'away',feet,...('direction' in value?{vector:value.direction}:{})}};
   return [{primitive:'composition.branch',input:{on:'critical-displacement',when:{choice:options[n].key},then:[move]}}];
  });
  return [{primitive:'choice.select',input:{recipient:'recipient',options},result:'critical-displacement'},...branches];
 }
 if(spec.pushFt)return [{primitive:'movement.forced',input:{recipient:'recipient',direction:'away',feet:spec.pushFt}}];
 return grantedCriticalSpecializationSupported(a,w)?[]:undefined;
}
/** Lower the template's empty success/critical branches for one weapon. */
export function lowerWeaponStrikeSteps(steps:readonly unknown[],a:Combatant,weaponId:string|undefined,attribute:AttributeKey|undefined):unknown[]|undefined{
 const w=heldTrainedMeleeWeapon(a,weaponId),push=w&&pushLeaves(a,w);
 if(!w||!push||!attribute||!weaponWithAttribute(a,w,attribute)||steps.length!==2)return;
 const [check,branch]=steps as [unknown,{primitive?:string;input?:{on?:string;branches?:Record<string,unknown[]>}}];
 const b=branch?.input?.branches;
 if(branch?.primitive!=='composition.branch'||branch.input?.on!=='attack-degree'||!b||!['criticalFailure','failure','success','criticalSuccess'].every(d=>Array.isArray(b[d])&&!b[d].length))return;
 const axe=!!getCritSpecDescription(w.group).splashToAdjacent;
 const damage=(critical:boolean)=>({primitive:'damage.weapon-strike',input:{recipient:'recipient',weaponId:w.id,critical,...(critical&&axe?{valueBinding:'prior-attack-total'}:{})},...(critical&&axe?{using:'attack-degree'}:{})});
 return [check,{...branch,input:{...branch.input,branches:{criticalFailure:[],failure:[],success:[damage(false)],criticalSuccess:[damage(true),...push]}}}];
}
export function weaponStrikeChoices(a:Combatant){
 return a.weapons.filter(w=>heldTrainedMeleeWeapon(a,w.id)&&pushLeaves(a,w)).map(w=>({key:w.id,sourceLabel:w.name}));
}

/** Every damage type of the caster's own weapons, versatile ones included. */
export function wieldedDamageTypes(caster:Pick<Combatant,'weapons'>):string[]{
 return [...new Set(caster.weapons.filter(w=>!w.traits.some(t=>t.toLowerCase()==='unarmed')).flatMap(w=>[w.damageType.toLowerCase(),...w.traits.flatMap(t=>({b:'bludgeoning',p:'piercing',s:'slashing'} as Record<string,string>)[/^versatile[ -]([bps])$/i.exec(t)?.[1].toLowerCase()??'']??[])]))];
}

/** Caster weapon selectors share the same legal choice projection. */
export function casterWeaponChoices(a:Combatant,spell:import('../../../types/pf2e').SpellEntry){
 const runes=primitivePropertyRuneChoices(spell,a.level);
 return runes?propertyRuneGrantChoices(a,runes):requiresHeldWeaponAreaChoice(spell)?heldWeaponAreaChoices(a):weaponStrikeChoices(a);
}

/** Damage dice of a held weapon as wielded, not its striking-rune count or modifiers. */
function heldAreaWeapon(a:Combatant,id:string|undefined){
 const w=a.weapons.find(w=>w.id===id);
 if(!w||unarmed(w)||!(a.heldWeaponHands?.[w.id])||!weaponReady(a,w))return;
 const two=normalizeTraits(w.traits,'weapon').active.find(t=>t.id==='two-hand')?.parameter;
 const die=a.heldWeaponHands?.[w.id]===2&&two?.kind==='dice'?two.sides:w.damageDie;
 if(![4,6,8,10,12].includes(die)||!['bludgeoning','piercing','slashing'].includes(w.damageType))return;
 return {w,die};
}
export function heldWeaponAreaChoices(a:Combatant){
 return a.weapons.flatMap(w=>{const p=heldAreaWeapon(a,w.id);return p?(['cone','emanation'] as const).map(shape=>({key:JSON.stringify([w.id,shape]),sourceLabel:w.name+' (d'+p.die+' '+w.damageType+') — '+(shape==='cone'?'30-ft cone':'10-ft emanation')})):[];});
}
export function lowerWeaponAreaSteps(template:unknown,a:Combatant,id:string|undefined,rank:number){
 const held=heldAreaWeapon(a,heldWeaponAreaSelection(id)?.weaponId);
 if(!held||!Array.isArray(template)||template.length!==3)return;
 const [amount,save,branch]=template as Leaf[];
 const branches=branch.input.branches as Record<string,Leaf[]>;
 if(amount.primitive!=='check.roll'||amount.input.formula!==rank+'d4'||save.primitive!=='check.roll'||branch.primitive!=='composition.branch'||!branches)return;
 return [{...amount,input:{...amount.input,formula:rank+'d'+held.die}},save,{...branch,input:{...branch.input,branches:Object.fromEntries(Object.entries(branches).map(([d,leaves])=>[d,leaves.map(l=>({...l,input:{...l.input,type:held.w.damageType}}))]))}}];
}
