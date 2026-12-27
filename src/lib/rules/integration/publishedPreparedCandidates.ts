import {WARP_STEP} from '../combat/warpStep';
import {tacticalSpellCounteract} from './spellEffectCounteract';
import {primitiveCastChoices} from '../../compendium/primitiveSpellDisplay';
import {LIGHT_SOURCE,illuminationGrant} from './illumination';
import {computeSquareLightLevel} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {invisibleState} from './wispVisibility';
import {packTargetKnown} from './packAnimalSeek';
import {isBattleFormSpell} from './battleFormState';
import {hasSelfConditionSpellSource} from './selfConditionSpell';
import type {Combatant,SpellEntry,SpellSaveOutcome,SpellSaveOutcomes} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {ownedPreparedCasts} from './publishedPreparedCast';
import {availableCastCosts,resolveCastVariant} from './spellCastVariants';
import {spellTargetCount} from './spellTargetSelection';
import {primitiveSpellRow} from './primitiveSpellProfile';
import {compiledAllocatedSpellRequest,compiledEffectSpellRequest,compiledAreaSpellRequest,compiledEmanationSpellRequest,previewCompiledEffectSpell} from './atomicSpellEffect';
import {areaAllyRiskAcceptable,ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';
import {midpoints,turnStrikes} from './publishedMonsterSaveAbilities';
import {effectWorth,strikeLands,strikeUnit,type ActivityEffect,type Knowledge} from '../combat/activityUtility';
import {receivesVoidHealing} from '../../spellEffects';
import {rollFormula} from '../../pf2eRules';

type Row=ReturnType<typeof ownedPreparedCasts>[number];
type Profile=NonNullable<ReturnType<typeof primitiveSpellRow>>;
interface PlannedCast {request:ActionRequest;worth:number;cost:number}
const average=(formula:string|undefined)=>formula?rollFormula(formula,sides=>(sides+1)/2).total:0;
const flat=(damageMultiplier:number):SpellSaveOutcomes=>{const row={damageMultiplier,conditions:[]} as unknown as SpellSaveOutcome;return {criticalFailure:row,failure:row,success:row,criticalSuccess:row};};
const basic:SpellSaveOutcomes={criticalSuccess:flat(0).failure,success:flat(.5).failure,failure:flat(1).failure,criticalFailure:flat(2).failure};

/** What the spell does to a foe, as breaths and Strikes are measured. */
function harm(actor:Combatant,spell:SpellEntry,profile:Profile|undefined):ActivityEffect{
 const damage=spell.damageComponents?.length?spell.damageComponents:spell.damageFormula?[{formula:spell.damageFormula,type:spell.damageType??'untyped'}]:[];
 // Force Barrage never misses; its worth is every missile at one foe.
 if(profile?.allocation)return {damage:[profile.allocation],outcomes:[flat(profile.allocation.count)]};
 if(spell.isSpellAttack)return {damage,outcomes:[flat(strikeLands({traits:[]},actor.attacksThisTurn))]};
 return {save:spell.saveType,damage,outcomes:[spell.saveOutcomes??(spell.saveType?basic:flat(1))],leaves:!!profile?.areaTerrain};
}
/** What a benefit is worth, by the numbers it changes. One that changes nothing
 * a fight uses, such as a disguise, is worth nothing here. */
const granted:Readonly<Record<string,number>>={ac:.2,attack:.25,damage:.1,fortitude:.05,reflex:.05,will:.05,'targeting-concealment-dc':.1,'land-speed':.005};
function benefit(actor:Combatant,target:Combatant,spell:SpellEntry,profile:Profile|undefined,foes:readonly Combatant[]):number{
 const effect=spell.compiledEffect;
 if(effect&&'members' in effect&&Array.isArray(effect.members)){
  let worth=0;
  for(const m of effect.members as readonly {selectors?:readonly string[];value?:number}[])for(const s of m.selectors??[])worth+=(Object.hasOwn(granted,s)?granted[s]:0)*(m.value??0);
  if(effect.members.some(m=>(m as {selectors?:readonly string[]}).selectors?.includes('base-fly-speed'))&&!target.alternateSpeeds?.fly&&foes.some(f=>(f.zFt??0)>(target.zFt??0)+5))worth+=.8;
  return Math.min(1,worth);
 }
 const named=spell.conditionApplied?.name;
 if(named==='Quickened')return 1;
 if(named==='Sure Strike')return .3;
 const steps=JSON.stringify(profile?.steps??[]),missing=Math.max(0,target.maxHp-target.currentHp),hurt=missing/Math.max(1,target.maxHp);
 if(steps.includes('"condition.apply"'))return .6;
 if(steps.includes('"effect.attack-ward"'))return hurt>.5?.7:.1;
 if(steps.includes('"effect.recurring-healing"'))return hurt>.3?.7:.1;
 if(steps.includes('"vitality.healing"'))return healing(actor,target,average(spell.healFormula));
 if(steps.includes('"vitality.temporary-hp"'))return .5;
 if(steps.includes('"effect.damage-defense"'))return .3;
 return 0;
}
/** Healing counts for what it restores, and more the closer the ally is to falling. */
const healing=(actor:Combatant,target:Combatant,amount:number)=>{const missing=target.maxHp-target.currentHp;return missing<=0?0:Math.min(missing,amount)/strikeUnit(actor)*(target.currentHp*2<=target.maxHp?1.2:.4);};

function* plannedCasts(snapshot:RuleSnapshot<Combatant[]>,actor:Combatant,id:string,g:StrikeGeometry,known:Knowledge,probeName?:string):Generator<PlannedCast>{
 const state=snapshot.state,foes=state.filter(a=>ordinaryEnemyHostileTarget(a,actor)&&packTargetKnown(actor,a)).sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 const allies=state.filter(a=>(a.side==='enemy')===(actor.side==='enemy')&&!a.defeated&&!a.mergedFamiliar);
 const who=(request:ActionRequest)=>request.targetIds.flatMap(t=>state.find(a=>a.id===t)??[]);
 // One benefit is worth its time; a second and third while foes close in are not.
 const enhanced=(actor.compiledEffects?.groups.filter(e=>e.sourceId.startsWith('spells:')).length??0)+actor.conditions.filter(c=>c.name==='Quickened'||c.name==='Invisible').length;
 for(const row of ownedPreparedCasts(actor,g)){
  // A creature does not weigh giving up its own statblock for a form.
  if(probeName?row.spell.name!==probeName:row.spell.isCantrip&&actor.abilities?.some(a=>a.name===row.spell.name&&a.type==='spell'))continue;
  if(isBattleFormSpell(row.spell))continue;
  for(const cost of [...availableCastCosts(row.spell,actor.level)].reverse()){
   if(cost>actor.actionsRemaining)continue;
   const variant=resolveCastVariant(row.spell,cost,actor.level);
   if(variant.ok)for(const programChoice of primitiveCastChoices(variant.spell)?.map(c=>c.key)??[undefined])
    for(const cast of castsAtCost(row,variant.spell,cost,programChoice))yield {...cast,cost};
  }
 }
 function* castsAtCost(row:Row,spell:SpellEntry,cost:1|2|3,programChoice:string|undefined):Generator<Omit<PlannedCast,'cost'>>{
  const profile=primitiveSpellRow(spell,actor,cost,programChoice);
  if(spell.publishedSpellSourceId===WARP_STEP)return;
  if(!profile&&!spell.compiledEffect&&!hasSelfConditionSpellSource(spell)||profile?.linkedRecipient||profile?.secondaryRecipientId||profile?.multiArea)return;
  const selection={actorId:actor.id,optionKey:row.optionKey,rank:row.spell.rank,actionCost:cost,...(programChoice?{programChoice}:{})};
  const target=(ids:string|readonly string[])=>compiledEffectSpellRequest(id,selection,ids);
  const kind=profile?.row.target??(spell.targetType==='self'?'self':'ally');
  // A higher-level foe usually shrugs off an incapacitating spell.
  const sting=(t:Combatant)=>effectWorth(actor,t,harm(actor,spell,profile),known)*(spell.traits?.includes('incapacitation')&&t.level>2*(row.spell.isCantrip?Math.ceil(actor.level/2):row.spell.rank)?.4:1);
  if(row.spell.publishedSpellSourceId===LIGHT_SOURCE){
   const lights=combatLightsForState(g.lightSources,state);
   if(!probeName&&allies.some(a=>a.conditions.some(c=>illuminationGrant(c)?.ownerId===actor.id)))return;
   for(const ally of probeName?[actor]:allies.filter(a=>a.vision==='normal'&&foes.some(f=>creatureDistanceFt(a,f)<=20&&computeSquareLightLevel(f.x,f.y,g.encounter,g.tileMap,lights,g.darknessZones)!=='bright')))yield {request:target(ally.id),worth:.7};
   return;
  }
  if(profile?.emanation){
   const request=compiledEmanationSpellRequest(id,selection,state,spell,g);
   if(request)yield {request,worth:who(request).reduce((sum,t)=>sum+vital(t),0)};
   return;
  }
  if(profile?.area){
   // The area planner determines every recipient. Obscuring or bare ground alone
   // helps both sides alike, so it is left to the Game Master.
   if(profile.terrainOnly&&!probeName)return;
   const around=profile.area.type==='emanation',aims=around?[undefined]:[...foes.map(f=>({x:f.x,y:f.y})),...(foes.length>1?midpoints(foes):[])];
   for(const aim of aims){
    const request=compiledAreaSpellRequest(id,selection,aim,state,row.spell,g);
    if(!request)continue;
    const reached=who(request),own=reached.filter(t=>(t.side==='enemy')===(actor.side==='enemy')).length;
    // It never aims an area at itself.
    if(!profile.terrainOnly&&(request.targetIds.includes(actor.id)||reached.length===own||!areaAllyRiskAcceptable(reached.length-own,own)))continue;
    yield {request,worth:reached.reduce((sum,t)=>sum+sting(t)*((t.side==='enemy')===(actor.side==='enemy')?-1.5:1),0)};
   }
   return;
  }
  if(profile?.spellEffectCounteract){
   for(const t of [...allies,...foes])for(const effect of tacticalSpellCounteract(actor,t,state))yield {request:compiledEffectSpellRequest(id,{...selection,programChoice:effect.id},t.id),worth:.7};
   return;
  }
  if(profile?.vitality){
   for(const t of [...foes,...allies]){const worth=vital(t);if(worth>0||probeName)yield {request:target(t.id),worth};}
   return;
  }
  if(kind==='enemy'){
   for(const t of foes){
    if('directCondition' in (profile?.row??{})&&invisibleState(t)||'skillDiversion' in (profile?.row??{})&&t.conditions.some(c=>c.name==='Diversion Alert'&&c.sourceId===actor.id))continue;
    // A spell attack that only hinders, or a distraction, is a small thing, and
    // nothing at all to a creature it already holds.
    const hinders=spell.isSpellAttack&&!spell.damageFormula&&!spell.damageComponents?.length;
    if(!probeName&&hinders&&t.conditions.some(c=>c.sourceId===actor.id&&(c.name==='Escape-bound Speed Penalty'||c.name==='Immobilized')))continue;
    const own=hinders?.45:'skillDiversion' in (profile?.row??{})?.15:sting(t);
    if(profile?.allocation){yield {request:compiledAllocatedSpellRequest(id,selection,Array(profile.allocation.count).fill(t.id)),worth:own};continue;}
    const max=spellTargetCount(spell)?.max??1;
    let group=[t.id],worth=own;
    if(max>1)for(const other of foes){
     if(group.length>=max)break;
     if(group.includes(other.id)||!previewCompiledEffectSpell(snapshot,target([...group,other.id]),g).allowed)continue;
     group=[...group,other.id];worth+=sting(other);
    }
    yield {request:target(group),worth};
   }
   return;
  }
  // Benefits. Cantrips of this kind (Guidance, Stabilize) are not worth a turn.
  if(!probeName&&(row.spell.isCantrip||!foes.length||spell.name==='See the Unseen'&&!foes.some(a=>!!invisibleState(a))||spell.name==='Sure Strike'&&(actor.actionsRemaining<=cost||actor.attacksThisTurn!==0)))return;
  for(const t of kind==='self'||row.selfOnly?[actor]:[actor,...allies.filter(a=>a.id!==actor.id)]){
   if(spell.conditionApplied?.name==='Quickened'&&t.conditions.some(c=>c.name==='Quickened')||t.compiledEffects?.groups.some(e=>e.sourceId===spell.publishedSpellSourceId)||t.conditions.some(c=>c.sourceId===spell.publishedSpellSourceId)||profile&&JSON.stringify(profile.steps).includes('"Invisible"')&&invisibleState(t))continue;
   const worth=spell.name==='See the Unseen'?.7:benefit(actor,t,spell,profile,foes)*(t.id===actor.id?1:.9)/(1+enhanced);
   if(worth>0||probeName)yield {request:target(t.id),worth};
  }
  /** Heal and Harm: mends one kind of creature and wounds the other. */
  function vital(t:Combatant):number{
   const mends=receivesVoidHealing(t)===(profile!.vitality!.energy==='void'),ours=(t.side==='enemy')===(actor.side==='enemy');
   const amount=average(spell.healFormula??spell.damageFormula)+(cost===2&&!profile!.vitality!.touch?8*profile!.rank:0);
   if(mends)return healing(actor,t,amount)*(ours?1:-1);
   return effectWorth(actor,t,{save:spell.saveType,damage:[{formula:spell.damageFormula??spell.healFormula??'0',type:profile!.vitality!.energy}],outcomes:[basic]},known)*(ours?-1.5:1);
  }
 }
}
/** Legal casts, best first. A probe asks whether one named spell can be cast at all. */
export function* publishedPreparedCandidates(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry,probeName?:string){
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor||actor.conditions.some(c=>c.name==='Sure Strike'))return;
 for(const plan of [...plannedCasts(snapshot,actor,id,g,{},probeName)].sort((a,b)=>b.worth-a.worth))
  if((probeName||plan.worth>0)&&previewCompiledEffectSpell(snapshot,plan.request,g).allowed)yield plan.request;
}
/** The cast that makes the most of this turn, counting the Strikes that the
 * actions left over still allow. None, when Strikes alone would do more. */
export function bestPublishedCast(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry,known:Knowledge={}):{request:ActionRequest;turn:number}|undefined{
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor||actor.side!=='enemy'||actor.actionsRemaining<1||actor.conditions.some(c=>c.name==='Sure Strike'))return;
 const told:Knowledge={difficulty:g.encounter.enemyDifficulty,round:g.round,...known},plans=[...plannedCasts(snapshot,actor,id,g,told)];
 if(!plans.length)return;
 const strikes=turnStrikes(actor,snapshot.state,g,told),alone=strikes(actor.actionsRemaining);
 const best=plans.flatMap(p=>{const turn=p.worth+strikes(actor.actionsRemaining-p.cost);return p.worth>0&&turn>=alone?[{p,turn}]:[];}).sort((a,b)=>b.turn-a.turn)
  .find(({p})=>previewCompiledEffectSpell(snapshot,p.request,g).allowed);
 return best&&{request:best.p.request,turn:best.turn};
}
