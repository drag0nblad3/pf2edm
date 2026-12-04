import type { AttributeKey, Combatant, DegreeOfSuccess, SaveKey, SpellEntry, GridTile, CombatEncounterData, MapLightSource, DarknessZone, ConditionInstance } from '../../../types/pf2e';
import { resolveRolledEffectSave, getPf2eDistanceFt3D, checkLineAndCover, getEffectiveSave, getEffectiveAC, getTargetVisibilityState, statusPenalty, statusBonus } from '../../combatEngine';
import { guidanceBonus, baneAffected, withinSpellAura, consumeGuidance, knownKineticElements, blastElements, blastDamageDice, type BlastElement } from '../../playerRules';
import { liveCompiledModifiers } from './liveCompiledEffects';
import { combatConditionCandidates, combatStatusCandidates } from './combatConditionModifiers';
import { applyDegreeAdjustments, evaluateCheckDegree, multipleAttackPenalty } from '../resolution/checks';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { evaluateDegreeOfSuccess, computeMAP, rollFormula } from '../../pf2eRules';
import { cannotAct, hasCondition,addOrUpdateCondition } from '../combat/conditionState';
import type { DieRoller } from '../resolution/checks';

// Spell Checks
type SpellRankSource=Pick<SpellEntry,'rank'|'isCantrip'|'isFocus'|'traits'>;
/** Rank of this actual cast, not the spell's minimum compendium rank. */
export function effectiveSpellRank(spell:SpellRankSource,casterLevel:number):number{
 if(spell.isCantrip||spell.rank===0||spell.isFocus)return Math.max(1,spell.rank,Math.ceil(casterLevel/2));
 return spell.rank;
}
export function spellIncapacitationApplies(spell:SpellRankSource,casterLevel:number,targetLevel:number):boolean{
 const rank=effectiveSpellRank(spell,casterLevel);
 return Number.isSafeInteger(rank)&&rank>=1&&rank<=10&&Number.isSafeInteger(targetLevel)&&
   spell.traits?.some(t=>t.trim().toLowerCase()==='incapacitation')===true&&targetLevel>2*rank;
}
export function applySpellIncapacitation(spell:SpellRankSource,casterLevel:number,targetLevel:number,kind:'save'|'attack',degree:DegreeOfSuccess){
 const applies=spellIncapacitationApplies(spell,casterLevel,targetLevel);
 return {...applyDegreeAdjustments(degree,applies?[{source:'trait:incapacitation',shift:kind==='save'?1:-1}]:[]),incapacitation:applies};
}

/** Actual spell save: effect traits, typed candidates and inherited degree
 * effects first, then the existing explicit Incapacitation ordering policy.
 * Preserve the raw roll degree for hidden enemy statistic deduction. */
export function resolveSpellSave(caster:Pick<Combatant,'level'>,target:Combatant,spell:SpellRankSource,save:SaveKey,natural:number,dc:number,extra:readonly NumericModifier[]=[]){
 const result=resolveRolledEffectSave(target,save,natural,dc,spell.traits,extra);
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'save',result.degree);
 return {...result,preIncapacitationDegree:result.degree,...adjusted};
}

export function resolveSpellDC(caster:Combatant,base:number,attribute?:AttributeKey,extra:readonly NumericModifier[]=[]){
 const resolved=stackModifiers([...combatConditionCandidates(caster,'spell-dc',attribute),...extra]);
 return {base,total:base+resolved.total,trace:resolved.trace};
}

/** Shared spell attack numbers; the action owner still owns MAP increment,
 * targeting flat checks, fortune selection, resource debit and reactions. */
