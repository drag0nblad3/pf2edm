import type {Combatant,DamagePacket,SaveKey,SpellEntry} from '../../../types/pf2e';
import {DEAD_WEIGHT,NECROTIC_BOMB,BONE_SPEAR,LIFE_TAP,BLOOD_INFUSION} from './thrallSourceIds';
import {selectedFascination,ownsLifeDeathMastery,thrallProfile,thrallCombatProjection,liveThrallSnapshot,liveThrallCheckpointIssue,planThrallSacrifice,settleThrallDestruction,storeThrallSnapshot,type ThrallSaveChoice} from './thrallLifecycle';
import {creatureDistanceFt,occupiedSquareKeys} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {getAreaCoverBonus} from '../../combatEngine';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {spellCastingIssue,spellDisruptionRequirement,spellEffectImmunity} from './spellDisruption';
import {planCastResources} from './spellCastResources';
import {resolveSpellSave,resolveSpellDC} from './spellChecks';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatHealing} from './combatHealing';
import {lifeTapElapsedCondition} from './elapsedConditions';
import {saveResponsePossible} from './nativeSaveResponses';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {isImmuneToSpell} from './spellImmunity';
import {consumeMonsterHunterReward} from './monsterHunter';
import {dieRollerFromRandom,checkedDie} from '../resolution/checks';
import type {GroundGeometry} from './groundMovement';
import type {RandomSource} from '../core/contracts';

/** Shared, source-bound thrall-origin save composition. Each reviewed recipe
 * specifies only its geometry, save, damage dice and degree table; ordinary
 * check, spell resources, IWR, HP and condition owners do the settlement. */
const recipes={
 [BLOOD_INFUSION]:{fascination:'blood',save:'fortitude',shape:'single',distance:15,dice:0,sides:6,type:'bleed'},
 [LIFE_TAP]:{fascination:'spirit',save:'fortitude',shape:'single',distance:30,dice:0,sides:6,type:'untyped'},
 [DEAD_WEIGHT]:{fascination:'flesh',save:'fortitude',shape:'single',distance:15,dice:0,sides:6,type:'untyped'},
 [NECROTIC_BOMB]:{save:'fortitude',shape:'emanation',distance:10,dice:1,sides:12,type:'void'},
 [BONE_SPEAR]:{fascination:'bone',save:'reflex',shape:'aoeLine',distance:15,dice:2,sides:6,type:'piercing'}
} as const;
type Recipe={fascination?:'flesh'|'bone'|'spirit'|'blood';save:SaveKey;shape:'single'|'emanation'|'aoeLine';distance:number;dice:number;sides:number;type:string};
const recipeFor=(id:string):Recipe|undefined=>recipes[id as keyof typeof recipes];
const basic={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const off={name:'Off-Guard',durationRounds:1,expiresOn:'caster',expiresAt:'start'};
const slowed=(value:number)=>({name:'Slowed',value,durationRounds:1,expiresOn:'caster',expiresAt:'start'});
const weight={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[off]},failure:{damageMultiplier:0,conditions:[off,slowed(1)]},criticalFailure:{damageMultiplier:0,conditions:[off,slowed(2)]}};

