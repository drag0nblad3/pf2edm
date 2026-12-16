import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import archive from '../../../data/compendium/source-databases/hazards-001.json';
import type {RandomSource,StateChange,RuleSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {RuleRegistry} from '../core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../core/primitiveNativeBinding';
import {ActionResolver} from '../core/actionResolver';
import {isJson} from '../core/predicates';
import {nativePrimitiveEnvironmentalStrike,type NativeEnvironmentalStrikeReview} from './nativePrimitiveEnvironmentalStrike';
import {nativePrimitiveEnvironmentalHold,type NativeEnvironmentalHoldReview} from './nativePrimitiveEnvironmentalHold';
import {compilePublishedNooseComposition} from './publishedNooseComposition';
import {getEffectiveAC} from '../../combatEngine';
import {buildTileMap} from '../combat/gridGeometry';

export const publishedNooseSourceId='hazards:Or0jjL8xS3GyiMq0';
export const publishedNooseTriggerId=publishedNooseSourceId+'/item:LZTjCUaLv54zwB8W';
const printed={strikeId:publishedNooseSourceId+'/item:VNaaW87S24zzxXZh',bonus:13,formula:'3d6',damageType:'bludgeoning',deadlyDie:10};
const grant={primitive:'condition.environmental-hold',input:{recipient:'recipient',strikeId:printed.strikeId,escapeDC:22,suspension:'board-owned'}};
const steps=[{primitive:'attack.environmental-strike',result:'strike-degree',input:{recipient:'recipient',...printed}},{primitive:'composition.branch',input:{on:'strike-degree',branches:{criticalFailure:[],failure:[],success:[grant],criticalSuccess:[grant]}}}];
const fingerprint='50a492e63ef99b3bcfc427d5d768fa8bc94fc907b12507c33553e3e7b6804022';
/** Production binding for the reviewed published occurrence. The campaign
 * owner must supply the exact completed tripwire-entry receipt, placement
 * and independent suspension geometry. No reaction is fabricated on load. */
export function executePublishedNooseReaction(snapshot:RuleSnapshot<Combatant[]>,placementId:string,actorId:string,encounter:CombatEncounterData,tx:string,random:RandomSource,nowSeconds?:number){
 const record=(archive.records as Record<string,unknown>)[publishedNooseSourceId],candidate=compilePublishedNooseComposition(publishedNooseSourceId,record);
 const move=snapshot.receipts.at(-1),actor=snapshot.state.find(a=>a.id===actorId);
 const stepped=move?.request.actionId==='basic:step'&&JSON.stringify(move.request.choices?.path)==='["2,3","3,3"]';
 const failedDisable=move?.request.actionId==='hazard:disable'&&move.request.targetIds.length===1&&move.request.targetIds[0]===placementId&&move.request.choices?.sourceId===publishedNooseSourceId&&move.events.some(e=>e.type==='check.degree'&&e.data.degree==='criticalFailure');
 if(!candidate||!isJson(steps)||candidate.hold.triggerId!==publishedNooseTriggerId||!placementId||!tx||snapshot.pending||!actor||actor.currentHp<=0||actor.defeated||
 move?.status!=='completed'||(!stepped&&!failedDisable)||move.request.actorId!==actorId||move.revision!==snapshot.revision||
 actor.x!==3||actor.y!==3||actor.zFt!==0||
 snapshot.receipts.some(r=>r.request.id===tx))return;
 const source:RuleSource={id:publishedNooseSourceId,kind:'hazard',name:'Web Lurker Noose'};
 const rules=new RuleRegistry(),lookup=(id:string)=>rules.action(id),tiles=buildTileMap(encounter.terrainTiles);
 const eligible=(origin:string,target:string,s:RuleSource)=>origin===placementId&&target===actorId&&s.id===source.id;
 const strike=nativePrimitiveEnvironmentalStrike(lookup,(state,origin,target,s,id)=>{
  const victim=state.find(a=>a.id===target);
  if(!eligible(origin,target,s)||id!==printed.strikeId||!victim)return;
  return {targetId:target,turnOwnerId:target,effectiveAc:getEffectiveAC(victim,null,[...state],tiles,{ranged:false,trapAttack:true,effectClock:{nowSeconds}}).ac,nowSeconds,ordinarySettlementAuthorized:true};
 });
 const hold=nativePrimitiveEnvironmentalHold(lookup,(_state,origin,target,s)=>eligible(origin,target,s)?{encounter,tiles,heldZFt:2.5,releaseAuthorized:true}:undefined);
 const registry=new PrimitiveNativeRegistry<Combatant[],NativeEnvironmentalStrikeReview&NativeEnvironmentalHoldReview>();
 registry.register('attack.environmental-strike',strike.contract);registry.register('condition.environmental-hold',hold.contract);
 const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:fingerprint,fullActionReview:'approved',steps,action:{id:publishedNooseTriggerId,source,traits:{},target:{kind:'single',min:1,max:1},costs:[]}};
 const bound=registry.bind({sourceId:source.id,sourceFingerprint:fingerprint,steps:candidate.steps},review,{environmentalStrike:printed,environmentalHold:{strikeId:printed.strikeId,escapeDC:22}});
 if(!bound.ok)return;
 rules.registerAction(bound.definition);
 const mutate=(state:Readonly<Combatant[]>,c:StateChange)=>c.type==='primitive.native-environmental-strike'?strike.mutate(state,c):hold.mutate(state,c);
 const resolver=new ActionResolver(rules,{...registry.effects.ports(mutate),mutate,
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native noose effects');}});
 const result=resolver.execute(snapshot,{id:tx,actorId:placementId,actionId:publishedNooseTriggerId,targetIds:[actorId],choices:{sourceId:source.id}},snapshot.revision,random);
 if(result.status!=='completed')return;
 return {snapshot:result.snapshot,receipt:result.snapshot.receipts.at(-1)!};
}
