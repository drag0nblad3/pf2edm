import {checkDegreeFor} from '../combat/unhurriedCheck';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import type {Combatant,DegreeOfSuccess,ConsumableItem,ConditionName,ConditionInstance} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {publishedBombItem} from '../../alchemistClass';
import {lookupEquipment} from '../../equipmentCompendium';
import {applyDegreeAdjustments,evaluateCheckDegree} from '../resolution/checks';
import {withinCreatureReach,isNear} from '../combat/gridGeometry';
import {checkCreatureLine,computeSquareLightLevel} from '../combat/visibility';
import {getEffectiveSave,resolveCombatSkillCheck,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import type {EffectDuration} from '../effects/durations';
import {persistentDamageType,persistentRecoveryDC,quenchingAutomaticAssistedRecovery,removePersistentDamageType,strongestPersistentConditions} from './persistentDamage';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {clericDeityBenefits} from './clericDomains';
import {computeReachableCells} from '../combat/reachability';
import {jumpLandSpeed} from '../combat/jumping';
import {absorbMagic} from './livingNexus';
import {FEYS_FORTUNE,ABSORB_MAGIC,ASSISTED_RECOVERY,COMFORTING_PRESENCE,VOICE_COLD_AS_DEATH,SNAP_OUT_OF_IT_AGENT,CHROMOTHERAPY,COMICAL_RECOVERY,ROLLING_LANDING,SANCTIFY_WATER,SCARE_TO_DEATH,BATTLE_CRY_CRIT,SPIT_TAKE,SPIT_TAKE_DRINK,TRICK_MAGIC_ITEM} from './skillFeatIds';
import {trickedItem} from '../spellcasting/itemActivators';
import {scrollCastOptions,wandCastOptions,wandUseKey} from '../spellcasting/scrollCasting';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {getLevelDC} from '../../pf2eRules';
import {adjacentConditionAllies,spitTargets,takeConditionResponse} from './conditionResponses';
import {projectGroundMove} from './groundMovement';
import {safeDelegatedMove,strideAnswered} from './delegatedTacticMovement';
import {getConditionValue,hasCondition,reduceLiveCondition,removeCondition} from '../combat/conditionState';
import {planSocialCheck,settleSocialCheck,socialDegree,socialTotal} from './nativeSocialChecks';
import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
import {unseenStateFor} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {ordinaryDemoralizeTarget,settleDemoralize,type DemoralizePolicy} from './combatDemoralize';
import {validEffectSaveOrigin} from '../effects/effectSaveOrigin';
import {validCounteractTarget} from '../effects/counteract';
import {rollSkillDie,skillFortune,spendCheckMisfortune} from '../combat/attackMisfortune';

/** What an action of the shared table (l4ClassFeatActions.ts) hands over to run. */
interface Run {
 readonly state:readonly Combatant[];readonly actor:Combatant;readonly target?:Combatant;readonly g:StrikeGeometry;readonly mode?:string;readonly lastStrike?:Combatant['lastActionStrike'];
 readonly roll:(sides:number)=>number;
 ask(key:string,options:readonly {key:string;label:string;value:string}[]):string;
 note(row:{detail:string;degree?:DegreeOfSuccess;targetId?:string}):void;
}
type Before=Omit<Run,'ask'|'note'|'roll'|'mode'>;
export interface SkillFeatAction {
 /** The new state, or why the action cannot be used. */
 run(r:Run):Combatant[]|string;
 modes?(r:Before):readonly {key:string;label:string}[];
 /** What to say when there is nothing to choose. */
 nothing?:string;
}
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const won=(d:DegreeOfSuccess)=>d==='success'||d==='criticalSuccess';
const clock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round??1,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})});
const respond=(r:Run,id:string)=>takeConditionResponse(r.actor,id,r.mode!=='skip',clock(r.g));
const useOrSkip=()=>[{key:'use',label:'Use the reaction'},{key:'skip',label:'Do not use it'}];