export interface SpellAttackContext {
 onOwnTurn:boolean;
 previousAttacks?:number;
 attribute?:AttributeKey;
 ignoreCircumstancePenalties?:boolean;
 guidance?:boolean;
 extra?:readonly NumericModifier[];
}
export function resolveSpellAttackModifier(caster:Combatant,base:number,context:SpellAttackContext){
 const mapPenalty=multipleAttackPenalty({previousAttacks:context.previousAttacks??caster.attacksThisTurn,onOwnTurn:context.onOwnTurn,agile:false});
 const candidates:NumericModifier[]=[
   ...combatConditionCandidates(caster,'attack-spell',context.attribute),
   ...combatStatusCandidates(caster,'attack'),
   ...liveCompiledModifiers(caster,'attack'),
   {source:'guidance',type:'status',value:context.guidance?guidanceBonus(caster.conditions):0},
   {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
   ...(context.extra??[]),
 ];
 const modifiers=candidates.map(m=>context.ignoreCircumstancePenalties&&m.type==='circumstance'&&m.value<0
    ? {...m,applicable:false,exclusionReason:'Sure Strike ignores circumstance penalties'}:m);
 const result=stackModifiers(modifiers);
 return {base,total:base+result.total,mapPenalty,trace:result.trace};
}
export function resolveSpellAttackRoll(caster:Combatant,target:Pick<Combatant,'level'>,spell:SpellRankSource,base:number,natural:number,ac:number,context:SpellAttackContext){
 const result=resolveSpellAttackModifier(caster,base,context);
 const rollTotal=natural+result.total;
 const rawDegree=evaluateCheckDegree(natural,rollTotal,ac);
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'attack',rawDegree);
 return {...result,natural,rollTotal,dc:ac,rawDegree,...adjusted};
}

// Spell Auras
export function planBaneSaves(caster:Combatant,combatants:Combatant[],radius:number,dc:number,previous:string[],tileMap:Map<string,GridTile>,roll:DieRoller){
 const checks=combatants.filter(c=>c.side==='enemy'&&!c.defeated&&!previous.includes(c.id)&&!c.immunities?.includes('mental')&&withinSpellAura(radius,getPf2eDistanceFt3D(caster.x,caster.y,caster.zFt,c.x,c.y,c.zFt),checkLineAndCover(caster.x,caster.y,c.x,c.y,tileMap).blocked)).map(c=>{
  const nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat+getEffectiveSave(c,'will'),dc);
  return {id:c.id,name:c.name,degree,failed:degree==='failure'||degree==='criticalFailure'};
 });
 return {checks,affected:baneAffected(previous,checks)};
}
export function auraExpansion(caster:Combatant,name:'Bless Aura'|'Bane Aura',round:number){
 const aura=caster.conditions.find(c=>c.name===name);
 if(!aura||aura.sustainedRound===round)return;
 return {radius:(aura.auraRadiusFt??(name==='Bless Aura'?15:10))+10,dc:aura.spellDC??0,previous:aura.affectedIds??[]};
}
export function applyAuraExpansion(state:Combatant[],actorId:string,name:'Bless Aura'|'Bane Aura',radius:number,round:number,affected?:string[]){
 return state.map(c=>c.id===actorId?{...c,conditions:c.conditions.map(k=>k.name===name?{...k,auraRadiusFt:radius,sustainedRound:round,affectedIds:affected}:k)}:c);
}

/** Elemental Blast uses a class DC and its own damage profile, not spell slots.
 * Planning performs validation without consuming actions, aura state or dice. */
