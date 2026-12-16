import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {lookupCreature} from '../../bestiary';
import {rollFormula} from '../../pf2eRules';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {ownedSenseSource} from './publishedSenseSource';
import {publishedConstrictProfile} from './publishedConstrict';
import type {RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedHeldTarget,reviewedGrabWeapon,reviewedMorayPharyngealJaws} from './monsterGrab';
import {MORAY_PHARYNGEAL_JAWS,morayJawsDefinition,morayHeldDamagePolicy,planMorayHeldDamage,chooseMorayJaws} from './morayJaws';
import {BLOOD_DRAIN,BLOOD_DRAIN_APPLICATION,HELD_TARGET_DAMAGE,heldDamageEffect,type HeldDamagePolicy} from './heldDamageDefinitions';
import {combatActionRestrictions} from './combatConditionProjection';
import {canOfferReaction} from '../../playerRules';
import {resolveRolledEffectSave} from '../combat/statistics';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {basicSaveMultiplier,scaleDamageRoll} from '../resolution/damage';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {equalJson,isJson} from '../core/predicates';

export const MIST_CONSTRICT='creature:mist-constrict';
export const WOLF_WORRY='creature:dire-wolf-worry';
export {BLOOD_DRAIN};
const heldPolicies:Record<string,HeldDamagePolicy>={
 [BLOOD_DRAIN]:{save:'fortitude',die:6,dice:2,bonus:0,dc:21,damageType:'piercing',attack:false,require:'hold',holdModifiers:[]},
 [WOLF_WORRY]:{save:'fortitude',die:10,bonus:2,dc:20,damageType:'piercing',attack:true,require:'hold',holdModifiers:[]},
 [MIST_CONSTRICT]:{save:'fortitude',die:8,bonus:4,dc:21,damageType:'bludgeoning',attack:false,require:'hold',holdModifiers:[]},
};
const bloodSource={id:BLOOD_DRAIN,kind:'creature' as const,name:'Blood Drain'};
const worrySource={id:WOLF_WORRY,kind:'creature' as const,name:'Worry'};
const worryText='Published rule (manual unless separately automated): Requirements The dire wolf has a creature @UUID[Compendium.pf2e.conditionitems.Item.Grabbed] or @UUID[Compendium.pf2e.conditionitems.Item.Restrained] in its jaws Effect The dire wolf fiercely shakes the creature with its teeth, dealing @Damage[(1d10+2)[piercing]] damage with a @Check[fortitude|dc:20|basic] save.';
const source={id:MIST_CONSTRICT,kind:'creature' as const,name:'Constrict'};
/** The historical mist-constrict action key remains stable for existing saves;
 * the live policy for standard Constrict comes from the acquired source. */
