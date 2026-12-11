import {ownsLiteralClassAction} from '../imports/classChoiceAuthority';
import {independentConstructDamageRecipient} from './constructCompanion';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {EXPLODE,activeInnovationItemId,activeConstructInnovation} from './inventorInnovation';
import {UNSTABLE_EFFECT,unstableBinding} from './inventorUnstable';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {getAreaCoverBonus} from '../../combatEngine';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {saveResponsePossible} from './nativeSaveResponses';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {hasLegacyDynamicEffects} from './combatReadProjection';

const source={id:EXPLODE,kind:'class',name:'Explode'} as const;
const traits=['fire','inventor','manipulate','unstable'];
const rollId=EXPLODE+':roll',saveId=EXPLODE+':save';
// Source-reviewed primitive graph. One shared damage roll, independent saves,
// finite basic-save branches, then the innovation's post-effect flat check.
export const explodeDefinition:ActionDefinition={id:EXPLODE,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:EXPLODE+':cost',resource:'actions',amount:2}],target:{min:1,max:100,kind:'creature'},effects:[
 {id:rollId,type:'primitive.shared-amount-roll',data:{formula:'2d6'}},
 {id:saveId,type:'primitive.native-save',scope:'target',data:{statistic:'reflex',dc:'class-dc',traits,damaging:true}},
 ...([['criticalFailure',2],['failure',1],['success',.5]] as const).map(([degree,multiplier])=>({id:EXPLODE+':damage:'+degree,type:'primitive.native-damage',scope:'target' as const,when:{effectId:saveId,outcomes:[degree]},read:{effectId:rollId,output:'rolled-amount'},data:{recipient:'recipient',damageType:'fire',magical:false,multiplier,shared:true}})),
 {id:EXPLODE+':unstable',type:UNSTABLE_EFFECT,data:{}}
]};
/** Actor geometry is separate from the source-owner's class DC and level. */
export function explodeOwner(state:readonly Combatant[],a:Combatant,g:StrikeGeometry|undefined){
 const owner=g&&state.find(c=>c.id===g.turnOwnerId);
 if(!owner||owner.masterCombatantId||!ownsLiteralClassAction(owner,{className:'Inventor',level:1,parentId:'class-features:pEm1RTNuzzQVKkR0',actionId:EXPLODE,cost:2})||!Number.isSafeInteger(owner.classDC))return;
 if(a.id===owner.id)return activeInnovationItemId(a)?owner:undefined;
 return activeConstructInnovation(state,owner,true)?.construct.id===a.id&&a.commandedThisTurn===true?owner:undefined;
}
export function explodeTargets(state:readonly Combatant[],a:Combatant,g:StrikeGeometry){
 return state.filter(c=>c.id!==a.id&&!c.defeated&&creatureDistanceFt(a,c)<=5&&!checkCreatureLine(a,c,g.tileMap,5).blocked);
}
export function explodeRecipient(state:readonly Combatant[],a:Combatant,target:Combatant,g:StrikeGeometry|undefined){
 return !!g&&!!explodeOwner(state,a,g)&&explodeTargets(state,a,g).some(c=>c.id===target.id);
}
export function explodeCover(a:Combatant,target:Combatant,g:StrikeGeometry){
 return [{source:'area:cover',type:'circumstance' as const,value:getAreaCoverBonus(target,a.x,a.y,g.tileMap)}];
}
export function explodeIssue(state:readonly Combatant[],actorId:string,targetIds:readonly string[],g:StrikeGeometry|undefined):string|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!g||!a||!explodeOwner(state,a,g)||!unstableBinding(state,a,g.turnOwnerId))return 'Requires owned Explode and a functioning equipped or commanded innovation';
 if(combatActionRestrictions(a,{id:EXPLODE,traits}).length||actionDisruption(projectCombatConditions(a),{id:EXPLODE,traits})||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Explode manipulation is restricted';
 if(g.legacyDynamicStrike||g.reviewedAuras||g.regeneration?.grants.length||state.some(c=>c.regenerationState||c.compiledEffects?.groups.some(k=>k.auraParent))||hasLegacyDynamicEffects(state))return 'Dynamic encounter authority not migrated';
 if(reactiveStrikeCandidates(a,a,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...a,...p},g.tileMap).blocked).length)return 'Explode needs a manipulation reaction window';
 if(a.mountedOnId||a.mountedRiderId||state.some(c=>c.masterCombatantId===a.id)||unresolvedDamageReaction(state,a.id,false,false))return 'Unsupported inventor damage response';
 const targets=explodeTargets(state,a,g);
 if(!targets.length)return 'No creatures in the supported Explode emanation';
 if(targetIds.length!==targets.length||new Set(targetIds).size!==targetIds.length||targets.some(c=>!targetIds.includes(c.id)))return 'Explode must include every creature in its emanation';
 if(targets.some(c=>((c.masterCombatantId||c.companionKind||state.some(x=>x.masterCombatantId===c.id))&&!independentConstructDamageRecipient(state,c))||c.mountedOnId||c.mountedRiderId||!Number.isSafeInteger(c.saves?.reflex)||saveResponsePossible(c,{save:'reflex',traits,magical:false})||unresolvedDamageReaction(state,c.id,false,false)))return 'A recipient needs a linked or interactive save/damage window';
}
export function explodeRequest(id:string,state:readonly Combatant[],a:Combatant,g:StrikeGeometry):ActionRequest{
 return {id,actorId:a.id,actionId:EXPLODE,targetIds:explodeTargets(state,a,g).map(c=>c.id)};
}