// ---- Chromotherapy (skill 2)
const COLORS:Readonly<Record<string,string>>={cold:'Red',electricity:'Orange',mental:'Yellow',bleed:'Green',fire:'Blue',acid:'Indigo',poison:'Violet'};
const curable=(target:Combatant|undefined)=>strongestPersistentConditions(target?.conditions??[]).map(persistentDamageType).filter(t=>Object.hasOwn(COLORS,t));
const chromotherapy:SkillFeatAction={
 nothing:'Choose an ally with persistent damage that colored light can treat',
 modes:r=>curable(r.target).map(t=>({key:t,label:COLORS[t]+' light: persistent '+t+' damage'})),
 run(r){
  const target=r.target!,type=r.mode!;
  if(!ownsLowLevelSource(r.actor,CHROMOTHERAPY,2,'Skill'))return 'Chromotherapy is not acquired';
  const lights=r.g.lightSources.filter(l=>l.attachedToCombatantId===r.actor.id&&l.brightRadiusFt>0);
  if(!lights.length)return 'You need a torch, lantern or other light source shedding bright light';
  if(computeSquareLightLevel(target.x,target.y,r.g.encounter,r.g.tileMap,r.g.lightSources.filter(l=>!lights.includes(l)),r.g.darknessZones)==='bright')return target.name+' stands in bright light that drowns out yours';
  if(computeSquareLightLevel(target.x,target.y,r.g.encounter,r.g.tileMap,lights,r.g.darknessZones)!=='bright')return target.name+' is outside the bright light of your light source';
  if(roundUseIssue(target,ASSISTED_RECOVERY,clock(r.g)))return target.name+' already had an assisted recovery this round';
  const helped=patch(r.state,target.id,c=>spendRoundUse(c,ASSISTED_RECOVERY,clock(r.g)));
  const cured=(c:Combatant)=>({...c,conditions:removePersistentDamageType(c.conditions,type)});
  if(quenchingAutomaticAssistedRecovery(target,type)){r.note({detail:'The persistent '+type+' damage ends',targetId:target.id});return patch(helped,target.id,cured);}
  const dc=persistentRecoveryDC(target,type,true),natural=r.roll(20);
  r.note({detail:COLORS[type]+' light: flat check '+natural+' vs DC '+dc+(natural>=dc?': the persistent '+type+' damage ends':': no recovery'),targetId:target.id});
  return natural>=dc?patch(helped,target.id,cured):helped;
 },
};

// ---- Spit-Take (skill 2)
const spitUsed=(actor:Combatant,g:StrikeGeometry)=>roundUseIssue(actor,SPIT_TAKE,clock(g));
function spit(r:Run,actor:Combatant,target:Combatant):Combatant[]{
 const natural=r.roll(20),dc=10+getEffectiveSave(target,'fortitude');
 const total=natural+resolveTargetedCombatSkillCheck(actor,'performance',target,'spit-take',[]).total,degree=evaluateCheckDegree(natural,total,dc);
 r.note({detail:'Performance '+total+' vs DC '+dc+' ('+target.name+')',degree,targetId:target.id});
 const immune:EffectDuration=r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+3600};
 const spent=patch(r.state,actor.id,()=>({...spendRoundUse(actor,SPIT_TAKE,clock(r.g)),sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId:target.id,sourceId:SPIT_TAKE,option:'immune'},immune)}));
 if(degree==='criticalFailure')return settleCombatConditionGrants(spent,actor.id,[{name:'Sickened',value:1}]);
 return won(degree)?settleCombatConditionGrants(spent,target.id,[{name:'Dazzled',sourceId:actor.id,durationRounds:degree==='criticalSuccess'?10:1,expiresOnId:actor.id,expiresAt:'start'}]):spent;
}
const heldWaterskin=(actor:Combatant)=>(actor.carriedItems??[]).some(i=>/waterskin/i.test(i.name)&&(actor.heldItemHands?.[i.id]??0)>0);
const spitTake:SkillFeatAction={run(r){
 const target=r.target!;
 if(!ownsLowLevelSource(r.actor,SPIT_TAKE,2,'Skill'))return 'Spit-Take is not acquired';
 if(spitUsed(r.actor,r.g))return 'Spit-Take is usable once per round';
 if(!heldWaterskin(r.actor))return 'Hold a waterskin. After you drink a potion or an elixir, Spit-Take is offered on its own';
 if(!spitTargets(r.actor,r.state).some(c=>c.id===target.id))return 'Choose an adjacent creature that is not immune to Spit-Take';
 return spit(r,r.actor,target);
}};
const spitDrink:SkillFeatAction={
 modes:r=>[...spitTargets(r.actor,r.state).map(c=>({key:c.id,label:'Spit it at '+c.name})),{key:'skip',label:'Swallow it'}],
 run(r){
  const taken=respond(r,SPIT_TAKE_DRINK);
  if(!taken)return 'Spit-Take follows drinking a potion or an elixir';
  const target=r.state.find(c=>c.id===r.mode);
  return r.mode==='skip'||!target||spitUsed(taken.actor,r.g)?patch(r.state,r.actor.id,()=>taken.actor):spit({...r,state:patch(r.state,r.actor.id,()=>taken.actor)},taken.actor,target);
 },
};

