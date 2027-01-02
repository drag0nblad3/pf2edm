import type {Combatant,DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import type {TimedGrant} from '../../compendium/compiledSpells';
import type {SkillFeatAction} from './skillFeatActions';
import {membersOf} from '../../compendium/compiledSpells';
import {rageDamageProfile} from '../../playerBarbarianRules';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../../pf2eClassProgression';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ANALYZE_WEAKNESS,BULLSEYE,ONCE_A_RAGE,SPIRITS_INTERFERENCE} from '../combat/levelSixClassFeats';
import {getConditionValue,hasCondition,reduceLiveCondition} from '../combat/conditionState';
import {canPlaceFootprint,creatureDistanceFt,creatureSizeRank,getTileElevationFt,isNear} from '../combat/gridGeometry';
import {identifiedByRecall} from '../combat/recallKnowledge';
import {applySizeSpellPlan,planSizeSpell} from '../combat/sizeEffects';
import {resolveRolledEffectSave,resolveTargetedCombatSkillCheck,resolveWillDefenseDC} from '../combat/statistics';
import {checkCreatureLine} from '../combat/visibility';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import {evaluateCheckDegree,randomFromRoll} from '../resolution/checks';
import {availableHands} from '../../playerEquipmentRules';
import {strikePilotIssues} from './atomicStrike';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatDamage} from './combatDamage';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {heldBy} from './conditionDependencies';
import {rageInstinctText} from './dedicationCombatEffects';
import {safeMoveOptions} from './delegatedTacticMovement';
import {projectGroundMove} from './groundMovement';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {maneuverAtOnce} from './ordinaryAthleticsActions';
import {strikeAtOnce} from './manipulateReactionDriver';
import {rogueSneakAttackWeaponEligible,sneakAttackProfile} from './sneakAttack';

/** One-off actions of fighter, barbarian and rogue feats, run from the shared
 * action table (l4ClassFeatActions.ts). Each entry follows its printed text. */
type Run=Parameters<SkillFeatAction['run']>[0];
type Before=Pick<Run,'state'|'actor'|'g'>;
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const owns=(a:Combatant,id:string)=>ownsPublishedFeat(a,id,['Class','Archetype']);
const need=(r:Before,id:string,name:string)=>!owns(r.actor,id)?name+' is not acquired':undefined;
const raging=(r:Before,id:string,name:string)=>need(r,id,name)??(hasCondition(r.actor,'Raging')?undefined:'You must be raging');
const label=(degree:DegreeOfSuccess)=>degree==='criticalSuccess'?0:degree==='success'?.5:degree==='failure'?1:2;

/** A basic save against the actor's class DC. */
export function basicSave(r:Pick<Run,'actor'|'g'|'roll'|'note'>,state:readonly Combatant[],targetId:string,save:SaveKey,amount:number,type:string,traits:readonly string[]):Combatant[]{
 const target=state.find(c=>c.id===targetId)!,dc=r.actor.classDC??10+r.actor.level;
 const rolled=resolveRolledEffectSave(target,save,r.roll(20),dc,traits,[],undefined,{damaging:true,originId:r.actor.id,allCombatants:state});
 const dealt=Math.floor(amount*label(rolled.degree));
 r.note({detail:target.name+' '+save+' '+rolled.rollTotal+' vs DC '+dc+': '+dealt+' '+type+' damage',degree:rolled.degree,targetId});
 return dealt?applyCombatDamage([...state],{targetId,rawDamage:dealt,damageType:type,isCrit:false,extra:{attackerId:r.actor.id,criticalAttack:false,nowSeconds:r.g.nowSeconds,damageSource:{directEffectTraits:[...traits]}}},r.g.turnOwnerId??r.actor.id,r.roll).state:[...state];
}
const oncePerRage=(r:Before,id:string)=>!!r.actor.sourceScopedEffects?.some(e=>e.ownerId===r.actor.id&&e.sourceId===id&&e.option.split(':')[0]===ONCE_A_RAGE);
const spendRage=(state:readonly Combatant[],r:Run,id:string,more='')=>patch(state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],
 {ownerId:c.id,sourceId:id,targetId:c.id,option:ONCE_A_RAGE+(more?':'+more:'')},{kind:'encounter',encounterId:r.g.encounter.id})}));
const whileRaging={expiresWhileCondition:'Raging' as const};

