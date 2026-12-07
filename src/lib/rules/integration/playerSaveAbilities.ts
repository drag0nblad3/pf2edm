import type {Combatant,SpellSaveOutcomes} from '../../../types/pf2e';
import {dragonbloodBreathSpec,canDragonbloodBreath} from './dragonbloodBreath';
import {DRAGONBLOOD_BREATH_KEY,DRAGONBLOOD_BREATH_FREQUENCY} from './ancestryAuthority';
import {canPsiBurst,type PsiBurstMode} from './psychicFeats';
import {isPsychicMainCaster} from '../spellcasting/psychicCantrips';
import {resolveSpellDC} from './spellChecks';
import {previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,reviewedSaveAbilityRequest,type OwnedSaveAbility,type SaveAbilityGeometry,type PlayerAbilityBinder} from './reviewedSaveAbility';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import type {RandomSource,ReactionDecision} from '../core/contracts';

export type PlayerSaveChoice={kind:'breath';aim:{x:number;y:number}}|{kind:'psi';mode:PsiBurstMode;targetId:string};
const outcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
/** Existing player ownership and dynamic DC projections feed the same native
 * save-batch transaction used for monster abilities. No caller-supplied dice,
 * damage, DC, targets or resource policy is authoritative. */
function binderFor(choice:PlayerSaveChoice,g:SaveAbilityGeometry):PlayerAbilityBinder{
 return (a:Combatant):OwnedSaveAbility|undefined=>{
  if(choice.kind==='breath'){
   const spec=dragonbloodBreathSpec(a);
   if(!spec||!canDragonbloodBreath(a,g.round,g.encounter.id))return;
   return {owner:'player',id:DRAGONBLOOD_BREATH_KEY,source:{id:DRAGONBLOOD_BREATH_KEY,kind:'feat',name:'Breath of the Dragon'},frequency:DRAGONBLOOD_BREATH_FREQUENCY,actions:2,traits:spec.traits,save:spec.save,dc:spec.dc,magical:true,target:{kind:'area',shape:spec.shape as 'cone'|'line',rangeFt:spec.range,sizeFt:spec.range,includeOrigin:false},damage:[{formula:spec.dice+'d4',type:spec.damageType}],outcomes};
  }
  if(!['mental','bludgeoning'].includes(choice.mode)||!canPsiBurst(a,g.round,g.encounter.id))return;
  const casters=(a.spellcasters??[]).filter(c=>isPsychicMainCaster(a,c));
  if(casters.length!==1||!Number.isSafeInteger(casters[0].spellDC))return;
  const id='feats:ryBj7phZqASQSEjV';
  return {owner:'player',id,source:{id,kind:'feat',name:'Psi Burst'},frequency:{kind:'scope',scope:'round',limit:1},actions:1,traits:['concentrate','mindshift','occult','psyche','psychic',...(choice.mode==='mental'?['mental']:[])],save:choice.mode==='mental'?'will':'reflex',dc:resolveSpellDC(a,casters[0].spellDC,casters[0].ability).total,magical:true,target:{kind:'single-hostile',rangeFt:30},damage:[{formula:Math.ceil(a.level/2)+'d4',type:choice.mode}],outcomes};
 };
}
export function routePlayerSaveAbility(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,choice:PlayerSaveChoice,g:SaveAbilityGeometry,random:RandomSource,decision?:ReactionDecision){
 const actor=snapshot.state.find(a=>a.id===actorId),bind=binderFor(choice,g),d=actor&&bind(actor);
 if(!d)return {kind:'unsupported' as const,reason:'Ability not available'};
 const request=reviewedSaveAbilityRequest(id,actorId,d.id,choice.kind==='breath'?{kind:'area',aim:choice.aim}:{kind:'direct',targetId:choice.targetId,damageMode:choice.mode});
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,request))return {kind:'unsupported' as const,reason:'Player ability request changed'};
  return {kind:'native' as const,result:resumeReviewedSaveAbility(snapshot,d,request,decision,g,random,bind)};
 }
 const preview=previewReviewedSaveAbility(snapshot,d,request,g,bind);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:executeReviewedSaveAbility(snapshot,d,request,snapshot.revision,g,random,bind)};
}
