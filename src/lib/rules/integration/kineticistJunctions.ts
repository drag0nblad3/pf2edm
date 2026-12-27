import {wornImpulseAttackBonus} from './wornResistanceEquipment';
import {getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';
import type {GridTile,ConditionInstance} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {scopedInventoryIssue,exclusiveScopedEffect,refreshScopedEffect,removeScopedSource,replaceExclusiveScopedEffect,hasScopedEffect} from '../effects/sourceScopedEffects';
import type {NumericModifier} from '../resolution/modifiers';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {knownKineticElements,type BlastElement} from '../../playerRules';
const damageTypes:Readonly<Record<BlastElement,readonly string[]>>={
 air:['electricity'],earth:['poison'],fire:['cold','fire'],metal:['electricity'],water:['fire'],wood:['poison'],
};
type Owner=Partial<Pick<Combatant,'id'|'sourceScopedEffects'|'className'|'side'|'level'|'kineticAuraActive'|'feats'|'playerSubclass'|'playerSpecials'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>;
/** Gate's Threshold features by level. Each may own one Gate Junction. */
export const GATE_THRESHOLDS:Readonly<Record<number,string>>={
 5:'class-features:vEiENk0IzuzRQesp',9:'class-features:N5Gnf73TvuO6Reoj',13:'class-features:GfQ5MngIn74OYhQL',17:'class-features:o8QHrhc9MsWIoKUv',
};
const GATE_JUNCTION='class-features:jx70hPakuTgB3lM5';
/** A junction counts only when its threshold's recorded choice and the acquired
 * junction agree. */
function ownsThresholdJunction(actor:Owner,element:BlastElement,kind:string):boolean{
 if(!knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(element))return false;
 const label=element[0].toUpperCase()+element.slice(1);
 return Object.entries(GATE_THRESHOLDS).some(([key,source])=>{
  const level=Number(key);
  if(level>actor.level!)return false;
  const owned=(id:string)=>actor.feats?.filter(f=>f.category==='Feature'&&f.level===level&&f.publishedFeatSourceId===id)??[];
  const parents=owned(source),children=owned(GATE_JUNCTION);
  return parents.length===1&&children.length===1&&children[0].extra===kind+':'+element&&!!parents[0].extra?.startsWith('Expand: '+label+' '+kind+' — ');
 });
}
/** Resistance: exact acquired elements while aura is active.
 * Only explicit originating creature/effect traits can extend this beyond the
 * listed damage types; an elemental damage label is not a creature trait. */
function resistanceJunctionElements(actor:Owner):BlastElement[]{
 if(actor.side!=='pc'||actor.className!=='Kineticist'||!actor.kineticAuraActive||
 !Number.isSafeInteger(actor.level)||actor.level!<5)return [];
 return (Object.keys(damageTypes) as BlastElement[]).filter(e=>!junctionSuppressed(actor,e,'resistance')&&ownsThresholdJunction(actor,e,'resistance'));
}

/** One source-owned threshold junction, not an impulse junction. */
export function ownsFirstThresholdJunction(actor:Owner,element:BlastElement,kind:'critical'|'aura'|'skill'|'resistance'):boolean{
 if(!['air','earth','fire','metal','water','wood'].includes(element)||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||!Number.isSafeInteger(actor.level)||actor.level!<5)return false;
 return ownsThresholdJunction(actor,element,kind);
}
export type SuppressibleJunction='aura'|'skill'|'resistance'|'impulse';
function ownsSuppressibleJunction(actor:Combatant,element:BlastElement,kind:SuppressibleJunction){return kind==='impulse'?ownsImpulseJunction(actor,element):ownsFirstThresholdJunction(actor,element,kind);}
const JUNCTION_PREFERENCE=GATE_JUNCTION+':decline';
const suppressionSource=(element:BlastElement,kind:SuppressibleJunction)=>JUNCTION_PREFERENCE+':'+kind+':'+element;
/** Preference belongs to the junction owner. It does not revoke prior grants
 * on other creatures, consume an action, or change aura activation. */
export function junctionSuppressed(actor:Owner,element:BlastElement,kind:SuppressibleJunction):boolean{
 if(!actor.id)return false;
 const id=actor.id;
 return hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:id,targetId:id,sourceId:suppressionSource(element,kind),option:'decline'});
}
export function suppressibleJunctionChoices(actor:Combatant){
 return (['air','earth','fire','metal','water','wood'] as const).flatMap(element=>(['aura','skill','resistance','impulse'] as const).filter(kind=>ownsSuppressibleJunction(actor,element,kind)).map(kind=>({element,kind,suppressed:junctionSuppressed(actor,element,kind)})));
}
export function setJunctionSuppression(actor:Combatant,element:BlastElement,kind:SuppressibleJunction,suppressed:boolean):Combatant{
 if(actor.defeated||actor.currentHp<=0||actor.conditions.some(c=>c.name==='Unconscious')||!['aura','skill','resistance','impulse'].includes(kind)||!ownsSuppressibleJunction(actor,element,kind))return actor;
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,suppressionSource(element,kind),suppressed?{targetId:actor.id,option:'decline',duration:{kind:'until-removed'}}:undefined)};
}
export function ownsCriticalBlastJunction(actor:Owner,element:BlastElement):boolean{return ownsFirstThresholdJunction(actor,element,'critical');}
export function criticalBlastPersistent(actor:Owner,element:BlastElement,degree:DegreeOfSuccess,target?:Pick<Combatant,'traits'>):{formula:string;type:string}|undefined{
 if(degree!=='criticalSuccess'||!ownsCriticalBlastJunction(actor,element)||!['fire','metal'].includes(element))return;
 const bonus=wornImpulseAttackBonus(actor);
 return {formula:'1d6'+(bonus>0?'+'+bonus:''),type:element==='fire'?'fire':target?.traits?.some(t=>t.trim().toLowerCase()==='metal')?'untyped':'bleed'};
}
export function fireCriticalBlastPersistent(actor:Owner,element:BlastElement,degree:DegreeOfSuccess){
 return element==='fire'?criticalBlastPersistent(actor,element,degree):undefined;
}
/** Horizontal board: a grounded, unmounted footprint is eligible for prone.
 * Airborne descent needs a separately chosen vertical movement operation. */