// ---- Sanctify Water (skill 2)
const WATERS={holy:'equipment:z9T4c1hXwOotsMCp',unholy:'equipment:EGhUorZhB7nV73Ev'} as const;
/** The adventurer's kit and pack hold a waterskin too. */
const waterOf=(c:Combatant)=>(c.carriedItems??[]).filter(i=>/waterskin|adventurer.s (?:kit|pack)/i.test(i.name));
const filled=(c:Combatant,itemId:string)=>!hasScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:c.id,sourceId:SANCTIFY_WATER,option:'poured:'+itemId});
function sanctifications(actor:Combatant):readonly ('holy'|'unholy')[]{
 const deities=(actor.spellcasters??[]).flatMap(s=>s.fontAcquisition?clericDeityBenefits(s.fontAcquisition.deityId)?.sanctification??[]:[]);
 return (['holy','unholy'] as const).filter(k=>actor.traits?.some(t=>t.trim().toLowerCase()===k)||deities.some(d=>d.toLowerCase()===k));
}
const waterBearers=(r:Before)=>r.state.filter(c=>c.side===r.actor.side&&!c.masterCombatantId&&!c.defeated&&(c.id===r.actor.id||withinCreatureReach(r.actor,c,5)&&!checkCreatureLine(r.actor,c,r.g.tileMap,5,true).blocked)&&waterOf(c).some(i=>filled(c,i.id)));
const sanctifyWater:SkillFeatAction={
 nothing:'You need a deity who allows holy or unholy sanctification, and a waterskin or adventurer’s kit in reach that you have not used yet',
 modes:r=>sanctifications(r.actor).flatMap(k=>waterBearers(r).map(c=>({key:k+':'+c.id,label:(k==='holy'?'Holy':'Unholy')+' water: '+(c.id===r.actor.id?'your own':c.name+'’s')}))),
 run(r){
  if(!ownsLowLevelSource(r.actor,SANCTIFY_WATER,2,'Skill'))return 'Sanctify Water is not acquired';
  const [kind,holderId]=[r.mode!.slice(0,r.mode!.indexOf(':')) as 'holy'|'unholy',r.mode!.slice(r.mode!.indexOf(':')+1)];
  const rank=effectiveCombatSkillRank(r.actor,'religion')??0,most=rank>=8?3:rank>=6?2:1;
  // The chosen bearer first, then whoever else is in reach.
  const waters=[...waterBearers(r)].sort((a,b)=>Number(b.id===holderId)-Number(a.id===holderId)).flatMap(c=>waterOf(c).filter(i=>filled(c,i.id)).map(i=>({c,i}))).slice(0,most);
  const made=publishedBombItem(lookupEquipment(WATERS[kind])!);
  if(!made||!waters.length)return 'No container of water in reach';
  const round=r.g.round??1,mine=r.state.findIndex(c=>c.id===r.actor.id);
  r.note({detail:waters.map(w=>w.c.name+' has '+made.name.toLowerCase()).join('; ')+' until the end of your next turn'});
  return waters.reduce<Combatant[]>((state,{c,i})=>patch(state,c.id,a=>{
   // It lasts until the end of the priest's next turn. Whoever acts after the priest has this round only.
   const later=c.id!==r.actor.id&&r.state.findIndex(x=>x.id===c.id)>mine;
   const water:ConsumableItem={...made,id:'sanctified-water:'+round+':'+i.id,quantity:1,usedThisSession:0,quickAlchemyExpiry:'end-next-turn',quickAlchemyRound:later?round-1:round};
   return {...a,consumables:[...a.consumables??[],water],sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:a.id,sourceId:SANCTIFY_WATER,option:'poured:'+i.id},{kind:'encounter',encounterId:r.g.encounter.id})};
  }),[...r.state]);
 },
};