/** Giant's Stature: Large, 5 feet more reach and clumsy 1 until the rage ends. */
const GIANTS_STATURE='feats:W21jKAcG0GtEtBiK';
const giantsStature:SkillFeatAction={run(r){
 const no=raging(r,GIANTS_STATURE,"Giant's Stature");
 if(no)return no;
 if(creatureSizeRank(r.actor.size)>creatureSizeRank('Medium'))return 'You must be Medium or smaller';
 const plan=planSizeSpell(r.state,r.actor,[r.actor.id],'Large',{encounter:r.g.encounter,tileMap:r.g.tileMap});
 if(!plan.ok)return plan.reason;
 const grown=plan.changes.get(r.actor.id);
 if(!grown)return 'You cannot grow here';
 const {durationRounds:_,expiresOnId:_id,expiresAt:_at,...lasting}=grown.condition;
 const condition={...lasting,applicationId:GIANTS_STATURE,...whileRaging,sizeChange:{...lasting.sizeChange!,reachBonusFt:5,meleeDamageBonus:0}};
 r.note({detail:'Large, with 5 feet more reach and clumsy 1, until the rage ends'});
 return settleCombatConditionGrants(applySizeSpellPlan(r.state,{ok:true,changes:new Map([[r.actor.id,{...grown,condition}]])}),r.actor.id,[{name:'Clumsy',value:1,sourceId:r.actor.id,applicationId:GIANTS_STATURE,...whileRaging}]);
}};

const INNER_STRENGTH='feats:OY1Ewg0dbCp52Hl5';
const innerStrength:SkillFeatAction={run(r){
 const no=raging(r,INNER_STRENGTH,'Inner Strength'),value=getConditionValue(r.actor,'Enfeebled');
 if(no||!value)return no??'You are not enfeebled';
 r.note({detail:'Enfeebled '+value+' becomes '+(value-1)});
 return patch(r.state,r.actor.id,c=>({...c,conditions:reduceLiveCondition(c.conditions,'Enfeebled',1,c)}));
}};

/** Spirits' Interference: what the spirits do to ranged attacks is read where those are rolled (levelSixClassFeats.ts). */
const spiritsInterference:SkillFeatAction={run(r){
 const no=raging(r,SPIRITS_INTERFERENCE,"Spirits' Interference");
 if(no||oncePerRage(r,SPIRITS_INTERFERENCE))return no??'The spirits already protect you';
 r.note({detail:'Ranged attacks against you need a DC 5 flat check until the rage ends'});
 return spendRage(r.state,r,SPIRITS_INTERFERENCE);
}};

/** Animalistic Brutality: one weapon trait for the animal's attack until the rage ends. */
const ANIMALISTIC_BRUTALITY='feats:L1fnOLZQX68kTmHF';
const lendable=(a:Combatant)=>['backswing','forceful','parry','razing','sweep'].filter(t=>a.weapons.some(w=>w.bestialRageAttack&&!w.traits.includes(t)));
const animalisticBrutality:SkillFeatAction={
 nothing:'You have no unarmed attack from your bestial rage',
 modes:r=>lendable(r.actor).map(key=>({key,label:key[0].toUpperCase()+key.slice(1)})),
 run(r){
  const no=raging(r,ANIMALISTIC_BRUTALITY,'Animalistic Brutality');
  if(no||oncePerRage(r,ANIMALISTIC_BRUTALITY))return no??'Already used during this rage';
  if(!r.mode||!lendable(r.actor).includes(r.mode))return 'Choose a trait for your bestial attack';
  r.note({detail:'Your bestial attack gains '+r.mode+' until the rage ends'});
  return patch(spendRage(r.state,r,ANIMALISTIC_BRUTALITY,r.mode),r.actor.id,c=>({...c,weapons:c.weapons.map(w=>w.bestialRageAttack&&!w.traits.includes(r.mode!)?{...w,traits:[...w.traits,r.mode!]}:w)}));
 },
};

const RENEWED_VIGOR='feats:3hhCDWPm021hvicR';
const renewedVigor:SkillFeatAction={run(r){
 const no=raging(r,RENEWED_VIGOR,'Renewed Vigor'),amount=(r.actor.attacksThisTurn>0?r.actor.level:Math.floor(r.actor.level/2))+(r.actor.conMod??0);
 if(no||amount<=r.actor.tempHp)return no??'You already have as many temporary Hit Points';
 r.note({detail:amount+' temporary Hit Points until the rage ends'});
 return patch(r.state,r.actor.id,c=>({...grantCombatTemporaryHp(c,amount,'rage:'+c.id,true,{name:'Raging'}),rageTempHp:true}));
}};

