import type {Combatant,DamagePacket,DegreeOfSuccess,EnemyAbility,SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange,ReactionDecision} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {validateExplicitSaveOutcomes,resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {nativeRegenerationIssue,regenerationPhaseKind} from './nativeRegenerationAuthority';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {composeSaveBatch,type SaveBatchRecipient,type SaveBatchCheck} from './saveOutcomeBatch';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {applyDegreeAdjustments,dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {spellEffectImmunity} from './spellDisruption';
import {resolveNativeSaveResponses,saveResponsePossible,saveResponseData,applyNativeSaveResponses,type SaveResponseReceipt} from './nativeSaveResponses';
import {monsterHunterCandidates,consumeMonsterHunterReward} from './monsterHunter';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {createDamageWindows,damageWindowsForReceipt,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {validateSpellPoint,resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {checkLineAndCover,getAreaCoverBonus,getTargetVisibilityState,hasCondition,resolveRolledEffectSave} from '../../combatEngine';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {rollFormula} from '../../pf2eRules';
import type {StrikeGeometry} from './atomicStrike';
import {enemyAbilityIssue,spendEnemyAbility} from '../combat/enemyAbilityLimits';
import {abilityResourceIssue,validAbilityFrequency,rollAbilityRecharge,spendAbilityResource,type AbilityFrequency,type AbilityClock} from './abilityResources';
/** actorTurnIndex is trusted encounter orchestration, not a round number or player choice. */
export type SaveAbilityGeometry=StrikeGeometry&{actorTurnIndex?:number};
const clockFor=(g:SaveAbilityGeometry):AbilityClock=>({encounterId:g.encounter.id,round:g.round,actorTurnIndex:g.actorTurnIndex});

type TargetSpec={kind:'single-hostile';rangeFt:number}|{kind:'area';shape:'burst'|'cone'|'line'|'emanation';rangeFt:number;sizeFt:number;includeOrigin:boolean};
/** Trusted, reviewed catalog input. Never deserialize a definition from an
 * ActionRequest. Exact native ability binding is a compatibility bridge
 * until Agent A's stable acquisition identity is available on monsters. */
export interface ReviewedSaveAbility {
 id:string;
 source:RuleSource;
 revision:string;
 fingerprint:string;
 creatureId:string;
 nativeAbility:EnemyAbility;
 /** Exact authored occurrence, bound from the live encounter, not a request. */
 authoredIndex?:number;
 review:'complete';
 frequency:AbilityFrequency;
 actions:1|2|3;
 traits:string[];
 save:SaveKey;
 dc:number;
 magical:boolean;
 target:TargetSpec;
 damage:{formula:string;type:string}[];
 outcomes:SpellSaveOutcomes;
}
/** Trusted player-derived definition; only a native ownership binder may supply one. */
export type OwnedSaveAbility=Omit<ReviewedSaveAbility,'revision'|'fingerprint'|'creatureId'|'nativeAbility'|'review'|'authoredIndex'>&{owner:'player'};
type SaveAbility=ReviewedSaveAbility|OwnedSaveAbility;
const isOwnedSaveAbility=(d:SaveAbility):d is OwnedSaveAbility=>Object.hasOwn(d,'owner');
export type PlayerAbilityBinder=(actor:Combatant)=>OwnedSaveAbility|undefined;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:readonly string[])=>Object.keys(v).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(v,k));
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const str=(s:unknown):s is string=>typeof s==='string'&&s.trim()===s&&s.length>0;
const traits=new Set(['auditory','visual','mental','fear','concentrate','manipulate','incapacitation','magical','arcane','divine','occult','primal','emotion','fire','cold','electricity','acid','sonic','poison','air','water','earth','wood','metal','light','darkness','force','spirit','vitality','void','mindshift','psyche','psychic']);
const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const formula=(s:unknown)=>typeof s==='string'&&/^(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})(?:\+(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})){0,3}$/.test(s.replace(/\s/g,''));
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function reviewedSaveAbilityIssue(d:SaveAbility):string|undefined{
 const raw:unknown=d;
 if(!record(raw))return 'Incomplete or unknown ability fields';
 const common=['id','source','frequency','actions','traits','save','dc','magical','target','damage','outcomes'];
 if(!exact(raw,isOwnedSaveAbility(d)?[...common,'owner']:[...common,'revision','fingerprint','creatureId','nativeAbility','review',...(Object.hasOwn(d,'authoredIndex')?['authoredIndex']:[])]))return 'Incomplete or unknown ability fields';
 if(!str(d.id)||!d.source||!str(d.source.id)||!str(d.source.name)||d.id!==d.source.id)return 'Missing source provenance';
 if(isOwnedSaveAbility(d)?d.owner!=='player'||d.source.kind!=='feat':!str(d.revision)||!str(d.fingerprint)||!str(d.creatureId)||d.source.kind!=='creature'||!str(d.source.origin)||d.review!=='complete')return 'Missing source provenance';
 if(!validAbilityFrequency(d.frequency)||![1,2,3].includes(d.actions)||!['fortitude','reflex','will'].includes(d.save)||!positive(d.dc)||typeof d.magical!=='boolean')return 'Unsupported resource, check or review policy';
 if(!Array.isArray(d.traits)||!d.traits.every(t=>traits.has(t))||new Set(d.traits).size!==d.traits.length)return 'Unsupported ability traits';
 if(!(isOwnedSaveAbility(d))&&(!record(d.nativeAbility)||d.nativeAbility.actions!==d.actions||d.nativeAbility.spell!==undefined||d.nativeAbility.type==='spell'||d.nativeAbility.type==='passive'||d.nativeAbility.saveType!==undefined&&d.nativeAbility.saveType!==d.save||d.nativeAbility.dc!==undefined&&d.nativeAbility.dc!==d.dc))return 'Native ability binding mismatch';
 if(!(isOwnedSaveAbility(d))&&d.nativeAbility.traits!==undefined&&(!Array.isArray(d.nativeAbility.traits)||!equalJson(json([...d.nativeAbility.traits].sort()),json([...d.traits].sort()))))return 'Native trait binding mismatch';
 if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined&&(!Number.isSafeInteger(d.authoredIndex)||d.authoredIndex<0||d.frequency!=='unlimited'))return 'Invalid authored occurrence policy';
 if(!record(d.target)||!positive(d.target.rangeFt))return 'Invalid target geometry';
 if(d.target.kind==='single-hostile'){if(!exact(d.target,['kind','rangeFt']))return 'Unknown direct target fields';}
 else if(d.target.kind==='area'){
   if(!exact(d.target,['kind','shape','rangeFt','sizeFt','includeOrigin'])||!['burst','cone','line','emanation'].includes(d.target.shape)||!positive(d.target.sizeFt)||typeof d.target.includeOrigin!=='boolean'||d.target.shape!=='burst'&&d.target.rangeFt!==d.target.sizeFt||['cone','line'].includes(d.target.shape)&&d.target.includeOrigin)return 'Unsupported area geometry';
 }else return 'Unsupported target kind';
 if(!Array.isArray(d.damage)||d.damage.length>8||d.damage.some(x=>!record(x)||!exact(x,['formula','type'])||!formula(x.formula)||!types.has(x.type))||new Set(d.damage.map(x=>x.type)).size!==d.damage.length)return 'Unsupported damage component';
 const outcomeIssue=validateExplicitSaveOutcomes(d.outcomes);
 if(outcomeIssue)return outcomeIssue;
 if(!d.damage.length&&Object.values(d.outcomes).some(o=>o.damageMultiplier!==0))return 'Missing outcome damage';
}
export function reviewedSaveAbilityRequest(id:string,actorId:string,actionId:string,choice:{kind:'direct';targetId:string;damageMode?:string}|{kind:'area';aim?:{x:number;y:number}}):ActionRequest{
 return {id,actorId,actionId,targetIds:choice.kind==='direct'?[choice.targetId]:[],...(choice.kind==='area'&&choice.aim?{choices:{aimX:choice.aim.x,aimY:choice.aim.y}}:choice.kind==='direct'&&choice.damageMode?{choices:{damageMode:choice.damageMode}}:{})};
}
export function planReviewedSaveAbilityTargets(state:readonly Combatant[],actor:Combatant,d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry):SaveBatchRecipient[]|undefined{
 if(d.target.kind==='single-hostile'){
   if(r.targetIds.length!==1||Object.keys(r.choices??{}).length&&!(isOwnedSaveAbility(d)&&Object.keys(r.choices??{}).length===1&&d.damage.length===1&&r.choices?.damageMode===d.damage[0].type))return;
   const target=state.find(a=>a.id===r.targetIds[0]);
   if(!target||target.defeated||(isOwnedSaveAbility(d)?target.side===actor.side:target.side==='enemy')||!validateSpellPoint(actor,target,d.target.rangeFt,g.encounter,g.tileMap).ok)return;
   return [{id:target.id,coverBonus:0}];
 }
 if(r.targetIds.length)return;
 const x=r.choices?.aimX,y=r.choices?.aimY,emanation=d.target.shape==='emanation';
 if(emanation?Object.keys(r.choices??{}).length!==0:Object.keys(r.choices??{}).length!==2||typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;
 const shapeMap={burst:'aoeBurst',cone:'aoeCone',line:'aoeLine',emanation:'emanation'} as const;
 const area=resolveSpellArea({targetType:shapeMap[d.target.shape],rangeFt:d.target.rangeFt,areaRadiusFt:d.target.sizeFt},actor,emanation?undefined:{x:x as number,y:y as number},d.target.rangeFt,g.encounter,g.tileMap,d.target.includeOrigin);
 if(!area||isOwnedSaveAbility(d)&&!area.cells.size)return;
 return spellAreaTargets(area,state,actor.id,d.target.includeOrigin).filter(t=>d.target.kind==='area'&&(d.target.includeOrigin||t.id!==actor.id)).map(t=>({id:t.id,coverBonus:d.save==='reflex'?getAreaCoverBonus(t,area.origin.x,area.origin.y,g.tileMap):0}));
}
const linked=(state:readonly Combatant[],a:Combatant)=>!!(a.masterCombatantId||a.companionKind||a.mountedOnId||a.mountedRiderId||state.some(x=>x.masterCombatantId===a.id));
function capabilityIssue(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,binder?:PlayerAbilityBinder):string|undefined{
 const issue=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??reviewedSaveAbilityIssue(d);
 if(issue)return issue;
 if(r.actionId!==d.id||new Set(state.map(a=>a.id)).size!==state.length)return 'Invalid action or actor identities';
 const actor=state.find(a=>a.id===r.actorId);
 if(!actor)return 'Missing ability owner';
 if(isOwnedSaveAbility(d)){const bound=binder?.(actor);if(actor.side!=='pc'||!bound||!equalJson(json(d),json(bound)))return 'Player ability not owned or definition changed';}
 else if(actor.side!=='enemy'||actor.sourceEnemyId!==d.creatureId||actor.abilities?.filter(a=>equalJson(json(a),json(d.nativeAbility))).length!==1)return 'Ability not uniquely owned by acting creature';
 if(g.turnOwnerId!==actor.id||linked(state,actor)||combatActionRestrictions(actor,{id:d.id,traits:d.traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Unsupported actor state or turn';
 if(!planCombatActionDebit(state,actor.id,d.actions))return 'Insufficient action resources';
 const resourceIssue=d.frequency==='unlimited'&&!actor.abilityResources?undefined:abilityResourceIssue(actor.abilityResources,actor.id,d.id,d.frequency,clockFor(g));
 if(resourceIssue)return resourceIssue;
 if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined){
   if(!actor.abilities?.[d.authoredIndex]||!equalJson(json(actor.abilities[d.authoredIndex]),json(d.nativeAbility)))return 'Authored ability occurrence changed';
   const issue=enemyAbilityIssue(actor,d.nativeAbility,d.authoredIndex,g.encounter.id,g.round,r.targetIds[0]);
   if(issue)return issue;
 }
 if(state.some(a=>a.conditions.some(c=>['Bless Aura','Bane Aura','Runic Weapon'].includes(c.name))))return 'Dynamic combat projection not migrated';
 if(d.traits.includes('manipulate')&&reactiveStrikeCandidates(actor,actor,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Unresolved reaction window';
 const targets=planReviewedSaveAbilityTargets(state,actor,d,r,g);
 if(!targets)return 'Illegal target plan';
 for(const {id,coverBonus} of targets){
   const target=state.find(a=>a.id===id)!;
   if(saveResponsePossible(target,{save:d.save,traits:d.traits,magical:d.magical})&&!g.outcomeWindows)return 'Save response window not migrated';
   const familiar=isOwnedSaveAbility(d)&&g.defensiveWindows&&target.companionKind==='familiar'&&!!target.masterCombatantId&&!target.mountedOnId&&!target.mountedRiderId&&!state.some(x=>x.masterCombatantId===target.id);
   if(linked(state,target)&&!familiar||![0,2,4].includes(coverBonus)||!Number.isFinite(target.saves?.[d.save])||hasCondition(target,'Confused')||d.damage.length>0&&unresolvedDamageReaction(state,target.id,d.magical,g.defensiveWindows===true))return 'Unsupported recipient or reaction window';
   if(d.traits.includes('incapacitation')&&(!Number.isSafeInteger(actor.level)||actor.level< -1||!Number.isSafeInteger(target.level)||target.level< -1))return 'Missing incapacitation level';
   if(d.target.kind==='single-hostile'&&getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state==='hidden')return 'Hidden targeting not migrated';
 }
}
function settle(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:SaveAbilityGeometry,roll:DieRoller,windows?:ReturnType<typeof createDamageWindows>){
 const outcome=resolveExplicitSaveOutcome(d.outcomes,degree,base,{originId:r.actorId,targetId});
 const consumed=state.map(c=>c.id===targetId?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',r.actorId)}:c);
 const transition=settleSaveOutcome(consumed,outcome,{originId:r.actorId,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:d.damage[0]?.type??'untyped',criticalDamage:degree==='criticalFailure',magical:d.magical,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die,mitigated)=>windows.protect(s,targetId,d.magical,packets,d.source.name,die,mitigated)}:{}),damageSource:{magical:d.magical,ghostTouch:false},tileMap:g.tileMap},roll);
 return {...transition,outcome};
}
/** Headless native transaction adapter, for trusted reviewed catalog entries
 * only. No board dispatch, AI selection or production catalog registration. */
function createReviewedSaveAbilityResolver(d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,binder?:PlayerAbilityBinder){
 const phaseKind=regenerationPhaseKind('save-ability-v1',g.regeneration);
 d=structuredClone(d);
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)throw Error(issue);
 const registry=new RuleRegistry();
 const action:ActionDefinition={id:d.id,source:d.source,automation:'automated',traits:{action:d.traits.map(id=>({id})),effect:d.traits.map(id=>({id}))},costs:[{id:d.id+':actions',resource:'actions',amount:d.actions}],target:{min:d.target.kind==='area'?0:1,max:d.target.kind==='area'?0:1,kind:d.target.kind},effects:[{id:d.id+':save',type:'ability.save',data:isOwnedSaveAbility(d)?{owner:d.owner}:{revision:d.revision,fingerprint:d.fingerprint}}]};
 registry.registerAction(action);
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data'],targetId?:string):RuleEvent=>({id:r.id+':'+suffix,type,transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:targetId?[targetId]:r.targetIds,data});
 const issues=(state:readonly Combatant[])=>{const reason=capabilityIssue(state,d,r,g,binder);return reason?[{code:'save-ability-unavailable',ruleId:d.id,message:reason,source:d.source}]:[];};
 const run=(state:readonly Combatant[],random:RandomSource,decisions:readonly DamageDecision[]=[])=>{
    const actor=state.find(a=>a.id===r.actorId)!;
    const targets=planReviewedSaveAbilityTargets(state,actor,d,r,g);
    if(!targets)throw Error('Ability target plan unavailable');
    const events:RuleEvent[]=[],changes:StateChange[]=[];
    const fortuneEnabled=g.outcomeWindows===true;
    const windows=g.defensiveWindows||fortuneEnabled?createDamageWindows(r,decisions,0,g.nowSeconds):undefined;
    const batch=composeSaveBatch(state,actor.id,targets,{
      check:(_snapshot,origin,target,recipient,roll):SaveBatchCheck<{degree:DegreeOfSuccess}&SaveResponseReceipt,string>=>{
        if(!(isOwnedSaveAbility(d))&&spellEffectImmunity(target,{id:d.id,traits:d.traits}).length)return {kind:'skipped',detail:'immune'};
        if(d.target.kind==='single-hostile'){
          const visibility=getTargetVisibilityState(origin,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
          if(visibility.flatCheckDC&&!resolveFlatCheck(visibility.flatCheckDC,roll).success)return {kind:'skipped',detail:'target-flat'};
        }
        if(isOwnedSaveAbility(d)&&d.traits.includes('mental')&&target.immunities?.some(i=>i.toLowerCase()==='mental'))return {kind:'skipped',detail:'immune'};
        return {kind:'resolved',check:resolveNativeSaveResponses(target,{save:d.save,traits:d.traits,magical:d.magical},(subject,natural,extra)=>{
          const check=resolveRolledEffectSave(subject,d.save,natural,d.dc,d.traits,[{source:'area:cover',type:'circumstance',value:recipient.coverBonus},...monsterHunterCandidates(subject,'Monster Warden',origin.id),...extra],isOwnedSaveAbility(d)&&d.target.kind==='area'?origin.traits:undefined);
          return {...check,...applyDegreeAdjustments(check.degree,d.traits.includes('incapacitation')&&subject.level>origin.level?[{source:'trait:incapacitation',shift:1}]:[])};
        },roll,windows,fortuneEnabled)};
      },
      rollDamage:roll=>d.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,roll).total})),
      settle:(working,target,check,base,roll)=>{
        const run=()=>settle(applyNativeSaveResponses(working,target.id,{save:d.save,traits:d.traits,magical:d.magical},saveResponseData(check),fortuneEnabled),d,r,target.id,check.degree,base,g,roll,g.defensiveWindows?windows:undefined);
        return windows?windows.record(target.id,run):run();
      }
    },dieRollerFromRandom(random));
    windows?.finish();
    for(const [index,entry] of batch.entries.entries()){
      const id=entry.recipient.id,prefix='recipient:'+index+':';
      if(entry.kind==='skipped'){events.push(event(prefix+'skipped','check.after',{reason:entry.detail},id));continue;}
      const {check,settlement,basePackets,recoveryDice}=entry;
      changes.push({id:r.id+':'+prefix+'outcome',entityId:id,type:'ability.save-outcome',source:d.source,data:{degree:check.degree,basePackets:json(basePackets),recoveryDice,...saveResponseData(check),...windows?.receipt(id)}});
      events.push(event(prefix+'save','check.degree',{subjectId:id,degree:check.degree,saveType:d.save},id));
      if(settlement.outcome.packets.length||settlement.outcome.persistent.length)events.push(event(prefix+'damage','damage.after',{amount:settlement.damage,hpLost:settlement.hpDamage,damageType:d.damage[0]?.type??'untyped'},id));
      if('boneArmor' in settlement)for(const hit of settlement.boneArmor?.hits??[]){
        const reactionEvent=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event(prefix+'bone-armor:'+phase+':'+hit.targetId,phase,data,hit.targetId),actorId:id,actionId:'creature:bone-armor'});
        events.push(reactionEvent('check.degree',{degree:hit.degree,saveType:'reflex'}),reactionEvent('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'}));
      }
      for(const [i,c] of settlement.outcome.conditions.entries())events.push(event(prefix+'condition:'+i,'condition.apply',{condition:c.name,...(c.value===undefined?{}:{value:c.value})},id));
    }
    return {changes,events,trace:[]};
 };
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,def,request)=>({actorId:request.actorId,targetIds:request.targetIds,source:def.source,actionId:def.id,traits:def.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  pay:(_state,prepared)=>{
    if(prepared.costs.length!==1||prepared.costs[0].amount!==d.actions)throw Error('Unsupported action cost');
    return [{id:r.id+':debit',entityId:r.actorId,type:'ability.debit',source:d.source,data:{amount:d.actions}}];
  },
  mutate:(state,change)=>{
    if(change.type==='ability.debit'){
      const debit=planCombatActionDebit(state,r.actorId,d.actions);
      if(!debit)throw Error('Ability debit unavailable');
      return applyCombatActionDebit(state,debit);
    }
    if(change.type==='ability.authored-use'){
      if(isOwnedSaveAbility(d)||d.authoredIndex===undefined)throw Error('Unbound authored ability use');
      const actor=state.find(a=>a.id===r.actorId)!;
      const spent=spendEnemyAbility(actor,d.nativeAbility,d.authoredIndex,g.encounter.id,g.round,r.targetIds[0],()=>{throw Error('Unexpected authored recharge roll');});
      return state.map(a=>a.id===actor.id?spent:a);
    }
    if(change.type==='ability.frequency'){
      const actor=state.find(a=>a.id===r.actorId)!;
      const ledger=spendAbilityResource(actor.abilityResources,actor.id,d.id,d.frequency,clockFor(g),change.data.delay as number|undefined);
      return state.map(a=>a.id===actor.id?{...a,abilityResources:ledger}:a);
    }
    if(change.type!=='ability.save-outcome')throw Error('Unknown ability state change');
    const tape=[...(change.data.recoveryDice as readonly number[])];
    const windows=damageWindowsForReceipt(r,change.data,g.nowSeconds);
    const paid=applyNativeSaveResponses(state,change.entityId,{save:d.save,traits:d.traits,magical:d.magical},change.data,g.outcomeWindows===true);
    const result=settle(paid,d,r,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,sides=>{
      const n=tape.shift();if(n===undefined||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid recovery tape');return n;
    },windows);
    windows?.finish();
    if(tape.length)throw Error('Unused recovery dice');
    return result.state;
  },
  onStart:(state,_prepared,_event,random)=>{
    const actor=state.find(a=>a.id===r.actorId)!;
    const roll=dieRollerFromRandom(random),changes:StateChange[]=[];
    if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined)
      changes.push({id:r.id+':authored-use',entityId:actor.id,type:'ability.authored-use',source:d.source,data:{}});
    if(d.frequency!=='unlimited'){
      const delay=rollAbilityRecharge(d.frequency,roll);
      changes.push({id:r.id+':frequency',entityId:actor.id,type:'ability.frequency',source:d.source,data:delay===undefined?{}:{delay}});
    }
    const requirement=actionDisruption(projectCombatConditions(actor),{id:d.id,traits:d.traits,castsSpell:false});
    if(!requirement)return {status:'continue',changes,events:[],trace:[]};
    const flat=resolveFlatCheck(requirement.dc,roll);
    return {status:flat.success?'continue':'disrupted',changes,events:[event('disruption','check.after',{success:flat.success})],trace:[]};
  },
  resolve:(state,_prepared,random)=>run(state,random),
  resolvePhased:(state,_prepared,random)=>damagePhase(phaseKind,random,(rng,decisions)=>run(state,rng,decisions),[],[],false),
  resumeResolution:(state,_prepared,value,decision,random,history)=>resumeDamagePhase(phaseKind,random,value,decision,history,(rng,decisions)=>run(state,rng,decisions),false)

 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function previewReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,binder?:PlayerAbilityBinder){
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)return {allowed:false,issues:[{code:'invalid-ability',ruleId:d?.id??'unknown',message:issue}],trace:[]};
 return createReviewedSaveAbilityResolver(d,r,g,binder).availability(snapshot,r);
}
export function executeReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,revision:number,g:SaveAbilityGeometry,random:RandomSource,binder?:PlayerAbilityBinder){
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)return {status:'rejected' as const,snapshot,issues:[{code:'invalid-ability',ruleId:d?.id??'unknown',message:issue}],trace:[]};
 return createReviewedSaveAbilityResolver(d,r,g,binder).execute(snapshot,r,revision,random);
}

export function resumeReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,decision:ReactionDecision,g:SaveAbilityGeometry,random:RandomSource,binder?:PlayerAbilityBinder){
 return createReviewedSaveAbilityResolver(d,r,g,binder).resume(snapshot,decision,snapshot.revision,random);
}