// ---- Trick Magic Item (skill 1)
const TRADITION_SKILL={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'} as const;
type TrickSkill=typeof TRADITION_SKILL[keyof typeof TRADITION_SKILL];
/** Held scrolls and wands whose spell this creature could not cast, with the skills that fit the spell's lists. */
function trickable(actor:Combatant){
 const held=(id:string)=>(actor.heldItemHands?.[id]??0)>0,ready=new Set([...scrollCastOptions(actor).map(o=>o.scrollItemId),...wandCastOptions(actor).map(o=>o.wandItemId)]);
 const items=(actor.carriedItems??[]).filter(i=>held(i.id)).flatMap((link):{kind:'scroll'|'wand';id:string;name:string;spell:string;source?:string}[]=>{
  const stock=actor.consumables?.find(c=>c.id===link.consumableId&&c.category==='scroll'&&c.quantity>c.usedThisSession);
  return stock?.scrollSpell?[{kind:'scroll' as const,id:stock.id,name:stock.name,spell:stock.scrollSpell.name,source:stock.equipmentSourceId}]:
   link.wand&&!actor.daily?.innateUsed?.[wandUseKey(link.id)]?[{kind:'wand' as const,id:link.id,name:link.name,spell:link.wand.name,source:link.wand.equipmentSourceId}]:[];
 }).filter(i=>!ready.has(i.id)&&!['turn:','day:'].some(p=>hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId:actor.id,sourceId:TRICK_MAGIC_ITEM,option:p+i.id})));
 return items.flatMap(item=>{
  const level=item.source?lookupEquipment(item.source)?.l:undefined,lists=lookupCompendiumSpell(item.spell)?.tr??[];
  if(level===undefined)return [];
  return (Object.keys(TRADITION_SKILL) as (keyof typeof TRADITION_SKILL)[]).filter(t=>lists.includes(t)).map(t=>TRADITION_SKILL[t]).filter(s=>(effectiveCombatSkillRank(actor,s)??0)>=2).map(skill=>({...item,skill,level}));
 });
}
const trickKey=(t:{id:string;skill:TrickSkill})=>t.skill+':'+t.id;
const trickMagicItem:SkillFeatAction={
 nothing:'Hold a scroll or wand you cannot normally cast from, with a trained skill for its magic. A failed try closes it for the turn',
 modes:r=>trickable(r.actor).map(t=>({key:trickKey(t),label:t.name+' ('+t.spell+'): '+t.skill[0].toUpperCase()+t.skill.slice(1)+' DC '+getLevelDC(t.level)})),
 run(r){
  if(!ownsLowLevelSource(r.actor,TRICK_MAGIC_ITEM,1,'Skill'))return 'Trick Magic Item is not acquired';
  const item=trickable(r.actor).find(t=>trickKey(t)===r.mode);
  if(!item)return 'Hold a scroll or wand you cannot normally cast from, with a trained skill for its magic';
  const dc=getLevelDC(item.level),natural=r.roll(20),total=natural+resolveCombatSkillCheck(r.actor,item.skill,[],'rolled-skill').total,degree=checkDegreeFor(r.actor,natural,total,dc);
  r.note({detail:item.skill[0].toUpperCase()+item.skill.slice(1)+' '+total+' vs DC '+dc+(won(degree)?': you can cast '+item.spell+' from it until the end of your turn':degree==='criticalFailure'?': no more tries on it today':': try again next turn'),degree});
  if(won(degree))return patch(r.state,r.actor.id,c=>({...c,spellcasters:[...c.spellcasters??[],trickedItem(c,item.kind,item.id,effectiveCombatSkillRank(c,item.skill)??0)]}));
  const [option,duration]:[string,EffectDuration]=degree==='criticalFailure'?['day:'+item.id,{kind:'daily-preparations',actorId:r.actor.id}]:['turn:'+item.id,{kind:'turns',actorId:r.actor.id,boundary:'end',remaining:1}];
  return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:c.id,sourceId:TRICK_MAGIC_ITEM,option},duration)}));
 },
};

