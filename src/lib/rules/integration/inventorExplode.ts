import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {getLineCells,areaCatches} from '../combat/areaGeometry';
import {getTileElevationFt} from '../combat/gridGeometry';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {compiledSoundSuppressed} from '../effects/compiledEffects';
import {ownsLiteralClassAction} from '../imports/classChoiceAuthority';
import {independentConstructDamageRecipient} from './constructCompanion';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EffectDefinition} from '../core/contracts';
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
 if(g.reviewedAuras||g.regeneration?.grants.length||state.some(c=>c.regenerationState||c.compiledEffects?.groups.some(k=>k.auraParent)))return 'Dynamic encounter authority not migrated';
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

// Shared source-owned innovation area programs. The selected line and exact
// recipient set are checked before payment; native save/damage leaves settle
// the same shared die roll and the unstable function's owner ledger.
export const MEGAVOLT='feats:hlX7jYoS1s6srZC2',GUARDIAN_LION_ROAR='feats:cgHpgpUeZdMXyCY4';
interface InnovationLine {
 id:string;sourceId:string;name:string;level:number;range:number;save:'reflex'|'fortitude';damageType:'electricity'|'sonic';die:number;traits:string[];unstable:boolean;offGuard?:readonly ('success'|'failure'|'criticalFailure')[];
}
const lineRows:InnovationLine[]=[
 ...([20,60,90,120] as const).map(range=>({id:MEGAVOLT+(range===20?'':':unstable-'+range),sourceId:MEGAVOLT,name:'Megavolt',level:6,range,save:'reflex' as const,damageType:'electricity' as const,die:range===20?4:12,traits:['electricity','inventor','manipulate',...(range===20?[]:['unstable'])],unstable:range!==20})),
 ...([20,60] as const).map(range=>({id:GUARDIAN_LION_ROAR+(range===20?'':':unstable-'+range),sourceId:GUARDIAN_LION_ROAR,name:'Guardian Lion Roar',level:8,range,save:'fortitude' as const,damageType:'sonic' as const,die:8,traits:['auditory','inventor','sonic',...(range===20?[]:['unstable'])],unstable:range!==20,offGuard:(range===20?['failure','criticalFailure']:['success','failure','criticalFailure']) as InnovationLine['offGuard']})),
];
export const innovationLine=(id:string)=>lineRows.find(r=>r.id===id);
export const innovationLineSource=(id:string)=>lineRows.find(r=>r.sourceId===id);
const lineFormula=(r:InnovationLine,level:number)=>Math.max(r.damageType==='electricity'?3:2,Math.floor(level/2)-(r.damageType==='electricity'?0:2))+'d'+r.die;
export const innovationLineDefinitions:ActionDefinition[]=lineRows.map((r):ActionDefinition=>{
 const rollId=r.id+':roll',saveId=r.id+':save';
 return {id:r.id,source:{id:r.sourceId,kind:'feat',name:r.name},automation:'automated',traits:{action:r.traits.map(id=>({id}))},costs:[{id:r.id+':cost',resource:'actions',amount:2}],target:{kind:'area',min:0,max:100},effects:[
  {id:rollId,type:'primitive.shared-amount-roll',data:{formula:lineFormula(r,r.level)}},
  {id:saveId,type:'primitive.native-save',scope:'target',data:{statistic:r.save,dc:'class-dc',traits:r.traits,damaging:true}},
  ...(r.offGuard?[{id:r.id+':opening',type:'primitive.native-condition',scope:'target' as const,when:{effectId:saveId,outcomes:[...r.offGuard]},data:{recipient:'recipient',conditionId:'conditions:AJh5ex99aV6VTggg',name:'Off-Guard',value:null,duration:{kind:'actor-boundary',subject:'origin',boundary:'start',occurrences:1}}}]:[]),
  ...([['criticalFailure',2],['failure',1],['success',.5]] as const).map(([degree,multiplier])=>({id:r.id+':damage:'+degree,type:'primitive.native-damage',scope:'target' as const,when:{effectId:saveId,outcomes:[degree]},read:{effectId:rollId,output:'rolled-amount'},data:{recipient:'recipient',damageType:r.damageType,magical:false,multiplier,shared:true}})),
  ...(r.unstable?[{id:r.id+':unstable',type:UNSTABLE_EFFECT,data:{}}]:[])
 ] as EffectDefinition[]};
});
/** An equipped innovation or a commanded, independently owned prototype. */
export function innovationLineOwner(state:readonly Combatant[],a:Combatant,sourceId:string,g:StrikeGeometry|undefined){
 const owner=g&&state.find(c=>c.id===g.turnOwnerId),r=innovationLineSource(sourceId);
 if(!owner||!r||!ownsReviewedClassFeat(owner,{source:r.sourceId,name:r.name,className:'inventor',level:r.level})||!Number.isSafeInteger(owner.classDC)||owner.classDC!<=0)return;
 return (a.id===owner.id?!!activeInnovationItemId(a):activeConstructInnovation(state,owner,true)?.construct.id===a.id&&a.commandedThisTurn===true)?owner:undefined;
}
const ownsInnovationMilestone=(a:Combatant,id:string,level:number)=>a.level>=level&&a.feats?.some(f=>f.publishedFeatSourceId===id&&f.category==='Feature'&&f.level===level);
export function innovationLineOptions(state:readonly Combatant[],a:Combatant,sourceId:string,g:StrikeGeometry|undefined){
 const owner=innovationLineOwner(state,a,sourceId,g);
 return !owner?[]:lineRows.filter(r=>r.sourceId===sourceId&&(!r.unstable||unstableBinding(state,a,g?.turnOwnerId))&&
  (r.range<90||ownsInnovationMilestone(owner,'class-features:78HIjRbGoONMpF31',7))&&(r.range<120||ownsInnovationMilestone(owner,'class-features:tXbadIT3LzwuSR19',15)));
}
type Aim={x:number;y:number};
export function innovationLinePlan(state:readonly Combatant[],a:Combatant,id:string,aim:Aim,g:StrikeGeometry){
 const r=innovationLine(id);
 if(!r||!innovationLineOptions(state,a,r.sourceId,g).some(x=>x.id===id)||!Number.isSafeInteger(aim.x)||!Number.isSafeInteger(aim.y)||aim.x<0||aim.y<0||aim.x>=g.encounter.gridWidth||aim.y>=g.encounter.gridHeight)return;
 const cells=getLineCells(a.x,a.y,aim.x,aim.y,r.range,g.encounter,g.tileMap,a.size,a.spaceSquares);
 if(!cells.size)return;
 const area={shape:'line' as const,sizeFt:r.range,origin:a,aim:{...aim},floorFt:getTileElevationFt(aim.x,aim.y,g.tileMap),cells};
 const targets=state.filter(c=>c.id!==a.id&&!c.defeated&&!c.mergedFamiliar&&areaCatches(area,c,state)&&!checkCreatureLine(a,c,g.tileMap).blocked&&!explicitEffectTraitImmunities(c,r.traits,'area',a).length);
 return {cells,targets,r};
}
export function innovationLineIssue(state:readonly Combatant[],actorId:string,id:string,targetIds:readonly string[],aim:Aim,g:StrikeGeometry|undefined){
 const a=state.find(c=>c.id===actorId),plan=a&&g&&innovationLinePlan(state,a,id,aim,g);
 if(!a||!g||!plan)return 'Requires the acquired innovation function, eligible innovation, and legal line aim';
 const {r,targets}=plan;
 if(combatActionRestrictions(a,{id,traits:r.traits}).length||actionDisruption(projectCombatConditions(a),{id,traits:r.traits})||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Innovation function restricted';
 if(r.traits.includes('auditory')&&compiledSoundSuppressed(a,{nowSeconds:g.nowSeconds}))return 'Silence prohibits this auditory function';
 if(g.reviewedAuras||g.regeneration?.grants.length||state.some(c=>c.regenerationState||c.compiledEffects?.groups.some(k=>k.auraParent)))return 'Dynamic encounter authority not migrated';
 if(r.traits.includes('manipulate')&&reactiveStrikeCandidates(a,a,state,'manipulate',(reactor,p)=>!checkCreatureLine(reactor,{...a,...p},g.tileMap).blocked).length)return 'Requires a manipulation reaction window';
 if(a.mountedOnId||a.mountedRiderId||r.unstable&&unresolvedDamageReaction(state,a.id,false,false))return 'Unsupported innovation damage response';
 if(targetIds.length!==targets.length||new Set(targetIds).size!==targetIds.length||targets.some(c=>!targetIds.includes(c.id)))return 'Select every affected creature in the line';
 if(targets.some(c=>((c.masterCombatantId||c.companionKind||state.some(x=>x.masterCombatantId===c.id))&&!independentConstructDamageRecipient(state,c))||c.mountedOnId||c.mountedRiderId||!Number.isSafeInteger(c.saves?.[r.save])||saveResponsePossible(c,{save:r.save,traits:r.traits,magical:false})||unresolvedDamageReaction(state,c.id,false,false)))return 'A recipient needs a linked or interactive save/damage window';
}
export function innovationLineRequest(id:string,state:readonly Combatant[],a:Combatant,actionId:string,aim:Aim,g:StrikeGeometry):ActionRequest|undefined{
 const plan=innovationLinePlan(state,a,actionId,aim,g);if(!plan)return;
 return {id,actorId:a.id,actionId,targetIds:plan.targets.map(c=>c.id),choices:{innovationAimX:aim.x,innovationAimY:aim.y}};
}
export function innovationLineFormula(state:readonly Combatant[],a:Combatant,sourceId:string,formula:string,g?:StrikeGeometry){
 const owner=innovationLineOwner(state,a,sourceId,g),row=lineRows.find(r=>r.sourceId===sourceId&&lineFormula(r,r.level)===formula);
 return owner&&row?lineFormula(row,owner.level):undefined;
}
/** Geometric fanout itself was validated on the exact action request. This
 * second binding rechecks source ownership and possible recipient geometry. */
export function innovationLineRecipient(state:readonly Combatant[],a:Combatant,t:Combatant,sourceId:string,g?:StrikeGeometry){
 return !!g&&!!innovationLineOwner(state,a,sourceId,g)&&a.id!==t.id&&creatureDistanceFt(a,t)<=Math.max(...lineRows.filter(r=>r.sourceId===sourceId).map(r=>r.range))+5&&!checkCreatureLine(a,t,g.tileMap).blocked;
}
