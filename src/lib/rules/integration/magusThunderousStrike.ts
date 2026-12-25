import type {Combatant,SpellEntry,WeaponAttack,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,ReactionDecision,RuleEvent,StateChange} from '../core/contracts';
import {ActionResolver} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry} from '../core/effectRegistry';
import {type RuleSnapshot} from '../core/transactions';
import {isDniFeat} from '../../compendium/contentDni';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady} from '../../playerEquipmentRules';
import {planCastResources,type CastSelection} from './spellCastResources';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellCastingIssue,rollSpellDisruption,spellEffectImmunity} from './spellDisruption';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {effectiveSpellRank,resolveSpellDC,resolveSpellSave} from './spellChecks';
import {validateStrike} from './strikeCheck';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {mutate as mutateCombatState} from './basicCombatState';
import {dieRollerFromRandom} from '../resolution/checks';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,saveResponsePossible} from './nativeSaveResponses';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {damageReactionCandidate} from './damageReactionEligibility';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';

export const THUNDEROUS_STRIKE='spells:r82rqcm0MmGaBFkM';
const source={id:THUNDEROUS_STRIKE,kind:'spell' as const,name:'Thunderous Strike'};
const traits=['concentrate','focus','magus','sonic'];
const saveContext={save:'fortitude' as const,traits,magical:true,spell:true};
const WAVE='activity.thunderous-wave',SWING='activity.thunderous-swing',phase='thunderous-wave-v1';
const actorFor=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id);
export const isThunderousStrike=(s:SpellEntry)=>s.publishedSpellSourceId===THUNDEROUS_STRIKE&&s.isFocus===true&&!s.isCantrip;
export function thunderousWeapon(a:Combatant,w:WeaponAttack){
 return !w.isRanged&&!!w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId)?.type==='weapon'&&a.heldWeaponHands?.[w.id]===2&&weaponReady(a,w)&&a.weapons.filter(x=>x.id===w.id).length===1;
}
function waveSpell(s:SpellEntry):SpellEntry{
 return {...s,traits,actions:1,targetType:'aoeCone',rangeFt:15,areaRadiusFt:15,saveType:'fortitude',damageType:'sonic',isSpellAttack:false};
}
function cone(a:Combatant,s:SpellEntry,aim:{x:number;y:number},g:StrikeGeometry,state:readonly Combatant[]){
 const area=resolveSpellArea(waveSpell(s),a,aim,15,g.encounter,g.tileMap);
 return area?spellAreaTargets(area,state,a.id).filter(c=>!c.mergedFamiliar):[];
}
export function thunderousStrikeChoices(a:Combatant,t:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 const spell=a.focusSpells?.find(isThunderousStrike);
 if(a.side!=='pc'||a.className!=='Magus'||!spell||a.id!==g.turnOwnerId||t.side===a.side||t.defeated||t.mergedFamiliar)return [];
 const weapon=a.weapons.find(w=>thunderousWeapon(a,w)&&validateStrike(a,t,w,state,g.tileMap,1,false).allowed);
 if(!weapon)return [];
 const choices:{key:string;sourceLabel:string;x:number;y:number;weaponId:string}[]=[],seen=new Set<string>();
 for(let y=Math.max(0,a.y-3);y<=Math.min(g.encounter.gridHeight-1,a.y+3);y++)for(let x=Math.max(0,a.x-3);x<=Math.min(g.encounter.gridWidth-1,a.x+3);x++){
  const targets=cone(a,spell,{x,y},g,state);
  if(!targets.some(c=>c.id===t.id))continue;
  const key=targets.map(c=>c.id).sort().join('|');if(seen.has(key))continue;seen.add(key);
  choices.push({key:x+','+y,sourceLabel:'Aim '+x+', '+y+' — '+targets.map(c=>c.name).join(', '),x,y,weaponId:weapon.id});
 }
 return choices;
}
function cast(a:Combatant,selection:CastSelection){
 if(a.side!=='pc'||a.className!=='Magus'||a.masterCombatantId||isDniFeat('Thunderous Strike',THUNDEROUS_STRIKE))return;
 const p=planCastResources(a,selection);
 if(!p.ok||p.option.kind!=='focus'||!isThunderousStrike(p.spell))return;
 const sc=(a.spellcasters??[]).filter(c=>c.tradition==='arcane'&&c.castingSource==='class');
 const legacy=(a.spellcasters??[]).filter(c=>c.tradition==='arcane'&&!c.castingSource);
 const caster=sc.length===1?sc[0]:sc.length===0&&legacy.length===1?legacy[0]:undefined;
 if(!caster||!Number.isSafeInteger(caster.spellDC))return;
 return {...p,spell:waveSpell(p.spell),dc:resolveSpellDC(a,caster.spellDC,caster.ability,[],true).total};
}
export function thunderousOutcome(rank:number,degree:string){
 const base=rank+1;
 return {packets:[{type:'sonic',amount:degree==='criticalFailure'?base*2:degree==='failure'?base:degree==='success'?Math.floor(base/2):0}],conditions:degree==='criticalFailure'?[{name:'Prone'} as ConditionInstance]:[],persistent:[]};
}
function resolver(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:StrikeGeometry){
 const a=actorFor(snapshot.state,r.actorId),q=r.choices;
 if(!a||r.actionId!==THUNDEROUS_STRIKE||r.targetIds.length!==1||!q||Object.keys(q).length!==5||typeof q.optionKey!=='string'||typeof q.rank!=='number'||typeof q.weaponId!=='string'||typeof q.aimX!=='number'||typeof q.aimY!=='number')return;
 const selection={actorId:a.id,optionKey:q.optionKey,rank:q.rank},aim={x:q.aimX,y:q.aimY},weaponId=q.weaponId,targetId=r.targetIds[0];
 const binding=cast(a,selection);if(!binding)return;
 const {spell}=binding;
 const issue=(state:readonly Combatant[],pay:boolean)=>{
  const owner=actorFor(state,a.id),t=actorFor(state,targetId),w=owner?.weapons.find(w=>w.id===weaponId);
  if(!owner||!t||!w||owner.id!==g.turnOwnerId||t.side===owner.side||t.defeated||t.mergedFamiliar||owner.finisherUsed||!thunderousWeapon(owner,w)||spellCastingIssue(owner,spell,g.tileMap)||pay&&(!cast(owner,selection)||!planCombatActionDebit(state,owner.id,1,0)))return 'Thunderous Strike owner, weapon or cost unavailable';
  if(g.reviewedAuras)return 'Reviewed aura composite not migrated';
  const targets=cone(owner,spell,aim,g,state);
  if(!targets.some(t=>t.id===targetId))return 'Strike target must be inside the cone';
  if(targets.some(t=>!Number.isFinite(t.saves?.fortitude)||!g.outcomeWindows&&saveResponsePossible(t,saveContext)||!g.defensiveWindows&&damageReactionCandidate(state,t.id,true)))return 'Cone save or damage response unavailable';
  return nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(strikePilotIssues(state,owner.id,t.id,w.id,g,'subordinate',0,false,STRIKE,true).join('; ')||undefined);
 };
 const issues=(s:readonly Combatant[],pay:boolean)=>{const message=issue(s,pay);return message?[{code:'thunderous-unavailable',ruleId:r.actionId,message,source}]:[];};
 const rules=new RuleRegistry(),effects=new EffectRegistry<Combatant[]>(),windows=createStrikeWindows(g);
 const definition:ActionDefinition={id:THUNDEROUS_STRIKE,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:r.actionId+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:r.actionId+':swing',type:SWING,data:{}},{id:r.actionId+':wave',type:WAVE,data:{}}]};
 rules.registerAction(definition);
 function wave(state:readonly Combatant[],random:RandomSource,decisions:readonly DamageDecision[]){
  const owner=actorFor(state,a!.id);if(!owner)throw Error('Missing caster');
  const roll=dieRollerFromRandom(random),responses=createDamageWindows(r,decisions,0,g.nowSeconds),events:RuleEvent[]=[];
  const emit=(id:string,type:RuleEvent['type'],data:RuleEvent['data'])=>events.push({id:r.id+':wave:'+events.length,transactionId:r.id,actorId:owner.id,actionId:r.actionId,targetIds:[id],type,data});
  const targets=cone(owner,spell,aim,g,state);
  const checks=targets.flatMap(t=>{
   if(spellEffectImmunity(t,spell).length){emit(t.id,'check.after',{immune:true});return [];}
   const result=resolveNativeSaveResponses(t,saveContext,(subject,natural,extra)=>resolveSpellSave(owner,subject,spell,'fortitude',natural,binding!.dc,extra),roll,responses,g.outcomeWindows===true,state,g.tileMap);
   emit(t.id,'check.degree',{degree:result.degree,saveType:'fortitude',label:source.name});return [{id:t.id,result}];
  });
  let working=[...state];
  for(const {id,result} of checks){
   if(actorFor(working,id)?.defeated)continue;
   working=[...applyNativeSaveResponses(working,id,saveContext,saveResponseData(result),g.outcomeWindows===true)];
   const outcome=thunderousOutcome(effectiveSpellRank(spell,owner.level),result.degree);
   if(!g.defensiveWindows&&damageReactionCandidate(working,id,true,outcome.packets[0].amount))throw Error('Damage reaction unavailable');
   const settled=settleSaveOutcome(working,outcome,{originId:owner.id,targetId:id,applicationId:r.id,turnOwnerId:g.turnOwnerId,fallbackDamageType:'sonic',criticalDamage:false,criticalDamagingSave:result.degree==='criticalFailure',magical:true,spell:true,tileMap:g.tileMap,regeneration:g.regeneration,damageSource:{magical:true},protectDamage:g.defensiveWindows?(s,p,d,mitigated,lethality,spells)=>responses.protect(s,id,true,p,source.name,d,mitigated,lethality,spells):undefined},roll);
   working=settled.state;
   emit(settled.damageRecipientId,'damage.after',{amount:settled.damage,hpLost:settled.hpDamage,damageType:'sonic',itemName:source.name});
   if(outcome.conditions.length)emit(id,'condition.apply',{condition:'Prone'});
  }
  responses.finish();return {state:working,events};
 }
 const mutate=(state:readonly Combatant[],change:StateChange):Combatant[]=>{
  if(change.type==='thunderous.debit'){
   const owner=actorFor(state,a!.id),p=owner&&cast(owner,selection),debit=owner&&planCombatActionDebit(state,owner.id,1,0);
   if(!owner||!p||!debit||change.entityId!==owner.id||change.source.id!==THUNDEROUS_STRIKE||issue(state,true))throw Error('Invalid Thunderous Strike debit');
   return applyCombatActionDebit(state,debit).map(c=>c.id===owner.id?{...c,...p.resources,spellstrikeSpent:owner.spellstrikeSpent}:c);
  }
  if(change.type==='thunderous.recharge'){
   if(change.entityId!==a!.id||change.source.id!==THUNDEROUS_STRIKE)throw Error('Invalid conflux recharge');
   return state.map(c=>c.id===a!.id?{...c,spellstrikeSpent:false}:c);
  }
  if(change.type===WAVE){
   if(change.entityId!==a!.id||change.source.id!==THUNDEROUS_STRIKE||!Array.isArray(change.data.tape)||!Array.isArray(change.data.decisions))throw Error('Invalid sonic wave receipt');
   const tape=[...change.data.tape] as number[];
   const result=wave(state,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Missing wave dice');return v;}},change.data.decisions as unknown as DamageDecision[]);
   if(tape.length)throw Error('Unused wave dice');return result.state;
  }
  return mutateCombatState([...state],change,g.regeneration,g);
 };
 effects.register({type:SWING,validate:s=>issues(s,false),
  begin(s,i,random){
   const owner=actorFor(s,a!.id)!,parent=i.action.context.instance!;
   return windows.begin(s,i.action,{instance:{id:i.occurrenceId,rootId:parent.rootId,parentId:parent.id,actorId:owner.id,actionId:STRIKE,mode:'subordinate'},targetId,weaponId,activity:{map:owner.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},random);
  },
  resume:(s,i,value,decision,random)=>windows.resume(s,i.action,value,decision,random)
 });
 const waveRun=(s:readonly Combatant[],rng:RandomSource,decisions:readonly DamageDecision[])=>{
  const result=wave(s,rng,decisions);
  return {changes:[{id:r.id+':wave',type:WAVE,entityId:a!.id,source,data:{}}],events:result.events,trace:[]};
 };
 effects.register({type:WAVE,validate:s=>issues(s,false),
  begin:(s,_i,rng)=>damagePhase(phase,rng,(tape,decisions)=>waveRun(s,tape,decisions)),
  resume(s,_i,value,decision,rng){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved.kind!==phase||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions)||decision.transactionId!==r.id)throw Error('Invalid wave continuation');
   return damagePhase(phase,rng,(tape,decisions)=>waveRun(s,tape,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}]);
  }
 });
 return new ActionResolver(rules,{...effects.ports(mutate),mutate,context:(_s,d,q)=>({actorId:q.actorId,actionId:d.id,source:d.source,targetIds:q.targetIds,traits:d.traits,options:[],facts:{}}),validate:s=>issues(s,true),
  pay:()=>[{id:r.id+':debit',type:'thunderous.debit',entityId:a.id,source,data:{}}],
  onStart(s,_action,_event,rng){
   const disruption=rollSpellDisruption(actorFor(s,a.id)!,spell,dieRollerFromRandom(rng));
   return {status:disruption.success?'continue':'disrupted',changes:disruption.success?[{id:r.id+':recharge',type:'thunderous.recharge',entityId:a.id,source,data:{}}]:[],events:[],trace:[]};
  },
  resolve:()=>{throw Error('Expected Thunderous Strike composition');}
 },COMBAT_RULESET_VERSION);
}
export function routeThunderousStrike(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const pilot=resolver(snapshot,request,g);
 if(!pilot)return {kind:'unsupported' as const,reason:'Unbound Thunderous Strike'};
 if(decision)return {kind:'native' as const,result:pilot.resume(snapshot,decision,snapshot.revision,random)};
 if(!snapshot.pending&&!snapshot.receipts.some(r=>r.request.id===request.id)&&!pilot.availability(snapshot,request).allowed)return {kind:'unsupported' as const,reason:'Thunderous Strike requires a legal cone and two-handed melee weapon'};
 return {kind:'native' as const,result:pilot.execute(snapshot,request,snapshot.revision,random)};
}