// ---- Comical Recovery (skill 1)
const comicalRecovery:SkillFeatAction={
 modes:useOrSkip,
 run(r){
  const taken=respond(r,COMICAL_RECOVERY);
  if(!taken)return 'Comical Recovery answers a skill check that knocks you prone';
  const {actor,mark}=taken,state=patch(r.state,actor.id,()=>actor);
  if(r.mode==='skip')return state;
  const dc=Number(mark.option),natural=r.roll(20),total=natural+resolveCombatSkillCheck(actor,'performance',[],'rolled-skill').total,degree=evaluateCheckDegree(natural,total,dc);
  r.note({detail:'Performance '+total+' vs DC '+dc+(won(degree)?': still standing':': prone'),degree});
  if(!won(degree))return state;
  const up=patch(state,actor.id,c=>({...c,conditions:c.conditions.filter(k=>k.name!=='Prone')}));
  const watching=degree==='criticalSuccess'?up.filter(c=>c.id!==actor.id&&!c.defeated&&isNear(actor,c,5)):[];
  if(!watching.length)return up;
  const picked=r.ask('laughs',[...watching.map(c=>({key:c.id,label:c.name+' cannot use reactions for 1 round',value:c.id})),{key:'nobody',label:'Nobody laughs',value:'nobody'}]);
  const laughing=watching.find(c=>c.id===picked);
  if(!laughing)return up;
  if(explicitEffectTraitImmunities(laughing,['emotion','mental'],'limited').length){r.note({detail:laughing.name+' is immune',targetId:laughing.id});return up;}
  r.note({detail:laughing.name+' cannot use reactions for 1 round',targetId:laughing.id});
  return settleCombatConditionGrants(up,laughing.id,[{name:'No Reactions',sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}]);
 },
};

// ---- Rolling Landing (skill 2)
function landingRoutes(r:Before){
 const a=r.actor,rank=effectiveCombatSkillRank(a,'acrobatics')??0,steps=new Set<string>();
 const routes=(mode:'step'|'stride',most:number)=>[...computeReachableCells(a,r.g.encounter,r.g.tileMap,[...r.state],mode)].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number),route=cell.cost<=most&&!steps.has(key)?safeDelegatedMove(r.state,a.id,mode,x,y,r.g,cell.path,true):undefined;
  if(route&&mode==='step')steps.add(key);
  return route?[{key,mode,route}]:[];
 });
 const speed=jumpLandSpeed(a,r.g.nowSeconds);
 return [...routes('step',Infinity),...(rank>=4?routes('stride',rank>=6?speed:Math.floor(speed/2)):[])];
}
const rollingLanding:SkillFeatAction={
 modes:r=>[...landingRoutes(r).map(({key,mode})=>({key,label:(mode==='step'?'Step':'Stride')+' to '+key})),{key:'skip',label:'Stay where you landed'}],
 run(r){
  const taken=respond(r,ROLLING_LANDING);
  if(!taken)return 'Rolling Landing answers landing unhurt from a fall of more than 5 feet';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const found=landingRoutes(r).find(p=>p.key===r.mode);
  if(!found)return 'You cannot roll there';
  r.note({detail:(found.mode==='step'?'Step':'Stride')+' to '+r.mode});
  const met=strideAnswered(state,r.actor.id,found.route,r.g,r.roll,ROLLING_LANDING);
  met.told.forEach(r.note);
  return met.state;
 },
};
// ---- Absorb Magic (Living Nexus)
const absorb:SkillFeatAction={
 modes:useOrSkip,
 run(r){
  const taken=respond(r,ABSORB_MAGIC);
  if(!taken)return 'Absorb Magic answers magic used within 30 feet';
  const {actor,mark}=taken;
  if(r.mode==='skip')return patch(r.state,actor.id,()=>actor);
  r.note({detail:'Overflowing for up to 1 minute',targetId:mark.targetId});
  return patch(r.state,actor.id,()=>absorbMagic(actor,mark.targetId,mark.option==='magic'?undefined:mark.option,r.g.nowSeconds));
 },
};
// ---- Fey's Fortune (Feybound)
const feysFortune:SkillFeatAction={
 run(r){
  const a=r.actor;
  if(!ownsPublishedFeat(a,FEYS_FORTUNE,['Feature']))return "Requires the Feybound background";
  if(a.daily?.classFeatureDailyUses?.includes(FEYS_FORTUNE))return "Fey's Fortune is spent for today";
  if(skillFortune(a))return 'Your next skill check already has a fortune effect';
  r.note({detail:'Your next skill check is rolled twice for the better result'});
  return patch(r.state,a.id,c=>({...c,daily:{...c.daily,classFeatureDailyUses:[...c.daily?.classFeatureDailyUses??[],FEYS_FORTUNE]},conditions:[...c.conditions,{name:"Fey's Fortune",sourceId:c.id}]}));
 },
};
/** Source-owned archetype skill activities retain their dedication and proficiency gates. */
const ownsArchetypeSkill=(actor:Combatant,id:string,level:number,dedication:string,dedicationLevel:number,skill:'medicine'|'intimidation')=>
 (ownsLowLevelSource(actor,id,level,'Skill')||ownsLowLevelSource(actor,id,level,'Archetype'))&&
 ownsLowLevelSource(actor,dedication,dedicationLevel,'Archetype')&&(effectiveCombatSkillRank(actor,skill)??0)>=6;