/** Thrash: Strength, weapon specialization and rage damage to a creature you hold. */
const THRASH='feats:rMPL11JRcmlutvRi';
/** What raging adds to an unarmed blow, whatever the instinct turns it into. */
const rageDamage=(a:Combatant)=>/animal instinct/i.test(rageInstinctText(a))?a.level>=15?12:a.level>=7?5:2:rageDamageProfile(a.level,rageInstinctText(a),false,a.rageDamageMode,a.rageDamageType).damage;
const thrash:SkillFeatAction={run(r){
 const no=raging(r,THRASH,'Thrash'),held=r.target;
 if(no||!held||!held.conditions.some(k=>heldBy(k,r.actor.id)))return no??'You must have the creature grabbed or restrained';
 const name=r.actor.className??'',rank=getClassWeaponRank(name,r.actor.level,'unarmed','brawling',undefined,r.actor.playerSubclass);
 return basicSave(r,r.state,held.id,'fortitude',Math.max(0,r.actor.playerAttributes?.str??0)+getWeaponSpecializationBonus(name,r.actor.level,rank)+rageDamage(r.actor),'bludgeoning',[]);
}};

/** Share Rage: an ally rages too, and can still concentrate. */
const SHARE_RAGE='feats:vayNZR1bTzU1oUa3';
const shareRage:SkillFeatAction={run(r){
 const no=raging(r,SHARE_RAGE,'Share Rage'),ally=r.target;
 if(no)return no;
 if(oncePerRage(r,SHARE_RAGE))return 'Already used during this rage';
 if(!ally||ally.id===r.actor.id||!isNear(r.actor,ally,30))return 'Choose an ally within 30 feet';
 if(hasCondition(ally,'Raging'))return ally.name+' is already raging';
 const hp=Math.max(0,ally.level+(ally.conMod??0));
 r.note({detail:ally.name+' rages for 1 minute: '+hp+' temporary Hit Points and more melee damage',targetId:ally.id});
 const by={sourceId:r.actor.id,applicationId:SHARE_RAGE};
 const given=settleCombatConditionGrants(spendRage(r.state,r,SHARE_RAGE),ally.id,[{name:'Raging',durationRounds:10,expiresAt:'start',expiresOnId:ally.id,...by},{name:'Moment of Clarity',...whileRaging,...by}]);
 return patch(given,ally.id,c=>hp>=c.tempHp?{...grantCombatTemporaryHp(c,hp,'rage:'+c.id,true,{name:'Raging'}),rageTempHp:true}:c);
}};

/** Friendly Toss: throw an adjacent ally up to 30 feet; they land on their feet and may Strike with a reaction. */
const FRIENDLY_TOSS='feats:V9kShXu84NlORfcg';
const landings=(r:Before&{target?:Combatant})=>{
 const ally=r.target;
 if(!ally)return [];
 const out:{key:string;x:number;y:number}[]=[];
 for(let x=Math.max(0,r.actor.x-7);x<=Math.min(r.g.encounter.gridWidth-1,r.actor.x+7);x++)for(let y=Math.max(0,r.actor.y-7);y<=Math.min(r.g.encounter.gridHeight-1,r.actor.y+7);y++){
  const there={...ally,x,y,zFt:getTileElevationFt(x,y,r.g.tileMap)};
  if((x!==ally.x||y!==ally.y)&&creatureDistanceFt(r.actor,there)<=30&&canPlaceFootprint(there,r.g.encounter,r.g.tileMap,r.state)&&!checkCreatureLine(r.actor,there,r.g.tileMap,30).blocked)out.push({key:x+','+y,x,y});
 }
 return out;
};
const friendlyToss:SkillFeatAction={
 nothing:'There is nowhere to throw them',
 modes:r=>landings(r).map(({key})=>({key,label:'Throw them to '+key})),
 run(r){
  const no=raging(r,FRIENDLY_TOSS,'Friendly Toss'),ally=r.target;
  if(no)return no;
  if(!ally||ally.id===r.actor.id||ally.mountedOnId||ally.mountedRiderId||!isNear(r.actor,ally,5)||creatureSizeRank(ally.size)>creatureSizeRank(r.actor.size))return 'Choose an adjacent ally of your size or smaller';
  if(availableHands(r.actor)<1)return 'You need a free hand';
  const spot=landings(r).find(l=>l.key===r.mode);
  if(!spot)return 'Choose an open square within 30 feet';
  r.note({detail:ally.name+' lands at '+spot.key,targetId:ally.id});
  const thrown=patch(r.state,ally.id,c=>({...c,x:spot.x,y:spot.y,zFt:getTileElevationFt(spot.x,spot.y,r.g.tileMap)}));
  const blows=thrown.filter(c=>c.side!==ally.side&&!c.defeated).flatMap(foe=>ally.weapons.filter(w=>!w.isRanged&&!strikePilotIssues(thrown,ally.id,foe.id,w.id,r.g,'reaction',0).length)
   .map(w=>({key:foe.id+':'+w.id,label:ally.name+' Strikes '+foe.name+' with '+w.name,value:foe.id+':'+w.id,foe,w})));
  const pick=blows.length?r.ask('friendly-toss',[...blows.map(({key,label,value})=>({key,label,value})),{key:'none',label:ally.name+' keeps their reaction',value:'none'}]):'none',blow=blows.find(b=>b.value===pick);
  if(!blow)return thrown;
  const hit=strikeAtOnce(thrown,{attackerId:ally.id,targetId:blow.foe.id,weaponId:blow.w.id},{id:FRIENDLY_TOSS+':'+ally.id,rootId:FRIENDLY_TOSS},r.g,randomFromRoll(r.roll)),check=hit.changes.find(c=>c.type==='strike.check');
  r.note({detail:ally.name+': '+blow.w.name+' '+(check?.data.total??'')+' vs AC '+(check?.data.ac??''),degree:check?.data.degree as DegreeOfSuccess|undefined,targetId:blow.foe.id});
  return hit.state;
 },
};

