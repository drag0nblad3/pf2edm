import {markToppled} from './conditionResponses';
import {INNER_FIRE,settleTorchContact,planInnerFireContact,recordInnerFireContact,replayInnerFireContact} from './innerFireContact';
import {clingingHoldEligible} from './clingingAttachment';
import type {Combatant,WeaponAttack,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import type {StrikeGeometry} from './atomicStrike';
import {MONSTER_GRAB,monsterHold,monsterGrabDefinition,improvedGrabDefinition,readGrab,reviewedGrabWeapon,validatedHoldModifiers,reviewedHoldWeapon,canAllocateReviewedHold,hasReviewedMultipleGrabLimbs} from './monsterGrab';
import {WOLF_KNOCKDOWN,wolfKnockdownDefinition,improvedKnockdownDefinition,wolfKnockdownIssue,reviewedWolfJaws} from './packAnimals';
import {STRIKE_FOLLOWUP,IMPROVED_GRAB,IMPROVED_KNOCKDOWN,isFreeStrikeFollowup,holdPolicy,pronePolicy,type FollowupPolicy} from './strikeFollowupDefinitions';
import {publishedManeuverWeapon,maneuverAthleticsActor} from './publishedManeuverSources';
import {getTargetVisibilityState} from '../combat/visibility';
import {getEffectiveSkill,maneuverDefenseDC,resolveAthleticsDefenseDC} from '../combat/statistics';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {explicitConditionImmunity} from './creatureImmunity';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import {DISENGAGING_TWIST,mayTwistFree,settleDisengagingTwist} from './disengagingTwist';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';

type Plan={a:Combatant;t:Combatant;w:WeaponAttack;existing?:ConditionInstance};
type Binding={definition:ActionDefinition;policy:FollowupPolicy;weapon:(a:Combatant,w:WeaponAttack)=>boolean;
 plan:(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry)=>Plan|undefined};
const knockdownPlan=(free:boolean):Binding['plan']=>(state,actorId,targetId,g)=>{
 if(wolfKnockdownIssue(state,actorId,targetId,g,free))return;
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(v=>v.id===a.lastStrikeHit?.weaponId);
 return a&&t&&w?{a,t,w}:undefined;
};
let bindings:ReadonlyMap<string,Binding>|undefined;
/** Built on first use: these definitions live in files that can load after this one. */
const bindingFor=(id:string)=>(bindings??=new Map<string,Binding>([
 [MONSTER_GRAB,{definition:monsterGrabDefinition,policy:holdPolicy,weapon:reviewedGrabWeapon,plan:readGrab}],
 [IMPROVED_GRAB,{definition:improvedGrabDefinition,policy:holdPolicy,weapon:(a,w)=>publishedManeuverWeapon(a,w,'improved-grab'),plan:(s,a,t,g)=>readGrab(s,a,t,g,true)}],
 [WOLF_KNOCKDOWN,{definition:wolfKnockdownDefinition,policy:pronePolicy,weapon:reviewedWolfJaws,plan:knockdownPlan(false)}],
 [IMPROVED_KNOCKDOWN,{definition:improvedKnockdownDefinition,policy:pronePolicy,weapon:(a,w)=>publishedManeuverWeapon(a,w,'improved-knockdown'),plan:knockdownPlan(true)}],
])).get(id);
const degrees=new Set(['criticalSuccess','success','failure','criticalFailure','flatFailure']);
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function deal(state:readonly Combatant[],a:Combatant,t:Combatant,amount:number,roll:DieRoller,regeneration?:RegenerationDamageAuthority){
 return applyCombatDamage([...state],{targetId:t.id,rawDamage:amount,damageType:'bludgeoning',isCrit:false,
  extra:{attackerId:a.id,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},a.id,roll,regeneration);
}
/** One shared settlement for registered subordinate maneuvers. Admission still
 * checks the exact source and weapon occurrence; replay consumes that hit once.
 * Holds retain their existing origin-owned clock and reach reconciliation. */
function applyFollowupOutcome(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,g?:StrikeGeometry):Combatant[]{
 const d=change.data,b=bindingFor(change.source.id),a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId),w=a?.weapons.find(v=>v.id===d.weaponId);
 if(change.type!==STRIKE_FOLLOWUP||!b||!equal(change.source,b.definition.source)||!a||!t||!w||!b.weapon(a,w)||
    Object.keys(d).length!==(d.regenerationBound===true?7:6)+(d.innerFireDice===undefined?0:1)+(d.twist===undefined?0:1)||!degrees.has(String(d.degree))||typeof d.renew!=='boolean'||
    typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0||!Array.isArray(d.recoveryDice)||
    a.defeated||a.currentHp<=0||t.defeated||t.currentHp<=0||t.side==='enemy'||
    a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||
    state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon')||
    creatureSizeRank(t.size)>creatureSizeRank(a.size)+1||!withinCreatureReach(a,t,meleeReachFt(a,w)))throw Error('Invalid strike followup receipt');
 if(b.definition.id===IMPROVED_GRAB&&d.renew||b.definition.id===MONSTER_GRAB&&!d.renew&&publishedManeuverWeapon(a,w,'improved-grab'))throw Error('Wrong initial or renewal followup cost');
 const p=b.policy,holds=t.conditions.filter(c=>c.name==='Grabbed'||c.name==='Restrained'),old=holds.find(c=>c.sourceId===a.id);
 if(d.renew?(!p.renewHold||!old||reviewedHoldWeapon(a,old)?.id!==w.id||holds.length!==1||d.degree!=='success'||old.expiresOnId!==a.id||old.expiresAt!=='end'||![1,2].includes(old.durationRounds??0)):
    a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit?.weaponId!==w.id||p.renewHold&&holds.length>0)throw Error('Stale strike followup');
 if(p.renewHold&&(!canAllocateReviewedHold(state,a,t,w)||
    explicitConditionImmunity(t,{name:'Grabbed'})||explicitConditionImmunity(t,{name:'Restrained'}))||
    !p.renewHold&&explicitConditionImmunity(t,{name:'Prone'}))throw Error('Ineligible strike followup target');
 const damageRequired=d.degree==='criticalSuccess'&&p.criticalDamageDie>0;
 if(damageRequired?(d.amount<1||d.amount>p.criticalDamageDie):d.amount!==0)throw Error('Invalid strike followup damage');
 const outcome=d.degree==='criticalSuccess'?p.criticalSuccess:d.degree==='success'?p.success:'none';
 const next=state.map(c=>{
  if(c.id===a.id)return {...(d.degree==='criticalFailure'&&p.criticalFailureSelf==='Prone'?applyCombatConditionGrants(c,[{name:'Prone'}]):c),lastStrikeHit:undefined};
  if(c.id!==t.id||outcome==='none')return c;
  if(p.renewHold){
   const name=old?.name??outcome;
   if(name!=='Grabbed'&&name!=='Restrained')throw Error('Invalid hold outcome');
   const grants=old?validatedHoldModifiers(a,t,old):[];
   if(!grants)throw Error('Invalid renewed hold grants');
   const condition:ConditionInstance={...monsterHold(a,w,name,p.holdRounds),...(name==='Grabbed'&&clingingHoldEligible(a,t,w)?{attachment:'clinging-suckers' as const}:{}),...(grants.length?{holdModifiers:grants.map(m=>({...m}))}:{})};
   return {...c,conditions:[...c.conditions.filter(v=>v!==old),condition]};
  }
  return applyCombatConditionGrants(c,[{name:outcome}]);
 });
 const authority=d.amount?directRegenerationDamageAuthority(regeneration,t.id,false):undefined;
 if((d.regenerationBound===true)!==!!authority)throw Error('Followup regeneration authority mismatch');
 const tape=[...d.recoveryDice];
 const contact=g&&p.renewHold&&!d.renew&&d.degree!=='flatFailure'?planInnerFireContact(next,a.id,t.id,g):undefined;
 if(!!contact!==(d.innerFireDice!==undefined))throw Error('Inner Fire Grab contact differs from live state');
 if(!d.amount){if(tape.length)throw Error('Unexpected followup recovery dice');return contact?replayInnerFireContact(next,contact,g!,d.innerFireDice):next;}
 const result=deal(next,a,t,d.amount,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid followup recovery die');return n;},authority);
 if(tape.length)throw Error('Unused followup recovery dice');
 return contact?replayInnerFireContact(result.state,contact,g!,d.innerFireDice):result.state;
}
/** The hold or fall, and then a wrestler's Disengaging Twist out of a new hold. */
export function applyStrikeFollowup(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,g?:StrikeGeometry):Combatant[]{
 const topplerId=change.entityId,targetId=String(change.data.targetId),toppler=state.find(c=>c.id===topplerId);
 const next=markToppled(state,applyFollowupOutcome(state,change,regeneration,g),targetId,10+(toppler?getEffectiveSkill(toppler,'athletics'):0)),twist=change.data.twist;
 if(twist===undefined)return next;
 if(!g||change.data.renew!==false||typeof twist!=='number')throw Error('Invalid Disengaging Twist receipt');
 return settleDisengagingTwist(next,String(change.data.targetId),change.entityId,twist,g).state;
}
const newlyHeld=(state:readonly Combatant[],id:string,holderId:string)=>!!state.find(c=>c.id===id)?.conditions.some(c=>c.sourceId===holderId&&(c.name==='Grabbed'||c.name==='Restrained'));
export function createStrikeFollowupHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 function read(state:readonly Combatant[],i:EffectInvocation){
  const b=bindingFor(i.action.definition.id),ctx=i.action.context;
  if(!b||!equal(i.action.definition,b.definition)||!equal(i.effect,b.definition.effects[0])||ctx.targetIds.length!==1||
     !ctx.instance||ctx.instance.mode!=='ordinary'||i.targetId!==undefined)return;
  const plan=b.plan(state,ctx.actorId,ctx.targetIds[0],g);
  if(plan&&isFreeStrikeFollowup(b.definition.id)){
   const h=g.immediateFollowupHit;
   if(!h||h.actorId!==plan.a.id||h.targetId!==plan.t.id||h.weaponId!==plan.w.id)return;
  }
  return plan&&{...plan,b};
 }
 return {type:STRIKE_FOLLOWUP,validate(state,i){
  return read(state,i)?[]:[{code:'strike-followup-unavailable',ruleId:i.effect.id,message:'Requires exact reviewed Strike followup and legal target',source:i.action.definition.source}];
 },begin(state,i,random){
  const plan=read(state,i);if(!plan)throw Error('Strike followup unavailable');
  const {a,t,w,existing,b}=plan,p=b.policy,source=b.definition.source,roll=dieRollerFromRandom(random);
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:b.definition.id,targetIds:[t.id],data});
  const events:RuleEvent[]=[];
  let degree:string='success';
  if(!existing){
   const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
   const flat=visibility.flatCheckDC?resolveFlatCheck(visibility.flatCheckDC,roll):undefined;
   const natural=flat&&!flat.success?0:roll(20),dc=p.renewHold?resolveAthleticsDefenseDC(t,'fortitude'):maneuverDefenseDC(t,p.save,'trip'),total=natural+getEffectiveSkill(p.renewHold?maneuverAthleticsActor(a):a,'athletics');
   degree=natural?evaluateCheckDegree(natural,total,dc):'flatFailure';
   events.push(natural?event('check','check.degree',{degree,natural,total,dc}):event('flat','check.after',{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false}));
  }
  const amount=degree==='criticalSuccess'&&p.criticalDamageDie?roll(p.criticalDamageDie):0,recoveryDice:number[]=[];
  const authority=amount?directRegenerationDamageAuthority(g.regeneration,t.id,false):undefined;
  if(amount){
   const result=deal(state,a,t,amount,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},authority);
   events.push(event('damage','damage.after',{amount:result.damage,hpLost:result.hpDamage}));
  }
  const contact=p.renewHold&&!existing&&degree!=='flatFailure'?planInnerFireContact(state,a.id,t.id,g):undefined;
  const inner=contact?recordInnerFireContact(state,contact,g,roll):undefined;
  if(inner)events.push({...event('inner-fire','damage.after',{amount:inner.result.damage,hpLost:inner.result.hpDamage,damageType:'fire'}),actorId:t.id,actionId:INNER_FIRE,targetIds:[a.id]});
  const change:StateChange={id:i.occurrenceId+':result',type:STRIKE_FOLLOWUP,entityId:a.id,source,data:{targetId:t.id,weaponId:w.id,degree,renew:!!existing,amount,recoveryDice,...(authority?{regenerationBound:true}:{}),...(inner?{innerFireDice:inner.dice}:{})}};
  if(p.renewHold&&!existing&&(degree==='success'||degree==='criticalSuccess')&&mayTwistFree(t)&&newlyHeld(applyFollowupOutcome(state,change,g.regeneration,g),t.id,a.id)){
   const windowId=i.occurrenceId+':disengaging-twist';
   return {status:'pending',windowId,choices:[{id:JSON.stringify([windowId,t.id,DISENGAGING_TWIST]),eventId:windowId,reactorId:t.id,actionId:DISENGAGING_TWIST}],continuation:{data:change.data},events:[...events,event('disengaging-twist','condition.apply',{window:'disengaging-twist'})]};
  }
  const torch=existing?undefined:settleTorchContact(applyStrikeFollowup(state,change,g.regeneration,g),{id:i.occurrenceId,rootId:i.action.context.instance!.rootId},a.id,t.id,degree,g.turnOwnerId,random);
  return {status:'continue',changes:[change,...torch?.changes??[]],events:[...events,...torch?.events??[]],
   trace:[{phase:'effect',ruleId:source.id,outcome:'applied',detail:existing?'Renewed existing hold without a check':source.name+' '+degree+'; no MAP applied or increased',source}]};
 },resume(state,i,continuation,decision,random){
  const plan=read(state,i),data=(continuation as {data?:StateChange['data']}|null)?.data,windowId=i.occurrenceId+':disengaging-twist';
  if(!plan||plan.existing||!data||data.twist!==undefined||data.targetId!==plan.t.id||decision.windowId!==windowId)throw Error('Invalid Disengaging Twist continuation');
  const source=plan.b.definition.source,change:StateChange={id:i.occurrenceId+':result',type:STRIKE_FOLLOWUP,entityId:plan.a.id,source,data};
  const torch=(settled:StateChange)=>settleTorchContact(applyStrikeFollowup(state,settled,g.regeneration,g),{id:i.occurrenceId,rootId:i.action.context.instance!.rootId},plan.a.id,plan.t.id,data.degree,g.turnOwnerId,random);
  if(decision.choiceId===null){const burned=torch(change);return {status:'continue',changes:[change,...burned.changes],events:burned.events,trace:[]};}
  if(decision.choiceId!==JSON.stringify([windowId,plan.t.id,DISENGAGING_TWIST]))throw Error('Invalid Disengaging Twist choice');
  const natural=dieRollerFromRandom(random)(20),{total,dc,degree}=settleDisengagingTwist(applyFollowupOutcome(state,change,g.regeneration,g),plan.t.id,plan.a.id,natural,g);
  const twisted:StateChange={...change,data:{...data,twist:natural}},burned=torch(twisted);
  return {status:'continue',changes:[twisted,...burned.changes],events:[...burned.events,{id:i.occurrenceId+':twist',type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:plan.t.id,actionId:DISENGAGING_TWIST,targetIds:[plan.a.id],data:{natural,total,dc,degree,label:'Escape'}}],trace:[]};
 }};
}