export function earthCriticalBlastCondition(actor:Owner,element:BlastElement,degree:DegreeOfSuccess,target:Combatant,tiles:Map<string,GridTile>):ConditionInstance|undefined{
 if(element!=='earth'||degree!=='criticalSuccess'||!ownsCriticalBlastJunction(actor,element)||target.defeated||target.mergedFamiliar||target.mountedOnId||target.mountedRiderId||
 target.conditions.some(c=>c.name==='Flying'||c.name==='Climbing')||target.zFt!==getTileElevationFt(target.x,target.y,tiles)||
 !occupiedSquareKeys(target).every(k=>(tiles.get(k)?.elevationFt??0)===target.zFt))return;
 return {name:'Prone'};
}
/** Grounded roots are removable with the existing checked Interact. No
 * automatic claim about liquid bodies or wall/ceiling adjacency. */
export function woodCriticalBlastCondition(actor:Owner,element:BlastElement,degree:DegreeOfSuccess,target:Combatant,tiles:Map<string,GridTile>,applicationId:string):ConditionInstance|undefined{
 if(element!=='wood'||degree!=='criticalSuccess'||!ownsCriticalBlastJunction(actor,element)||target.defeated||target.mergedFamiliar||target.mountedOnId||target.mountedRiderId||
 target.conditions.some(c=>c.name==='Flying'||c.name==='Climbing')||target.traits?.some(t=>['incorporeal','ooze','liquid','swarm'].includes(t.trim().toLowerCase()))||
 target.zFt!==getTileElevationFt(target.x,target.y,tiles)||!occupiedSquareKeys(target).every(k=>(tiles.get(k)?.elevationFt??0)===target.zFt&&tiles.get(k)?.terrain!=='water'))return;
 return {name:'Immobilized',interactRecovery:'self-athletics',spellDC:10,applicationId:'kineticist:wood-roots:'+applicationId};
}
export function waterCriticalBlastSplash(actor:Owner,element:BlastElement,degree:DegreeOfSuccess,dice:number):number{
 return element==='water'&&degree==='criticalSuccess'&&ownsCriticalBlastJunction(actor,element)&&Number.isSafeInteger(dice)&&dice>0?2*dice:0;
}
export function kineticistJunctionResistances(actor:Owner):{type:string;value:number}[]{
 return resistanceJunctionElements(actor).flatMap(e=>damageTypes[e].map(type=>({type,value:actor.level!})));
}
/** Event-scoped resistance to damage from a matching creature. Project the
 * actual incoming types into the shared strongest-resistance-per-type stack;
 * do not reduce raw damage ahead of IWR or mutate the actor's base defenses. */
export function kineticistOriginResistances(actor:Owner,originTraits:readonly string[]|undefined,incomingTypes:readonly string[]):{type:string;value:number}[]{
 const traits=new Set(originTraits?.map(t=>t.trim().toLowerCase())??[]);
 if(!resistanceJunctionElements(actor).some(e=>[e,...damageTypes[e]].some(t=>traits.has(t))))return [];
 return [...new Set(incomingTypes.map(t=>t.trim().toLowerCase()))].map(type=>({type,value:actor.level!}));
}

/** Source-owned initial and first-threshold impulse junctions.
 * A dual gate only gains a junction through a recorded threshold choice. */