function heldTemplateDelta(a:Combatant,w:Combatant['weapons'][number]){
 const base=a.monsterSaveRoot&&lookupCreature(a.monsterSaveRoot.parentId)?.strikes.find(v=>v.id===w.id);
 return base?verifiedTemplateModifier(a.effectiveCreatureTemplate,w.attackBonus-base.attackBonus):undefined;
}
function profile(a:Combatant,kind=MIST_CONSTRICT):(HeldDamagePolicy&{delta:number;weaponId:string})|undefined{
 if(kind===BLOOD_DRAIN){
  const source=ownedSenseSource(a),w=a.weapons?.find(w=>w.id==='Ar58HUSjCtqUCBWd');
  const expected=source?.abilities?.filter(v=>v.name==='Blood Drain'&&v.action==='action'&&v.actions===1&&!v.traits.length)??[];
  const owned=a.abilities?.filter(v=>v.name==='Blood Drain')??[];
  if(source?.id!=='pathfinder-monster-core-2:V96EY8vLy7alnun9'||!w||!reviewedGrabWeapon(a,w)||expected.length!==1||owned.length!==1||owned[0].type!=='manual'||owned[0].actions!==1||owned[0].traits?.length!==0||owned[0].description.replace(/\s+/g,' ')!=='Published rule (manual unless separately automated): '+expected[0].text.replace(/\s+/g,' '))return;
  const delta=heldTemplateDelta(a,w);
  if(delta!==undefined)return {delta,weaponId:w.id,...heldPolicies[BLOOD_DRAIN]};
  return;
 }
 if(kind===MORAY_PHARYNGEAL_JAWS){const w=reviewedMorayPharyngealJaws(a),delta=w&&heldTemplateDelta(a,w);return w&&delta!==undefined?{delta,weaponId:w.id,...morayHeldDamagePolicy}:undefined;}
 if(kind===WOLF_WORRY){
  const w=a.weapons?.find(w=>w.id==='16mvgME2H3Zp8aMW');
  if(!w||!reviewedGrabWeapon(a,w)||a.abilities?.filter(v=>v.name==='Worry').length!==1||!a.abilities.some(v=>v.name==='Worry'&&v.type==='manual'&&v.actions===1&&v.traits?.length===1&&v.traits[0]==='attack'&&v.description.replace(/\s+/g,' ')===worryText))return;
  const delta=heldTemplateDelta(a,w);
  if(delta!==undefined)return {delta,weaponId:w.id,...heldPolicies[WOLF_WORRY]};
  return;
 }
 if(kind===MIST_CONSTRICT)return publishedConstrictProfile(a);
}
function plan(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,kind=MIST_CONSTRICT){
 const hold=kind===MORAY_PHARYNGEAL_JAWS?planMorayHeldDamage(state,actorId,targetId,g):reviewedHeldTarget(state,actorId,targetId,g),p=hold&&profile(hold.a,kind);
 if(!hold||!p||(kind===MIST_CONSTRICT&&hold.w.id!==p.weaponId)||(p.attack&&hold.a.finisherUsed)||combatActionRestrictions(hold.a,{id:kind,traits:p.attack?['attack']:[]}).length)return;
 // Constrict is a non-attack basic save; do not route it through Strike/MAP.
 // Unsupported Champion damage-redirection windows remain manual.
 if(state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return;
 return {...hold,...p};
}
export function chooseMistConstrict(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a))return;
 return state.find(t=>!!plan(state,a.id,t.id,g))?.id;
}
export function chooseWolfWorry(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a,WOLF_WORRY))return;
 return state.find(t=>!!plan(state,a.id,t.id,g,WOLF_WORRY))?.id;
}
export function chooseBloodDrain(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a,BLOOD_DRAIN))return;
 return state.find(t=>!!plan(state,a.id,t.id,g,BLOOD_DRAIN))?.id;
}
export const bloodDrainDefinition:ActionDefinition={id:BLOOD_DRAIN,source:bloodSource,automation:'automated',traits:{action:[]},costs:[{id:BLOOD_DRAIN+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[heldDamageEffect(BLOOD_DRAIN+':effect',heldPolicies[BLOOD_DRAIN])]};
export function bloodDrainRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:BLOOD_DRAIN,targetIds:[targetId]};}
export const wolfWorryDefinition:ActionDefinition={id:WOLF_WORRY,source:worrySource,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:WOLF_WORRY+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[heldDamageEffect(WOLF_WORRY+':effect',heldPolicies[WOLF_WORRY])]};
export function wolfWorryRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:WOLF_WORRY,targetIds:[targetId]};}
export const mistConstrictDefinition:ActionDefinition={id:MIST_CONSTRICT,source,automation:'automated',traits:{action:[]},costs:[{id:MIST_CONSTRICT+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[heldDamageEffect(MIST_CONSTRICT+':effect',heldPolicies[MIST_CONSTRICT])]};
export function mistConstrictRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MIST_CONSTRICT,targetIds:[targetId]};}
/** The same canonical damage formula owns rolling and receipt bounds.
 * Weak flat penalties affect the primary damage component only; the
 * minimum is enforced before the basic save and normal IWR settlement. */