const thisTurn=(a:Combatant)=>({kind:'turns' as const,actorId:a.id,boundary:'end' as const,remaining:1});
/** Analyze Weakness: what it adds is read by the Strike (levelSixClassFeats.ts). */
const analyzeWeakness:SkillFeatAction={run(r){
 const no=need(r,ANALYZE_WEAKNESS,'Analyze Weakness'),foe=r.target!;
 if(no)return no;
 if(!identifiedByRecall(foe,r.actor.id))return 'You must have identified the creature with Recall Knowledge';
 r.note({detail:'Your next sneak attack on '+foe.name+' this turn deals more precision damage',targetId:foe.id});
 return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect((c.sourceScopedEffects??[]).filter(e=>e.sourceId!==ANALYZE_WEAKNESS),{ownerId:c.id,sourceId:ANALYZE_WEAKNESS,targetId:foe.id,option:'studied'},thisTurn(c))}));
}};

const bullseye:SkillFeatAction={run(r){
 const no=need(r,BULLSEYE,'Bullseye');
 if(no)return no;
 if(!r.actor.weapons.some(w=>w.isRanged&&w.traits.some(t=>/^thrown\b/i.test(t.trim()))))return 'You have no thrown weapon';
 r.note({detail:'Your next thrown Strike this turn has +1 and ignores concealment and most cover'});
 return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,sourceId:BULLSEYE,targetId:c.id,option:'aimed'},thisTurn(c))}));
}};

/** Twist the Knife: persistent bleed for a melee Strike that dealt sneak attack damage. */
const TWIST='feats:5Jc2ySGLVi053qpz';
const twistTheKnife:SkillFeatAction={run(r){
 const no=need(r,TWIST,'Twist the Knife'),last=r.lastStrike,w=r.actor.weapons.find(x=>x.id===last?.weaponId),foe=r.target!,dice=sneakAttackProfile(r.actor).count;
 if(no)return no;
 if(!last?.hit||!last.offGuard||last.targetId!==foe.id||!w||w.isRanged||!dice||!rogueSneakAttackWeaponEligible(r.actor,w,w.damageDie))return 'Your last action must be a melee Strike that dealt sneak attack damage to this creature';
 r.note({detail:dice+' persistent bleed damage',targetId:foe.id});
 return settleCombatConditionGrants([...r.state],foe.id,[{name:'Persistent Damage',damageFormula:String(dice),damageType:'bleed'}],{sourceId:r.actor.id,applicationId:TWIST});
}};

/** Watch Your Back: Intimidation against a Will DC; worse Will saves against fear for a minute. */
const WATCH='feats:zZCyJhsaugHB6mZW';
const fearful:readonly TimedGrant[]=[{kind:'modifier',selectors:['will'],type:'status',value:-2,traits:['fear']}];
const watchYourBack:SkillFeatAction={run(r){
 const no=need(r,WATCH,'Watch Your Back'),foe=r.target!;
 if(no)return no;
 if((r.actor.skillRanks?.intimidation??0)<2)return 'You must be trained in Intimidation';
 if(!isNear(r.actor,foe,30)||checkCreatureLine(r.actor,foe,r.g.tileMap,30).blocked)return 'Choose a creature within 30 feet';
 const natural=r.roll(20),total=natural+resolveTargetedCombatSkillCheck(r.actor,'intimidation',foe,'watch-your-back').total,dc=resolveWillDefenseDC(foe,'coerce'),degree=evaluateCheckDegree(natural,total,dc);
 r.note({detail:'Intimidation '+total+' vs Will DC '+dc,degree,targetId:foe.id});
 return degree!=='success'&&degree!=='criticalSuccess'?[...r.state]:applyLiveCompiledEffect([...r.state],{source:{id:WATCH,kind:'feat',name:'Watch Your Back',origin:'feat'},duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},members:fearful.flatMap((g,i)=>membersOf(WATCH,g,i))},
  {id:[WATCH,r.actor.id,foe.id,r.g.round??1,r.actor.actionsRemaining].join(':'),originId:r.actor.id,recipientId:foe.id,encounterId:r.g.encounter.id,turnOwnerId:r.g.turnOwnerId??r.actor.id,nowSeconds:r.g.nowSeconds});
}};

