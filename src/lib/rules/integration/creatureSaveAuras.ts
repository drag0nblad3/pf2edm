import {putOffEffectOf} from '../combat/suppressedEffects';
import {movementSaveContext} from './deadweightMutagenRules';
import type {Combatant,ConditionName,DamagePacket,DegreeOfSuccess,SpellEntry,SpellSaveOutcomes} from '../../../types/pf2e';
import type {Json,RuleEvent,StateChange} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import type {createDamageWindows} from './nativeDamageWindows';
import type {SaveAbilityGeometry} from './reviewedSaveAbility';
import type {ReviewedSaveAbility} from './reviewedSaveAbilityDefinition';
import {equalJson,isJson} from '../core/predicates';
import {templateSaveProfile} from '../core/creatureTemplate';
import {compiledSaveAuras,type DeathBlast,type SaveAura} from '../imports/compiledSaveActivities';
import {creatureRevision,publishedRoot,PUBLISHED_PREFIX} from '../imports/creatureRevision';
import {ofKind} from '../../spellEffects';
import {projectEnemyTemplate,rollFormula} from '../../pf2eRules';
import {checkedDie} from '../resolution/checks';
import {creatureDistanceFt,nearestFirst,type Footprint} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {getAreaCoverBonus} from '../combat/armorClass';
import {hasCondition} from '../combat/conditionState';
import {grantTemporaryImmunity,hasTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import {combatEffectClock} from './reviewedAuraBoundary';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {visualOriginVisible} from './visualAreaRecipients';
import {applyNativeSaveResponses,resolveNativeSaveResponses,saveResponseData} from './nativeSaveResponses';
import {combatTerrainRoster,followsCaster,insideTerrain} from './temporaryBattlefieldTerrain';
import {boundSpellArea,spellAreaHeight,type SavePenalty} from '../imports/compiledSpellAreas';
import {isAirborne} from '../combat/groundContact';
import {damageTypeImmunity} from '../../packetDefenseProjection';
import type {AttackMisfortune} from '../combat/attackMisfortune';
import {projectCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {applySavePenalties,savePenaltyNames} from './savePenalties';
import {resolveAbilitySave,settleReviewedSaveAbilityOutcome} from './reviewedSaveAbilitySettlement';

/** Auras that call for a save (Monster Core "Aura"): they cost no action and
 * act when a creature enters, or starts or ends its turn, inside them.
 *
 * An aura reaches whoever its text names: "a creature" includes the creature's
 * own allies, "an enemy" does not. Rulings: allies of its own kind are used to
 * it, as the glossary allows. An aura met only on entry also reaches an opponent
 * it came to, at that opponent's next turn start or end, once in each fight;
 * allies came with it and meet it only by entering.
 *
 * The area a spell leaves is met the same way (`spellAreas`): the spell's entry
 * says when and by whom, and the DC is the one it was cast with. */
export type AuraMoment='enter'|'start'|'end';
export const AURA_MET='aura.met';
type Geometry=SaveAbilityGeometry;
/** `mark`: what remembers that this creature has been asked, and for how long. */
type Definition=ReviewedSaveAbility&{aura:{readonly id:string};grips?:true;confusedSparesOrigin?:true;suppressesSpiritsense?:true;mark?:{sourceId:string;scope:'same-caster';seconds?:number;/** Set only by damage. */damaged?:true};penalties?:Readonly<Partial<Record<DegreeOfSuccess,readonly SavePenalty[]>>>;entangles?:number;slowsInArea?:number;jinx?:AttackMisfortune};
type CreatureAura=Definition&{aura:SaveAura;mark:object};
const familyId=(family:string)=>'aura:'+family;

type Unsaved<T>=T extends {aura:unknown}?Omit<T,'aura'|'mark'>:never;
/** A passive's save as this creature still has it, exactly as published and at its own level. */
export function boundPassiveSave<A extends SaveAura|DeathBlast>(owner:Combatant,aura:A,id:string,g:Pick<Geometry,'encounter'>):Unsaved<Definition>&{aura:A}|undefined{
 const own=owner.abilities?.filter(a=>a.name===aura.name)??[],projection=projectEnemyTemplate(owner,g.encounter,aura.level);
 if(own.length!==1||own[0].type!=='passive'||own[0].description!==PUBLISHED_PREFIX+aura.text||!projection)return;
 const m=aura.mechanics;
 return {...templateSaveProfile(projection.template,m.dc,m.damage),aura,id,source:{id,kind:'creature' as const,name:aura.name,origin:aura.parentId},revision:creatureRevision,fingerprint:aura.id,creatureId:projection.placed.id,nativeAbility:own[0],review:'complete' as const,
  frequency:'unlimited' as const,actions:1 as const,traits:[...aura.traits],save:m.save,magical:aura.magical,outcomes:m.outcomes,...(m.immunity?{immunity:m.immunity}:{}),...(m.exposure?{exposure:m.exposure}:{}),
  target:{kind:'area' as const,shape:'emanation' as const,rangeFt:m.radiusFt,sizeFt:m.radiusFt,includeOrigin:false}};
}
/** The auras this creature still has. */
export function creatureSaveAuras(owner:Combatant,g:Pick<Geometry,'encounter'>):CreatureAura[]{
 const root=publishedRoot(owner),auras=root===undefined?undefined:compiledSaveAuras.get(root);
 if(!auras||owner.defeated)return [];
 return auras.flatMap(aura=>{
  const id=aura.mechanics.family?familyId(aura.mechanics.family):'aura:'+aura.id,bound=boundPassiveSave(owner,aura,id,g);
  return bound?[{...bound,mark:{sourceId:'aura-met:'+id,scope:'same-caster' as const}}]:[];
 });
}
/** The glossary's exception: "its own kind or other creatures accustomed to the
 * aura". Those are allies of the same stat block, or that give off the same aura. */
const accustomed=(owner:Combatant,ally:Combatant,aura:SaveAura)=>publishedRoot(ally)===publishedRoot(owner)||!!ally.abilities?.some(a=>a.type==='passive'&&a.name===aura.name);
const reaches=(owner:Combatant,c:Combatant,aura:SaveAura)=>owner.id!==c.id&&(owner.side!==c.side||!aura.mechanics.hostileOnly&&!accustomed(owner,c,aura));
/** What remembers that one area hurt a creature this round, whichever moment it was. */
const areaHitMark=(zoneId:string)=>({sourceId:'area-met:'+zoneId,scope:'same-caster' as const,seconds:6,damaged:true as const});
/** The cast itself can be what hurt it ("can take damage from it only once per round"). */
export function rememberAreaHit(state:readonly Combatant[],zoneId:string,ownerId:string,recipientId:string,g:{readonly encounterId:string;readonly nowSeconds?:number}):Combatant[]{
 return state.map(c=>{
  if(c.id!==recipientId||c.defeated||g.nowSeconds===undefined)return c;
  const {damaged:_,seconds,...mark}=areaHitMark(zoneId);
  return {...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],mark,recipientId,ownerId,{kind:'elapsed',expiresAtSeconds:g.nowSeconds+seconds},g)};
 });
}
/** The lasting areas of spells that this creature meets now; `sustain` when its caster turns one on whoever is there. */
function spellAreas(state:readonly Combatant[],recipient:Combatant,moment:AuraMoment|'sustain',g:Geometry,from?:Footprint):AuraContact[]{
 if(!state.some(a=>a.temporaryTerrain?.some(z=>z.contact)))return [];
 return combatTerrainRoster(state,g.encounter).flatMap(zone=>{
  const area=zone.contact&&boundSpellArea(zone.contact),owner=state.find(a=>a.id===zone.originId)!;
  if(!area)return [];
  const {data:m,rank,name,traits,kind}=area,follows=followsCaster(zone);
  if(moment==='sustain'?!m.moves?.asks&&!m.repeats:!m.on.includes(moment))return [];
  if(owner.id===recipient.id&&m.excludeCaster||m.hostileOnly&&owner.side===recipient.side||m.livingOnly&&recipient.traits?.some(t=>t==='undead'||t==='construct')||m.groundedOnly&&isAirborne(recipient)&&!(moment==='sustain'&&m.moves?.everyone)||m.unlessImmune&&damageTypeImmunity(recipient,m.unlessImmune,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})!==undefined)return [];
  // One that moves with its caster is entered only by going there.
  if(follows&&(owner.defeated||owner.id===recipient.id&&moment==='enter'))return [];
  const inside=(at:Footprint)=>follows?creatureDistanceFt(owner,at)<=rank.sizeFt&&!checkCreatureLine(owner,at,g.tileMap).blocked:insideTerrain(zone,at,g.tileMap,spellAreaHeight(area));
  if(!inside(recipient)||moment==='enter'&&(!from||inside({...recipient,...from})))return [];
  const id=zone.sourceId,effects=recipient.sourceScopedEffects??[],clock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
  // Everyone has one turn in the six seconds of a round, so a turn is known by its owner.
  const mark=m.once==='damage'?areaHitMark(zone.id):moment==='sustain'||!m.once||m.once==='entry'&&moment!=='enter'?undefined:{sourceId:'area-met:'+zone.id+(m.once==='turn'?':'+g.turnOwnerId:''),scope:'same-caster' as const,seconds:6};
  if(mark&&hasTemporaryImmunity(effects,mark,recipient.id,owner.id,clock))return [];
  if(m.immunity&&temporaryImmunityActivity(effects,{sourceId:id,scope:m.immunity.scope},recipient.id,owner.id,clock)!==false)return [];
  if(explicitEffectTraitImmunities(recipient,traits,'area',owner).length||traits.includes('auditory')&&!traits.includes('visual')&&hasCondition(recipient,'Deafened')||follows&&traits.includes('visual')&&!visualOriginVisible(recipient,owner,state,g))return [];
  const told=moment==='sustain'&&rank.again||rank.outcomes,outcomes=rank.escapes&&!m.grips?escapable(told,rank.escapes):told,damage=rank.damage.map(p=>({...p})),spell:SpellEntry={id,publishedSpellSourceId:id,name,rank:rank.rank,actions:1,tradition:'arcane',targetType:'emanation',rangeFt:rank.sizeFt,ruleStatus:'resolved',saveType:m.save,saveOutcomes:outcomes,description:'',...(damage[0]?{damageType:damage[0].type}:{}),traits};
  const aura:Definition={aura:{id},...(mark?{mark}:{}),...(rank.penalties?{penalties:rank.penalties}:{}),...(m.entangles?{entangles:m.entangles}:{}),...(m.slowsInArea?{slowsInArea:m.slowsInArea}:{}),...(m.grips?{grips:true as const}:{}),...(m.confusedSparesOrigin?{confusedSparesOrigin:true as const}:{}),...(m.suppressesSpiritsense?{suppressesSpiritsense:true as const}:{}),...(rank.jinx?{jinx:rank.jinx}:{}),id,source:{id,kind,name,origin:'archive@'+creatureRevision,edition:'remaster'},revision:id,fingerprint:zone.id,creatureId:owner.id,nativeAbility:kind==='creature'?{name,type:'manual',actions:2,description:'',traits}:{name,type:'spell',actions:1,description:'',traits,spell},review:'complete',frequency:'unlimited',actions:1,traits,
    save:m.save,dc:zone.saveDC!,magical:true,damage,outcomes,...(m.immunity?{immunity:{...m.immunity}}:{}),target:{kind:'area',shape:m.target.shape,rangeFt:rank.sizeFt,sizeFt:rank.sizeFt,includeOrigin:!m.excludeCaster}};
  return [{ownerId:owner.id,recipientId:recipient.id,aura,...(m.draws&&zone.place?{center:{x:zone.place.x,y:zone.place.y}}:{})}];
 });
}
type AreaDamage=Definition['damage'][number]&{recipientTrait?:string};
/** The results with what an Escape against the spell's DC ends marked so. */
const escapable=(outcomes:SpellSaveOutcomes,escapes:Readonly<Partial<Record<DegreeOfSuccess,readonly string[]>>>):SpellSaveOutcomes=>
 Object.fromEntries(Object.entries(outcomes).map(([degree,o])=>[degree,{...o,conditions:o.conditions.map(c=>escapes[degree as DegreeOfSuccess]?.includes(c.name)?{...c,untilEscape:true as const}:c)}])) as unknown as SpellSaveOutcomes;