export const OVERFLOW_USE='kineticist:overflow';
export const IMPULSE_JUNCTION='class-features:IDBB44egwiQ4qZNh:impulse-junction';
const EARTH_JUNCTION=IMPULSE_JUNCTION+':earth';
const WOOD_JUNCTION=IMPULSE_JUNCTION+':wood';
export const METAL_JUNCTION=IMPULSE_JUNCTION+':metal';
export type MetalJunctionType='acid'|'electricity'|'piercing';
export const metalJunctionTypes:readonly MetalJunctionType[]=['acid','electricity','piercing'];
type SupportedJunction='earth'|'fire'|'wood'|'metal'|'air'|'water';
function ownsImpulseJunction(actor:Combatant,element:SupportedJunction){
 if(actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||
 !Number.isSafeInteger(actor.level)||actor.level<1||actor.level>20)return false;
 if(element==='air'&&isDniFeat('Air Gate','class-features:X11Y3T1IzmtNqGMV')||element==='water'&&isDniFeat('Water Gate','class-features:MvunDFH8Karxee0t'))return false;
 if(element==='metal'&&isDniFeat('Metal Gate','class-features:21JjdNW0RQ2LfaH3'))return false;
 const label=element[0].toUpperCase()+element.slice(1);
 if(actor.playerSubclass===label+' Gate')return true;
 return actor.level>=5&&ownsThresholdJunction(actor,element,'impulse');
}
export function availableBlastJunction(actor:Combatant,element:BlastElement,damageType:string,cost:1|2,clock:AbilityClock,metalType?:MetalJunctionType,movementKind?:'air'|'water'):SupportedJunction|undefined{
 if(cost!==2||!actor.kineticAuraActive||junctionSuppressed(actor,element,'impulse')||!['earth','fire','wood','metal','air','water'].includes(element)||((element==='air'||element==='water')&&movementKind!==element)||element==='metal'&&!metalJunctionTypes.includes(metalType as MetalJunctionType)||element==='fire'&&damageType!=='fire')return;
 const junction=element as SupportedJunction;
 if(ownsImpulseJunction(actor,junction)&&!roundUseIssue(actor,IMPULSE_JUNCTION,clock))return junction;
}
export function blastJunctionDie(faces:number,junction:SupportedJunction|undefined){
 const steps=[4,6,8,10,12],index=steps.indexOf(faces);
 return junction==='fire'&&index>=0?steps[Math.min(steps.length-1,index+1)]:faces;
}
/** This is applied after ordinary action debit and before any attack outcome.
 * The once-per-round clock is shared by all supported impulse junctions. */
export function settleBlastJunction(actor:Combatant,junction:SupportedJunction|undefined,clock:AbilityClock,metalType?:MetalJunctionType):Combatant{
 if(!junction)return actor;
 if(!ownsImpulseJunction(actor,junction)||!actor.kineticAuraActive||junctionSuppressed(actor,junction,'impulse')||roundUseIssue(actor,IMPULSE_JUNCTION,clock))throw Error('Unavailable impulse junction');
 if(junction==='metal'&&!metalJunctionTypes.includes(metalType as MetalJunctionType))throw Error('Choose Metal junction damage type');
 const next=spendRoundUse(actor,IMPULSE_JUNCTION,clock);
 if(junction==='metal')return {...next,sourceScopedEffects:replaceExclusiveScopedEffect(next.sourceScopedEffects??[],next.id,METAL_JUNCTION,{targetId:next.id,option:metalType!,duration:{kind:'turns',actorId:next.id,boundary:'start',remaining:1}})};
 if(junction==='wood')return grantCombatTemporaryHp(next,next.level,WOOD_JUNCTION,next.level>next.tempHp,undefined,next.id);
 if(junction==='earth')return {...next,sourceScopedEffects:replaceExclusiveScopedEffect(next.sourceScopedEffects??[],next.id,EARTH_JUNCTION,{targetId:next.id,option:'ac',duration:{kind:'turns',actorId:next.id,boundary:'start',remaining:1}})};
 return next;
}
/** The air and water junctions move someone, so their owner is asked right after the impulse that opened them.
 * Until its next paid action or the end of its turn, a mark names whom the junction can move. */