/** Tactical Entry: a Stride nobody can answer, before any enemy has acted. */
const TACTICAL_ENTRY='feats:MhoGCLKI5zxQ4SFD';
// Walking into the open ends being hidden, as with any Stride.
const inTheOpen=(r:Before)=>patch([...r.state],r.actor.id,c=>({...c,conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')}));
const entries=(r:Before)=>safeMoveOptions(inTheOpen(r),r.actor.id,r.g,true);
const tacticalEntry:SkillFeatAction={
 nothing:'You have no room to Stride',
 modes:r=>entries(r).map(p=>({key:p.x+','+p.y,label:'Stride to '+p.x+','+p.y})),
 run(r){
  const no=need(r,TACTICAL_ENTRY,'Tactical Entry');
  if(no)return no;
  const use={ownerId:r.actor.id,sourceId:TACTICAL_ENTRY,targetId:r.actor.id,option:'used'};
  if(r.actor.initiativeStatistic!=='stealth')return 'You must have rolled Stealth for initiative';
  if((r.g.round??1)!==1||r.g.turnOwnerId!==r.actor.id||r.actor.actionsRemaining<3||hasScopedEffect(r.actor.sourceScopedEffects??[],use)||r.state.some(c=>c.side!==r.actor.side&&c.initiative>=r.actor.initiative))return 'Use it before you or any enemy has acted';
  const route=entries(r).find(p=>p.x+','+p.y===r.mode);
  if(!route)return 'Choose a square to Stride to';
  r.note({detail:'Strides to '+r.mode+' without triggering reactions'});
  return patch(projectGroundMove(inTheOpen(r),r.actor.id,route,{encounter:r.g.encounter,tileMap:r.g.tileMap,strike:r.g}),r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],use,{kind:'encounter',encounterId:r.g.encounter.id})}));
 },
};

/** Sly Disarm: Thievery instead of Athletics, and a foe caught off-guard by the next attack this turn. */
const SLY_DISARM='feats:C9QVzHuUznMfFQ7C';
const slyDisarm:SkillFeatAction={run(r){
 const no=need(r,SLY_DISARM,'Sly Disarm'),foe=r.target!;
 if(no)return no;
 const attempt=maneuverAtOnce(r.state,r.actor.id,foe.id,'disarm',SLY_DISARM,r.g,randomFromRoll(r.roll));
 if(!attempt)return 'You need a free hand and a creature in reach that holds a weapon';
 const done=attempt.roll(),degree=done.data.degree as DegreeOfSuccess;
 r.note({detail:'Thievery '+(done.data.total??'')+' vs Reflex DC '+done.data.dc,degree,targetId:foe.id});
 return degree!=='success'&&degree!=='criticalSuccess'?done.state:settleCombatConditionGrants(done.state,foe.id,[{name:'Item Effect',nextAttack:{offGuard:true,attackerId:r.actor.id},durationRounds:1,expiresOnId:r.actor.id,expiresAt:'end'}],{sourceId:r.actor.id,applicationId:SLY_DISARM+':'+r.actor.id});
}};

export const RAGE_AND_STUDY_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [GIANTS_STATURE]:giantsStature,
 [INNER_STRENGTH]:innerStrength,
 'feats:hjApw8AvYVuqQk2W':spiritsInterference,
 [ANIMALISTIC_BRUTALITY]:animalisticBrutality,
 [RENEWED_VIGOR]:renewedVigor,
 [THRASH]:thrash,
 [SHARE_RAGE]:shareRage,
 [FRIENDLY_TOSS]:friendlyToss,
 'feats:3PHHiZjX16Dwyt65':analyzeWeakness,
 'feats:0XGLdVbEIISOOuuO':bullseye,
 [SLY_DISARM]:slyDisarm,
 [TWIST]:twistTheKnife,
 [WATCH]:watchYourBack,
 [TACTICAL_ENTRY]:tacticalEntry,
};
