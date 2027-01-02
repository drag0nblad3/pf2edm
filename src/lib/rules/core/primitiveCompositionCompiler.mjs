import {groupedDamage} from './primitiveGroupedDamageContract.mjs';
import {sourceContracts,recipientPredicateShape} from './primitiveSourceContracts.mjs';
import {movementContracts} from './primitiveMovementContracts.mjs';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,required,optional=[])=>record(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const text=x=>typeof x==='string'&&x.trim().length>0;
const actor=x=>['origin','recipient','each-recipient'].includes(x);
const integer=x=>Number.isSafeInteger(x);
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const stats=['fortitude','reflex','will'];
const formula=x=>typeof x==='string'&&/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:[+-][0-9]{1,4})?|[0-9]{1,4})$/.test(x);
const damageTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative'];
// A shared area roll may carry each recipient's own persistent rider.
const traitSet=v=>Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(t=>typeof t==='string'&&/^[a-z][a-z0-9-]*$/.test(t))&&new Set(v).size===v.length;
const sharedPersistent=v=>v===undefined||Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(p=>exact(p,['formula','type'],['recipientAnyTraits','persistentMultiplier'])&&formula(p.formula)&&damageTypes.includes(p.type)&&(p.recipientAnyTraits===undefined||traitSet(p.recipientAnyTraits))&&(p.persistentMultiplier===undefined||[0.5,2].includes(p.persistentMultiplier)))&&new Set(v.map(p=>p.type)).size===v.length;
const sharedFormulas=v=>Array.isArray(v)&&v.length>=2&&v.length<=3&&v.every(formula);
// Each type once for everyone, and once more for creatures of one kind.
const recipientKinds=['holy','unholy','plant','wood','undead','living'];
const sharedKinds=i=>i.recipientTraits===undefined||Array.isArray(i.recipientTraits)&&i.recipientTraits.length===i.types?.length&&i.recipientTraits[0]===null&&i.recipientTraits.some(Boolean)&&i.recipientTraits.every(t=>t===null||recipientKinds.includes(t));
const sharedTypes=(v,kinds)=>Array.isArray(v)&&v.length>=2&&v.length<=3&&v.every(t=>damageTypes.includes(t))&&new Set(v.map((t,i)=>t+':'+(kinds?.[i]??''))).size===v.length;
const scopeOf=x=>x==='origin'?'action':'target';
const problem=(code,message)=>({code,message});
/** Lower one primitive; runtime binds source authority. */
const leafContracts={
 ...sourceContracts,
 ...movementContracts,
 'target.select':i=>{
  if(!exact(i,['min','max'],['chainWithinFt'])||!Number.isSafeInteger(i.min)||!Number.isSafeInteger(i.max)||i.min<0||i.max<1||i.max<i.min||i.max>128||i.chainWithinFt!==undefined&&(i.min!==1||!Number.isSafeInteger(i.chainWithinFt)||i.chainWithinFt<5))return problem('unsupported-input','Expected bounded distinct recipient selection');
  return {scope:'action',operation:'target.select',data:{min:i.min,max:i.max,...(i.chainWithinFt===undefined?{}:{chainWithinFt:i.chainWithinFt})},requires:['decision-continuation','recipient-selection-authority',...(i.chainWithinFt===undefined?[]:['chain-distance-authority'])],output:{kind:'recipients',aliases:[]}};
 },
 'choice.select':i=>{
  if(!exact(i,['options'],['recipient'])||i.recipient!==undefined&&i.recipient!=='recipient'||!Array.isArray(i.options)||i.options.length<2||i.options.length>16||!i.options.every((o,n)=>exact(o,['key','label'])&&o.key==='option-'+(n+1)&&text(o.label)&&o.label.length<=160))return problem('unsupported-input','Expected two to sixteen reviewed numbered choice options');
  return {scope:i.recipient==='recipient'?'target':'action',operation:'choice.select',data:{options:i.options},requires:['decision-continuation','source-choice-authority'],output:{kind:'choice',values:i.options.map(o=>o.key),aliases:[]}};
 },
 'check.roll':(i)=>{
  if(i.kind==='amount'){
   // Damage of several types is one roll with an amount for each type.
   const several=sharedFormulas(i.formulas);
   if(!exact(i,['kind','actor',several?'formulas':'formula','rollPolicy'])||i.actor!=='origin'||!several&&!formula(i.formula)||i.rollPolicy!=='shared-action')return problem('unsupported-input','Expected explicit shared amount roll');
   return {scope:'action',operation:'roll.shared-amount',data:several?{formulas:i.formulas}:{formula:i.formula},requires:['roll-identity','shared-roll-policy'],output:{kind:'shared-amount',aliases:[]}};
  }
  if(i.kind==='attack'){
   if(!exact(i,['kind','statistic','actor','rangeMode'],['reduceCircumstanceAC','volley','offGuard','defense'])||i.volley!==undefined&&i.volley!==true||i.defense!==undefined&&(!['trip','shove','disarm','reposition'].includes(i.defense)||i.offGuard||i.reduceCircumstanceAC)||i.offGuard!==undefined&&i.offGuard!==true||i.statistic!=='spell-attack'||i.actor!=='origin'||!['ranged','melee'].includes(i.rangeMode)||i.reduceCircumstanceAC!==undefined&&(!integer(i.reduceCircumstanceAC)||i.reduceCircumstanceAC<0||i.reduceCircumstanceAC>4))return problem('unsupported-input','Expected ordinary spell attack');
   return {scope:'target',operation:'check.spell-attack',data:{rangeMode:i.rangeMode,reduceCircumstanceAC:i.reduceCircumstanceAC??0,...(i.volley?{volley:true}:{}),...(i.offGuard?{offGuard:true}:{}),...(i.defense?{defense:i.defense}:{})},requires:['current-roll-scope','attack-statistic','multiple-attack-penalty'],output:{kind:'degree',values:degrees,aliases:['spell-attack-degree']}};
  }
  if(!exact(i,['kind','statistic','actor'],['basic','dc','dcBinding','checkBinding','optional','alternativeSkill','circumstancePenalty'])||i.circumstancePenalty!==undefined&&(!integer(i.circumstancePenalty)||i.circumstancePenalty<1||i.circumstancePenalty>4||i.basic===true)||i.alternativeSkill!==undefined&&(i.alternativeSkill!=='acrobatics'||i.statistic!=='reflex'||i.basic===true)||i.kind!=='save'||!actor(i.actor)||i.actor==='origin'||!(stats.includes(i.statistic)||i.statistic===null)||i.basic!==undefined&&typeof i.basic!=='boolean'||i.optional!==undefined&&typeof i.optional!=='boolean')return problem('unsupported-input','Expected recipient save');
  const retry=i.checkBinding==='owning-effect-original-save-review';
  if(retry&&(Object.hasOwn(i,'dc')||Object.hasOwn(i,'dcBinding')||i.basic===true)||!retry&&Object.hasOwn(i,'checkBinding')||!retry&&i.statistic===null||Object.hasOwn(i,'dc')&&i.dc!==null&&Object.hasOwn(i,'dcBinding'))return problem('unsupported-input','Conflicting save bindings');
  if(!retry&&i.dc!==undefined&&i.dc!==null&&!integer(i.dc)||!retry&&i.dcBinding!==undefined&&!['requires-review','class-dc'].includes(i.dcBinding))return problem('unsupported-input','Unsupported DC binding');
  return {scope:'target',operation:'check.save',data:{actor:i.actor,statistic:i.statistic,basic:i.basic??false,...(i.optional===true?{optional:true}:{}),...(i.alternativeSkill?{alternativeSkill:i.alternativeSkill}:{}),...(i.circumstancePenalty?{circumstancePenalty:i.circumstancePenalty}:{}),dc:retry?{kind:'original-save'}:integer(i.dc)?{kind:'literal',value:i.dc}:{kind:i.dcBinding==='class-dc'?'class-dc':'reviewed-dc'}},requires:retry?['original-save','current-roll-scope']:['current-roll-scope',...(!integer(i.dc)?[i.dcBinding==='class-dc'?'class-dc':'reviewed-dc']:[])],output:{kind:'degree',values:degrees,aliases:retry?['retry-save-degree','defender-degree','recipient-save-degree']:['defender-degree','recipient-save-degree']}};
 },
 'effect.check-modifier':i=>{
  const selectors={'AC':['ac'],'Perception checks':['perception'],'Fortitude saves':['fortitude'],'Reflex saves':['reflex'],'Will saves':['will'],'saving throws':['fortitude','reflex','will'],'attack rolls':['attack'],'damage rolls':['damage'],'attack rolls against creatures other than origin':['attack-other-than-origin'],'Speed':['land-speed'],'all Speeds':['all-speeds'],'skill checks':['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']};
  const nextEnd=exact(i.duration,['boundary','owner','turn'])&&i.duration.boundary==='end'&&i.duration.owner==='origin'&&i.duration.turn==='next';
  const selected=Array.isArray(i.selector)?i.selector:[i.selector];
  const valid=selected.length>0&&selected.every(s=>typeof s==='string'&&Object.hasOwn(selectors,s))&&new Set(selected).size===selected.length;
  const resolved=valid?[...new Set(selected.flatMap(s=>selectors[s]))]:[];
  const relative=selected.includes('attack rolls against creatures other than origin');
  const nextRecipientEnd=relative&&exact(i.duration,['boundary','owner','turn'])&&i.duration.boundary==='end'&&i.duration.owner==='recipient'&&i.duration.turn==='next';
  const rounds=i.duration?.unit==='round'||i.duration?.unit==='rounds'?i.duration.value:i.duration?.unit==='minute'||i.duration?.unit==='minutes'?i.duration.value*10:i.duration?.unit==='hour'||i.duration?.unit==='hours'?i.duration.value*600:0;
  const speedOnly=resolved.length===1&&resolved[0]==='land-speed'&&i.type==='status'&&i.effectTrait===undefined;
  if(!exact(i,['recipient','value','type','selector','duration'],['effectTrait','lockSpeeds'])||i.lockSpeeds!==undefined&&(i.lockSpeeds!==true||resolved.length!==1||resolved[0]!=='all-speeds'||i.value>=0||i.effectTrait!==undefined)||i.recipient!=='recipient'||!integer(i.value)||!i.value||Math.abs(i.value)>(speedOnly?30:20)||!['status','circumstance'].includes(i.type)||!valid||relative&&(selected.length!==1)||relative&&(i.type!=='status'||i.value>=0||i.effectTrait!==undefined||nextEnd)||!nextEnd&&!nextRecipientEnd&&(!exact(i.duration,['value','unit'])||!integer(rounds)||rounds<1||rounds>(speedOnly?4800:600))||i.effectTrait!==undefined&&(!text(i.effectTrait)||!resolved.every(s=>stats.includes(s))))return problem('unsupported-input','Expected finite typed check modifier');
  return {scope:'target',operation:'modifier.timed',data:{recipient:i.recipient,selectors:resolved,value:i.value,type:i.type,...(nextEnd?{nextOriginEnd:true}:nextRecipientEnd?{nextRecipientEnd:true}:{rounds}),effectTrait:i.effectTrait??null,...(i.lockSpeeds?{lockSpeeds:true}:{})},requires:['modifier-policy','duration-policy','owning-application']};
 },
 'effect.duration':i=>exact(i,['policy'])&&i.policy==='end-owning-effect'?{scope:'target',operation:'effect.remove-owning',data:{},requires:['owning-application']}:problem('unsupported-input','Duration declaration is not an effect removal'),
 'vitality.healing':i=>{
  if(!exact(i,['recipient'],['formula','valueBinding','recoveryPolicy'])||!actor(i.recipient)||Object.hasOwn(i,'formula')===Object.hasOwn(i,'valueBinding')||i.recoveryPolicy!==undefined&&(i.recoveryPolicy!=='preserve-wounded'||!Object.hasOwn(i,'formula'))||
   (Object.hasOwn(i,'formula')?!formula(i.formula):!['source-instance-listed-value','prior-damage','prior-hp-lost','prior-shared-roll'].includes(i.valueBinding)))return problem('unsupported-input','Expected one reviewed healing amount');
  const value=Object.hasOwn(i,'formula')?{kind:'formula',formula:i.formula}:{kind:i.valueBinding};
  const prior=['prior-damage','prior-hp-lost','prior-shared-roll'].includes(value.kind);
  return {scope:scopeOf(i.recipient),operation:'vitality.healing',data:{recipient:i.recipient,value,...(i.recoveryPolicy?{recoveryPolicy:i.recoveryPolicy}:{}),...(prior?{valueOutput:value.kind==='prior-damage'?'damage':value.kind==='prior-shared-roll'?'rolled-amount':'hp-lost'}:{})},requires:['healing-policy',...(value.kind==='formula'?['roll-identity']:prior?['prior-native-amount']:['source-instance-listed-value'])],...(prior?{input:{kind:value.kind==='prior-shared-roll'?'shared-amount':'damage-amount',explicit:true}}:{})};
 },
 'vitality.temporary-hp':i=>{
  const d=i.duration,rounds=d===null?null:d?.unit==='round'||d?.unit==='rounds'?d.value:d?.unit==='minute'||d?.unit==='minutes'?d.value*10:d?.unit==='hour'||d?.unit==='hours'?d.value*600:0;
  const fail=()=>problem('unsupported-input','Expected reviewed temporary HP amount and duration');
  if(d!==null&&(!exact(d,['value','unit'])||!integer(rounds)||rounds<1||rounds>4800))return fail();
  const base={scope:'target',operation:'vitality.temporary-hp',requires:['temporary-hp-policy','duration-policy','owning-application']};
  if(exact(i,['recipient','formula','duration'],['immunityRounds'])&&['origin','recipient'].includes(i.recipient)&&formula(i.formula)&&(i.immunityRounds===undefined||i.recipient==='recipient'&&integer(i.immunityRounds)&&i.immunityRounds>=1&&i.immunityRounds<=4800))return {...base,data:{recipient:i.recipient,rounds,formula:i.formula,...(i.immunityRounds===undefined?{}:{immunityRounds:i.immunityRounds})}};
  // Dice for the caster, once for each living creature the action reaches.
  if(i.per==='living-target'&&exact(i,['recipient','formula','per','duration'])&&i.recipient==='origin'&&formula(i.formula))return {...base,scope:'action',data:{recipient:'origin',rounds,formula:i.formula,per:i.per}};
  if(!exact(i,['recipient','valueBinding','duration'],['multiplier','damageType','when'])||i.when!==undefined&&i.when!=='recipient-at-0-hp'||i.damageType!==undefined&&(i.valueBinding!=='prior-damage'||!damageTypes.includes(i.damageType))||i.recipient!=='origin'||!['prior-damage','prior-hp-lost','prior-capped-damage','prior-total-hp-lost'].includes(i.valueBinding)||i.multiplier!==undefined&&i.multiplier!==.5)return fail();
  return {...base,data:{recipient:i.recipient,rounds,valueOutput:i.valueBinding==='prior-damage'?'damage'+(i.damageType?'-'+i.damageType:''):i.valueBinding==='prior-capped-damage'?'capped-damage':i.valueBinding==='prior-total-hp-lost'?'total-hp-lost':'hp-lost',...(i.multiplier?{multiplier:i.multiplier}:{}),...(i.when?{when:i.when}:{})},requires:['prior-native-amount',...base.requires],input:{kind:'damage-amount',explicit:true}};
 },
 'effect.renewable-shield':i=>exact(i,['recipient','hardness','acBonus','hp','hardnessBonus','bonusTypes','rounds'])&&i.recipient==='recipient'&&integer(i.hardness)&&i.hardness>=1&&i.hardness<=30&&i.acBonus===2&&i.hp===1&&i.hardnessBonus===2&&Array.isArray(i.bonusTypes)&&i.bonusTypes.join()==='piercing,slashing'&&i.rounds===10?{scope:'target',operation:'effect.renewable-shield',data:i,requires:['owning-application','physical-shield','sustain-clock']}:problem('unsupported-input','Expected finite renewable physical shield'),
 'effect.action-obligation':i=>exact(i,['recipient','actions','formula','damageType','nonlethal','rounds'])&&i.recipient==='recipient'&&Array.isArray(i.actions)&&i.actions.join() === 'stride,fly,swim'&&formula(i.formula)&&i.damageType==='mental'&&i.nonlethal===true&&integer(i.rounds)&&i.rounds>=1&&i.rounds<=4?{scope:'target',operation:'effect.action-obligation',data:i,requires:['owning-application','recipient-turn-boundary','movement-receipts'],requiresGate:true}:problem('unsupported-input','Expected finite movement requirement and typed damage'),
 'effect.assisted-persistent-recovery':i=>exact(i,['recipient','damageType'])&&i.recipient==='recipient'&&['acid','fire'].includes(i.damageType)?{scope:'target',operation:'effect.assisted-persistent-recovery',data:i,requires:['persistent-recovery-policy','roll-identity','owning-application']}:problem('unsupported-input','Expected a single persistent damage type and recipient'),
 'composition.immunity-window':i=>{
  if(!exact(i,['recipient','sourceBinding','duration'],['outcomePolicy'])||i.recipient!=='recipient'||
   !['owning-spell','owning-ability','owning-effect','owning-source-review'].includes(i.sourceBinding)||
   !exact(i.duration,['value','unit'])||!integer(i.duration.value)||i.duration.value<=0||
   !/^(round|minute|hour|day)s?$/.test(i.duration.unit)||
   i.outcomePolicy!==undefined&&!['all-degrees','current-scope-review'].includes(i.outcomePolicy))return problem('unsupported-input','Expected source-bound finite immunity window');
  return {scope:'target',operation:'effect.immunity-window',data:{recipient:i.recipient,sourceBinding:i.sourceBinding,duration:i.duration,outcomePolicy:i.outcomePolicy??'current-scope-review'},requires:['immunity-source-scope','duration-policy','owning-application','outcome-policy']};
 },
 // Splash of a spell attack: everyone within 5 feet of its target, but the target of a hit takes it with the hit.
 'damage.splash':i=>exact(i,['degree','amount','type'],['spares'])&&['failure','success','criticalSuccess'].includes(i.degree)&&integer(i.amount)&&i.amount>0&&i.amount<=40&&damageTypes.includes(i.type)&&(i.spares===undefined||i.spares==='origin')?{scope:'target',operation:'damage.splash',data:i,requires:['damage-policy','geometry','owning-application'],requiresGate:true}:problem('unsupported-input','Expected fixed splash damage of one attack degree'),
 'damage.persistent-apply':i=>exact(i,['recipient','formula','type'])&&actor(i.recipient)&&formula(i.formula)&&damageTypes.includes(i.type)?{scope:scopeOf(i.recipient),operation:'damage.persistent',data:{recipient:i.recipient,formula:i.formula,type:i.type},requires:['damage-policy','owning-application','persistent-recovery-policy']}:problem('unsupported-input','Expected literal persistent damage packet'),
 'damage.combat-application':i=>exact(i,['recipient',Object.hasOwn(i,'types')?'types':'type','multiplier','valueBinding'],['persistent',...(Object.hasOwn(i,'types')?['recipientTraits','materials']:[])])&&i.recipient==='recipient'&&(Object.hasOwn(i,'types')?sharedKinds(i)&&sharedTypes(i.types,i.recipientTraits)&&(i.materials===undefined||Array.isArray(i.materials)&&i.materials.length===1&&i.materials[0]==='silver'):damageTypes.includes(i.type))&&[0.5,1,2].includes(i.multiplier)&&i.valueBinding==='prior-shared-roll'&&sharedPersistent(i.persistent)?{scope:'target',operation:'damage.apply',data:{recipient:i.recipient,...(i.types?{types:i.types,...(i.recipientTraits?{recipientTraits:i.recipientTraits}:{}),...(i.materials?{materials:i.materials}:{})}:{type:i.type}),multiplier:i.multiplier,valueOutput:'rolled-amount',...(i.persistent?{persistent:i.persistent}:{})},requires:['damage-policy','shared-roll-policy'],input:{kind:'shared-amount',explicit:true},...(i.persistent?.length?{output:{kind:'damage-amount',aliases:[]}}:{})}:Object.hasOwn(i,'packets')?groupedDamage(i):exact(i,['recipient','multiplier','damageBinding'])&&i.recipient==='recipient'&&[0,0.5,1,2].includes(i.multiplier)&&i.damageBinding==='owning-action-damage'?{scope:'target',operation:'damage.scale-owning',data:{recipient:i.recipient,multiplier:i.multiplier},requires:['owning-damage-packets','shared-roll-policy'],input:{alias:'recipient-save-degree',kind:'degree'},requiresGate:true}:exact(i,['recipient','formula','type'],['multiplierBinding','formulaBinding','multiplier'])&&(i.multiplier===undefined||i.multiplier===2&&i.multiplierBinding===undefined)&&(i.formulaBinding===undefined||i.formulaBinding===null)&&actor(i.recipient)&&formula(i.formula)&&damageTypes.includes(i.type)&&(i.multiplierBinding===undefined||i.multiplierBinding==='basic-save-degree')?{scope:scopeOf(i.recipient),operation:'damage.apply',data:{recipient:i.recipient,formula:i.formula,type:i.type,...(i.multiplier===2?{multiplier:2}:{}),...(i.multiplierBinding?{scale:'basic-save-degree'}:{})},requires:['damage-policy','roll-identity'],...(i.multiplierBinding?{input:{alias:'recipient-save-degree',kind:'degree',basic:true}}:{output:{kind:'damage-amount',aliases:[]}})}:problem('unsupported-input','Expected literal damage packet'),
};
/** Registry of leaf contracts. */
export function primitiveCompilationRegistry(additions={}){
 const registry=new Map(Object.entries(leafContracts));
 for(const [id,lower] of Object.entries(additions)){
  if(!text(id)||registry.has(id)||['composition.sequence','composition.branch','composition.event-trigger'].includes(id)||typeof lower!=='function')throw Error('Invalid or duplicate primitive contract '+id);
  registry.set(id,lower);
 }
 return registry;
}
function degreeSet(when){
 if(!exact(when,[],['degreeAtLeast','degreeAtMost','degree']))return;
 const keys=Object.keys(when);
 if(keys.length!==1||!degrees.includes(when[keys[0]]))return;
 const n=degrees.indexOf(when[keys[0]]);
 return keys[0]==='degreeAtLeast'?degrees.slice(n):keys[0]==='degreeAtMost'?degrees.slice(0,n+1):[degrees[n]];
}
/** Compile recursive candidate instructions to ordered per-scope native
 * operation descriptors. Branches carry typed producer edges; event bodies
 * form isolated schedules. Unknown syntax fails closed with exact paths.
 * No output is executable until source review and actual native registration.
 * Preserve the existing single native gate format when nested conditions
 * can be proven equivalent to one gate; otherwise retain a conjunction.
 * Explicit result names allow distinct producers without implicit shadowing. */