export function planElementalBlast(actor:Combatant,combatants:readonly Combatant[],choice:{actorId:string;targetId:string|null;channel:boolean},element:BlastElement,type:string,mode:'melee'|'ranged',cost:1|2,tileMap:Map<string,GridTile>){
 if(choice.actorId!==actor.id||actor.finisherUsed||cannotAct(actor)||hasCondition(actor,'Restrained')||actor.freeHands===0)return;
 const target=combatants.find(c=>c.id===choice.targetId&&!c.defeated);
 const profile=blastElements[element];
 if(!target||!(profile.types as readonly string[]).includes(type)||!knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(element)||(choice.channel&&cost!==1)||(!choice.channel&&!actor.kineticAuraActive))return;
 const range=mode==='melee'?5:profile.range;
 if(getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,target.x,target.y,target.zFt)>range||checkLineAndCover(actor.x,actor.y,target.x,target.y,tileMap).blocked)return;
 if(actor.classDC===undefined)return {kind:'manual' as const,reason:'Kineticist class DC is missing. Check the imported build.'};
 return {kind:'ready' as const,actor,target,element,type,mode,cost,channel:choice.channel,classDC:actor.classDC,profile};
}
type ElementalBlastPlan=Extract<NonNullable<ReturnType<typeof planElementalBlast>>,{kind:'ready'}>;
export function applyElementalBlastPreparation(state:Combatant[],actorId:string){
 return state.map(c=>c.id===actorId?{...c,kineticAuraActive:true,conditions:consumeGuidance(c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'))}:c);
}
export function resolveElementalBlast(plan:ElementalBlastPlan,combatants:Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,lightSources:MapLightSource[],darknessZones:DarknessZone[],roll:DieRoller){
 const {actor,target,mode,cost,profile,classDC}=plan;
 const visibility=getTargetVisibilityState(actor,target,encounter,tileMap,lightSources,darknessZones);
 if(visibility.flatCheckDC&&roll(20)<visibility.flatCheckDC)return {kind:'targeting-failure' as const};
 const nat=roll(20),mod=classDC-10+computeMAP(actor.attacksThisTurn,[])-statusPenalty(actor,'attack-spell')+statusBonus(actor,'attack')+guidanceBonus(actor.conditions,statusBonus(actor,'attack'));
 const ac=getEffectiveAC(target,actor,combatants,tileMap,{ranged:mode==='ranged'}).ac;
 const degree=evaluateDegreeOfSuccess(nat,nat+mod,ac);
 const hit=degree==='success'||degree==='criticalSuccess';
 const damage=hit?Math.max(1,rollFormula(blastDamageDice(actor.level)+'d'+profile.die,roll).total+(mode==='melee'?(actor.playerAttributes?.str??0):0)+Math.max(statusBonus(actor,'damage'),cost===2?(actor.conMod??0):0))*(degree==='criticalSuccess'?2:1):0;
 return {kind:'resolved' as const,nat,mod,ac,degree,damage};
}

import { basicDamage, vitalSpellMode } from '../../spellEffects';

/** One roll for the entire vital spell, individual saves for damage targets.
 * Keep the legacy fixed Lay on Hands healing and authored action variants. */
export function planLegacyVitalSpell(caster:Combatant,spell:SpellEntry,cost:number,chosenTarget:Combatant|null|undefined,actors:readonly Combatant[],tileMap:Map<string,GridTile>,roll:DieRoller){
 const name=spell.name.toLowerCase(),rank=Math.max(1,spell.rank),lay=name==='lay on hands',harm=name==='harm';
 const area=!lay&&cost===3;
 const die=!harm&&caster.feats?.some(f=>f.name.toLowerCase()==='healing hands')?'d10':'d8';
 const base=rollFormula(lay?`${rank}d6`:`${rank}${die}`,roll).total;
 const targets=area?actors.filter(c=>!c.defeated&&getPf2eDistanceFt3D(caster.x,caster.y,caster.zFt,c.x,c.y,c.zFt)<=30&&!checkLineAndCover(caster.x,caster.y,c.x,c.y,tileMap).blocked):chosenTarget?[chosenTarget]:[];
 return {name,rank,lay,harm,area,base,cost,targets};
}
type LegacyVitalPlan=ReturnType<typeof planLegacyVitalSpell>;
export function resolveLegacyVitalTarget(plan:LegacyVitalPlan,caster:Combatant,target:Combatant,spell:SpellEntry,dc:number,roll:DieRoller){
 const mode=vitalSpellMode(plan.name,target,target.side===caster.side,plan.area);
 const condition=(name:ConditionInstance['name']):ConditionInstance=>({name,value:2,durationRounds:1,expiresOnId:caster.id,expiresAt:'start'});
 if(mode==='heal')return {mode,amount:plan.lay?plan.rank*6:plan.base+(plan.cost===2?plan.rank*8:0),
  condition:plan.lay&&target.id!==caster.id?condition('Lay on Hands AC'):undefined} as const;
 if(mode==='damage'){
  const {degree}=resolveSpellSave(caster,target,spell,'fortitude',roll(20),dc);
  return {mode,degree,amount:basicDamage(plan.base,degree),damageType:plan.harm?'void':'vitality',
   condition:plan.lay&&(degree==='failure'||degree==='criticalFailure')?condition('Lay on Hands Penalty'):undefined} as const;
 }
 return {mode:'none'} as const;
}

/** Legacy casting restrictions. Geometry and weapon selection are validated
 * separately, before any resources are spent. */
export function legacySpellRestriction(caster:Combatant,spell:SpellEntry):'rage'|'finisher'|'cannot-act'|'restrained'|undefined{
 if(hasCondition(caster,'Raging')&&spell.traits?.includes('concentrate')&&!spell.traits.includes('rage')&&!caster.feats?.some(f=>f.name.toLowerCase()==='moment of clarity'))return 'rage';
 if(caster.finisherUsed&&(spell.isSpellAttack||spell.traits?.includes('attack')))return 'finisher';
 if(cannotAct(caster))return 'cannot-act';
 if(hasCondition(caster,'Restrained')&&(!spell.traits||spell.traits.includes('manipulate')||spell.traits.includes('attack')||spell.isSpellAttack))return 'restrained';
}
export function revealSpellCaster(state:Combatant[],casterId:string):Combatant[]{
 return state.map(c=>c.id===casterId?{...c,conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')}:c);
}
export function legacySpellImmunityReason(caster:Combatant,spell:SpellEntry,target:Combatant|null|undefined):'shield'|'sure-strike'|'guidance'|undefined{
 const name=spell.name.toLowerCase();
 if(name==='shield'&&hasCondition(caster,'Shield Spell Immunity'))return 'shield';
 if(['sure strike','true strike'].includes(name)&&hasCondition(caster,'Sure Strike Immunity'))return 'sure-strike';
 if(name==='guidance'&&(!target||hasCondition(target,'Guidance Immunity')))return 'guidance';
}
export function applyRunicWeaponSpell(state:Combatant[],casterId:string,targetId:string,weaponId:string,rank:number):Combatant[]{
 return state.map(c=>c.id===targetId?{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Runic Weapon'&&k.weaponId===weaponId)),{name:'Runic Weapon',weaponId,value:Math.max(1,rank),durationRounds:10,expiresOnId:casterId,expiresAt:'start'}]}:c);
}
export function applyGuidanceSpell(state:Combatant[],casterId:string,targetId:string):Combatant[]{
 return state.map(c=>c.id===targetId?{...c,conditions:addOrUpdateCondition(addOrUpdateCondition(c.conditions,{name:'Guidance',durationRounds:1,expiresOnId:casterId,expiresAt:'start'}),{name:'Guidance Immunity',durationRounds:600})}:c);
}
export function applyInitialSpellAura(state:Combatant[],casterId:string,name:'Bless Aura'|'Bane Aura',round:number,dc?:number,affected?:string[]):Combatant[]{
 const condition:ConditionInstance=name==='Bane Aura'?{name,durationRounds:10,auraRadiusFt:10,spellDC:dc,affectedIds:affected,expiresAt:'start',sustainedRound:round}:
  {name,durationRounds:10,auraRadiusFt:15,expiresAt:'start',sustainedRound:round};
 return state.map(c=>c.id===casterId?{...c,conditions:addOrUpdateCondition(c.conditions,condition)}:c);
}
export function applySureStrikeImmunity(state:Combatant[],casterId:string):Combatant[]{
 return state.map(c=>c.id===casterId?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Sure Strike Immunity',durationRounds:100})}:c);
}
