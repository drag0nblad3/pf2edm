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
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {availableHands} from '../../playerEquipmentRules';
import {reconcileFreshProduceLinks} from '../../combatCarriedItems';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {FRUIT_LESHY,hasRipeFruit,pickRipeFruit} from '../../ancestryDailyFruit';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatHealing} from './combatHealing';
import {FRESH_PRODUCE,EAT_PRODUCE,PICKUP_PRODUCE,PICK_FRUIT,produceStock,produceFull,addProduce,removeProduce,grantProduceFull} from './freshProduceStock';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {createCastReactionStart} from './spellCastReaction';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import {mutate as combatMutate} from './basicCombatState';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';
export type ProduceChoice={kind:'fresh-produce'|'pick-fruit';targetId:string}|{kind:'eat-produce'|'pickup-produce';targetId:string;pieceId:string};
function produceSource(){
 const row=lookupCompendiumFeat('Fresh Produce');
 return row?.sourceId&&row.l===1&&row.a==='1'&&['impulse','wood','healing','vitality','plant'].every(t=>row.t.includes(t))&&!isDniFeat(row.n,row.sourceId)?row:undefined;
}
export function isFreshProduceFeat(feat:ImportedFeat){
 const row=produceSource();return !!row&&feat.category==='Class'&&feat.publishedFeatSourceId===row.sourceId;
}
export function freshProduceReaches(a:Combatant,t:Combatant,tiles:StrikeGeometry['tileMap']){
 return !t.defeated&&!t.mergedFamiliar&&t.side===a.side&&creatureDistanceFt(a,t)<=10&&!checkCreatureLine(a,t,tiles).blocked;
}
/** Leshies within reach, the actor too, whose fruit of the day is still on them. */
export function fruitChoices(state:readonly Combatant[],actor:Combatant,g:Pick<StrikeGeometry,'tileMap'>):{kind:'pick-fruit';targetId:string}[]{
 if(actor.side!=='pc'||!actor.heldWeaponHands||availableHands(actor)<1)return [];
 return state.filter(t=>t.side===actor.side&&!t.defeated&&!t.mergedFamiliar&&hasRipeFruit(t)&&(t.id===actor.id||withinCreatureReach(actor,t,5)&&!checkCreatureLine(actor,t,g.tileMap,5,true).blocked)).map(t=>({kind:'pick-fruit' as const,targetId:t.id}));
}
export const produceName=(state:readonly Combatant[],pieceId:string)=>produceStock(state).find(p=>p.piece.id===pieceId)?.piece.fruit?'Leshy Fruit':'Fresh Produce';
export function produceChoices(state:readonly Combatant[],actor:Combatant,g:Pick<StrikeGeometry,'tileMap'|'nowSeconds'>){
 return produceStock(state).flatMap<{kind:'eat-produce'|'pickup-produce';targetId:string;pieceId:string}>(({owner,piece})=>{
  if(!piece.ground)return owner.id===actor.id&&actor.heldItemHands?.[piece.id]===1&&!actor.conditions.some(c=>c.name==='Sickened')&&isLiving(actor)&&!receivesVoidHealing(actor)&&g.nowSeconds!==undefined&&(piece.fruit||!produceFull(actor,g.nowSeconds))?[{kind:'eat-produce' as const,targetId:owner.id,pieceId:piece.id}]:[];
  const ground={...actor,...piece.ground,size:'Medium' as const,spaceSquares:1};
  return actor.heldWeaponHands&&availableHands(actor)>0&&withinCreatureReach(actor,ground,5)&&!checkCreatureLine(actor,ground,g.tileMap,5,true).blocked?[{kind:'pickup-produce' as const,targetId:owner.id,pieceId:piece.id}]:[];
 });
}
/** Fresh Produce restores 1d4+1, and 1d4+5 more every 2 levels; a leshy's fruit 1d8 for every 2 levels, rounded up. */
const produceDice=(piece:{level:number;fruit?:true})=>{const step=Math.floor((piece.level-1)/2);return {count:1+step,sides:piece.fruit?8:4,bonus:piece.fruit?0:1+5*step};};
export function routeFreshProduce(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,choice:ProduceChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const row=produceSource(),now=g.nowSeconds,creating=choice.kind==='fresh-produce',picking=choice.kind==='pick-fruit',eating=choice.kind==='eat-produce',targetId=choice.targetId;
 const unsupported=(reason:string)=>({kind:'unsupported' as const,reason});
 if(!row||now===undefined||!Number.isSafeInteger(now)||now<0)return unsupported('Fresh Produce requires trusted source and encounter time');
 const actionId=picking?PICK_FRUIT:creating?FRESH_PRODUCE:eating?EAT_PRODUCE:PICKUP_PRODUCE;
 const source={id:actionId,kind:creating?'feat' as const:'basic' as const,name:picking?'Pick Leshy Fruit':creating?'Fresh Produce':eating?'Eat Produce':'Pick up Produce',origin:picking?FRUIT_LESHY:row.sourceId};
 const request:ActionRequest={id,actorId,actionId,targetIds:[targetId],...('pieceId' in choice?{choices:{pieceId:choice.pieceId}}:{})};
 const traits=creating?['concentrate','impulse','kineticist','primal','healing','vitality','plant','wood']:['manipulate'];
 const definition:ActionDefinition={id:actionId,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:actionId+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:actionId+':effect',type:'produce.activity',data:{}}]};
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const issue=(state:readonly Combatant[],paid=false):string|undefined=>{
  const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
  if(!a||!t||a.side!=='pc'||a.masterCombatantId||a.id!==g.turnOwnerId||a.defeated||!a.heldWeaponHands||combatActionRestrictions(a,{id:actionId,traits}).length||!paid&&!planCombatActionDebit(state,a.id,1))return 'Invalid produce action owner or cost';
  if(creating){
   if(a.className!=='Kineticist'||!a.kineticAuraActive||availableHands(a)<1&&!freeForImpulses(a)||a.feats?.filter(isFreshProduceFeat).length!==1||!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes('wood')||!freshProduceReaches(a,t,g.tileMap))return 'Fresh Produce requires an active wood aura and recipient within 10 feet';
  }else if(!('pieceId' in choice)){if(!fruitChoices(state,a,g).some(p=>p.targetId===targetId))return 'No ripe fruit within reach of a free hand';
  }else if(!produceChoices(state,a,g).some(p=>p.kind===choice.kind&&p.targetId===targetId&&p.pieceId===choice.pieceId))return 'Produce is unavailable, out of reach, or eater is full';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(!paid&&!creating?rootManipulateReactionIssue(state,a,geometry):undefined);
 };
 const settle=(state:readonly Combatant[],dice:readonly number[])=>{
  const why=issue(state,true);if(why)throw Error(why);
  const a=state.find(c=>c.id===actorId)!,t=state.find(c=>c.id===targetId)!;
  if(creating){
   if(dice.length)throw Error('Produce creation has no dice');
   const held=!!t.heldWeaponHands&&!t.masterCombatantId&&availableHands(t)>0;
   const piece={id:'produce:'+id,level:a.level,...(held?{}:{ground:{x:t.x,y:t.y,zFt:t.zFt}})};
   const holder=held?t:a;
   return {state:state.map(c=>c.id===holder.id?reconcileFreshProduceLinks(addProduce(c,a.id,piece)):c),amount:0,restored:0};
  }
  if(!('pieceId' in choice)){
   if(dice.length)throw Error('Picking fruit has no dice');
   const picked=state.map(c=>c.id===t.id?{...c,daily:pickRipeFruit(c.daily,c.level)}:c),expiresAtSeconds=now+3600;
   return {state:picked.map(c=>c.id===a.id?reconcileFreshProduceLinks(addProduce(c,t.id,{id:'produce:'+id,level:t.level,fruit:true},{kind:'elapsed',expiresAtSeconds})):c),amount:0,restored:0};
  }
  const entry=produceStock(state).find(p=>p.owner.id===targetId&&p.piece.id===choice.pieceId)!;
  if(!eating){
   if(dice.length)throw Error('Produce pickup has no dice');
   const next=state.map(c=>c.id===entry.owner.id?removeProduce(c,entry.row.id):c);
   return {state:next.map(c=>c.id===a.id?reconcileFreshProduceLinks(addProduce(c,entry.row.targetId,{id:entry.piece.id,level:entry.piece.level,...(entry.piece.fruit?{fruit:true as const}:{})},entry.row.duration)):c),amount:0,restored:0};
  }
  const {count,sides,bonus}=produceDice(entry.piece);
  if(dice.length!==count||dice.some(n=>!Number.isSafeInteger(n)||n<1||n>sides))throw Error('Invalid Fresh Produce dice');
  const amount=dice.reduce((sum,n)=>sum+n,bonus);
  const removed=state.map(c=>c.id===a.id?reconcileFreshProduceLinks(removeProduce(c,entry.row.id)):c);
  const healed=applyCombatHealing(removed,a.id,amount,{magical:true,healingPolarity:'vitality',nowSeconds:now});
  return {state:healed.state.map(c=>c.id===a.id&&!entry.piece.fruit?grantProduceFull(c,entry.piece.level,now):c),amount,restored:healed.restored};
 };
 const apply=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type==='produce.debit'){
   if(change.entityId!==actorId||change.source.id!==actionId||issue(state))throw Error('Invalid produce debit');
   return applyCombatActionDebit(state,planCombatActionDebit(state,actorId,1)!);
  }
  if(change.type==='produce.activity'){
   if(change.entityId!==actorId||change.source.id!==actionId||!Array.isArray(change.data.dice))throw Error('Invalid produce activity receipt');
   const result=settle(state,change.data.dice as number[]);
   if(change.data.amount!==result.amount||change.data.restored!==result.restored)throw Error('Produce outcome differs');
   return result.state;
  }
  return combatMutate(state,change,g.regeneration,g);
 };
 const disruption=(state:readonly Combatant[],rng:RandomSource)=>{
  const a=state.find(c=>c.id===actorId)!;
  const required=actionDisruption(projectCombatConditions(a),{id:actionId,traits,castsSpell:false});
  if(!required)return {status:'continue' as const,changes:[],events:[],trace:[]};
  const check=resolveFlatCheck(required.dc,dieRollerFromRandom(rng));
  return {status:check.success?'continue' as const:'disrupted' as const,changes:[],events:[],trace:[]};
 };
 const start=createCastReactionStart(geometry,request,true,false,apply,disruption);
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(s:readonly Combatant[])=>{const why=issue(s);return why?[{code:'produce-unavailable',ruleId:actionId,message:why,source}]:[];};
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:issues,effectSupport:issues,
  pay:()=>[{id:id+':debit',entityId:actorId,type:'produce.debit',source,data:{}}],
  onStart:(state,action,_event,rng)=>creating?disruption(state,rng):start.open(state,action,rng),
  resumeStart:(state,action,value,response,rng)=>start.resume(state,action,value,response,rng),
  mutate:apply,
  resolve:(state,_action,rng)=>{
   const entry='pieceId' in choice&&produceStock(state).find(p=>p.owner.id===targetId&&p.piece.id===choice.pieceId);
   const roll=dieRollerFromRandom(rng),of=eating&&entry?produceDice(entry.piece):undefined,dice=of?Array.from({length:of.count},()=>roll(of.sides)):[];
   const result=settle(state,dice),data={dice,amount:result.amount,restored:result.restored};
   const event:RuleEvent={id:id+':produce',type:'effect.outcome',transactionId:id,actorId,actionId,targetIds:[targetId],data:{kind:eating?'healing':'produce',amount:result.amount,restored:result.restored}};
   return {changes:[{id:id+':produce',entityId:actorId,type:'produce.activity',source,data}],events:[event],trace:[]};
  }
 };
 const resolver=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(r=>r.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,request))return unsupported('Produce request changed');
  return {kind:'native' as const,result:resolver.resume(snapshot,decision,snapshot.revision,random)};
 }
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===id)){
  const preview=resolver.availability(snapshot,request);if(!preview.allowed)return unsupported(preview.issues.map(i=>i.message).join('; '));
 }
 return {kind:'native' as const,result:resolver.execute(snapshot,request,snapshot.revision,random)};
}
