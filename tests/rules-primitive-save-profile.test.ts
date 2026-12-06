import assert from 'node:assert/strict';
import type {Combatant,DegreeOfSuccess,SpellEntry} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {bindReviewedPrimitiveSaveProfile,type PrimitiveSaveProfileAuthority} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {resolveSpellSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {composeSaveBatch} from '../src/lib/rules/integration/saveOutcomeBatch';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {rollSpellDamagePackets} from '../src/lib/spellEffects';
import {rollReviewedFormula} from '../src/lib/rules/integration/reviewedPrimitiveValues';
import {isJson} from '../src/lib/rules/core/predicates';
const ctx={resolveRef:()=>({status:'exact-source',targetId:'conditions:off-guard'}),getDocument:()=>({id:'conditions:off-guard',type:'condition',name:'Off-Guard'})};
const base=translateProse('The target takes 1d6 fire damage (basic Reflex save).',ctx)[0].steps;
const persistent=translateProse('The target takes 1d4 persistent fire damage.',ctx)[0].steps;
const timed=translateProse('The target is @UUID[fixture]{Off-Guard} for 1 round.',ctx)[0].steps;
assert.ok(Array.isArray(base)&&Array.isArray(persistent)&&Array.isArray(timed)&&isJson(base)&&isJson(persistent)&&isJson(timed));
const steps=[...base,{primitive:'damage.combat-application',input:{recipient:'recipient',formula:'1d4',type:'cold',multiplierBinding:'basic-save-degree'}},{primitive:'composition.branch',input:{on:'recipient-save-degree',when:{degree:'failure'},then:persistent}},{primitive:'composition.branch',input:{on:'recipient-save-degree',when:{degree:'criticalFailure'},then:timed}}] as Json;
const source={id:'fixture-packet-profile',name:'Packet profile',kind:'spell' as const};
const action:Omit<ActionDefinition,'effects'|'automation'>={id:'profile',source,traits:{},target:{kind:'multi',min:1,max:2},costs:[]};
const candidate={sourceId:source.id,sourceFingerprint:'c'.repeat(64),steps};
const review:PrimitiveActionReview={...candidate,fullActionReview:'approved',action};
const plan=compilePrimitiveSteps(steps,{namespace:action.id});
assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
const conditionId=plan.operations.find(o=>o.type==='condition.apply')!.id;
const authority:PrimitiveSaveProfileAuthority={rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:true,conditions:{identities:{'conditions:off-guard':'Off-Guard'},durations:{[conditionId]:{kind:'explicit',policy:{roundPolicy:'origin-start-or-elapsed'}}}},expected:{
 saveType:'reflex',damageComponents:[{formula:'1d6',type:'fire'},{formula:'1d4',type:'cold'}],saveOutcomes:{
 criticalFailure:{damageMultiplier:2,conditions:[{name:'Off-Guard',durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
 failure:{damageMultiplier:1,conditions:[],persistent:[{formula:'1d4',type:'fire'}]},
 success:{damageMultiplier:0.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}
 }}};
const bound=bindReviewedPrimitiveSaveProfile(candidate,review,authority);assert.ok(bound.ok,JSON.stringify(bound));
assert.equal(bindReviewedPrimitiveSaveProfile(candidate,review,{...authority,expected:{...authority.expected,damageComponents:[{formula:'9d6',type:'fire'}]}}).ok,false);
assert.equal(bindReviewedPrimitiveSaveProfile({...candidate,sourceFingerprint:'d'.repeat(64)},review,authority).ok,false);
assert.equal(bindReviewedPrimitiveSaveProfile(candidate,review,{...authority,conditions:{identities:authority.conditions.identities}}).ok,false);
const badSteps=[...steps as readonly Json[],{primitive:'damage.combat-application',input:{recipient:'recipient',formula:'1d6',type:'fire',multiplierBinding:'basic-save-degree'}}];
assert.equal(bindReviewedPrimitiveSaveProfile({...candidate,steps:badSteps},{...review,steps:badSteps},authority).ok,false);
const actor=(id:string)=>({id,name:id,side:id==='caster'?'pc':'enemy',level:1,currentHp:50,maxHp:50,tempHp:0,conditions:[],defeated:false,saves:{fortitude:5,reflex:5,will:5},feats:[],traits:[],weapons:[],actionsRemaining:3,reactionAvailable:true} as unknown as Combatant);
const state=[actor('caster'),actor('a'),actor('b')];
const spell:SpellEntry={id:'fixture',name:'Fixture',rank:1,traits:[],actions:2,tradition:'arcane',targetType:'aoeBurst',rangeFt:30,areaRadiusFt:10,description:'Reviewed test composition',ruleStatus:'resolved',...bound.profile};
let draws=0;
const result=composeSaveBatch(state,'caster',[{id:'a',coverBonus:0},{id:'b',coverBonus:0}],{
 check:(_s,_o,t)=>({kind:'resolved',check:{degree:(t.id==='a'?'failure':'criticalFailure') as DegreeOfSuccess}}),
 rollDamage:roll=>rollSpellDamagePackets(spell,formula=>rollReviewedFormula(formula,roll)),
 settle:(working,r,check,packets,roll)=>settleSaveOutcome(working,resolveSpellSaveOutcome(spell,check.degree,packets,{casterId:'caster',casterLevel:1,targetId:r.id,spellDC:18}),{originId:'caster',targetId:r.id,applicationId:'fixture-cast',turnOwnerId:'caster',fallbackDamageType:'fire',criticalDamage:check.degree==='criticalFailure',magical:true,spell:true},roll)
},sides=>{draws++;return sides===6?4:2});
assert.equal(draws,2);assert.equal(result.damageRolls.length,1);assert.deepEqual(result.basePackets,[{amount:4,type:'fire'},{amount:2,type:'cold'}]);
assert.equal(result.state[1].currentHp,44);assert.equal(result.state[2].currentHp,38);
assert.ok(result.state[1].conditions.some(c=>c.name==='Persistent Damage'));assert.ok(result.state[2].conditions.some(c=>c.name==='Off-Guard'&&c.durationRounds===1));
assert.equal(state[1].currentHp,50);
console.log('Translated multipacket shared-roll profile uses native outcome and persistent settlement with exact review');

// Explicit non-basic damage multiplier clauses share the owning packet
// list, rather than rolling one damage formula per outcome.
const parsedScale=(degree:string,body:string)=>translateProse('<p><strong>'+degree+'</strong> '+body+'</p>',ctx)[0].steps;
const nonbasic=[{primitive:'check.roll',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:false,dcBinding:'requires-review'}},{primitive:'composition.branch',input:{on:'recipient-save-degree',branches:{criticalFailure:parsedScale('Critical Failure','The target takes double damage.'),failure:parsedScale('Failure','The target takes full damage.'),success:parsedScale('Success','The target takes half damage.'),criticalSuccess:parsedScale('Critical Success','The target is unaffected.')}}}] as Json;
assert.equal(compilePrimitiveSteps(nonbasic).status,'compiled-unbound');
const nc={...candidate,steps:nonbasic},nr={...review,steps:nonbasic};
const na:PrimitiveSaveProfileAuthority={...authority,owningDamage:[{formula:'2d6',type:'fire'}],expected:{saveType:'reflex',damageComponents:[{formula:'2d6',type:'fire'}],saveOutcomes:{criticalFailure:{damageMultiplier:2,conditions:[]},failure:{damageMultiplier:1,conditions:[]},success:{damageMultiplier:.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}}}};
const np=bindReviewedPrimitiveSaveProfile(nc,nr,na);assert.ok(np.ok,JSON.stringify(np));
assert.equal(bindReviewedPrimitiveSaveProfile(nc,nr,{...na,owningDamage:undefined}).ok,false);
assert.equal(bindReviewedPrimitiveSaveProfile(nc,nr,{...na,owningDamage:[{formula:'3d6',type:'fire'}]}).ok,false);
assert.deepEqual(resolveSpellSaveOutcome({...spell,...np.profile},'success',[{amount:9,type:'fire'}],{casterId:'caster',casterLevel:1,targetId:'a',spellDC:18}).packets,[{amount:4,type:'fire'}]);
console.log('Reviewed non-basic owning damage references use the same shared native packet profile');