/** Transfer the actual condition value removed, not the number of source records.
 * The recipient condition owner handles independent grants and recovery locks. */
export function conditionTransfer(id:string,names:readonly ConditionName[]):SkillFeatAction{return {
 modes:useOrSkip,
 run(r){
  const taken=respond(r,id);
  if(!taken)return 'The condition reaction is no longer available';
  if(r.mode==='skip')return patch(r.state,r.actor.id,()=>taken.actor);
  const allies=adjacentConditionAllies(taken.actor,r.state,names).filter(c=>!explicitEffectTraitImmunities(c,['emotion','mental'],'limited',taken.actor).length);
  if(!allies.some(c=>c.id===taken.mark.targetId))return 'The triggering ally is no longer adjacent and affected';
  const counts=new Map<ConditionName,number>();
  let next=patch(r.state,taken.actor.id,()=>taken.actor);
  for(const ally of allies){
   const eased=settleCombatConditionList(ally,names.reduce((conditions,name)=>reduceLiveCondition(conditions,name,1,ally),ally.conditions));
   for(const name of names)counts.set(name,(counts.get(name)??0)+Math.max(0,getConditionValue(ally,name)-getConditionValue(eased,name)));
   next=patch(next,ally.id,()=>eased);
  }
  const grants=names.flatMap(name=>{
   const amount=counts.get(name)??0;
   return amount?[{name,value:getConditionValue(taken.actor,name)+amount,sourceId:id}]:[];
  });
  if(!grants.length)return 'No eligible adjacent condition can be reduced';
  r.note({detail:'Transferred '+grants.map(c=>c.name+' '+counts.get(c.name)).join(', ')+' from adjacent allies'});
  return settleCombatConditionGrants(next,taken.actor.id,grants);
 },
};}
// ---- Battle Cry (skill 7): the legendary reaction
const battleCry:SkillFeatAction={modes:useOrSkip,run(r){
 const taken=respond(r,BATTLE_CRY_CRIT);
 if(!taken)return 'Battle Cry answers your own critical hit';
 const state=patch(r.state,r.actor.id,()=>taken.actor),foe=state.find(c=>c.id===taken.mark.targetId);
 if(r.mode==='skip')return state;
 const plan=foe&&ordinaryDemoralizeTarget(taken.actor,foe,r.g.tileMap)?planSocialCheck(state,taken.actor,foe,'demoralize',{},r.g):undefined;
 if(!foe||!plan)return 'That foe cannot be Demoralized now';
 const natural=rollSkillDie(taken.actor,r.roll),degree=socialDegree(plan,natural);
 r.note({detail:'Demoralize '+socialTotal(plan,natural)+' vs Will DC '+plan.dc,degree,targetId:foe.id});
 return settleSocialCheck(state,plan,degree,[BATTLE_CRY_CRIT,r.actor.id,foe.id,r.g.round??1].join(':'),undefined,r.g.nowSeconds,r.g.turnOwnerId);
}};
// ---- Scare to Death (skill 15)
const LIFELESS=['construct','undead'];
const scareToDeath:SkillFeatAction={run(r){
 const a=r.actor,t=r.target!,is=(trait:string)=>!!t.traits?.some(x=>x.trim().toLowerCase()===trait);
 if(!ownsLowLevelSource(a,SCARE_TO_DEATH,15,'Skill')||(effectiveCombatSkillRank(a,'intimidation')??0)<8)return 'Requires Scare to Death and legendary Intimidation';
 if(LIFELESS.some(is))return t.name+' is not a living creature';
 if(creatureDistanceFt(a,t)>30||checkCreatureLine(a,t,r.g.tileMap,30).blocked||unseenStateFor(t,a)==='undetected'||unseenStateFor(a,t)==='undetected')return 'Choose a creature within 30 feet that you can sense and that can sense you';
 if(hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:t.id,sourceId:SCARE_TO_DEATH,option:'immune'})&&!a.sourceScopedEffects!.some(e=>e.sourceId===SCARE_TO_DEATH&&e.targetId===t.id&&e.duration.kind==='elapsed'&&r.g.nowSeconds!==undefined&&r.g.nowSeconds>=e.duration.expiresAtSeconds))return t.name+' is immune for 1 minute';
 if(explicitEffectTraitImmunities(t,['emotion','fear'],'limited',a).length)return t.name+' is immune to fear';
 const unheard=hasCondition(t,'Deafened')||!shareCreatureLanguage({...a,languages:a.languages??['Common']},t)?-4:0;
 const natural=rollSkillDie(a,r.roll),total=natural+resolveTargetedCombatSkillCheck(a,'intimidation',t,'scare-to-death',[{source:'Cannot hear or understand',type:'circumstance',value:unheard}]).total,dc=10+getEffectiveSave(t,'will');
 const tough=t.level>a.level,shifted=(degree:DegreeOfSuccess,shift:1|-1)=>tough?applyDegreeAdjustments(degree,[{source:'trait:incapacitation',shift}]).degree:degree;
 const degree=shifted(checkDegreeFor(a,natural,total,dc),-1);
 r.note({detail:'Intimidation '+total+' vs Will DC '+dc,degree,targetId:t.id});
 const lasts:EffectDuration=r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+60};
 const state=patch(r.state,a.id,c=>({...spendCheckMisfortune(c),sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:a.id,targetId:t.id,sourceId:SCARE_TO_DEATH,option:'immune'},lasts)}));
 const frighten=(value:number,flees=false)=>settleCombatConditionGrants(state,t.id,[{name:'Frightened',value,sourceId:a.id},...(flees?[{name:'Fleeing' as const,sourceId:a.id,durationRounds:1,expiresOnId:t.id,expiresAt:'end' as const}]:[])],{sourceId:a.id,applicationId:[SCARE_TO_DEATH,a.id,t.id,r.g.round??1].join(':')});
 if(degree==='criticalFailure')return state;
 if(degree!=='criticalSuccess')return frighten(degree==='success'?2:1);
 const saveDc=10+resolveCombatSkillCheck(a,'intimidation').total,die=r.roll(20),saved=die+getEffectiveSave(t,'fortitude'),save=shifted(evaluateCheckDegree(die,saved,saveDc),1);
 const dies=save==='criticalFailure'&&!explicitEffectTraitImmunities(t,['death'],'limited',a).length;
 r.note({detail:'Fortitude '+saved+' vs DC '+saveDc+(dies?': '+t.name+' dies of fright':''),degree:save,targetId:t.id});
 return dies?patch(state,t.id,c=>({...c,currentHp:0,tempHp:0,defeated:true,actionsRemaining:0,quickenedAction:false,reactionAvailable:false})):frighten(2,true);
}};
const audibleThreat:DemoralizePolicy={audible:true,ignoreLanguage:true};
function vocalThreat(id:string,dedication:string):SkillFeatAction{return {run(r){
 const a=r.actor,t=r.target;
 if(!ownsArchetypeSkill(a,id,7,dedication,6,'intimidation'))return 'Requires the published feat, dedication and master Intimidation';
 if(hasCondition(a,'Fatigued')||hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:a.id,sourceId:id,option:'cooldown'}))return 'You must not be fatigued, and must wait until the end of your next turn';
 if(!t||!ordinaryDemoralizeTarget(a,t,r.g.tileMap,30,[],audibleThreat))return 'Choose an eligible enemy in range that can hear you';
 const result=settleDemoralize(r.state,a.id,t.id,rollSkillDie(a,r.roll),id+':'+(r.g.round??1)+':'+t.id,0,audibleThreat);
 let next=result.state;
 if(result.check.degree==='criticalSuccess')next=settleCombatConditionGrants(next,t.id,[{name:'Stunned',value:t.traits?.some(x=>x.toLowerCase()==='undead')?2:1,sourceId:a.id}]);
 const duration:EffectDuration={kind:'turns',actorId:a.id,boundary:'end',remaining:2};
 next=patch(next,a.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:a.id,targetId:a.id,sourceId:id,option:'cooldown'},duration)}));
 r.note({detail:'Intimidation '+result.check.total+' vs Will DC '+result.check.dc,degree:result.check.degree,targetId:t.id});
 return settleCombatConditionGrants(next,a.id,[{name:'Fatigued',sourceId:id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}]);
}};}

