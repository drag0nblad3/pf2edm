import {freeForImpulses} from '../effects/createdArmor';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,ReactionDecision,StateChange,RuleEvent} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {sameRequest} from '../core/transactions';
import {RuleRegistry} from '../core/ruleRegistry';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements} from '../../playerRules';
import {availableHands} from '../../playerEquipmentRules';
import {getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';
import {validateSpellPoint} from './spellTargeting';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {availableBlastJunction,settleBlastJunction} from './kineticistJunctions';
import {TIMBER_SENTINEL,placeTimberTree,timberTrees} from './timberSentinelStock';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';
function sentinelSource(){
 const row=lookupCompendiumFeat('Timber Sentinel');
 return row?.sourceId&&row.l===1&&row.a==='2'&&['impulse','wood','plant','primal','kineticist'].every(t=>row.t.includes(t))&&!isDniFeat(row.n,row.sourceId)?row:undefined;
}
export function isTimberSentinelFeat(feat:ImportedFeat){
 const row=sentinelSource();return !!row&&feat.category==='Class'&&feat.publishedFeatSourceId===row.sourceId;
}
export function routeTimberSentinel(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,aim:{x:number;y:number},g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const row=sentinelSource(),unsupported=(reason:string)=>({kind:'unsupported' as const,reason});
 if(!row||decision)return unsupported('Unbound Timber Sentinel');
 const source={id:TIMBER_SENTINEL,kind:'feat' as const,name:row.n,origin:row.sourceId};
 const request:ActionRequest={id,actorId,actionId:TIMBER_SENTINEL,targetIds:[],choices:{aimX:aim.x,aimY:aim.y}};
 const traits=['concentrate','impulse','kineticist','primal','plant','wood'];
 const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:source.id+':actions',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:source.id+':tree',type:'impulse.tree',data:{}}]};
 const clock={encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds},key=aim.x+','+aim.y;
 const issue=(state:readonly Combatant[],paid=false):string|undefined=>{
  const a=state.find(c=>c.id===actorId),tile=g.tileMap.get(key);
  if(!a||a.side!=='pc'||a.masterCombatantId||a.className!=='Kineticist'||a.id!==g.turnOwnerId||!a.kineticAuraActive||availableHands(a)<1&&!freeForImpulses(a)||a.feats?.filter(isTimberSentinelFeat).length!==1||
   !knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes('wood')||combatActionRestrictions(a,{id:source.id,traits}).length||!paid&&!planCombatActionDebit(state,a.id,2))return 'Invalid Timber Sentinel owner or action cost';
  if(!Number.isSafeInteger(aim.x)||!Number.isSafeInteger(aim.y)||!validateSpellPoint(a,aim,30,g.encounter,g.tileMap).ok||tile?.terrain==='wall'||tile?.terrain==='water'||state.some(c=>!c.defeated&&occupiedSquareKeys(c).includes(key))||timberTrees(state).some(t=>t.tree.x===aim.x&&t.tree.y===aim.y))return 'Choose an unoccupied ground square within 30 feet';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
 };
 const treeFor=(a:Combatant)=>{
  const tile=g.tileMap.get(key),maxHp=10*Math.ceil(a.level/2);
  return {id:'timber:'+id,x:aim.x,y:aim.y,zFt:getTileElevationFt(aim.x,aim.y,g.tileMap),hp:maxHp,maxHp,soil:tile?.floorMaterial==='earth'||tile?.floorMaterial===undefined&&(!tile||tile.terrain==='open'),encounterId:g.encounter.id};
 };
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(s:readonly Combatant[])=>{const why=issue(s);return why?[{code:'timber-unavailable',ruleId:TIMBER_SENTINEL,message:why,source}]:[];};
 const apply=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.entityId!==actorId||change.source.id!==source.id)throw Error('Invalid Timber Sentinel change');
  if(change.type==='impulse.tree-debit'){
   if(issue(state))throw Error('Invalid Timber Sentinel debit');
   return applyCombatActionDebit(state,planCombatActionDebit(state,actorId,2)!);
  }
  if(change.type!=='impulse.tree'||issue(state,true))throw Error('Invalid Timber Sentinel placement');
  const a=state.find(c=>c.id===actorId)!,tree=treeFor(a),junction=availableBlastJunction(a,'wood','',2,clock);
  if(change.data.hp!==tree.hp||change.data.x!==tree.x||change.data.y!==tree.y||change.data.junction!==(junction==='wood'))throw Error('Invalid tree receipt');
  return state.map(c=>c.id===a.id?placeTimberTree(settleBlastJunction(c,junction,clock),tree,g.nowSeconds):c);
 };
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:issues,effectSupport:issues,
  pay:()=>[{id:id+':debit',entityId:actorId,type:'impulse.tree-debit',source,data:{}}],
  onStart:(state,_action,_event,rng)=>{
   const a=state.find(c=>c.id===actorId)!;
   const required=actionDisruption(projectCombatConditions(a),{id:source.id,traits,castsSpell:false});
   const success=!required||resolveFlatCheck(required.dc,dieRollerFromRandom(rng)).success;
   return {status:success?'continue':'disrupted',changes:[],events:[],trace:[]};
  },
  mutate:apply,
  resolve:(state)=>{
   const a=state.find(c=>c.id===actorId)!,tree=treeFor(a);
   const change:StateChange={id:id+':tree',entityId:a.id,type:'impulse.tree',source,data:{x:tree.x,y:tree.y,hp:tree.hp,junction:availableBlastJunction(a,'wood','',2,clock)==='wood'}};
   const event:RuleEvent={id:id+':tree-created',type:'effect.outcome',transactionId:id,actorId,actionId:source.id,targetIds:[],data:{kind:'protector-tree',x:tree.x,y:tree.y,hp:tree.hp}};
   return {changes:[change],events:[event],trace:[]};
  }
 };
 const resolver=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(snapshot.pending&&!sameRequest(snapshot.pending.request,request))return unsupported('Another action is pending');
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===id)){
  const preview=resolver.availability(snapshot,request);if(!preview.allowed)return unsupported(preview.issues.map(i=>i.message).join('; '));
 }
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
