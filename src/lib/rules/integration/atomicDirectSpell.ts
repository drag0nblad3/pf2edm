import type {Combatant,SpellEntry,DamagePacket,ConditionInstance,DamageComponent} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,RuleSource,StateChange,RuleEvent,Json} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {nativeDirectSpellProfile,type DirectSpellProfile} from './nativeDirectSpellProfiles';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellActionTraits,spellCastingIssue,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {validateSpellPoint} from './spellTargeting';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {hasLegacyDynamicEffects} from './combatReadProjection';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {saveResponsePossible} from './nativeSaveResponses';
import {combatLightsForState} from './wispAbilities';
import {getEffectiveAC,getTargetVisibilityState,checkLineAndCover} from '../../combatEngine';
import {resolveSpellAttackRoll,resolveSpellDC,resolveSpellSave} from './spellChecks';
import {dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {rollFormula} from '../../pf2eRules';
import {vitalSpellMode,vitalSpellDice,panicTheDeadConditions,basicDamage,scaleSpellAttackPackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {planProjectileAllocation,rollAllocatedProjectiles} from './spellAllocation';
import {applyCombatHealing} from './combatHealing';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {consumeFeintAttackEffects,consumeOverextendingFeint} from './feintAttackEffects';
import {consumeMonsterHunterReward} from './monsterHunter';
import {witchConditionValue} from './witchHexEffects';
import {psycheDamageBonus} from './psychicPsyche';
import {applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {mitigationEventFields} from '../combat/attackVfx';
import {equalJson} from '../core/predicates';

const source:RuleSource={id:'spell:direct-payload',kind:'spell',name:'Cast a direct spell payload'};
const registry=new RuleRegistry();
const costs=[1,2,3] as const;
const actionId=(cost:number)=>source.id+':'+cost;
for(const cost of costs)registry.registerAction({id:actionId(cost),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost)+':actions',resource:'actions',amount:cost}],target:{min:0,max:128,kind:'creature'},
 effects:[{id:actionId(cost)+':resolve',type:source.id,data:{}}]});
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
const actor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const friendly=(a:Combatant,b:Combatant)=>(a.side==='enemy')===(b.side==='enemy');
type Target={id:string;count:number;mode:'heal'|'damage'};
type Outcome={heal:number;packets:DamagePacket[];conditions:ConditionInstance[];persistent:DamageComponent[];critical:boolean};
function targetsFor(state:readonly Combatant[],caster:Combatant,profile:DirectSpellProfile,ids:readonly string[],g:StrikeGeometry):Target[]|undefined{
 const {payload,area,rangeFt}=profile;
 if(new Set(state.map(c=>c.id)).size!==state.length)return;
 const inRange=(t:Combatant)=>t.id===caster.id||validateSpellPoint(caster,t,rangeFt,g.encounter,g.tileMap).ok;
 if(area&&payload.kind==='vital'){
  if(ids.length)return;
  return state.flatMap(t=>{
   if(t.defeated||!inRange(t))return [];
   const mode=vitalSpellMode(payload.mode,t,friendly(caster,t),true);
   return mode==='none'?[]:[{id:t.id,count:1,mode}];
  });
 }
 if(payload.kind==='projectile'){
  if(payload.fixedTarget&&ids.length!==1)return;
  const allocation=planProjectileAllocation(payload,caster,payload.fixedTarget?Array.from({length:payload.count},()=>ids[0]):ids,state,rangeFt,g.encounter,g.tileMap);
  return allocation.ok?allocation.allocations.map(a=>({id:a.target.id,count:a.count,mode:'damage'})):undefined;
 }
 if(ids.length!==1)return;
 const target=actor(state,ids[0]);
 if(!target||target.defeated||!inRange(target))return;
 const mode=payload.kind==='vital'?vitalSpellMode(payload.mode,target,friendly(caster,target)):payload.kind==='healing'&&friendly(caster,target)?'heal':payload.kind==='attack'&&!friendly(caster,target)?'damage':'none';
 return mode==='none'?undefined:[{id:target.id,count:1,mode}];
}
/** Only the request expresses target choices. Area recipients and projectile
 * counts are derived again from the paid action's authoritative snapshot. */
