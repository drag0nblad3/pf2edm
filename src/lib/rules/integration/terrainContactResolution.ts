import type {Combatant} from '../../../types/pf2e';
import type {DieRoller} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {resolveNativeSaveResponses,saveResponseData,applyNativeSaveResponses,saveResponsePossible} from './nativeSaveResponses';
import type {createDamageWindows} from './nativeDamageWindows';
import type {TerrainDamageContact} from './temporaryBattlefieldTerrain';
import {safeFromAura} from './safeElements';
import {explicitEffectTraitImmunities} from './creatureImmunity';

/** The captured effect traits, not a mutable caster or a damage-type guess,
 * identify the direct spell effect for the existing IWR calculation. */
export function terrainContactDamageContext(hit:TerrainDamageContact){
 return {spell:!hit.sourceTraits?.includes('impulse'),magical:true,attackerId:hit.originId,damageSource:{magical:true,directEffectTraits:hit.sourceTraits??[]}};
}
/** Creatures a kineticist spared from its aura, and those immune to the effect's own traits. */
export function terrainContactImmune(target:Combatant,hit:TerrainDamageContact,state:readonly Combatant[]=[]){
 const owner=hit.grantId.startsWith('stance:')?state.find(c=>c.id===hit.originId):undefined;
 return !!owner&&safeFromAura(owner,target.id)||explicitEffectTraitImmunities(target,hit.sourceTraits).length>0;
}

/** One contact consumes the original cast DC and exact source traits. The
 * invoking movement or turn transaction owns the dice tape and damage mutation. */
export function resolveTerrainContact(state:readonly Combatant[],hit:TerrainDamageContact,roll:DieRoller,windows?:ReturnType<typeof createDamageWindows>,nowSeconds?:number){
 const target=state.find(a=>a.id===hit.recipientId);
 if(!target||target.defeated)throw Error('Invalid terrain recipient');
 const traits=hit.sourceTraits??[];
 if(terrainContactImmune(target,hit,state))return {state,amount:0,critical:false};
 if(!hit.save)return {state,amount:rollReviewedFormula(hit.formula,roll),critical:false};
 const {statistic,dc}=hit.save,context={save:statistic,traits,magical:true,spell:!traits.includes('impulse')};
 if(!windows&&saveResponsePossible(target,context))throw Error('Terrain saving throw requires native response authority');
 const check=resolveNativeSaveResponses(target,context,(actor,natural,extra)=>({...resolveRolledEffectSave(actor,statistic,natural,dc,traits,extra,undefined,{damaging:true,magical:context.magical,effectClock:{nowSeconds}}),natural,dc}),roll,windows,!!windows,state);
 const paid=applyNativeSaveResponses(state,target.id,context,saveResponseData(check),!!windows);
 const multiplier=basicSaveMultiplier(check.degree,target,statistic);
 return {state:paid,amount:multiplier===0?0:scaleDamage(rollReviewedFormula(hit.formula,roll),multiplier),critical:check.degree==='criticalFailure',check:{natural:check.natural,total:check.rollTotal,dc,saveType:statistic,degree:check.degree,...saveResponseData(check)}};
}