export function planThrallSave(state:readonly Combatant[],actorId:string,actionId:string,choice:ThrallSaveChoice,g?:GroundGeometry){
 const recipe=recipeFor(actionId),owner=state.find(c=>c.id===actorId),strike=g?.strike;
 if(!recipe||!g||!strike||!owner||owner.id!==strike.turnOwnerId||strike.reviewedAuras||strike.reviewedStrikeRiders||strike.legacyDynamicStrike||strike.regeneration?.grants.length||liveThrallCheckpointIssue(state,g.encounter,g.tileMap)||cannotAct(owner)||hasCondition(owner,'Confused')||hasCondition(owner,'Fleeing'))return;
 if(!thrallProfile(owner)||recipe.fascination&&selectedFascination(owner)!==recipe.fascination)return;
 const spells=owner.focusSpells?.filter(s=>s.publishedSpellSourceId===actionId&&s.isFocus&&!s.isCantrip);
 const spell=spells?.[0],caster=owner.spellcasters?.filter(c=>c.castingSource==='class'&&c.tradition==='occult'&&c.ability==='int');
 if(!spell||spells?.length!==1||caster?.length!==1||!Number.isSafeInteger(caster[0].spellDC)||spellCastingIssue(owner,spell)||spellDisruptionRequirement(owner,spell)||
 reactiveStrikeCandidates(owner,owner,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...owner,...p},g.tileMap).blocked).length)return;
 const snapshot=liveThrallSnapshot(state),sacrifice=planThrallSacrifice(snapshot,actorId,choice.sacrificeThrallId,g.encounter.id,g.tileMap);
 if(!sacrifice)return;
 const origin=sacrifice.destroyed;
 let targets:{id:string;cover:number}[];
 let healingTargetId:string|undefined;
 if(actionId===BLOOD_INFUSION&&(!Number.isSafeInteger(strike.nowSeconds)||strike.nowSeconds!<0||strike.nowSeconds!>Number.MAX_SAFE_INTEGER-60))return;
 if(actionId===LIFE_TAP){
  if(!('saveTargetId' in choice)||typeof choice.healTargetId!=='string'||!Number.isSafeInteger(strike.nowSeconds)||strike.nowSeconds!<0||strike.nowSeconds!>Number.MAX_SAFE_INTEGER-600)return;
  const heal=state.find(c=>c.id===choice.healTargetId&&!c.defeated);
  if(!heal||heal.side==='enemy'||heal.masterCombatantId||heal.companionKind||heal.mountedOnId||heal.mountedRiderId||state.some(c=>c.masterCombatantId===heal.id)||creatureDistanceFt(origin,heal)>30||checkCreatureLine(origin,heal,g.tileMap,30).blocked)return;
  // Missing or malformed timestamps cannot authorize another healing use.
  if(heal.conditions.some(c=>c.name==='Life Tap Immunity'&&!lifeTapElapsedCondition(c)))return;
  healingTargetId=heal.id;
 }
 if(recipe.shape==='single'){
  if(!('saveTargetId' in choice))return;
  const target=state.find(c=>c.id===choice.saveTargetId&&!c.defeated),projected=thrallCombatProjection(origin,owner);
  if(!target||!projected||actionId===LIFE_TAP&&target.level<0||creatureDistanceFt(origin,target)>recipe.distance||checkCreatureLine(origin,target,g.tileMap,recipe.distance).blocked||
  getTargetVisibilityState(projected,target,g.encounter,g.tileMap,strike.lightSources,strike.darknessZones).flatCheckDC>0)return;
  targets=[{id:target.id,cover:0}];
 }else{
  if('saveTargetId' in choice)return;
  const area=resolveSpellArea({targetType:recipe.shape,rangeFt:recipe.distance,areaRadiusFt:recipe.distance},origin,choice.aim,recipe.distance,g.encounter,g.tileMap,false);
  if(!area)return;
  // Other owned entities do not yet have an incoming damage/save authority.
  // Never silently omit one from an area effect. Likewise avoid inventing
  // a vertical volume for the current planar geometry.
  if(snapshot.thralls.some(t=>t.id!==origin.id&&occupiedSquareKeys(t).some(k=>area.cells.has(k))))return;
  const hit=spellAreaTargets(area,state,origin.id,true);
  if(hit.some(t=>(t.zFt??0)!==origin.zFt))return;
  targets=hit.map(t=>({id:t.id,cover:recipe.save==='reflex'?getAreaCoverBonus(t,origin.x,origin.y,g.tileMap):0}));
 }
 const switched='vitalityTargetIds' in choice?choice.vitalityTargetIds:undefined;
 if(switched!==undefined&&(actionId!==NECROTIC_BOMB||!ownsLifeDeathMastery(owner)||!Array.isArray(switched)||new Set(switched).size!==switched.length||switched.some(id=>!targets.some(t=>t.id===id))))return;
 const vitalityTargets=new Set(switched??[]);
 for(const row of targets){
  const t=state.find(c=>c.id===row.id)!;
  if(t.masterCombatantId||t.companionKind||t.mountedOnId||t.mountedRiderId||state.some(c=>c.masterCombatantId===t.id)||!Number.isSafeInteger(t.saves[recipe.save])||
   saveResponsePossible(t,{save:recipe.save,traits:spell.traits??[],magical:true,spell:true})||recipe.dice>0&&unresolvedDamageReaction(state,t.id,true,false))return;
 }
 const debit=planCastResources(owner,{actorId,optionKey:'f-'+spell.id,rank:Math.ceil(owner.level/2)});
 if(!debit.ok||debit.option.kind!=='focus'||debit.spell.publishedSpellSourceId!==actionId)return;
 const dc=resolveSpellDC(owner,caster[0].spellDC,'int',[],true).total;
 return {owner,targets,spell:debit.spell,dc,resources:debit.resources,snapshot,recipe,healingTargetId,vitalityTargets};
}