export function heldPrimaryDamage(policy:Pick<HeldDamagePolicy,'dice'|'die'|'bonus'>&{delta:number},roll:DieRoller):number{
 const flat=policy.bonus+policy.delta;
 return rollFormula((policy.dice??1)+'d'+policy.die+(flat<0?String(flat):'+'+flat),roll).total;
}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,critical:boolean,roll:DieRoller,damageType:string,regeneration?:RegenerationDamageAuthority,secondary?:{type:string;amount:number}){
 return settleSaveOutcome(state,{packets:[{type:damageType,amount},...(secondary?[secondary]:[])],conditions:[],persistent:[]},{originId:actorId,targetId,turnOwnerId:actorId,fallbackDamageType:damageType,criticalDamage:critical,magical:false,damageSource:{magical:false,ghostTouch:false,materials:[]},regeneration},roll);
}
const definitionFor=(kind:string)=>kind===BLOOD_DRAIN?bloodDrainDefinition:kind===WOLF_WORRY?wolfWorryDefinition:kind===MIST_CONSTRICT?mistConstrictDefinition:kind===MORAY_PHARYNGEAL_JAWS?morayJawsDefinition:undefined;
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function applyHeldTargetDamage(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority):Combatant[]{
 const kind=change.source.id,definition=definitionFor(kind),d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId),p=a&&profile(a,kind);
 const holds=t?.conditions.filter(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===a?.id&&c.expiresOnId===a?.id&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0));
 if(change.type!==HELD_TARGET_DAMAGE||!definition||!equal(change.source,definition.source)||!a||!t||!p||a.defeated||t.defeated||t.side==='enemy'||
    holds?.length!==1||p.require==='grabbed'&&holds[0].name!=='Grabbed'||
    Object.keys(d).length!==(d.regenerationBound===true?5:4)+(p.secondary?1:0)||
    (p.secondary?(typeof d.secondaryAmount!=='number'||!Number.isSafeInteger(d.secondaryAmount)||d.secondaryAmount<0||d.secondaryAmount>2*(p.secondary.dice*p.secondary.die+p.secondary.bonus)):d.secondaryAmount!==undefined)||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0||
    d.amount>(p.save?2:1)*heldPrimaryDamage(p,sides=>sides)||!p.save&&d.amount<heldPrimaryDamage(p,()=>1)||
    typeof d.critical!=='boolean'||!p.save&&d.critical||!Array.isArray(d.recoveryDice))throw Error('Invalid held-target damage delta');
 const authority=directRegenerationDamageAuthority(regeneration,t.id,false);
 if((d.regenerationBound===true)!==!!authority)throw Error('Held damage regeneration authority mismatch');
 const tape=[...d.recoveryDice],result=damage(state,a.id,t.id,d.amount,d.critical,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid held damage recovery die');return n;},p.damageType,authority,p.secondary?{type:p.secondary.type,amount:d.secondaryAmount as number}:undefined);
 if(tape.length)throw Error('Unused held damage dice');
 if(kind===BLOOD_DRAIN&&result.damage>0){
  const drained=settleCombatConditionGrants(result.state,t.id,[{name:'Drained',value:1,sourceId:a.id,applicationId:BLOOD_DRAIN_APPLICATION}]);
  const traits=(t.traits??[]).map(x=>x.toLowerCase());
  const empowered=traits.includes('demon')||traits.includes('fey')||t.className?.trim().toLowerCase()==='sorcerer';
  return empowered?drained.map(c=>c.id===a.id?grantCombatTemporaryHp(c,result.damage,BLOOD_DRAIN_APPLICATION,result.damage>c.tempHp,undefined,undefined,{kind:'turns',actorId:a.id,boundary:'start',remaining:10}):c):drained;
 }
 // Source-keyed grants belong to the existing hold, never a separate timer.
 return result.state.map(c=>c.id===a.id&&p.attack?{...c,attacksThisTurn:c.attacksThisTurn+1}:
  c.id===t.id&&p.holdModifiers.length&&!c.defeated&&c.currentHp>0?{...c,conditions:c.conditions.map(k=>k.name==='Grabbed'&&k.sourceId===a.id&&k.expiresOnId===a.id&&k.expiresAt==='end'&&[1,2].includes(k.durationRounds??0)?{...k,holdModifiers:[...(k.holdModifiers??[]).filter(m=>!p.holdModifiers.some(grant=>grant.sourceId===m.sourceId&&grant.selector===m.selector)),...p.holdModifiers.map(m=>({...m}))]}:k)}:c);
}
/** One damage settlement for source-bound held-target abilities. A basic save
 * is optional; it is never synthesized for an unconditional damage policy. */