export function directPayloadSpellRequest(id:string,selection:CastExecutionSelection,ids:readonly string[],state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 const caster=actor(state,selection.actorId),profile=caster&&nativeDirectSpellProfile(spell,caster,selection.actionCost);
 if(!caster||!profile)return;
 const targets=targetsFor(state,caster,profile,ids,g);
 if(!targets)return;
 return {id,actorId:caster.id,actionId:actionId(selection.actionCost),targetIds:targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank,allocation:[...ids]}};
}
function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const cost=costs.find(c=>request.actionId===actionId(c)),key=request.choices?.optionKey,rank=request.choices?.rank,ids=request.choices?.allocation;
 if(!cost||typeof key!=='string'||typeof rank!=='number'||!Array.isArray(ids)||!ids.every(i=>typeof i==='string')||Object.keys(request.choices??{}).some(k=>!['optionKey','rank','allocation'].includes(k)))return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost:cost};
}
function createResolver(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection):undefined;
 const caster=actor(snapshot.state,request.actorId),spell=plan?.ok?plan.spell:undefined;
 const profile=selection&&caster&&spell?nativeDirectSpellProfile(spell,caster,selection.actionCost):undefined;
 const actualSource:RuleSource=profile&&spell?{id:profile.sourceId,kind:'spell',name:spell.name,origin:spell.sourceBook}:source;
 const ids=(request.choices?.allocation??[]) as readonly string[];
 const event=(suffix:string,type:RuleEvent['type'],targetId:string,data:RuleEvent['data']):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[targetId],data});
 const change=(suffix:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id:request.id+':'+suffix,type,entityId,source:actualSource,data});
 const effective=spell&&profile?{...spell,traits:profile.traits}:undefined;
 const clock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
 const issueFor=(state:readonly Combatant[]):string|undefined=>{
  const c=actor(state,request.actorId);
  if(!selection||!plan?.ok||!c||!spell||!effective||!profile||c.side!=='pc'||c.defeated||g.turnOwnerId!==c.id)return 'Invalid direct spell acquisition or acting turn';
  if(c.masterCombatantId||c.companionKind||c.mountedOnId||c.mountedRiderId||state.some(a=>a.masterCombatantId===c.id&&a.companionKind==='eidolon'))return 'Linked caster not migrated';
  if(g.reviewedAuras||g.regeneration?.grants.length||state.some(a=>a.regenerationState||a.compiledEffects?.groups.some(k=>k.auraParent))||hasLegacyDynamicEffects(state))return 'Dynamic encounter authority not migrated';
  if(c.conditions.some(k=>['Hidden','Undetected','Confused','Fleeing','Guidance','Sure Strike'].includes(k.name)))return 'Caster action or fortune effect not migrated';
  if(spellCastingIssue(c,effective))return 'Casting traits prohibited';
  if(spellActionTraits(effective).includes('manipulate')&&reactiveStrikeCandidates(c,c,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Casting reaction window not migrated';
  const targets=targetsFor(state,c,profile,ids,g);
  if(!targets||targets.length!==request.targetIds.length||targets.some((t,i)=>t.id!==request.targetIds[i]))return 'Invalid or changed spell recipients';
  const sc=c.spellcasters?.[plan.casterIndex];
  if(profile.payload.kind==='attack'&&(!sc||!Number.isSafeInteger(sc.attackBonus)||c.heroPoints>0||profile.traits.includes('sanctified')&&c.traits?.some(t=>['holy','unholy'].includes(t))))return 'Attack statistic, sanctification or fortune window not migrated';
  if(profile.payload.kind==='vital'&&targets.some(t=>t.mode==='damage')&&(!sc||!Number.isSafeInteger(sc.spellDC)))return 'Verified spell DC unavailable';
  for(const t of targets){
   const a=actor(state,t.id)!;
   if(a.masterCombatantId||a.companionKind||a.mountedOnId||a.mountedRiderId||state.some(p=>p.masterCombatantId===a.id&&p.companionKind==='eidolon'))return 'Linked recipient not migrated';
   if(t.mode==='damage'&&(unresolvedDamageReaction(state,a.id,true,false)||a.reactionAvailable&&a.feats?.some(f=>['nimble dodge','orc ferocity'].includes(f.name.toLowerCase()))))return 'Defensive damage response not migrated';
   if(t.mode==='damage'&&profile.payload.kind==='vital'&&saveResponsePossible(a,{save:'fortitude',traits:effective.traits??[],magical:true}))return 'Save response not migrated';
   if(!profile.area&&a.id!==c.id&&['hidden','undetected'].includes(String(getTargetVisibilityState(c,a,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state)))return 'Hidden recipient not migrated';
  }
 };
 const validate=(state:readonly Combatant[])=>{const issue=issueFor(state);return issue?[{code:'direct-spell-unavailable',ruleId:request.actionId,message:issue,source:actualSource}]:[];};
 const settle=(state:readonly Combatant[],targetId:string,outcome:Outcome,roll:DieRoller)=>{
  let working=[...state],restored=0;
  if(outcome.heal){const h=applyCombatHealing(working,targetId,outcome.heal,{magical:true});working=h.state;restored=h.restored;}
  const d=settleSaveOutcome(working,{packets:outcome.packets,conditions:outcome.conditions,persistent:outcome.persistent},
   {originId:request.actorId,applicationId:request.id,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:outcome.packets[0]?.type??'force',criticalDamage:outcome.critical,magical:true,spell:true,damageSource:{magical:true,ghostTouch:false},tileMap:g.tileMap},roll);
  return {...d,restored};
 };
 const attackMap=(state:readonly Combatant[],targetId:string)=>{
  const debit=planCombatActionDebit(state,request.actorId,0,1,'ordinary');
  if(!debit)throw Error('Spell attack MAP owner unavailable');
  return applyCombatActionDebit(state,debit).map(a=>{
   if(a.id===request.actorId){const used=consumeFeintAttackEffects(a,targetId,false);return {...used,conditions:consumeMonsterHunterReward(used.conditions,'Monster Hunter',targetId)};}
   return a.id===targetId?consumeOverextendingFeint(a,request.actorId):a;
  });
 };
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:effective?{action:spellActionTraits(effective).map(id=>({id}))}:{},options:[],facts:{}}),
  validate,effectSupport:validate,
  pay:(_state,action)=>{
   if(!selection||action.costs.length!==1||action.costs[0].amount!==selection.actionCost)throw Error('Invalid direct spell payment');
   return [change('debit','spell.debit',request.actorId,{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost})];
  },
  mutate:(state,ch)=>{
   if(!selection||!spell||!profile)throw Error('Direct spell unavailable');
   if(ch.type==='spell.debit'){
    const debit=planSpellCastDebit(state,selection,spell);if(!debit.ok)throw Error(debit.reason);return debit.state;
   }
   if(ch.type==='spell.attack-map')return attackMap(state,String(ch.data.targetId));
   if(ch.type==='spell.direct-payload'){
    const tape=[...(ch.data.recoveryDice as readonly number[])];
    const result=settle(state,ch.entityId,ch.data.outcome as unknown as Outcome,sides=>{const n=tape.shift();if(n===undefined||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid recovery die');return n;});
    if(tape.length)throw Error('Unused recovery dice');return result.state;
   }
   throw Error('Unknown direct spell change');
  },
  onStart:(state,_action,_event,random)=>{
   if(!effective)throw Error('Direct spell unavailable');
   const check=rollSpellDisruption(actor(state,request.actorId)!,effective,dieRollerFromRandom(random));
   return {status:check.success?'continue':'disrupted',changes:[],events:check.dc===null?[]:[event('casting-flat','check.after',request.actorId,{natural:check.natural,dc:check.dc,success:check.success,sources:check.sources})],trace:[]};
  },
  resolve:(state,_action,random)=>{
   if(!selection||!plan?.ok||!spell||!effective||!profile)throw Error('Direct spell unavailable');
   const c=actor(state,request.actorId)!,targets=targetsFor(state,c,profile,ids,g);
   if(!targets)throw Error('Spell recipient changed');
   const roll=dieRollerFromRandom(random),formula=(f:string)=>rollFormula(f,roll).total;
   const {payload,rank}=profile,sc=c.spellcasters?.[plan.casterIndex];
   const potency=sorcerousPotency(c,plan.castKind,rank),damagePotency=Math.max(potency,witchConditionValue(c,'Stoke the Heart'),psycheDamageBonus(c,effective,plan.castKind,sc));
   const vitalBase=payload.kind==='vital'?formula(vitalSpellDice(c,payload.mode,rank)):0;
   const allocated=payload.kind==='projectile'?rollAllocatedProjectiles(payload,targets.map(t=>({target:actor(state,t.id)!,count:t.count})),formula):[];
   const changes:StateChange[]=[],events:RuleEvent[]=[];
   let working=[...state];
   for(const t of targets){
    const target=actor(working,t.id)!;
    if(spellEffectImmunity(target,effective).length){events.push(event('immune:'+t.id,'check.after',t.id,{immune:true}));continue;}
    const visible=profile.area||target.id===c.id?undefined:getTargetVisibilityState(c,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones);
    const flat=visible?.flatCheckDC?resolveFlatCheck(visible.flatCheckDC,roll):undefined;
    if(flat)events.push(event('flat:'+t.id,'check.after',t.id,{natural:flat.natural,dc:flat.dc,success:flat.success}));
    if(flat&&!flat.success){
     if(payload.kind==='attack'){changes.push(change('map','spell.attack-map',c.id,{targetId:t.id}));working=attackMap(working,t.id);}
     continue;
    }
    const outcome:Outcome={heal:0,packets:[],conditions:[],persistent:[],critical:false};
    if(payload.kind==='healing'){
     outcome.heal=formula(payload.formula)+potency;
     if(payload.mentalWard)outcome.conditions.push({name:'Soothe',value:2,durationRounds:10});
    }else if(payload.kind==='vital'){
     if(t.mode==='heal')outcome.heal=vitalBase+potency+(selection.actionCost===2?rank*8:0);
     else{
      const dc=resolveSpellDC(c,sc!.spellDC,sc!.ability).total;
      const check=resolveSpellSave(c,target,effective,'fortitude',roll(20),dc,[],{effectClock:clock});
      outcome.critical=check.degree==='criticalFailure';
      outcome.packets=[{amount:basicDamage(vitalBase+damagePotency,check.degree),type:payload.mode==='heal'?'vitality':'void'}];
      outcome.conditions=panicTheDeadConditions(c,target,payload.mode,check.degree);
      events.push(event('save:'+t.id,'check.degree',t.id,{subjectId:t.id,degree:check.degree,saveType:'fortitude'}));
     }
    }else if(payload.kind==='projectile'){
     outcome.packets=addSpellStatusDamage([allocated.find(a=>a.target.id===t.id)!.packet],damagePotency,c,rank);
    }else{
     const defense=getEffectiveAC(target,c,[...state],g.tileMap,{ranged:true,effectClock:clock});
     const ac=defense.ac-Math.min(defense.circumstanceBonus,payload.reduceCircumstanceAC??0);
     const check=resolveSpellAttackRoll(c,target,effective,sc!.attackBonus,roll(20),ac,{onOwnTurn:true,attribute:sc!.ability,effectClock:clock});
     changes.push(change('map','spell.attack-map',c.id,{targetId:t.id}));working=attackMap(working,t.id);
     outcome.critical=check.degree==='criticalSuccess';
     if(check.degree==='success'||outcome.critical)outcome.packets=scaleSpellAttackPackets(addSpellStatusDamage([{amount:formula(payload.formula),type:payload.type}],damagePotency,c,rank),check.degree);
     outcome.conditions=outcome.critical?payload.onCriticalSuccess??[]:check.degree==='success'?payload.onSuccess??[]:[];
     if(outcome.critical&&payload.persistent)outcome.persistent=applyBurnItPersistentFire(c,[{formula:payload.persistent,type:payload.type}]);
     events.push(event('attack:'+t.id,'check.after',t.id,{kind:'attack',natural:check.natural,total:check.rollTotal,dc:ac,degree:check.degree}));
    }
    const recoveryDice:number[]=[];
    const result=settle(working,t.id,outcome,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
    working=result.state;
    changes.push(change('outcome:'+t.id,'spell.direct-payload',t.id,{outcome:json(outcome),recoveryDice}));
    if(outcome.heal)events.push(event('heal:'+t.id,'effect.outcome',t.id,{healing:result.restored}));
    if(outcome.packets.length||outcome.persistent.length)events.push(event('damage:'+t.id,'damage.after',t.id,{amount:result.damage,hpLost:result.hpDamage,damageType:outcome.packets[0]?.type??'force',...mitigationEventFields('mitigation' in result?result.mitigation:undefined)}));
    for(const [i,k] of outcome.conditions.entries())events.push(event('condition:'+t.id+':'+i,'condition.apply',t.id,{condition:k.name,...(k.value===undefined?{}:{value:k.value})}));
   }
   return {changes,events,trace:[]};
  },
 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function canRouteDirectPayloadSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expected:SpellEntry):boolean{
 const selection=selectionFor(request),plan=selection?planSpellCastDebit(snapshot.state,selection):undefined;
 return !!plan?.ok&&equalJson(json(plan.spell),json(expected))&&createResolver(snapshot,request,g).availability(snapshot,request).allowed;
}
export function executeDirectPayloadSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,revision:number,g:StrikeGeometry,random:RandomSource){
 return createResolver(snapshot,request,g).execute(snapshot,request,revision,random);
}