/** Everyone in one spell's area, asked again because its caster Sustained it so. Those nearer to the center are drawn there first. */
export function sustainedAreaContacts(state:readonly Combatant[],zoneId:string,g:Geometry):AuraContact[]{
 const met=state.filter(c=>!c.defeated&&!c.mergedFamiliar&&(c.currentHp>0||c.side==='pc')).flatMap(c=>spellAreas(state,c,'sustain',g).filter(x=>x.aura.fingerprint===zoneId));
 const center=met[0]?.center;
 return center?nearestFirst(met,center,c=>state.find(a=>a.id===c.recipientId)!):met;
}
/** What the area grabs or restrains it holds itself. Restrained is the stronger grip, and stays the only one. */
function grip(state:readonly Combatant[],recipientId:string,ownerId:string,id:string,zoneId:string,dc:number):Combatant[]{
 return state.map(c=>{
  if(c.id!==recipientId||c.defeated)return c;
  const mine=(k:Combatant['conditions'][number])=>(k.applicationId===id||k.sourceId===ownerId&&k.applicationId===zoneId)&&(k.name==='Grabbed'||k.name==='Restrained'),held=c.conditions.filter(mine),hold=held.find(k=>k.name==='Restrained')??held[0];
  return !hold?c:{...c,conditions:[...c.conditions.filter(k=>!mine(k)),{...hold,sourceId:ownerId,applicationId:zoneId,escapeBound:true as const,spellDC:dc,endsOutsideArea:true as const}]};
 });
}
/** Slower while it stays in the area (areaHolds.ts). One Escape against the
 * spell DC ends that and Immobilized, so both belong to the area's own hold. */