export function createHeldTargetDamageHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const kind=i.action.definition.id,definition=definitionFor(kind),ctx=i.action.context;
  if(!definition||!equal(i.action.definition,definition)||!equal(i.effect,definition.effects[0])||ctx.targetIds.length!==1||!ctx.instance||ctx.instance.mode!=='ordinary'||i.targetId!==undefined)return;
  const p=plan(state,ctx.actorId,ctx.targetIds[0],g,kind);
  return p&&{...p,kind,source:definition.source};
 };
 return {type:HELD_TARGET_DAMAGE,validate(state,i){return read(state,i)?[]:[{code:'held-damage-unavailable',ruleId:i.effect.id,message:'Requires exact reviewed creature and legal current hold',source:i.action.definition.source}];},
 begin(state,i,random){
  const p=read(state,i);if(!p)throw Error('Held-target damage unavailable');
  const {a,t,delta,dc,damageType,kind,source,save,attack}=p,roll=dieRollerFromRandom(random),base=heldPrimaryDamage(p,roll);
  const extraBase=p.secondary?Array.from({length:p.secondary.dice},()=>roll(p.secondary!.die)).reduce((sum,n)=>sum+n,0)+p.secondary.bonus:0;
  const check=save?resolveRolledEffectSave(t,save,roll(20),dc+delta,[],ancestryRecallSaveModifiers(t,a),a.traits,{damaging:true,effectClock:{nowSeconds:g.nowSeconds,encounterId:g.encounter.id}}):undefined;
  // One basic save scales the combined damage roll. The shared rounding
  // policy preserves the rounded total while retaining separate IWR types.
  const scaled=scaleDamageRoll([{source:'held:primary',type:damageType,amount:base},...(p.secondary?[{source:'held:secondary',type:p.secondary.type,amount:extraBase}]:[])],check?basicSaveMultiplier(check.degree,t,save??undefined):1,'whole-roll').components;
  const amount=scaled[0].amount,secondary=p.secondary?{type:p.secondary.type,amount:scaled[1].amount}:undefined,critical=check?.degree==='criticalFailure',recoveryDice:number[]=[];
  const authority=directRegenerationDamageAuthority(g.regeneration,t.id,false);
  const result=damage(state,a.id,t.id,amount,critical,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},damageType,authority,secondary);
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:kind,targetIds:[t.id],data});
  return {status:'continue',changes:[{id:i.occurrenceId+':damage',type:HELD_TARGET_DAMAGE,entityId:t.id,source,data:{actorId:a.id,amount,critical,recoveryDice,...(secondary?{secondaryAmount:secondary.amount}:{}),...(authority?{regenerationBound:true}:{})}}],events:[...(check&&save?[event('save','check.degree',{degree:check.degree,saveType:save,dc:dc+delta})]:[]),event('damage','damage.after',{amount:result.damage,hpLost:result.hpDamage})],trace:[{phase:'effect',ruleId:kind,outcome:'applied',detail:source.name+(save?'; basic Fortitude DC '+(dc+delta):'; no save')+(attack?'; counts toward subsequent MAP':''),source}]};
 }};
}

/** Shared AI selection for non-Strike damage against an existing hold. */
export function chooseHeldDamageAction(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry|undefined){
 if(!g)return;
 for(const [type,choose] of [['blood-drain',chooseBloodDrain],['moray-jaws',chooseMorayJaws],['wolf-worry',chooseWolfWorry],['mist-constrict',chooseMistConstrict]] as const){
  const targetId=choose(actor,state,g);
  if(targetId)return {type,targetId};
 }
}