export function compilePrimitiveSteps(steps,{registry=primitiveCompilationRegistry(),namespace='clause'}={}){
 const issues=[],schedules=[],declarations=[],requirements=new Set(),operations=[],outcomeMarkers=[];
 const fail=(path,primitive,code,message)=>issues.push({path,primitive,code,message});
 const need=xs=>xs.forEach(x=>requirements.add(x));
 let count=0;
 const reservedResults=new Set(['retry-save-degree','defender-degree','recipient-save-degree']);
 const tests=gate=>gate?[{effectId:gate.effectId,outcomes:gate.outcomes},...(gate.and??[])]:[];
 function combineGate(outer,producer,values){
  const inner={effectId:producer.id,outcomes:values};
  if(!outer)return inner;
  const outerTests=tests(outer),guard=tests(producer.guard);
  if(!(producer.kind==='choice'&&producer.scope==='target')&&outerTests.every(t=>guard.some(g=>g.effectId===t.effectId&&g.outcomes.every(v=>t.outcomes.includes(v)))))return inner;
  const prior=outerTests.find(t=>t.effectId===inner.effectId);
  if(prior)prior.outcomes=prior.outcomes.filter(v=>values.includes(v));
  else outerTests.push(inner);
  if(outerTests.some(t=>!t.outcomes.length))return {...inner,outcomes:[]};
  const [first,...and]=outerTests;
  return {...first,...(and.length?{and}:{})};
 }
 function compile(list,path,env,out,gate,depth,inEvent,optionalEvent=false){
  if(depth>24||!Array.isArray(list)||!list.length){fail(path,'composition.sequence','invalid-sequence','Expected bounded nonempty sequence');return;}
  for(let index=0;index<list.length;index++){
   const p=path+'.'+index,step=list[index];
   if(++count>512){fail(p,'composition.sequence','size-limit','Composition exceeds operation budget');return;}
   if(!exact(step,['primitive','input'],['result','using','recipientGroup','selectedBy'])||!text(step.primitive)||!record(step.input)||Object.hasOwn(step,'result')&&(typeof step.result!=='string'||! /^[a-z][a-zA-Z0-9-]{0,63}$/.test(step.result)||reservedResults.has(step.result))){fail(p,'unknown','invalid-operation','Expected primitive/input object');continue;}
   const {primitive:id,input:i}=step;
   if(Object.hasOwn(step,'selectedBy')&&(!text(step.selectedBy)||inEvent||['composition.sequence','composition.branch','composition.event-trigger'].includes(id))){fail(p,id,'invalid-recipient-selection','Expected prior selection on immediate target leaf');continue;}
   if(Object.hasOwn(step,'recipientGroup')&&(typeof step.recipientGroup!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(step.recipientGroup)||inEvent||['composition.sequence','composition.branch','composition.event-trigger'].includes(id))){fail(p,id,'invalid-recipient-group','Named group requires an immediate target leaf');continue;}
   if(Object.hasOwn(step,'using')&&(!text(step.using)||['composition.sequence','composition.branch','composition.event-trigger'].includes(id))){
    fail(p,id,'invalid-value-reference','Expected named producer on a consuming leaf');continue;
   }
   if(Object.hasOwn(step,'result')&&['composition.sequence','composition.branch','composition.event-trigger'].includes(id)){
    fail(p,id,'invalid-result-name','Only an outcome-producing leaf can name a result');continue;
   }
   if(id==='composition.sequence'){
    if(!exact(i,['steps'])){fail(p,id,'unsupported-input','Expected sequence steps');continue;}
    compile(i.steps,p+'.steps',env,out,gate,depth+1,inEvent,optionalEvent);continue;
   }
   if(id==='composition.event-trigger'){
    if(inEvent||gate||!exact(i,['event','actor','occurrence','then'],['optional'])||!['turn-start','turn-end'].includes(i.event)||!actor(i.actor)||!['next','each-matching'].includes(i.occurrence)||i.optional!==undefined&&typeof i.optional!=='boolean'){
     fail(p,id,'unsupported-event','Expected independent turn boundary');continue;
    }
    const schedule={id:namespace+':'+p,event:i.event,actor:i.actor,occurrence:i.occurrence,optional:i.optional??false,operations:[]};
    schedules.push(schedule);need(['owning-application','boundary-authority',...(schedule.optional?['decision-continuation']:[]),...(i.occurrence==='next'?['next-boundary-authority']:[])]);
    compile(i.then,p+'.then',new Map(),schedule.operations,undefined,depth+1,true,schedule.optional);continue;
   }
   if(id==='composition.branch'){
    if(exact(i,['when','then'],['otherwise'])&&recipientPredicateShape(i.when)){
     const effectId=namespace+':'+p+':predicate';
     out.push({id:effectId,type:'context.predicate',scope:'target',requirements:['recipient-predicate-authority','recipient-identity','target-eligibility'],data:{predicate:i.when},...(gate?{when:gate}:{})});
     need(['recipient-predicate-authority','recipient-identity','target-eligibility']);
     compile(i.then,p+'.then',new Map(env),out,{effectId,outcomes:['match']},depth+1,inEvent,optionalEvent);
     if(Object.hasOwn(i,'otherwise')){
      if(!Array.isArray(i.otherwise))fail(p,id,'invalid-sequence','Expected optional predicate alternative');
      else if(i.otherwise.length)compile(i.otherwise,p+'.otherwise',new Map(env),out,{effectId,outcomes:['no-match']},depth+1,inEvent,optionalEvent);
     }
     continue;
    }
    if(exact(i,['recipient','outcome'])&&i.recipient==='recipient'&&['unaffected','no-damage'].includes(i.outcome)){
     if(!gate){fail(p,id,'outcome-scope-required','Explicit no-effect marker requires a reviewed outcome branch');continue;}
     outcomeMarkers.push({id:namespace+':'+p,scope:'target',outcome:i.outcome,when:gate});continue;
    }
    if(exact(i,['on','branches'])&&record(i.branches)){
     const producer=env.get(i.on);
     if(!producer||producer.kind!=='degree'||!exact(i.branches,degrees)||!Object.values(i.branches).every(Array.isArray)){
      fail(p,id,'invalid-outcome-table','Expected all four explicit outcomes and one preceding degree producer');continue;
     }
     for(const degree of degrees){
      const body=i.branches[degree],edge=combineGate(gate,producer,[degree]);
      if(!edge){fail(p,id,'nested-gate','Independent outcome conjunction requires native support');break;}
      if(!edge.outcomes.length){if(body.length)fail(p+'.branches.'+degree,id,'unreachable-branch','Nonempty branch contradicts enclosing outcome');continue;}
      if(body.length)compile(body,p+'.branches.'+degree,new Map(env),out,edge,depth+1,inEvent,optionalEvent);
      else outcomeMarkers.push({id:namespace+':'+p+'.branches.'+degree,scope:'target',outcome:'explicit-empty',when:edge});
     }
     continue;
    }
    const selected=env.get(i.on);
    if(selected?.kind==='choice'){
     if(!exact(i,['on','when','then'],['otherwise'])||!exact(i.when,['choice'])||!selected.values.includes(i.when.choice)){
      fail(p,id,'unbound-choice','Branch requires an offered choice from the preceding producer');continue;
     }
     const edge=combineGate(gate,selected,[i.when.choice]);
     if(!edge.outcomes.length){fail(p,id,'unreachable-branch','Choice contradicts enclosing outcome');continue;}
     compile(i.then,p+'.then',new Map(env),out,edge,depth+1,inEvent,optionalEvent);
     if(Object.hasOwn(i,'otherwise')){
      const alternate=combineGate(gate,selected,selected.values.filter(k=>k!==i.when.choice));
      if(!alternate.outcomes.length)fail(p,id,'unreachable-branch','Empty choice complement');
      else compile(i.otherwise,p+'.otherwise',new Map(env),out,alternate,depth+1,inEvent,optionalEvent);
     }
     continue;
    }
    const values=degreeSet(i.when),producer=env.get(i.on);
    if(!exact(i,['on','when','then'],['otherwise'])||!values||!producer||producer.kind!=='degree'){
     fail(p,id,'unbound-outcome','Branch requires a preceding compatible degree producer');continue;
    }
    const edge=combineGate(gate,producer,values);
    if(!edge){fail(p,id,'nested-gate','Independent outcome conjunction requires native support');continue;}
    if(!edge.outcomes.length){fail(p,id,'unreachable-branch','Branch contradicts enclosing outcome');continue;}
    compile(i.then,p+'.then',new Map(env),out,edge,depth+1,inEvent,optionalEvent);
    if(Object.hasOwn(i,'otherwise')){
     const rest=degrees.filter(d=>!values.includes(d)),alternative=combineGate(gate,producer,rest);
     if(!alternative||!alternative.outcomes.length)fail(p,id,'unreachable-branch','Empty complement within enclosing outcome');
     else compile(i.otherwise,p+'.otherwise',new Map(env),out,alternative,depth+1,inEvent,optionalEvent);
    }
    continue;
   }
   const lower=registry.get(id);
   if(!lower){fail(p,id,'missing-contract','No primitive compilation contract');continue;}
   const leaf=lower(i);
   if(leaf.code){fail(p,id,leaf.code,leaf.message);continue;}
   if(step.recipientGroup!==undefined&&(leaf.scope!=='target'||leaf.declaration)){fail(p,id,'invalid-recipient-group','Named group requires a target leaf');continue;}
   if(Object.hasOwn(step,'result')&&(!leaf.output||leaf.declaration)){fail(p,id,'invalid-result-name','Only an outcome-producing leaf can name a result');continue;}
   if(leaf.operation==='check.save'&&leaf.data.optional===true&&!optionalEvent){fail(p,id,'optional-check-authority','Optional check requires explicit decision continuation');continue;}
   if(leaf.declaration){
    if(gate||inEvent){fail(p,id,'declaration-scope','Declarations must be bound outside executable effect bodies');continue;}
    declarations.push({id:namespace+':'+p,type:leaf.declaration,data:leaf.data,requirements:[...leaf.requires]});need(leaf.requires);continue;
   }
   if(leaf.requiresGate&&!gate){fail(p,id,'outcome-scope-required','Owning packet scaling requires an explicit degree branch');continue;}
   if(Object.hasOwn(step,'using')&&!leaf.input){fail(p,id,'invalid-value-reference','Leaf does not consume a prior result');continue;}
   const reference=leaf.input?env.get(step.using??leaf.input.alias):undefined;
   if(leaf.input&&(!reference||reference.kind!==leaf.input.kind||leaf.input.explicit&&!step.using||reference.scope!==leaf.scope&&!(leaf.input.kind==='damage-amount'&&reference.scope==='target'&&leaf.scope==='action')&&!(leaf.input.kind==='shared-amount'&&reference.scope==='action'&&leaf.scope==='target')||leaf.input.basic&&!reference.basic)){fail(p,id,'unbound-value','Missing compatible prior output');continue;}
   if(gate&&leaf.scope!=='target'&&tests(gate).some(t=>!out.some(o=>o.id===t.effectId&&o.scope==='action'))){fail(p,id,'scope-mismatch','Target outcome cannot gate action-wide effect');continue;}
   const selection=step.selectedBy===undefined?undefined:env.get(step.selectedBy);
   if(step.selectedBy!==undefined&&(leaf.scope!=='target'||selection?.kind!=='recipients')){fail(p,id,'unbound-recipient-selection','Target leaf requires prior named selection');continue;}
   const effectId=namespace+':'+p;
   const op={id:effectId,type:leaf.operation,scope:leaf.scope,...(step.recipientGroup?{recipientGroup:step.recipientGroup}:{}),...(selection?{selectedBy:selection.id}:{}),requirements:[...leaf.requires],data:{...leaf.data,...(reference?{producerId:reference.id}:{})},...(gate?{when:gate}:{})};
   out.push(op);need(leaf.requires);if(step.recipientGroup)need(['recipient-group-authority']);if(selection)need(['recipient-selection-authority']);
   if(leaf.scope==='target')need(['recipient-identity','target-eligibility']);
   if(leaf.data.actor==='each-recipient'||leaf.data.recipient==='each-recipient')need(['target-fanout']);
   if(leaf.output){
    for(const alias of step.result===undefined?leaf.output.aliases:[step.result]){
     if(env.has(alias)){fail(p,id,'ambiguous-output','Multiple preceding producers for '+alias);continue;}
     env.set(alias,{id:effectId,kind:leaf.output.kind,scope:leaf.scope,basic:leaf.data.basic,guard:gate,values:leaf.output.values});
    }
   }
  }
 }
 compile(steps,'steps',new Map(),operations,undefined,0,false);
 return {schemaVersion:1,status:issues.length?'blocked':'compiled-unbound',executable:false,operations,schedules,declarations,outcomeMarkers,requirements:[...requirements].sort(),issues};
}
