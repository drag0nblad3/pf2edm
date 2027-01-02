import {checkDegreeFor} from '../combat/unhurriedCheck';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {battleMedicineToolkit,combatToolkitCheck} from './combatToolkits';
import {combatActionRestrictions} from './combatConditionProjection';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {medicineChoices,skillGuidanceBonus,forensicMedicineHealing} from '../../playerRules';
import {assuranceResult,treatWoundsDegree,medicineHealingBonus,battleMedicineImmune,recordBattleMedicineImmunity} from '../exploration/medicineFeats';
import {medicHealingBonus,medicImmunityOverrideAvailable,spendMedicImmunityOverride} from './dedicationCombatEffects';
import {checkedDie,type DieRoller} from '../resolution/checks';

const blocked=(reason:string)=>({ok:false as const,reason});
/** Preview and post-movement execution share current target, toolkit and
 * immunity authority. No roll, action debit, UI state or mutation here. */
export function previewBattleMedicine(actor:Combatant,target:Combatant,tileMap:Map<string,GridTile>,round:number,nowSeconds?:number){
 if(actor.defeated||target.defeated||(actor.side==='pc'?target.side!=='pc':actor.side==='enemy'?target.side!=='enemy':true))return blocked('Battle Medicine requires a living ally.');
 if(!Number.isSafeInteger(round)||round<1)return blocked('Invalid encounter round.');
 if(!actor.feats?.some(f=>f.combatActionKey==='battle_medicine'&&f.level<=actor.level))return blocked('Battle Medicine requires the owned action.');
 const kit=battleMedicineToolkit(actor);
 if(!kit||combatActionRestrictions(actor,{id:'battle-medicine',traits:['manipulate','healing']}).length)return blocked('Battle Medicine requires an accessible healer’s toolkit and permission to act.');
 const rank=actor.skillRanks?.medicine??(actor.side==='enemy'&&Number.isFinite(actor.skills?.medicine)?(actor.level>=7&&(actor.skills.medicine??0)>=16?3:actor.level>=3&&(actor.skills.medicine??0)>=10?2:1):0),tiers=medicineChoices(rank);
 if(!tiers.length)return blocked('Battle Medicine requires trained Medicine.');
 if(target.id!==actor.id&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,tileMap,5,true).blocked))return blocked(target.name+' must be adjacent (or yourself).');
 const immune=battleMedicineImmune(actor,target.id,round);
 const medicOverride=immune&&medicImmunityOverrideAvailable(actor,nowSeconds);
 if(immune&&!medicOverride)return blocked(target.name+' is still immune to your Battle Medicine.');
 return {ok:true as const,kit,rank,tiers,medicOverride};
}

/** Resolve checks against the current snapshot using the caller's die
 * stream. The enclosing action owns all costs and actual HP settlement. */
export function planBattleMedicine(actor:Combatant,target:Combatant,tileMap:Map<string,GridTile>,round:number,nowSeconds:number|undefined,dc:number,assured:boolean,roll:DieRoller){
 const preview=previewBattleMedicine(actor,target,tileMap,round,nowSeconds);
 if(!preview.ok)return preview;
 const tier=preview.tiers.find(t=>t.dc===dc);
 if(!tier)return blocked('Medicine proficiency does not permit this DC.');
 const fixed=assured?assuranceResult(actor,'medicine',actor.level,preview.rank):undefined;
 if(assured&&fixed===undefined)return blocked('Medicine Assurance is not owned.');
 const mod=assured?0:combatToolkitCheck(actor,'medicine',preview.kit,[{source:'guidance',type:'status',value:skillGuidanceBonus(actor.conditions)}],'battle-medicine',{nowSeconds});
 const check=treatWoundsDegree(assured?'assurance':'normal',mod,dc,assured?undefined:rollSkillDie(actor,s=>checkedDie(roll,s)),fixed,(natural,total,at)=>checkDegreeFor(actor,natural,total,at));
 const degree=check.degree,baseDice=degree==='criticalSuccess'?4:degree==='success'?2:0;
 const base=baseDice?Array.from({length:baseDice},()=>checkedDie(roll,8)).reduce((a,b)=>a+b,0)+tier.bonus:0;
 const bonus=medicineHealingBonus(target,degree,medicHealingBonus(actor,dc));
 const heal=forensicMedicineHealing(actor,base)+bonus;
 const hurt=degree==='criticalFailure'?checkedDie(roll,8):0;
 return {ok:true as const,assured,actorId:actor.id,targetId:target.id,tier,check,heal,hurt,medicIncrease:bonus-medicineHealingBonus(target,degree),medicOverride:preview.medicOverride};
}
type Planned=Extract<ReturnType<typeof planBattleMedicine>,{ok:true}>;
/** Spend only the treatment immunity/override on the current actor, never
 * replace HP or conditions with a stale pre-treatment snapshot. */
export function settleBattleMedicineUse(actor:Combatant,target:Combatant,plan:Planned,round:number,nowSeconds?:number):Combatant{
 if(actor.id!==plan.actorId||target.id!==plan.targetId)throw Error('Battle Medicine plan identity mismatch');
 const spent=plan.assured?actor:spendCheckMisfortune(actor);
 return plan.medicOverride?spendMedicImmunityOverride(spent,nowSeconds):{...spent,...recordBattleMedicineImmunity(actor,target,round)};
}