export function settleThrallSave(state:readonly Combatant[],actorId:string,actionId:string,choice:ThrallSaveChoice,occurrenceId:string,random:RandomSource,g?:GroundGeometry){
 const p=planThrallSave(state,actorId,actionId,choice,g);
 if(!p||!g)throw Error('Grave spell unavailable');
 const paid={...p.snapshot,combatants:state.map(c=>c.id===actorId?{...c,...p.resources}:c)};
 const destroyed=settleThrallDestruction(paid,[choice.sacrificeThrallId],g.encounter.id);
 if(!destroyed)throw Error('Grave spell sacrifice unavailable');
 let combatants=storeThrallSnapshot(destroyed);
 const roll=dieRollerFromRandom(random),recipe=p.recipe;
 const rank=p.spell.rank;
 // Area damage is rolled ONCE, with per-creature basic save scaling.
 const amount=recipe.dice?Array.from({length:recipe.dice*rank},()=>checkedDie(roll,recipe.sides)).reduce((a,b)=>a+b,0):0;
 const packets:DamagePacket[]=recipe.dice?[{amount,type:recipe.type}]:[];
 const baseSpell:SpellEntry=recipe.dice?{...p.spell,damageFormula:String(recipe.dice*rank)+'d'+recipe.sides,damageType:recipe.type}:p.spell;
 const checks:{targetId:string;save:SaveKey;check:ReturnType<typeof resolveSpellSave>;damage:number;hpDamage:number;damageType:string}[]=[];
 for(const row of p.targets){
  const target=combatants.find(c=>c.id===row.id)!;
  const damageType=p.vitalityTargets.has(row.id)?'vitality':recipe.type;
  const spell=damageType===recipe.type?baseSpell:{...baseSpell,damageType};
  if(target.defeated||spellEffectImmunity(target,spell,p.owner).length||isImmuneToSpell(target,spell,actorId,g.encounter.id))continue;
  const check=resolveSpellSave(p.owner,target,spell,recipe.save,checkedDie(roll,20),p.dc,row.cover?[{source:'area:cover',type:'circumstance',value:row.cover}]:[]);
  if(actionId===LIFE_TAP){
   const value=check.degree==='criticalSuccess'?0:check.degree==='success'?1:check.degree==='failure'?2:3;
   const now=g.strike!.nowSeconds!;
   combatants=combatants.map(c=>c.id===row.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',actorId)}:c);
   if(value){
    const before=combatants.find(c=>c.id===row.id)!;
    combatants=settleCombatConditionGrants(combatants,row.id,[{name:'Drained',value,sourceId:LIFE_TAP,applicationId:occurrenceId,expiresAtSeconds:now+60}]);
    const after=combatants.find(c=>c.id===row.id)!;
    const lost=Math.max(0,before.currentHp-after.currentHp);
    const recipient=combatants.find(c=>c.id===p.healingTargetId);
    if(lost&&recipient&&!recipient.defeated&&!recipient.conditions.some(c=>c.name==='Life Tap Immunity'&&(!lifeTapElapsedCondition(c)||c.expiresAtSeconds!>now))){
     const healed=applyCombatHealing(combatants,recipient.id,lost*2,{magical:true});
     combatants=healed.state;
     if(healed.restored>0)combatants=settleCombatConditionGrants(combatants,recipient.id,[{name:'Life Tap Immunity',sourceId:LIFE_TAP,applicationId:occurrenceId,expiresAtSeconds:now+600}]);
    }
   }
   checks.push({targetId:row.id,save:recipe.save,check,damage:0,hpDamage:0,damageType});continue;
  }
  if(actionId===BLOOD_INFUSION){
   combatants=combatants.map(c=>c.id===row.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',actorId)}:c);
   if(check.degree!=='criticalSuccess'){
    // Grant the recipient-owned suppression BEFORE the existing persistent
    // damage admission checks immunity. No immediate damage or dice roll.
    combatants=settleCombatConditionGrants(combatants,row.id,[{name:'Blood Infusion',sourceId:BLOOD_INFUSION,applicationId:occurrenceId,expiresAtSeconds:g.strike!.nowSeconds!+60}]);
    const formula=check.degree==='success'?String(rank):String(rank*(check.degree==='criticalFailure'?2:1))+'d6';
    combatants=settleSaveOutcome(combatants,{packets:[],conditions:[],persistent:[{formula,type:'bleed'}]},{originId:actorId,targetId:row.id,applicationId:occurrenceId,turnOwnerId:g.strike?.turnOwnerId,fallbackDamageType:'bleed',criticalDamage:false,magical:true,spell:true,damageSource:{magical:true,ghostTouch:false,materials:[]},tileMap:g.tileMap},roll).state;
   }
   checks.push({targetId:row.id,save:recipe.save,check,damage:0,hpDamage:0,damageType:'untyped'});continue;
  }
  // Vitality damage affects undead and creatures with void healing, not ordinary living targets.
  const targetPackets=damageType==='vitality'&&!target.voidHealing&&!target.traits?.includes('undead')?[]:packets.map(packet=>({...packet,type:damageType}));
  const outcome=resolveExplicitSaveOutcome(recipe.dice?basic:weight,check.degree,targetPackets,{originId:actorId,targetId:row.id,rank});
  const consumed=combatants.map(c=>c.id===row.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',actorId)}:c);
  const result=settleSaveOutcome(consumed,outcome,{originId:actorId,targetId:row.id,applicationId:occurrenceId,turnOwnerId:g.strike?.turnOwnerId,fallbackDamageType:damageType,criticalDamage:check.degree==='criticalFailure',magical:true,spell:true,damageSource:{magical:true,ghostTouch:false},tileMap:g.tileMap},roll);
  combatants=result.state;
  checks.push({targetId:row.id,save:recipe.save,check,damage:result.damage,hpDamage:result.hpDamage,damageType});
 }
 return {combatants,checks,damageType:recipe.type};
}
