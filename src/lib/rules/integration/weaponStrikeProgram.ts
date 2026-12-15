import type {AttributeKey,Combatant,WeaponAttack} from '../../../types/pf2e';
import {weaponReady} from '../../playerEquipmentRules';
import {weaponAttributeContribution} from '../../inventoryWeapon';
import {getCritSpecDescription} from '../../compendium/characterRules';
import {rogueRacketName} from './sneakAttack';
import {planStrikeDamage} from './strikeDamage';

/** "Deal the weapon's damage as if you had hit with a melee Strike" inside a
 * declarative spell program (Hand of the Apprentice). The caster's chosen
 * held weapon is lowered into ordinary existing leaves: one damage packet
 * (doubled on a critical) and the weapon group's critical specialization.
 * The formula is measured through the shared Strike damage planner, so
 * Strike damage modifiers already on the caster are kept. Anything the
 * existing leaves cannot express fails closed (no weapon offered). */
export type WeaponStrikeAttribute='spellcasting';
export interface WeaponStrikeRow {readonly weaponChoice:'origin-held-weapon';readonly weaponStrike:WeaponStrikeAttribute}
type Leaf={primitive:string;input:Record<string,unknown>};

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
const conditionIds:Readonly<Record<string,string>>={'Off-Guard':'conditions:AJh5ex99aV6VTggg',Clumsy:'conditions:i3OJZU2nk64Df3xm'};
/** Critical specialization leaves the existing primitives already run. */
function specializationLeaves(w:WeaponAttack):Leaf[]|undefined{
 const spec=getCritSpecDescription(w.group);
 if(!spec.label||spec.saveType||spec.bleedDice||spec.splashToAdjacent||spec.needsAdjacentSurface||spec.extraDamagePerDie)return;
 // Club "up to 10 feet away", shield "knocked back 5 feet". Polearm lets the
 // attacker pick a direction, which the away-only leaf cannot express.
 if(spec.pushFt)return w.group==='club'||w.group==='shield'?[{primitive:'movement.forced',input:{recipient:'recipient',direction:'away',feet:spec.pushFt}}]:undefined;
 const id=spec.condition&&conditionIds[spec.condition];
 if(!id||spec.until!=='startOfYourNextTurn')return;
 return [{primitive:'condition.apply',input:{recipient:'recipient',conditionId:id,name:spec.condition,value:spec.conditionValue??null,duration:{value:1,unit:'round'}}}];
}
/** Measure the weapon's ordinary melee Strike damage with the attribute
 * replaced, by driving the shared planner with fixed dice. */
function measuredFormula(a:Combatant,w:WeaponAttack,attribute:AttributeKey){
 const c=contribution(a,w),mod=a.playerAttributes?.[attribute];
 if(!c||!Number.isSafeInteger(mod))return;
 const weapon={...w,damageBonus:w.damageBonus-c.damage+mod!};
 // Critical dice traits change the dice only on a critical; not expressible as a doubled packet.
 if(weapon.traits.some(t=>/^(deadly|fatal)/i.test(t.trim())))return;
 const target={...a,id:a.id+':weapon-strike-measure',side:a.side==='pc'?'enemy' as const:'pc' as const,conditions:[],damageSourceIdsSinceTurnEnd:[]};
 const run=(face:(sides:number)=>number)=>{
  const p=planStrikeDamage(a,target,weapon,[a,target],1,false,false,false,undefined,face);
  if(p.extraPackets.length||p.persistentOnHit.length||p.precisionDmg||p.supportConditionsToApply.length||p.modifierIssues?.length)return;
  return p.baseDmg+p.runeBonus;
 };
 let faces=0;
 const low=run(()=>1),two=run(()=>2),high=run(s=>{faces=s;return s;});
 if(low===undefined||two===undefined||high===undefined)return;
 const count=two-low;
 if(count<0||count>0&&(faces<2||(high-low)!==count*(faces-1)))return;
 const bonus=low-count;
 const formula=count?count+'d'+faces+(bonus>0?'+'+bonus:bonus<0?String(bonus):''):String(Math.max(1,bonus));
 return {formula,type:weapon.damageType.trim().toLowerCase()};
}
/** Lower the template's empty success/critical branches for one weapon. */
export function lowerWeaponStrikeSteps(steps:readonly unknown[],a:Combatant,weaponId:string|undefined,attribute:AttributeKey|undefined):unknown[]|undefined{
 const w=heldTrainedMeleeWeapon(a,weaponId),spec=w&&specializationLeaves(w),damage=w&&attribute&&measuredFormula(a,w,attribute);
 if(!w||!spec||!damage||steps.length!==2)return;
 const [check,branch]=steps as [unknown,{primitive?:string;input?:{on?:string;branches?:Record<string,unknown[]>}}];
 const b=branch?.input?.branches;
 if(branch?.primitive!=='composition.branch'||branch.input?.on!=='attack-degree'||!b||!['criticalFailure','failure','success','criticalSuccess'].every(d=>Array.isArray(b[d])&&!b[d].length))return;
 const packet=(multiplier?:2)=>({primitive:'damage.combat-application',input:{recipient:'recipient',formula:damage.formula,type:damage.type,...(multiplier?{multiplier}:{})}});
 return [check,{...branch,input:{...branch.input,branches:{criticalFailure:[],failure:[],success:[packet()],criticalSuccess:[packet(2),...spec]}}}];
}
export function weaponStrikeChoices(a:Combatant){
 return a.weapons.filter(w=>heldTrainedMeleeWeapon(a,w.id)&&specializationLeaves(w)).map(w=>({key:w.id,sourceLabel:w.name}));
}