/** A condition remedy must know the actual causing effect's DC. If equally
 * strong grants disagree or the duration cannot be extended, fail closed. */
const originatingDC=(c:ConditionInstance)=>validEffectSaveOrigin(c.effectSave)?c.effectSave.dc:validCounteractTarget(c.counteractTarget)?c.counteractTarget.dc:undefined;
function remedyChoices(target:Combatant|undefined,names:readonly ConditionName[]){
 if(!target)return [];
 return names.flatMap(name=>{
  const value=getConditionValue(target,name);
  if(!value)return [];
  const grants=target.conditions.filter(c=>c.name===name);
  // Do not override affliction stages, sustained grants or duration-only Stunned.
  if(grants.some(c=>c.affliction||c.afflictionGrant||c.sustainClock||name==='Stunned'&&c.value===undefined||
   name==='Fascinated'&&(c.durationRounds===undefined||c.expiresAtSeconds!==undefined)))return [];
  const dcs=new Set(grants.map(originatingDC));
  const dc=originatingDC(grants[0]);
  return dc!==undefined&&dcs.size===1?[{name,dc}]:[];
 });
}
export function conditionRemedy(id:string,dedication:string,names:readonly ConditionName[]):SkillFeatAction{return {
 nothing:'Choose an adjacent ally with a supported condition and a recorded source DC',
 modes:r=>remedyChoices(r.target,names).map(c=>({key:c.name,label:c.name+' (DC '+c.dc+')'})),
 run(r){
  if(!ownsArchetypeSkill(r.actor,id,8,dedication,2,'medicine'))return 'Requires the published feat, dedication and master Medicine';
  const t=r.target;
  if(!t||t.id===r.actor.id||t.side!==r.actor.side||t.defeated||!withinCreatureReach(r.actor,t,5)||checkCreatureLine(r.actor,t,r.g.tileMap,5,true).blocked)return 'Choose an adjacent ally';
  const remedy=remedyChoices(t,names).find(c=>c.name===r.mode);
  if(!remedy)return 'The actual effect DC is unavailable or the condition is not eligible';
  const {name,dc}=remedy,natural=rollSkillDie(r.actor,r.roll),total=natural+resolveCombatSkillCheck(r.actor,'medicine',[],'rolled-skill','snap-out-of-it').total;
  const degree=checkDegreeFor(r.actor,natural,total,dc);
  let conditions=t.conditions;
  if(won(degree))conditions=name==='Fascinated'?removeCondition(conditions,name):reduceLiveCondition(conditions,name,degree==='criticalSuccess'?2:1,t);
  if(degree==='criticalFailure')conditions=conditions.map(c=>c.name!==name?c:name==='Fascinated'?{...c,durationRounds:c.durationRounds!+1}:{...c,value:(c.value??1)+1});
  r.note({detail:'Medicine '+total+' vs DC '+dc+' ('+name+')',degree,targetId:t.id});
  return patch(patch(r.state,r.actor.id,spendCheckMisfortune),t.id,c=>settleCombatConditionList(c,conditions));
 },
};}

export const SKILL_FEAT_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [COMFORTING_PRESENCE]:conditionTransfer(COMFORTING_PRESENCE,['Frightened','Stupefied']),
 [VOICE_COLD_AS_DEATH]:vocalThreat(VOICE_COLD_AS_DEATH,'feats:H86VNC6cNWhBI8Ed'),
 [SNAP_OUT_OF_IT_AGENT]:conditionRemedy(SNAP_OUT_OF_IT_AGENT,'feats:QnB5ArlO4wlRXQ2E',['Fascinated','Frightened','Stunned','Stupefied']),
 [CHROMOTHERAPY]:chromotherapy,[SPIT_TAKE]:spitTake,[SPIT_TAKE_DRINK]:spitDrink,[SANCTIFY_WATER]:sanctifyWater,[SCARE_TO_DEATH]:scareToDeath,[BATTLE_CRY_CRIT]:battleCry,[TRICK_MAGIC_ITEM]:trickMagicItem,[COMICAL_RECOVERY]:comicalRecovery,[ROLLING_LANDING]:rollingLanding,[ABSORB_MAGIC]:absorb,[FEYS_FORTUNE]:feysFortune,
};