export const MOVEMENT_JUNCTION=IMPULSE_JUNCTION+':movement';
export const AIR_JUNCTION_MOVE=IMPULSE_JUNCTION+':air',AIR_JUNCTION_FIRST=IMPULSE_JUNCTION+':air-first',WATER_JUNCTION_MOVE=IMPULSE_JUNCTION+':water';
export function offerMovementJunction<T extends Combatant>(actor:T,element:'air'|'water',targetId:string,clock:AbilityClock):T{
 if(availableBlastJunction(actor,element,'',2,clock,undefined,element)!==element)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,sourceId:MOVEMENT_JUNCTION,targetId,option:element},{kind:'turns',actorId:actor.id,boundary:'end',remaining:1})};
}
export function movementJunctionTargets(actor:Combatant,element:'air'|'water',clock:AbilityClock):string[]{
 if(!actor.sourceScopedEffects?.length||roundUseIssue(actor,IMPULSE_JUNCTION,clock))return [];
 return actor.sourceScopedEffects.filter(e=>e.ownerId===actor.id&&e.sourceId===MOVEMENT_JUNCTION&&e.option===element).map(e=>e.targetId);
}
/** Its owner moved before the air impulse, so that impulse is what it does next. */
export const pledgeAirImpulse=(actor:Combatant,clock:AbilityClock):Combatant=>{
 const spent=spendMovementJunction(actor,clock);
 return {...spent,sourceScopedEffects:refreshScopedEffect(spent.sourceScopedEffects??[],{ownerId:actor.id,sourceId:MOVEMENT_JUNCTION,targetId:actor.id,option:'air-first'},{kind:'turns',actorId:actor.id,boundary:'end',remaining:1})};
};
export const airImpulsePledged=(actor:{id?:string;sourceScopedEffects?:Combatant['sourceScopedEffects']}):boolean=>!!actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===MOVEMENT_JUNCTION&&e.option==='air-first');
export function closeMovementJunction<T extends Pick<Combatant,'id'|'sourceScopedEffects'>>(actor:T):T{
 return actor.sourceScopedEffects?.some(e=>e.sourceId===MOVEMENT_JUNCTION)?{...actor,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects,actor.id,MOVEMENT_JUNCTION)}:actor;
}
/** The offer is itself the proof that the junction was open, even if an overflow impulse has ended the aura since. */
export const spendMovementJunction=(actor:Combatant,clock:AbilityClock):Combatant=>closeMovementJunction(spendRoundUse(actor,IMPULSE_JUNCTION,clock));
export function earthJunctionAC(actor:Combatant):NumericModifier[]{
 if(!ownsImpulseJunction(actor,'earth'))return [];
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,EARTH_JUNCTION);
 return mark?.targetId===actor.id&&mark.option==='ac'&&mark.duration.kind==='turns'&&mark.duration.actorId===actor.id&&mark.duration.boundary==='start'&&mark.duration.remaining===1?
 [{source:EARTH_JUNCTION,type:'circumstance',value:1}]:[];
}
export function metalJunctionDamage(actor:Combatant):{type:MetalJunctionType;amount:number}|undefined{
 if(!ownsImpulseJunction(actor,'metal'))return;
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,METAL_JUNCTION);
 if(!mark||mark.targetId!==actor.id||!metalJunctionTypes.includes(mark.option as MetalJunctionType)||mark.duration.kind!=='turns'||mark.duration.actorId!==actor.id||mark.duration.boundary!=='start'||mark.duration.remaining!==1)return;
 return {type:mark.option as MetalJunctionType,amount:Math.max(1,Math.floor(actor.level/2))};
}
export function junctionCheckpointIssue(actor:Combatant):string|undefined{
 const inventoryIssue=scopedInventoryIssue(actor.sourceScopedEffects??[],actor.id);
 if(inventoryIssue)return inventoryIssue;
 for(const row of actor.sourceScopedEffects??[]){
  if(!row.sourceId.startsWith(JUNCTION_PREFERENCE+':'))continue;
  const allowed=suppressibleJunctionChoices(actor).some(c=>row.sourceId===suppressionSource(c.element,c.kind));
  if(!allowed||row.targetId!==actor.id||row.option!=='decline'||row.duration.kind!=='until-removed')return 'Invalid declined gate junction preference';
 }
 const metal=(actor.sourceScopedEffects??[]).filter(e=>e.sourceId===METAL_JUNCTION);
 if(metal.length&&(metal.length!==1||!metalJunctionDamage(actor)))return 'Invalid Metal Gate junction';
 const marks=(actor.sourceScopedEffects??[]).filter(e=>e.sourceId===EARTH_JUNCTION);
 if(marks.length&&(marks.length!==1||!earthJunctionAC(actor).length))return 'Invalid Earth Gate junction';
 if(actor.temporaryHpSource===WOOD_JUNCTION&&(!ownsImpulseJunction(actor,'wood')||actor.tempHp>actor.level||
 actor.temporaryHpTurnDuration?.kind!=='turns'||actor.temporaryHpTurnDuration.actorId!==actor.id||actor.temporaryHpTurnDuration.boundary!=='start'||actor.temporaryHpTurnDuration.remaining!==1))return 'Invalid Wood Gate junction temporary HP';
}