function entangle(state:Combatant[],recipientId:string,ownerId:string,id:string,zoneId:string,feet:number,dc:number,nowSeconds?:number):Combatant[]{
 const bound={sourceId:ownerId,applicationId:zoneId,escapeBound:true as const,spellDC:dc};
 return state.map(c=>{
  if(c.id!==recipientId||c.defeated)return c;
  const own=c.conditions.filter(k=>k.name!=='Escape-bound Speed Penalty'||k.sourceId!==ownerId||k.applicationId!==zoneId).map(k=>k.name==='Immobilized'&&k.applicationId===id?{...k,...bound}:k);
  const grown=projectCombatConditionGrants(c,[{name:'Escape-bound Speed Penalty',...bound,conditionSpeedPenaltyFt:-feet,endsOutsideArea:true}],undefined,own,nowSeconds);
  return {...grown.actor,conditions:grown.conditions};
 });
}
/** Slower while it stays in the area without an Escape option (e.g. Sea of Thought). */
function slowInArea(state:Combatant[],recipientId:string,ownerId:string,zoneId:string,feet:number,nowSeconds?:number):Combatant[]{
 return state.map(c=>{
  if(c.id!==recipientId||c.defeated)return c;
  const own=c.conditions.filter(k=>k.name!=='Speed Penalty'||!k.endsOutsideArea||k.sourceId!==ownerId||k.applicationId!==zoneId);
  const grown=projectCombatConditionGrants(c,[{name:'Speed Penalty',sourceId:ownerId,applicationId:zoneId,conditionSpeedPenaltyFt:-feet,penalizesAllSpeeds:true,endsOutsideArea:true}],undefined,own,nowSeconds);
  return {...grown.actor,conditions:grown.conditions};
 });
}
export interface AuraContact {readonly ownerId:string;readonly recipientId:string;readonly aura:Definition;/** The center of the area, where a result moves creatures there. */readonly center?:{readonly x:number;readonly y:number}}
/** Whose auras this creature meets now. `from` is the square a mover left. */
export function auraContacts(state:readonly Combatant[],recipient:Combatant,moment:AuraMoment,g:Geometry,from?:Footprint):AuraContact[]{
 if(recipient.defeated||recipient.mergedFamiliar||recipient.currentHp<=0&&recipient.side!=='pc')return [];
 return [...state.flatMap(owner=>owner.id===recipient.id?[]:creatureSaveAuras(owner,g).flatMap(aura=>{
  if(!reaches(owner,recipient,aura.aura))return [];
  const m=aura.aura.mechanics,entryOnly=owner.side!==recipient.side&&m.on.every(x=>x==='enter');
  const inside=(at:Footprint)=>creatureDistanceFt(owner,at)<=m.radiusFt&&!checkCreatureLine(owner,at,g.tileMap).blocked;
  if(!inside(recipient)||(moment==='enter'?!m.on.includes('enter')||!from||inside({...recipient,...from}):!m.on.includes(moment)&&!entryOnly))return [];
  const effects=recipient.sourceScopedEffects??[],clock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
  if(moment!=='enter'&&entryOnly&&hasTemporaryImmunity(effects,aura.mark,recipient.id,owner.id,clock))return [];
  // Whoever is already drawn in has nothing more to resist.
  if(recipient.conditions.some(c=>c.sourceId===owner.id&&c.compelledApproach?.endsWhenAttacked&&Object.values(m.outcomes).some(o=>o.conditions.some(k=>k.compelledApproach))))return [];
  if(m.immunity&&temporaryImmunityActivity(effects,{sourceId:aura.id,scope:m.immunity.scope},recipient.id,owner.id,clock)!==false)return [];
  if(m.livingOnly&&recipient.traits?.some(t=>t==='undead'||t==='construct')||m.excludeRecipientTrait&&recipient.traits?.includes(m.excludeRecipientTrait)||m.excludeSourceRoot&&publishedRoot(recipient)===m.excludeSourceRoot)return [];
  if(explicitEffectTraitImmunities(recipient,aura.traits,'area',owner).length||aura.traits.includes('auditory')&&hasCondition(recipient,'Deafened')||m.requiresVisualOrigin&&!visualOriginVisible(recipient,owner,state,g))return [];
  return [{ownerId:owner.id,recipientId:recipient.id,aura}];
 })),...spellAreas(state,recipient,moment,g,from)];
}
const sameHold=(a:Combatant['conditions'][number],b:Combatant['conditions'][number])=>a!==b&&!!a.escapeBound&&!!b.escapeBound&&a.name===b.name&&a.sourceId===b.sourceId&&a.spellDC===b.spellDC&&a.durationRounds===b.durationRounds;
/** The same hold again in the same round is one hold: one Escape ends it. */
const onceHeld=(c:Combatant):Combatant=>c.conditions.some((k,i)=>c.conditions.slice(i+1).some(l=>sameHold(k,l)))?{...c,conditions:c.conditions.filter((k,i)=>!c.conditions.slice(i+1).some(l=>sameHold(k,l)))}:c;
/** One creature's save against one aura and all that follows from it. The turn
 * or movement around it owns the dice, and the windows when it has any. `shared`
 * is the damage already rolled for everyone in an area. */
export function settleAuraContact(state:readonly Combatant[],contact:AuraContact,g:Geometry,id:string,roll:DieRoller,windows?:ReturnType<typeof createDamageWindows>,shared?:readonly DamagePacket[]){
 const {aura:d,ownerId,recipientId}=contact,origin=state.find(c=>c.id===ownerId)!,target=state.find(c=>c.id===recipientId)!;
 const putOff=d.penalties||d.entangles||d.slowsInArea||d.grips||d.jinx?undefined:putOffEffectOf(d,id);
 const context={save:d.save,traits:d.traits,magical:d.magical,turnOwnerId:g.turnOwnerId,originId:ownerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds}),inflicts:movementSaveContext(d.outcomes).inflictedConditions,...(putOff?{putOff}:{}),...(d.source.kind==='spell'?{spell:true}:{})},clock=combatEffectClock(state,g);
 const cover=d.save==='reflex'&&d.source.kind!=='spell'?getAreaCoverBonus(target,origin.x,origin.y,g.tileMap):0;
 const check=resolveNativeSaveResponses(target,context,(subject,natural,extra)=>({...resolveAbilitySave(state,d,origin,subject,natural,cover,extra,g,clock),natural,dc:d.dc}),roll,windows,!!windows,state,g.tileMap);
 const paid=applyNativeSaveResponses(state,recipientId,context,saveResponseData(check),!!windows);
 const base=(shared?shared.map(p=>({...p})):d.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,roll).total}))).filter((_,i)=>ofKind(target,(d.damage[i] as AreaDamage).recipientTrait));
 const result=settleReviewedSaveAbilityOutcome(paid,d,{id,actorId:ownerId,actionId:d.id,targetIds:[],...(contact.center?{choices:{aimX:contact.center.x,aimY:contact.center.y}}:{})},recipientId,check.degree,base,g,roll,windows);
 const left=d.penalties?.[check.degree]?applySavePenalties(result.state,d.penalties[check.degree]!,d.source,{id,originId:ownerId,recipientId,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds}):result.state;
 const failed=check.degree==='failure'||check.degree==='criticalFailure',caught=d.entangles&&failed?entangle(left,recipientId,ownerId,id,d.fingerprint,d.entangles,d.dc,g.nowSeconds):d.slowsInArea&&failed?slowInArea(left,recipientId,ownerId,d.fingerprint,d.slowsInArea,g.nowSeconds):d.grips?grip(left,recipientId,ownerId,id,d.fingerprint,d.dc):d.jinx&&failed?settleCombatConditionGrants(left,recipientId,[{name:'Jinxed Attack',sourceId:ownerId,applicationId:d.source.id,attackMisfortune:{...d.jinx},durationRounds:1,expiresOnId:recipientId,expiresAt:'start'}]):left;
 const spared=d.confusedSparesOrigin||d.suppressesSpiritsense&&failed?caught.map(c=>c.id===recipientId?{...c,conditions:c.conditions.map(k=>k.applicationId===id?(d.confusedSparesOrigin&&k.name==='Confused'?{...k,sparesOrigin:true as const}:d.suppressesSpiritsense&&failed&&k.name==='Dazzled'?{...k,suppressesSpiritsense:true as const}:k):k)}:c):caught;
 const next=spared.map(c=>c.id===recipientId?onceHeld(c):c).map(c=>d.mark&&(!d.mark.damaged||result.damage>0)&&c.id===recipientId&&!c.defeated?{...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],d.mark,recipientId,ownerId,d.mark.seconds&&g.nowSeconds!==undefined?{kind:'elapsed',expiresAtSeconds:g.nowSeconds+d.mark.seconds}:{kind:'encounter',encounterId:g.encounter.id},{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})}:c);
 const label=origin.name+': '+d.source.name,gained=[...result.outcome.conditions.map(c=>c.name+(c.value===undefined?'':' '+c.value)),...savePenaltyNames(d.penalties?.[check.degree]??[],origin.level),...(caught===left||!d.jinx?[]:['the lower of two rolls on its next attack']),...(caught===left||!d.entangles&&!d.slowsInArea?[]:['-'+(d.entangles??d.slowsInArea)+' ft Speed'])];
 return {state:next,degree:check.degree,facts:{
  save:{degree:check.degree,natural:check.natural,total:check.rollTotal,dc:d.dc,saveType:d.save,label,aura:d.aura.id,...(gained.length?{gained:gained.join(', ')}:{}),...saveResponseData(check)},
  ...(base.length?{damage:{amount:result.damage,hpLost:result.hpDamage,damageType:base[0].type,label}}:{})}};
}
/** Everything a mover meets on this step, as changes that replay exactly. */
export function enterAuras(state:readonly Combatant[],moverId:string,from:Footprint,to:Footprint,g:Geometry,base:{id:string;transactionId:string;source:StateChange['source'];instance?:RuleEvent['instance']},roll:DieRoller){
 let working=[...state];
 const changes:StateChange[]=[],events:RuleEvent[]=[],place=(p:Footprint)=>({x:p.x,y:p.y,zFt:p.zFt??0});
 const mover=()=>working.find(c=>c.id===moverId)!;
 for(const {aura,ownerId} of auraContacts(state,mover(),'enter',g,from)){
  // What an earlier aura did may have taken the creature out of this one.
  const at=mover(),live=at.x===to.x&&at.y===to.y?auraContacts(working,at,'enter',g,from).find(c=>c.aura.fingerprint===aura.fingerprint&&c.ownerId===ownerId):undefined;
  if(!live)continue;
  const dice:{sides:number;value:number}[]=[],id=base.id+':aura:'+ownerId+':'+aura.fingerprint;
  const result=settleAuraContact(working,live,g,id,sides=>{const value=roll(sides);dice.push({sides,value});return value;});
  working=result.state;
  changes.push({id,type:AURA_MET,entityId:moverId,source:base.source,data:{ownerId,aura:aura.fingerprint,from:place(from),dice,degree:result.degree}});
  const common={transactionId:base.transactionId,actorId:moverId,actionId:'movement:entry-consequence',targetIds:[moverId],...(base.instance?{instance:base.instance}:{})},where={square:to.x+','+to.y,...place(to)};
  events.push({...common,id:id+':save',type:'check.degree',data:{...result.facts.save,...where}});
  if(result.facts.damage)events.push({...common,id:id+':after',type:'damage.after',data:{...result.facts.damage,...where}});
 }
 return {state:working,changes,events};
}
export function applyAuraMet(state:readonly Combatant[],change:StateChange,g:Geometry):Combatant[]{
 const d=change.data as unknown as {ownerId:string;aura:string;from:Footprint;dice:{sides:number;value:number}[];degree:DegreeOfSuccess},mover=state.find(c=>c.id===change.entityId);
 const contact=mover&&auraContacts(state,mover,'enter',g,d.from).find(c=>c.ownerId===d.ownerId&&c.aura.fingerprint===d.aura);
 if(!contact||!Array.isArray(d.dice))throw Error('Unbound aura contact');
 let used=0;
 const result=settleAuraContact(state,contact,g,change.id,sides=>{const die=d.dice[used++];if(die?.sides!==sides)throw Error('Invalid aura die');return checkedDie(()=>die.value,sides);});
 if(used!==d.dice.length||result.degree!==d.degree)throw Error('Aura result differs from its receipt');
 return result.state;
}
/** "Or recovers from being sickened": immune like a creature that saved. */
export function grantAuraRecovery(before:readonly Combatant[],after:Combatant[],nowSeconds:number|undefined):Combatant[]{
 if(nowSeconds===undefined)return after;
 const auras=after.flatMap(owner=>{const root=publishedRoot(owner);return root===undefined?[]:(compiledSaveAuras.get(root)??[]).filter(a=>a.mechanics.recovered&&a.mechanics.family&&a.mechanics.immunity).map(a=>({owner,a,m:a.mechanics}));});
 if(!auras.length)return after;
 return after.map(c=>{
  const was=before.find(b=>b.id===c.id);
  if(!was||c.defeated)return c;
  let effects=c.sourceScopedEffects;
  for(const {owner,a,m} of auras){
   const name=m.recovered as ConditionName;
   if(!reaches(owner,c,a)||!hasCondition(was,name)||hasCondition(c,name))continue;
   effects=grantTemporaryImmunity(effects??[],{sourceId:familyId(m.family!),scope:m.immunity!.scope},c.id,owner.id,{kind:'elapsed',expiresAtSeconds:nowSeconds+m.immunity!.seconds},{nowSeconds});
  }
  return effects===c.sourceScopedEffects?c:{...c,sourceScopedEffects:effects};
 });
}
