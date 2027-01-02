import {ownsKineticistL8Feat,reactionImpulseReady} from './classFeatsL4Kineticist';
import {kineticAuraRadiusFt} from './kineticistAuraJunctions';
import {OVERFLOW_USE} from './kineticistJunctions';
import {MIRROR_ADEPT_ID,mirrorSelvesBeside,mirrorShatterDamage,mirrorSpace,ownsMirrorAdept} from '../effects/mirrorSelf';
import type {Combatant,ConditionName,SpellcasterProfile,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {exclusiveScopedEffect,hasScopedEffect,removeScopedSource,replaceExclusiveScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {duelingParryBonus} from '../../playerRules';
import {undoDrain} from './combatHealing';
import {cannotAct,getConditionValue,hasCondition,reduceLiveCondition,unseenStateFor} from '../combat/conditionState';
import {creatureSizeRank,isNear} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {sizeEffect} from '../combat/sizeEffects';
import {roundUseIssue,type AbilityClock} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {bestialRageActive} from './bestialRage';
import {combatImmunityClock,sourceImmunityBlocks} from './combatSourceImmunity';
import {FOOLED,KEEP_UP_APPEARANCES} from './keptAppearances';
import {THEORETICAL_ACUMEN} from './theoreticalAcumen';
import {ownsFeed} from './wispAbilities';
import {exploitsFrightened} from '../imports/enemyEphemeralOffGuard';
import {REASSURING_PRESENCE} from './socialSkillSourceIds';
import {nearMagic,ownsLivingNexus} from './livingNexus';
import {CLAW_SNAG,DISARMING_BLOCK,DISARMING_INTERCEPT,ESCAPE_ANSWER,FIGHT_OR_FLIGHT,GRABBED_ANSWER,TALON_SWEEP,TIKLING_TWIRL} from './ancestryActionIds';
import {ABSORB_MAGIC,BATTLE_CRY_CRIT,COMFORTING_PRESENCE,COMICAL_RECOVERY,LIVING_NEXUS,ROLLING_LANDING,SPIT_TAKE,SPIT_TAKE_DRINK} from './skillFeatIds';
import {validEffectSaveOrigin} from '../effects/effectSaveOrigin';
import {isUnarmedAttack} from '../combat/borrowedTraining';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Reactions and free actions whose trigger is something that just happened:
 * the owner gained a condition, gave one to another creature, saw an ally get
 * one or fall, cast a spell, had a shield break, identified a creature, was knocked down by a
 * skill check, landed unhurt, drank something or stood near magic. The shared settlement
 * of conditions, damage and casts leaves a mark on an
 * owner who can answer; the board then asks the player, and the answer is an
 * ordinary action row. */
export const CREATURE_COMFORTS='feats:E6fkmjX6b8Nz5B0y';
export const SAVOR_THE_HUNT='feats:jnXNqqRT5Qhw5Zau';
export const RAZZLE_DAZZLE='feats:VcnOEAM3UR7oS0D5';
export const POLYMORPHIC_ESCAPE='feats:d8lWzMTYq91wOgMN';
export const KEEP_THE_PARTY_GOING='feats:AFEZ3PYAYCdyD1i9';
export const AVENGE_IN_GLORY='feats:gKDRnsBPBdhJB0FI';
export const LIFE_GIVING_MAGIC='feats:hSzNtRNwrma81Eeq';
export const MAIDENS_MENDING='feats:Hmgy0GJKIawAiqHE';
export const CARETAKERS_RESTORATION='feats:5lqVFVTA98M6E80o';
export const VOMIT_STOMACH='feats:MFcsGkzPYaWxwW4d';
export const THOUSAND_YEAR_GRUDGE='feats:TXWxuF8O44zNTUz8';
export const HASTY_CELEBRATION='feats:Rb3ndqSyDUa6KvOL';
export const VOLCANIC_ESCAPE='feats:7zFdE4RHd9QJTWig';
export const VICTORIOUS_VIGOR='feats:YeVDITJplindA27l';
export const PRIDE_IN_ARMS='feats:CCY6VsGjp5fdmM6K';
export const FEED_ON_PAIN='feats:48crF8lpg78fRdhJ';
export const INSCRIBED_BLAST='feats:2NWPxJ23ncTmqP6A';
export const STRIX_VENGEANCE='feats:wjhhlh82MABhfxCO';
const CLEAVE='feats:GE96a0UGPYM74qjI',SCOURING_RAGE='feats:VqVgcqmG6xmYuDbK',DUELING_RIPOSTE='feats:mf2cdCRV8uowOMOm',KNIGHTS_RETALIATION='feats:jZy91ekcS9ZqmdEH',ROCK_THE_BOAT='feats:hrmQgRygMTHlMyKL',
 OPPORTUNE_BACKSTAB='feats:PuyvasWeofGMrhpu',SIDESTEP='feats:5d4AyZ0Y6Ht1OwIa',SHOVE_DOWN='feats:z5fUX9jeqfAViOd8',FIERY_RETORT='feats:6biVVoaqqUdQmQ37',STORM_RETRIBUTION='feats:F1DVDJRARfdb1Kjz',TOPPLING_TRANSFORMATION='feats:2hwNGs7WQnO6yv0Q',MISTY_TRANSFORMATION='feats:EOYxsteDMSSZovfV';
export const SHAME_THE_SIN='feats:q0SPmS77pNgiQk93',DEMONBLOOD_FRENZY='feats:ehPnY1PuPK7EXkYc',DEFENSIVE_NEEDLES='feats:B9IytVeJ1SMSJawB',DEFIANCE_UNTO_DEATH='feats:5AnJTAZnuWrkL8fa';
export const MASK_OF_PAIN='feats:ByqxxJkJiNFtjghh';
type Mark=Pick<SourceScopedEffect,'targetId'|'option'>;
interface ConditionResponse {
 id:string;name:string;traits:readonly string[];
 /** The feat that gives it, when the action has an id of its own. */
 feat?:string;
 on:'gains'|'causes'|'ally-gains'|'ally-falls'|'casts'|'shield-breaks'|'recalls'|'demoralizes'|'crits'|'fells'|'ally-fells'|'hurts-mind'|'toppled'|'lands'|'drinks'|'magic'|'hurt'|'critted'|'escapes'|'foe-escapes'|'missed'|'blocks'|'intercepts'|'cleaves'|'ally-hits'|'fumbled'|'sidestepped'|'shoves'|'struck'|'transforms'|'hits'|'turn-starts';
 /** Only a melee Strike sets it off. */
 melee?:true;
 conditions?:readonly ConditionName[];
 /** A reaction to becoming afflicted, rather than increasing an existing value. */
 newOnly?:true;
 /** A flat check against gaining it: the mark remembers the value from before. */
 resists?:true;
 free?:true;per?:'minute'|'ten-minutes'|'hour'|'day';
 owns(actor:Combatant):boolean;
 requires?(actor:Combatant,mark?:Mark):boolean;
 /** Whether what was given counts, beyond being new or worse. */
 counts?(condition:Combatant['conditions'][number]):boolean;
 /** Whether this enemy, who just did damage, sets it off. */
 hurtBy?(actor:Combatant,foe:Combatant):boolean;
 /** How near the ally must be. */
 within?:number;
 /** Whether this fallen ally counts, beyond being at 0 Hit Points. */
 fallen?(ally:Combatant):boolean;
 /** Whether this spell counts. */
 cast?(actor:Combatant,spell:SpellEntry,caster:SpellcasterProfile|undefined):boolean;
 /** The creature that triggered it is immune to this owner's use of it (combatSourceImmunity.ts). */
 immunity?:true;
 text(actor:Combatant,mark:Mark,state:readonly Combatant[]):string;
 /** Whether anyone here makes it worth asking. */
 offer?(actor:Combatant,state:readonly Combatant[],clock?:AbilityClock):boolean;
 /** What an earlier use left, which a new trigger ends. */
 leaves?:string;
 /** The ways to use it, when there is more than yes or no. */
 uses?(actor:Combatant,state:readonly Combatant[],mark:Mark):readonly {label:string;mode:string}[];
 /** The ways to use it are squares of the map, which the action itself lists. */
 squares?:true;
}
/** A battle form, Bestial Rage (which gains the morph trait) or a changed size. */
export const underShapeEffect=(actor:Combatant)=>!!actor.battleForm||bestialRageActive(actor)||!!sizeEffect(actor);
const ancestryFeat=(id:string)=>(actor:Combatant)=>ownsPublishedFeat(actor,id,['Ancestry']);
const classFeat=(id:string)=>(actor:Combatant)=>ownsPublishedFeat(actor,id,['Class','Archetype']);
/** Whoever gave this creature its fear, while they are still here. */
export const frighteners=(actor:Combatant,state:readonly Combatant[])=>state.filter(c=>c.id!==actor.id&&!c.defeated&&actor.conditions.some(k=>k.name==='Frightened'&&k.sourceId===c.id));
const named=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)?.name??'A creature';
export const savoredHp=(actor:Pick<Combatant,'level'>)=>Math.max(1,Math.ceil(actor.level/2));
/** Temporary Hit Points from an innate or occult cast. */
export const castHp=(actor:Pick<Combatant,'level'>)=>Math.max(1,Math.floor(actor.level/2));
export const brokenAt=(s:NonNullable<Combatant['shield']>)=>s.brokenThreshold??Math.floor(s.maxHp/2);
/** Temporary Hit Points equal to the Constitution modifier. */
export const vigor=(actor:Pick<Combatant,'playerAttributes'>)=>Math.max(0,actor.playerAttributes?.con??0);
export const fedOn=(mark:Pick<Mark,'option'>)=>Math.floor(Number(mark.option)/2);
export const maskDice=(actor:Combatant)=>(effectiveCombatSkillRank(actor,'intimidation')??0)>=8?4:2;
/** An innate spell that a heritage or ancestry feat with this trait gave; its caster carries that name. */
function innateFrom(actor:Combatant,trait:string,caster:SpellcasterProfile|undefined):boolean{
 if(caster?.castingType!=='innate'||!caster.name.endsWith(' (Innate)'))return false;
 const from=caster.name.slice(0,-' (Innate)'.length).trim().toLowerCase(),is=(name?:string)=>name?.trim().toLowerCase()===from;
 return is(actor.playerHeritage)&&actor.playerAncestry?.trim().toLowerCase()===trait||
  !!actor.feats?.some(f=>f.category==='Ancestry'&&is(f.name)&&f.traits?.some(t=>t.trim().toLowerCase()===trait));
}
/** You or an ally within 30 feet, the fallen one included. */
export const partyGoingRecipients=(actor:Combatant,state:readonly Combatant[])=>
 state.filter(c=>c.side===actor.side&&!c.defeated&&isNear(actor,c,30));
/** Whom Spit-Take could reach now. */
export const spitTargets=(actor:Combatant,state:readonly Combatant[])=>state.filter(c=>c.side!==actor.side&&!c.defeated&&isNear(actor,c,5)&&
 !hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId:c.id,sourceId:SPIT_TAKE,option:'immune'}));
/** Adjacent living allies are evaluated at the response, not the trigger snapshot. */
export const adjacentConditionAllies=(actor:Combatant,state:readonly Combatant[],conditions:readonly ConditionName[])=>state.filter(c=>c.id!==actor.id&&c.side===actor.side&&!c.defeated&&!c.mergedFamiliar&&isNear(actor,c,5)&&conditions.some(n=>getConditionValue(c,n)>0));
/** Ancestries that may shrug a condition off as they gain it: DC 17 flat check. */
export const EVADE_DOOM='feats:l4ux6Mn2fklB2cXM',FORTIFIED_MIND='feats:0R15gtdXoXbrD8As',VIGOROUS_HEALTH='feats:D2tyUKQiDSq3JO1Z';
const resisted=(mark:Pick<Mark,'option'>)=>mark.option.split(',').map(v=>{const [name,before]=v.split(':');return {name:name as ConditionName,before:Number(before)};});
const resists=(id:string,name:string,conditions:readonly ConditionName[],trait:string):ConditionResponse=>({id,name,on:'gains',conditions,traits:[trait],free:true,resists:true,owns:ancestryFeat(id),
 requires:(a,m)=>!m||resisted(m).some(v=>getConditionValue(a,v.name)>v.before),
 text:(a,m)=>a.name+' is gaining '+resisted(m).map(v=>v.name.toLowerCase()+(v.name==='Fascinated'?'':' '+getConditionValue(a,v.name))).join(' and ')+'. Attempt a DC 17 flat check to avoid it?'});
/** The flat check succeeded: back to what it was, with the Hit Points the drain took. */
export function shrugOff(actor:Combatant,mark:Pick<Mark,'option'>):Combatant{
 return resisted(mark).reduce((next,{name,before})=>{
  const gained=getConditionValue(next,name)-before;
  if(gained<=0)return next;
  // Another source may hold the earlier value on its own; otherwise the one that grew goes back to it.
  const value=(c:Combatant['conditions'][number])=>c.value??1,own=next.conditions.filter(c=>c.name===name);
  const grown=before>0&&!own.some(c=>value(c)===before)?own.find(c=>value(c)>before):undefined;
  const conditions=next.conditions.flatMap(c=>c.name!==name||value(c)<=before?[c]:c===grown?[{...c,value:before}]:[]);
  const back={...next,conditions};
  return name==='Drained'?undoDrain(next,back,before,gained):back;
 },actor);
}
/** The damage type a rage's extra damage was changed to, if it was. */
export const rageType=(a:Combatant)=>a.rageDamageType??(a.rageDamageMode==='spirit'?'spirit':a.rageDamageMode==='rotting'?'poison':undefined);
/** Whoever put this hero on the ground. */
export const topplers=(a:Combatant,state:readonly Combatant[])=>state.filter(c=>c.side!==a.side&&!c.defeated&&!hasCondition(c,'Prone')&&a.conditions.some(k=>k.name==='Prone'&&k.sourceId===c.id)&&isNear(a,c,meleeReachFt(a)));
const hasTrait=(c:Combatant|undefined,trait:string)=>!!c?.traits?.some(t=>t.trim().toLowerCase()===trait);
/** What a demon's own vulnerability to a sin costs it: the dice its ability names, or undefined when it has none. */
export function sinVulnerability(demon:Combatant):{name:string;formula:string}|undefined{
 for(const a of demon.abilities??[]){
  if(!/vulnerab|aversion|hatred/i.test(a.name))continue;
  const found=/@Damage\[\(?\s*(\d+d\d+(?:\s*[+-]\s*\d+)?)\s*\)?\[[^\]]*mental|(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+mental/i.exec(a.description??'');
  if(found)return {name:a.name,formula:(found[1]??found[2]).replace(/\s+/g,'')};
 }
}
export const shameFormula=(actor:Pick<Combatant,'level'>,demon:Combatant)=>sinVulnerability(demon)?.formula??(actor.level>=17?3:actor.level>=13?2:1)+'d6';
/** Defensive Needles, for the two heritages that have them. */
export const needleDamage=(actor:Combatant)=>!/^(cactus|pine) leshy$/i.test(actor.playerHeritage?.trim()??'')||!ownsPublishedFeat(actor,DEFENSIVE_NEEDLES,['Ancestry'])?0:actor.level>=17?5:actor.level>=13?4:actor.level>=9?3:2;
/** Who is holding this creature. */
export const grabber=(a:Combatant,state:readonly Combatant[])=>state.find(c=>c.id!==a.id&&!c.defeated&&a.conditions.some(k=>k.name==='Grabbed'&&k.sourceId===c.id));
/** What makes this creature act against its will because it failed a Will save. */
export const lostWill=(a:Combatant)=>a.conditions.find(c=>['Confused','Controlled','Fleeing'].includes(c.name)&&validEffectSaveOrigin(c.effectSave)&&c.effectSave.save==='will');
const RESPONSES:readonly ConditionResponse[]=[
 // It costs an action, so it follows a Strike of the owner's own turn.
 {id:SHAME_THE_SIN,name:'Shame the Sin',on:'crits',traits:['elf'],free:true,per:'hour',owns:ancestryFeat(SHAME_THE_SIN),
  requires:(a,m)=>a.actionsRemaining>0&&(!m||a.lastActionStrike?.hit===true&&a.lastActionStrike.targetId===m.targetId),
  offer:(a,s)=>{const foe=s.find(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,SHAME_THE_SIN)?.targetId);return !!foe&&!foe.defeated&&hasTrait(foe,'demon');},
  text:(a,m,s)=>{const foe=s.find(c=>c.id===m.targetId),own=foe&&sinVulnerability(foe);return 'You critically hit '+named(s,m.targetId)+'. Spend 1 action to make it suffer '+(own?'its '+own.name:'for its sins')+': '+(foe?shameFormula(a,foe):'1d6')+' mental damage?';},
  uses:()=>[{label:'Spend 1 action',mode:'use'}]},
 {id:DEMONBLOOD_FRENZY,name:'Demonblood Frenzy',on:'hits',traits:['orc'],per:'minute',owns:ancestryFeat(DEMONBLOOD_FRENZY),
  requires:(a,m)=>!m||a.weapons.some(w=>w.id===m.option&&/\btusks?\b/i.test(w.name)&&isUnarmedAttack(w)),
  offer:(a,s)=>{const foe=s.find(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,DEMONBLOOD_FRENZY)?.targetId);return hasTrait(foe,'fiend')&&!hasTrait(foe,'undead')&&!hasTrait(foe,'construct');},
  text:(a,m,s)=>a.name+' tasted the blood of '+named(s,m.targetId)+'. Become quickened until the end of your next turn, for a tusks Strike, Stride or Step?'},
 {id:DEFENSIVE_NEEDLES,name:'Defensive Needles',on:'gains',conditions:['Grabbed'],traits:['leshy'],free:true,owns:a=>needleDamage(a)>0,
  requires:a=>hasCondition(a,'Grabbed'),offer:(a,s)=>!!grabber(a,s),
  text:(a,_m,s)=>(grabber(a,s)?.name??'A creature')+' grabbed '+a.name+'. Thrash your needles for '+needleDamage(a)+' piercing damage to it?'},
 {id:DEFIANCE_UNTO_DEATH,name:'Defiance Unto Death',on:'turn-starts',traits:['elf'],free:true,owns:ancestryFeat(DEFIANCE_UNTO_DEATH),
  requires:a=>!!lostWill(a),
  text:a=>{const c=lostWill(a)!;return a.name+' starts the turn '+c.name.toLowerCase()+'. Attempt a DC '+c.effectSave!.dc+' Will save? On a success you are paralyzed until your next turn rather than act against your will.';}},
 {id:CLEAVE,name:'Cleave',on:'cleaves',traits:['barbarian','rage'],squares:true,owns:classFeat(CLEAVE),requires:a=>hasCondition(a,'Raging'),
  offer:(a,s)=>{const down=s.find(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,CLEAVE)?.targetId);return !!down&&s.some(c=>c.id!==down.id&&c.side!==a.side&&!c.defeated&&isNear(down,c,5));},
  text:(a,m,s)=>a.name+' cut down '+named(s,m.targetId)+'. Strike another enemy beside it?'},
 {id:SCOURING_RAGE,name:'Scouring Rage',on:'gains',conditions:['Raging'],traits:['barbarian'],free:true,owns:classFeat(SCOURING_RAGE),requires:a=>hasCondition(a,'Raging'),
  offer:(a,s)=>!!rageType(a)&&s.some(c=>c.side!==a.side&&!c.defeated&&isNear(a,c,20)),
  text:a=>a.name+' is raging. Deal '+a.level+' '+rageType(a)+' damage to each enemy within 20 feet (basic Fortitude)?'},
 {id:DUELING_RIPOSTE,name:'Dueling Riposte',on:'fumbled',traits:['fighter'],squares:true,owns:classFeat(DUELING_RIPOSTE),requires:a=>duelingParryBonus(a)>0,
  text:(a,m,s)=>named(s,m.targetId)+' critically failed a Strike against '+a.name+'. Strike or Disarm it?'},
 {id:KNIGHTS_RETALIATION,name:"Knight's Retaliation",on:'fumbled',traits:['fighter','swashbuckler'],squares:true,owns:classFeat(KNIGHTS_RETALIATION),requires:a=>(a.skillRanks?.athletics??0)>=2,
  offer:(a,s)=>s.some(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,KNIGHTS_RETALIATION)?.targetId&&!!c.traits?.some(t=>t.trim().toLowerCase()==='undead')),
  text:(a,m,s)=>named(s,m.targetId)+' critically failed a Strike against '+a.name+'. Disarm, Shove or Trip it?'},
 {id:ROCK_THE_BOAT,name:'Rock The Boat',on:'gains',conditions:['Prone'],traits:['fighter'],owns:classFeat(ROCK_THE_BOAT),
  requires:a=>hasCondition(a,'Prone'),offer:(a,s)=>topplers(a,s).length>0,
  text:(a,_m,s)=>topplers(a,s)[0].name+' knocked '+a.name+' down. Attempt an Athletics check to pull it down too?'},
 {id:OPPORTUNE_BACKSTAB,name:'Opportune Backstab',on:'ally-hits',traits:['rogue'],squares:true,owns:classFeat(OPPORTUNE_BACKSTAB),
  text:(a,m,s)=>'An ally hit '+named(s,m.targetId)+' in melee. Have '+a.name+' Strike it too?'},
 {id:SIDESTEP,name:'Sidestep',on:'sidestepped',traits:['rogue'],squares:true,owns:classFeat(SIDESTEP),
  offer:(a,s)=>{const foe=s.find(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,SIDESTEP)?.targetId);return !!foe&&s.some(c=>c.id!==a.id&&c.id!==foe.id&&!c.defeated&&isNear(a,c,5));},
  text:(a,m,s)=>named(s,m.targetId)+' missed '+a.name+'. Redirect the attack to a creature beside you?'},
 {id:FIERY_RETORT,name:'Fiery Retort',on:'struck',traits:['druid','fire'],per:'minute',owns:classFeat(FIERY_RETORT),
  text:(a,m,s)=>named(s,m.targetId)+' hit '+a.name+'. Sear it for '+a.level+' fire damage?'},
 {id:STORM_RETRIBUTION,name:'Storm Retribution',on:'struck',traits:['druid'],owns:classFeat(STORM_RETRIBUTION),
  requires:(a,m)=>(!m||m.option==='criticalSuccess')&&(a.focusPointsCurrent??0)>0&&!!a.focusSpells?.some(f=>f.name==='Tempest Surge'),
  text:(a,m,s)=>named(s,m.targetId)+' critically hit '+a.name+'. Spend a Focus Point to cast Tempest Surge on it and push it away if it fails?'},
 {id:TOPPLING_TRANSFORMATION,name:'Toppling Transformation',on:'transforms',traits:['druid'],squares:true,owns:classFeat(TOPPLING_TRANSFORMATION),requires:(_a,m)=>!m||m.option==='larger',
  offer:(a,s)=>s.some(c=>c.side!==a.side&&!c.defeated&&isNear(a,c,5)),
  text:a=>a.name+' has grown. Shove or Trip an adjacent creature?'},
 {id:MISTY_TRANSFORMATION,name:'Misty Transformation',on:'transforms',traits:['druid','primal'],per:'minute',squares:true,owns:classFeat(MISTY_TRANSFORMATION),
  text:a=>a.name+' has transformed. Wrap yourself in a concealing mist until your next turn?'},
 {id:SHOVE_DOWN,name:'Shove Down',on:'shoves',traits:['rogue'],free:true,owns:classFeat(SHOVE_DOWN),requires:a=>(a.skillRanks?.athletics??0)>=2,
  text:(_a,m,s)=>'You Shoved '+named(s,m.targetId)+'. Attempt to Trip it, even out of reach?'},
 resists(EVADE_DOOM,'Evade Doom',['Doomed'],'catfolk'),
 resists(FORTIFIED_MIND,'Fortified Mind',['Fascinated','Stupefied'],'kashrishi'),
 resists(VIGOROUS_HEALTH,'Vigorous Health',['Drained'],'hobgoblin'),
 {id:COMFORTING_PRESENCE,name:'Comforting Presence',on:'ally-gains',conditions:['Frightened','Stupefied'],newOnly:true,within:5,
  traits:['concentrate','emotion','general','mental','skill'],owns:a=>ownsLowLevelSource(a,COMFORTING_PRESENCE,10,'Skill')&&(effectiveCombatSkillRank(a,'occultism')??0)>=6,
  offer:(a,s)=>adjacentConditionAllies(a,s,['Frightened','Stupefied']).length>0,
  text:(_a,m,s)=>named(s,m.targetId)+' became frightened or stupefied. Take on nearby allies’ conditions?'},
 {id:CREATURE_COMFORTS,name:'Creature Comforts',on:'gains',conditions:['Frightened'],traits:['barbarian','druid'],
  owns:a=>['barbarian','druid'].some(className=>ownsReviewedClassFeat(a,{source:CREATURE_COMFORTS,name:'Creature Comforts',className,level:4},true)),
  requires:a=>underShapeEffect(a)&&getConditionValue(a,'Frightened')>0,
  text:a=>a.name+' became frightened '+getConditionValue(a,'Frightened')+'. Reduce it by 1 as a reaction?'},
 {id:POLYMORPHIC_ESCAPE,name:'Polymorphic Escape',on:'gains',conditions:['Grabbed','Immobilized','Prone','Restrained'],traits:['yaoguai'],owns:ancestryFeat(POLYMORPHIC_ESCAPE),
  requires:(a,m)=>!m||m.option.split(',').some(n=>hasCondition(a,n as ConditionName)),
  text:(a,m)=>a.name+' became '+m.option.toLowerCase().replace(/,/g,' and ')+'. Change shape to escape? A DC 16 flat check ignores it and lets you Step.'},
 {id:GRABBED_ANSWER,name:'Ankle Bite',on:'gains',conditions:['Grabbed','Restrained'],traits:['goblin'],owns:ancestryFeat(GRABBED_ANSWER),
  requires:a=>hasCondition(a,'Grabbed')||hasCondition(a,'Restrained'),
  offer:(a,s)=>s.some(c=>c.side!==a.side&&!c.defeated&&a.conditions.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===c.id)),
  text:a=>a.name+' was '+(hasCondition(a,'Restrained')?'restrained':'grabbed')+'. Bite whoever did it? A critical hit breaks the hold.'},
 {id:ESCAPE_ANSWER,name:'Tip the Scales',on:'escapes',traits:['kobold'],owns:ancestryFeat(ESCAPE_ANSWER),squares:true,
  text:(a,m,s)=>a.name+' Escaped. Use the reaction to Step'+(m.targetId===a.id?'':', or to Shove or Trip '+named(s,m.targetId))+'?'},
 {id:CLAW_SNAG,name:'Claw Snag',on:'foe-escapes',traits:['archetype'],owns:classFeat(CLAW_SNAG),
  text:(a,m,s)=>named(s,m.targetId)+(m.option==='held'?' tried to Escape from ':' Escaped from ')+a.name+'. Shift into Claw Stance and Strike it with your frenzied claw?'},
 // Its reaction is paid before the roll (publishedReactions.ts), so this only chooses the Strike.
 {id:TALON_SWEEP,name:'Talon Sweep',on:'missed',traits:['archetype'],free:true,squares:true,owns:classFeat(TALON_SWEEP),
  text:(a,m,s)=>named(s,m.targetId)+' missed '+a.name+'. Strike a creature flanking you with your spinning talon?'},
 {id:FIGHT_OR_FLIGHT,name:'Fight or Flight',on:'gains',conditions:['Frightened'],traits:[],squares:true,owns:classFeat(FIGHT_OR_FLIGHT),
  requires:a=>getConditionValue(a,'Frightened')>0,offer:(a,s)=>frighteners(a,s).length>0,
  text:(a,_m,s)=>a.name+' became frightened. Strike '+frighteners(a,s).map(c=>c.name).join(' or ')+' in reach, or Stride away?'},
 {id:DISARMING_BLOCK,name:'Disarming Block',on:'blocks',traits:['archetype'],free:true,owns:classFeat(DISARMING_BLOCK),
  requires:a=>(a.skillRanks?.athletics??0)>=1,
  // A longer weapon can be blocked from farther away than you can reach to Disarm.
  offer:(a,s)=>s.some(c=>!c.defeated&&isNear(a,c,meleeReachFt(a))&&c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,DISARMING_BLOCK)?.targetId),
  text:(a,m,s)=>a.name+' blocked the '+m.option+' of '+named(s,m.targetId)+'. Attempt to Disarm it?'},
 {id:DISARMING_INTERCEPT,name:'Disarming Intercept',on:'intercepts',traits:['guardian'],free:true,owns:classFeat(DISARMING_INTERCEPT),
  requires:a=>(a.skillRanks?.athletics??0)>=1,offer:(a,s)=>s.some(c=>!c.defeated&&isNear(a,c,5)&&c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,DISARMING_INTERCEPT)?.targetId),
  text:(a,m,s)=>a.name+' caught the '+m.option+' of '+named(s,m.targetId)+'. Attempt to Disarm it?'},
 {id:SAVOR_THE_HUNT,name:'Savor the Hunt',on:'causes',conditions:['Frightened'],traits:['bugbear'],per:'hour',owns:ancestryFeat(SAVOR_THE_HUNT),
  requires:a=>savoredHp(a)>a.tempHp,
  text:(a,m,s)=>a.name+' frightened '+named(s,m.targetId)+'. Gain '+savoredHp(a)+' temporary Hit Points until your next turn?'},
 {id:RAZZLE_DAZZLE,name:'Razzle-Dazzle',on:'causes',conditions:['Blinded','Dazzled'],traits:['gnome'],free:true,per:'hour',owns:ancestryFeat(RAZZLE_DAZZLE),
  counts:c=>Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0,
  text:(_a,m,s)=>named(s,m.targetId)+' is '+m.option.toLowerCase()+'. Make it last 1 round longer?'},
 {id:KEEP_THE_PARTY_GOING,name:'Keep the Party Going',on:'ally-falls',traits:['emotion','faun','mental'],owns:ancestryFeat(KEEP_THE_PARTY_GOING),
  text:(_a,m,s)=>named(s,m.targetId)+' fell. Attempt a Performance check to grant temporary Hit Points?',
  uses:(a,s)=>partyGoingRecipients(a,s).map(c=>({label:c.id===a.id?'Use the reaction on yourself':'Use the reaction on '+c.name,mode:c.id}))},
 {id:AVENGE_IN_GLORY,name:'Avenge in Glory',on:'ally-falls',traits:['dwarf'],per:'day',owns:ancestryFeat(AVENGE_IN_GLORY),
  within:30,fallen:c=>hasCondition(c,'Dying'),requires:a=>a.level>a.tempHp,
  text:(a,m,s)=>named(s,m.targetId)+' is dying. Gain '+a.level+' temporary Hit Points for 1 minute, and +1 to attack and damage rolls while they last?'},
 {id:REASSURING_PRESENCE,name:'Reassuring Presence',on:'ally-gains',conditions:['Frightened'],traits:['anadi','auditory','visual'],owns:ancestryFeat(REASSURING_PRESENCE),
  within:30,immunity:true,
  text:(_a,m,s)=>named(s,m.targetId)+' became frightened '+getConditionValue(s.find(c=>c.id===m.targetId)!,'Frightened')+'. Reduce it by 1?'},
 {id:LIFE_GIVING_MAGIC,name:'Life-Giving Magic',on:'casts',traits:['gnome'],per:'minute',owns:ancestryFeat(LIFE_GIVING_MAGIC),
  requires:a=>castHp(a)>a.tempHp,cast:(a,_s,c)=>innateFrom(a,'gnome',c),
  text:a=>a.name+' cast an innate spell. Gain '+castHp(a)+' temporary Hit Points until the end of your next turn?'},
 {id:MAIDENS_MENDING,name:"Maiden's Mending",on:'casts',traits:['changeling'],per:'minute',owns:ancestryFeat(MAIDENS_MENDING),
  requires:a=>castHp(a)>a.tempHp,cast:(a,s,c)=>!s.isCantrip&&(c?.tradition??s.tradition)==='occult'||innateFrom(a,'changeling',c),
  text:a=>a.name+' cast a spell that stirs changeling blood. Gain '+castHp(a)+' temporary Hit Points until the end of your next turn?'},
 {id:CARETAKERS_RESTORATION,name:"Caretaker's Restoration",on:'shield-breaks',traits:['jotunborn'],free:true,per:'day',owns:ancestryFeat(CARETAKERS_RESTORATION),
  requires:a=>!!a.shield&&a.shield.currentHp>0&&a.shield.currentHp<=brokenAt(a.shield),
  text:a=>a.name+"'s "+a.shield!.name+' broke. Restore it to '+(brokenAt(a.shield!)+1)+' Hit Points?'},
 {id:KEEP_UP_APPEARANCES,name:'Keep up Appearances',on:'gains',conditions:['Frightened'],traits:['human'],owns:ancestryFeat(KEEP_UP_APPEARANCES),leaves:FOOLED,
  offer:(a,s)=>appearanceObservers(a,s).some(preysOnFear),
  text:a=>a.name+' is frightened, and a foe here preys on fear. Attempt a Deception check against the Perception DC of each foe watching? Those you fool get nothing from your fear.'},
 {id:THEORETICAL_ACUMEN,name:'Theoretical Acumen',on:'recalls',traits:['gnome'],free:true,per:'day',owns:ancestryFeat(THEORETICAL_ACUMEN),
  text:(_a,m,s)=>'You identified '+named(s,m.targetId)+'. Until the end of your next turn, use that skill (+'+m.option+') once in place of another number against it?',
  uses:()=>[{label:'Use it on my next Seek, Feint or Demoralize, or to defend',mode:'any'},{label:'Only to defend: a saving throw or AC',mode:'defense'}]},
 {id:VOMIT_STOMACH,name:'Vomit Stomach',on:'gains',conditions:['Sickened'],traits:['tripkee'],per:'day',owns:ancestryFeat(VOMIT_STOMACH),
  requires:a=>getConditionValue(a,'Sickened')>0,
  text:a=>a.name+' became sickened '+getConditionValue(a,'Sickened')+'. Reduce it by 2? You are off-guard for 1 round.'},
 {id:THOUSAND_YEAR_GRUDGE,name:'Thousand-Year Grudge',on:'demoralizes',traits:['occult','samsaran'],per:'day',owns:ancestryFeat(THOUSAND_YEAR_GRUDGE),
  text:(_a,m,s)=>named(s,m.targetId)+' is demoralized. Make it sickened instead of frightened, with the same value?'},
 {id:MASK_OF_PAIN,name:'Mask of Pain',on:'demoralizes',traits:['orc'],immunity:true,
  owns:a=>ownsPublishedFeat(a,MASK_OF_PAIN,['Ancestry'])&&ownsPublishedFeat(a,'feats:1HsH8hE79MDsi8kK',['Ancestry']), // Orc Warmask
  text:(a,m,s)=>'You demoralized '+named(s,m.targetId)+'. Release your pain through your warmask for '+maskDice(a)+'d6 mental damage?'},
 {id:VICTORIOUS_VIGOR,name:'Victorious Vigor',on:'fells',traits:['orc'],owns:ancestryFeat(VICTORIOUS_VIGOR),
  requires:a=>vigor(a)>a.tempHp,
  text:(a,m,s)=>a.name+' brought down '+named(s,m.targetId)+'. Gain '+vigor(a)+' temporary Hit Points until the end of your next turn?'},
 {id:PRIDE_IN_ARMS,name:'Pride in Arms',on:'ally-fells',traits:['auditory','hobgoblin'],within:30,owns:ancestryFeat(PRIDE_IN_ARMS),
  text:(_a,m,s)=>{const ally=s.find(c=>c.id===m.targetId);return named(s,m.targetId)+' brought down an enemy. Give them '+(ally?vigor(ally):0)+' temporary Hit Points until the end of their next turn?';}},
 {id:FEED_ON_PAIN,name:'Feed on Pain',on:'hurts-mind',traits:['dhampir'],per:'hour',owns:ancestryFeat(FEED_ON_PAIN),
  requires:(a,m)=>!m||fedOn(m)>a.tempHp,
  text:(a,m,s)=>a.name+' dealt '+m.option+' mental damage to '+named(s,m.targetId)+'. Gain '+fedOn(m)+' temporary Hit Points for 1 minute?'},
 {id:HASTY_CELEBRATION,name:'Hasty Celebration',on:'crits',traits:['emotion','tanuki','visual'],per:'hour',owns:ancestryFeat(HASTY_CELEBRATION),
  offer:(a,s)=>celebrants(a,s).length>0,
  text:(_a,m,s)=>'You critically hit '+named(s,m.targetId)+'. Give allies within 60 feet +2 to attack and damage rolls until the end of your next turn, and be off-guard as long?'},
 {id:BATTLE_CRY_CRIT,name:'Battle Cry',on:'crits',traits:['general','skill'],owns:a=>ownsLowLevelSource(a,BATTLE_CRY_CRIT,7,'Skill')&&(effectiveCombatSkillRank(a,'intimidation')??0)>=8,
  offer:(a,s)=>{const foe=s.find(c=>c.id===exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,BATTLE_CRY_CRIT)?.targetId);return !!foe&&!foe.defeated&&!a.demoralizedTargetIds?.includes(foe.id);},
  text:(_a,m,s)=>'You critically hit '+named(s,m.targetId)+'. Use the reaction to Demoralize it?'},
 {id:TIKLING_TWIRL,name:'Tikling Bird Twirl',on:'crits',melee:true,traits:['sarangay'],squares:true,owns:ancestryFeat(TIKLING_TWIRL),
  text:(a,m,s)=>a.name+' critically hit '+named(s,m.targetId)+'. Use the reaction to Step or Stride?'},
 {id:COMICAL_RECOVERY,name:'Comical Recovery',on:'toppled',traits:['general','manipulate','skill'],owns:a=>ownsLowLevelSource(a,COMICAL_RECOVERY,1,'Skill'),
  requires:a=>hasCondition(a,'Prone'),
  text:(a,m)=>a.name+' is about to fall prone. Attempt a Performance check against DC '+m.option+' to stay standing?'},
 {id:ROLLING_LANDING,name:'Rolling Landing',on:'lands',traits:['general','skill'],owns:a=>ownsLowLevelSource(a,ROLLING_LANDING,2,'Skill'),squares:true,
  requires:a=>!hasCondition(a,'Prone'),
  text:(a,m)=>a.name+' landed unhurt from '+m.option+' feet. Use the reaction to roll on?'},
 {id:SPIT_TAKE_DRINK,feat:SPIT_TAKE,name:'Spit-Take',on:'drinks',traits:['general','manipulate','skill'],free:true,owns:a=>ownsLowLevelSource(a,SPIT_TAKE,2,'Skill'),
  offer:(a,s,clock)=>spitTargets(a,s).length>0&&(!clock||!roundUseIssue(a,SPIT_TAKE,clock)),
  text:a=>a.name+' just drank. Spit the last of it at an adjacent creature? Performance against its Fortitude DC.',
  uses:(a,s)=>spitTargets(a,s).map(c=>({label:'Spit it at '+c.name,mode:c.id}))},
 {id:MIRROR_ADEPT_ID,name:'Shatter your mirror self',on:'hurt',traits:[],free:true,owns:ownsMirrorAdept,hurtBy:(a,foe)=>mirrorSelvesBeside(a,foe).length>0,requires:a=>!!mirrorSpace(a),
  text:(a,m,s)=>named(s,m.targetId)+' hurt '+a.name+'. Shatter a mirror self beside it? '+mirrorShatterDamage(a.level,Number(m.option))+' slashing damage to every other creature within 5 feet of it, and the other one is really you.',
  uses:(a,s,m)=>{const foe=s.find(c=>c.id===m.targetId);return foe?mirrorSelvesBeside(a,foe).map(mode=>({label:mode==='self'?'Shatter where you stand':'Shatter the reflection',mode})):[];}},
 {id:INSCRIBED_BLAST,name:'Inscribed Blast',on:'hurt',traits:['automaton','concentrate'],per:'day',owns:ancestryFeat(INSCRIBED_BLAST),hurtBy:(a,foe)=>isNear(a,foe,5),
  text:(a,m,s)=>named(s,m.targetId)+' hurt '+a.name+'. Spend today’s runes to deal it '+(1+Math.floor(a.level/5))+'d4 force damage?'},
 {id:STRIX_VENGEANCE,name:'Strix Vengeance',on:'critted',traits:['emotion','mental','strix'],per:'ten-minutes',owns:ancestryFeat(STRIX_VENGEANCE),
  text:(a,m,s)=>named(s,m.targetId)+' landed a critical hit on a strix. Swear vengeance? '+a.name+'’s Strikes against it deal extra precision damage until the end of their next turn.'},
 {id:VOLCANIC_ESCAPE,name:'Volcanic Escape',on:'hurt',traits:['fire','impulse','kineticist','overflow','primal'],squares:true,owns:a=>ownsKineticistL8Feat(a,'volcanicEscape'),
  requires:a=>reactionImpulseReady(a,'volcanicEscape'),hurtBy:(a,foe)=>isNear(a,foe,kineticAuraRadiusFt(a)),
  offer:(a,_s,clock)=>!clock||!roundUseIssue(a,OVERFLOW_USE,clock),
  text:(a,m,s)=>named(s,m.targetId)+' hurt '+a.name+'. Lava bursts under it for '+(1+Math.floor((a.level-6)/4))+'d6 fire damage (basic Reflex), and '+a.name+' can Leap up to half their Speed. Your kinetic aura ends.'},
 {id:ABSORB_MAGIC,feat:LIVING_NEXUS,name:'Absorb Magic',on:'magic',traits:['concentrate','magical'],owns:a=>ownsLivingNexus(a),
  requires:a=>!hasCondition(a,'Overflowing'),
  text:(a,m,s)=>named(s,m.targetId)+' used magic within 30 feet. '+a.name+' can absorb some of it: +'+(a.level>=15?2:1)+' to saves against magic for a minute, and one Overflowing Blade.'},
];
/** Allies near enough to see the celebration. */
export const celebrants=(actor:Combatant,state:readonly Combatant[])=>state.filter(c=>c.id!==actor.id&&c.side===actor.side&&!c.defeated&&!c.mergedFamiliar&&isNear(actor,c,60)&&!hasCondition(c,'Blinded'));
/** A foe with an ability in play that needs a frightened target. */
const preysOnFear=(foe:Combatant)=>ownsFeed(foe)||exploitsFrightened(foe);
export const appearanceObservers=(actor:Combatant,state:readonly Combatant[])=>state.filter(c=>c.side!==actor.side&&!c.defeated&&c.currentHp>0&&sees(c,actor));
const PERIOD={minute:60,'ten-minutes':600,hour:3600} as const;
/** Whether its frequency allows another use. Without a clock, timed limits are left to the action itself. */
const frequencyReady=(actor:Combatant,r:ConditionResponse,clock?:AbilityClock)=>!r.per||
 (r.per==='day'?!actor.daily?.classFeatureDailyUses?.includes(r.id):!clock||timedActionReady(actor,r.id,clock,PERIOD[r.per]));
const spendFrequency=(actor:Combatant,r:ConditionResponse,clock?:AbilityClock):Combatant=>!r.per?actor:
 r.per==='day'?{...actor,daily:{...actor.daily,classFeatureDailyUses:[...actor.daily?.classFeatureDailyUses??[],r.id]}}:spendTimedAction(actor,r.id,clock!,PERIOD[r.per]);
const ids=new Set(RESPONSES.map(r=>r.feat??r.id));
const mayAnswer=(c:Combatant)=>c.side==='pc'&&!c.defeated&&!!c.feats?.some(f=>ids.has(f.publishedFeatSourceId??''));
const action=(r:ConditionResponse)=>({id:r.id,traits:[...r.traits]});
const able=(actor:Combatant,r:ConditionResponse,mark?:Mark)=>!actor.defeated&&actor.currentHp>0&&
 (r.free?!cannotAct(actor):combatReactionEligible(actor,action(r)))&&r.requires?.(actor,mark)!==false;
const markOf=(actor:Combatant,r:ConditionResponse)=>exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,r.id);
const marked=(actor:Combatant,r:ConditionResponse,mark:Mark):Combatant=>({...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,r.id,
 {...mark,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}})});
const sees=(actor:Combatant,other:Combatant)=>!hasCondition(actor,'Blinded')&&!['hidden','undetected'].includes(String(unseenStateFor(other,actor)));
/** Called with what a grant changed: marks a new or worse condition of the owner's. */
export function markConditionResponses(actor:Combatant,conditions:Combatant['conditions'],before:Combatant['conditions']):Combatant{
 return RESPONSES.reduce((next,r)=>{
  if(r.on!=='gains'||next.side!=='pc'||!next.feats?.length)return next;
  const gained=r.conditions!.filter(n=>getConditionValue({...next,conditions},n)>getConditionValue({...next,conditions:before},n));
  if(!gained.length||!r.owns(next))return next;
  const fresh=r.leaves?{...next,sourceScopedEffects:removeScopedSource(next.sourceScopedEffects??[],next.id,r.leaves)}:next;
  return !able({...fresh,conditions},r)?fresh:marked(fresh,r,{targetId:next.id,option:gained.map(n=>r.resists?n+':'+getConditionValue({...next,conditions:before},n):n).join(',')});
 },actor);
}
/** Marks owners who just gave another creature a new or worse condition, or saw an ally get one. */
export function markCausedConditions<S extends readonly Combatant[]>(before:readonly Combatant[],after:S):S|Combatant[]{
 const caused=answerers(after,'causes',(owner,r)=>{
  for(const c of after){
   const old=before.find(o=>o.id===c.id);
   if(!old||c.id===owner.id||old.conditions===c.conditions||!sees(owner,c))continue;
   const given=c.conditions.find(k=>k.sourceId===owner.id&&r.conditions!.includes(k.name)&&r.counts?.(k)!==false&&getConditionValue(c,k.name)>getConditionValue(old,k.name));
   if(given)return {targetId:c.id,option:given.name};
  }
 });
 return answerers(caused,'ally-gains',(owner,r)=>{
  const ally=after.find(c=>c.id!==owner.id&&c.side===owner.side&&!c.defeated&&near(owner,c,r)&&r.conditions!.some(n=>getConditionValue(c,n)>getConditionValue(before.find(o=>o.id===c.id)??c,n)&&(!r.newOnly||getConditionValue(before.find(o=>o.id===c.id)??c,n)===0)));
  return ally&&{targetId:ally.id,option:r.conditions!.join(',')};
 });
}
const near=(owner:Combatant,ally:Combatant,r:ConditionResponse)=>r.within===undefined||isNear(owner,ally,r.within);
/** Marks a caster whose own spell can be answered. */
export function markCast(actor:Combatant,spell:SpellEntry,caster:SpellcasterProfile|undefined):Combatant{
 return !mayAnswer(actor)?actor:RESPONSES.reduce((next,r)=>r.on==='casts'&&r.owns(next)&&able(next,r)&&r.cast!(next,spell,caster)?marked(next,r,{targetId:next.id,option:'cast'}):next,actor);
}
/** Marks an owner whose raised shield this damage just broke. */
export function markBrokenShield(actor:Combatant):Combatant{
 return !mayAnswer(actor)?actor:RESPONSES.reduce((next,r)=>r.on==='shield-breaks'&&r.owns(next)&&able(next,r)?marked(next,r,{targetId:next.id,option:'broken'}):next,actor);
}
/** Marks whoever just identified this creature with that skill modifier. */
export function markRecall(actor:Combatant,targetId:string,modifier:number):Combatant{
 return !mayAnswer(actor)?actor:RESPONSES.reduce((next,r)=>r.on==='recalls'&&r.owns(next)&&able(next,r)?marked(next,r,{targetId,option:String(modifier)}):next,actor);
}
/** Marks an owner who just demoralized this creature, or critically hit it. */
export const markDeed=(state:readonly Combatant[],on:'demoralizes'|'crits',actorId:string,targetId:string,ranged=false):Combatant[]=>state.map(a=>a.id!==actorId||!mayAnswer(a)?a:
 RESPONSES.reduce((next,r)=>r.on===on&&!(r.melee&&ranged)&&r.owns(next)&&able(next,r)?marked(next,r,{targetId,option:on}):next,a));
const markOne=(actor:Combatant,on:ConditionResponse['on'],mark:Mark):Combatant=>!mayAnswer(actor)?actor:
 RESPONSES.reduce((next,r)=>r.on===on&&r.owns(next)&&able(next,r,mark)?marked(next,r,mark):next,actor);
/** Marks a hero whom a skill check just knocked prone: `dc` is the check's own DC, or the skill DC of the enemy who made it. */
export const markToppled=(before:readonly Combatant[],after:readonly Combatant[],id:string,dc:number):Combatant[]=>
 after.map(c=>c.id===id&&hasCondition(c,'Prone')&&!before.some(o=>o.id===id&&hasCondition(o,'Prone'))?markOne(c,'toppled',{targetId:id,option:String(dc)}):c);
/** Whether landing unhurt from this fall is worth recording. */
export const landsRolling=(actor:Combatant|undefined,dropFt:number)=>!!actor&&dropFt>5&&actor.side==='pc'&&ownsLowLevelSource(actor,ROLLING_LANDING,2,'Skill');
export const markLanding=(state:readonly Combatant[],id:string,dropFt:number):Combatant[]=>state.map(c=>c.id===id&&landsRolling(c,dropFt)?markOne(c,'lands',{targetId:id,option:String(dropFt)}):c);
/** Marks whoever just Escaped; the target is the creature that held them, or themselves when none did. */
export const markEscape=(actor:Combatant,holderId?:string):Combatant=>markOne(actor,'escapes',{targetId:holderId??actor.id,option:'escaped'});
/** Marks whoever held a creature that just tried to Escape. */
export const markHeldEscape=(state:Combatant[],foeId:string,holderId:string|undefined,still:boolean):Combatant[]=>
 !holderId||holderId===foeId?state:state.map(c=>c.id===holderId?markOne(c,'foe-escapes',{targetId:foeId,option:still?'held':'freed'}):c);
const ARMED='armed';
/** Talon Sweep was used against this attack, which has not been rolled. */
export const armMiss=(actor:Combatant,attackerId:string):Combatant=>marked(actor,RESPONSES.find(r=>r.on==='missed')!,{targetId:attackerId,option:ARMED});
/** The attack was rolled: a miss opens the answer, anything else ends it. */
export function settleArmedMiss(state:Combatant[],attackerId:string,targetId:string,missed:boolean):Combatant[]{
 const r=RESPONSES.find(r=>r.on==='missed')!,mark=state.find(c=>c.id===targetId&&c.side==='pc');
 if(!mark||markOf(mark,r)?.option!==ARMED||markOf(mark,r)?.targetId!==attackerId)return state;
 return state.map(c=>c!==mark?c:missed?marked(c,r,{targetId:attackerId,option:'missed'}):{...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects??[],c.id,r.id)});
}
/** Who would answer stopping this blow: `weapon` is the held melee weapon it was made with. */
export const stoppedBlow=(actor:Combatant,on:'blocks'|'intercepts',attackerId:string,weapon:WeaponAttack|undefined):{stopped?:string;stoppedFrom?:string}=>
 weapon&&!weapon.isRanged&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&mayAnswer(actor)&&RESPONSES.some(r=>r.on===on&&r.owns(actor))?{stopped:weapon.name,stoppedFrom:attackerId}:{};
export const markStoppedBlow=(state:readonly Combatant[],on:'blocks'|'intercepts',actorId:string,attackerId:string,weapon:string):Combatant[]=>
 state.map(c=>c.id===actorId?markOne(c,on,{targetId:attackerId,option:weapon}):c);
/** Marks who can answer a Strike that was just rolled: the one it missed, and whoever's ally landed it. */
export function markRolledStrike(state:Combatant[],s:{attackerId:string;targetId:string;weaponId:string;degree:string;ranged:boolean}):Combatant[]{
 const foe=state.find(c=>c.id===s.attackerId),t=state.find(c=>c.id===s.targetId);
 if(!foe||!t||foe.side===t.side)return state;
 const hit=s.degree==='success'||s.degree==='criticalSuccess',fumbled=s.degree==='criticalFailure';
 const missed=(c:Combatant)=>{const given=markOne(c,'sidestepped',{targetId:foe.id,option:s.weaponId});return fumbled&&isNear(c,foe,meleeReachFt(c))?markOne(given,'fumbled',{targetId:foe.id,option:'fumbled'}):given;};
 if(hit)state=state.map(c=>c===foe?markOne(c,'hits',{targetId:t.id,option:s.weaponId}):c);
 if(!hit)return mayAnswer(t)?state.map(c=>c===t?missed(c):c):state;
 return s.ranged?state:[...answerers(state.map(c=>c===t&&isNear(t,foe,5)?markOne(t,'struck',{targetId:foe.id,option:s.degree}):c),'ally-hits',c=>c.id!==foe.id&&c.side===foe.side&&sees(c,t)&&isNear(c,t,meleeReachFt(c))?{targetId:t.id,option:'hit'}:undefined)];
}
/** Marks whoever can answer their own turn beginning. */
export const markTurnStart=(state:Combatant[],id:string):Combatant[]=>state.some(c=>c.id===id&&mayAnswer(c))?state.map(c=>c.id===id?markOne(c,'turn-starts',{targetId:id,option:'start'}):c):state;
/** Whether felling an enemy with a melee Strike is worth recording. */
export const ownsCleave=(a:Combatant)=>a.side==='pc'&&classFeat(CLEAVE)(a);
/** Marks a hero whose own melee Strike just brought an enemy down. */
export const markCleave=(before:readonly Combatant[],after:Combatant[],attackerId:string,targetId:string):Combatant[]=>
 before.some(c=>c.id===targetId&&c.currentHp>0)&&after.some(c=>c.id===targetId&&c.currentHp<=0)?after.map(c=>c.id===attackerId?markOne(c,'cleaves',{targetId,option:'felled'}):c):after;
/** Marks whoever a polymorph effect just transformed. */
export const markTransformed=(before:readonly Combatant[],after:readonly Combatant[],id:string):Combatant[]=>{
 const was=before.find(c=>c.id===id);
 return after.map(c=>c.id===id&&was?markOne(c,'transforms',{targetId:id,option:creatureSizeRank(c.size)>creatureSizeRank(was.size)?'larger':'changed'}):c);
};
/** Marks whoever just Shoved a creature. */
export const markShove=(state:Combatant[],actorId:string,targetId:string):Combatant[]=>state.map(c=>c.id===actorId?markOne(c,'shoves',{targetId,option:'shoved'}):c);
export const markDrink=(state:readonly Combatant[],id:string):Combatant[]=>state.map(c=>c.id===id?markOne(c,'drinks',{targetId:id,option:'drink'}):c);
/** Marks owners who can breathe in the magic this creature just used. */
export function markMagic<S extends readonly Combatant[]>(state:S,originId:string,spellId?:string):S|Combatant[]{
 const origin=state.find(c=>c.id===originId);
 return !origin?state:answerers(state,'magic',owner=>nearMagic(owner,origin)?{targetId:originId,option:spellId??'magic'}:undefined);
}
export const magicNoticed=(state:readonly Combatant[],originId:string)=>markMagic(state,originId)!==state;
/** Marks owners who just saw an ally reduced to 0 Hit Points. */
export function markFallenAllies<S extends readonly Combatant[]>(before:readonly Combatant[],after:S):S|Combatant[]{
 return answerers(after,'ally-falls',(owner,r)=>{
  const fallen=after.find(c=>c.id!==owner.id&&c.side===owner.side&&near(owner,c,r)&&r.fallen?.(c)!==false&&c.currentHp<=0&&(before.find(o=>o.id===c.id)?.currentHp??0)>0&&sees(owner,c));
  return fallen&&{targetId:fallen.id,option:'fallen'};
 });
}
/** Marks whoever just brought an enemy to 0 Hit Points, and their allies who can cheer it. */
export function markFells<S extends readonly Combatant[]>(before:readonly Combatant[],after:S,attackerId:string|undefined):S|Combatant[]{
 const victor=after.find(c=>c.id===attackerId),fallen=victor&&after.find(c=>c.side!==victor.side&&c.currentHp<=0&&(before.find(o=>o.id===c.id)?.currentHp??0)>0);
 if(!victor||!fallen)return after;
 return answerers(answerers(after,'fells',owner=>owner.id===victor.id?{targetId:fallen.id,option:'felled'}:undefined),'ally-fells',(owner,r)=>
  owner.id!==victor.id&&owner.side===victor.side&&near(owner,victor,r)&&!hasCondition(victor,'Deafened')&&vigor(victor)>victor.tempHp?{targetId:victor.id,option:'felled'}:undefined);
}
/** Marks whoever just did mental damage. One effect on many counts the creature hurt most. */
export function markMindHurt<S extends readonly Combatant[]>(state:S,targetId:string,attackerId:string|undefined,mental:number):S|Combatant[]{
 return mental<=0||attackerId===targetId?state:answerers(state,'hurts-mind',(owner,r)=>owner.id===attackerId&&Number(markOf(owner,r)?.option??0)<mental?{targetId,option:String(mental)}:undefined);
}
function answerers<S extends readonly Combatant[]>(state:S,on:ConditionResponse['on'],find:(owner:Combatant,r:ConditionResponse)=>Mark|undefined):S|Combatant[]{
 if(!state.some(mayAnswer))return state;
 const next=state.map(c=>!mayAnswer(c)?c:RESPONSES.reduce((owner,r)=>{
  const mark=r.on===on&&r.owns(owner)&&able(owner,r)?find(owner,r):undefined;
  return mark?marked(owner,r,mark):owner;
 },c));
 return next.some((c,i)=>c!==state[i])?next:state;
}
/** Marks a strix who was hurt by an enemy's critical hit, or saw it happen to a strix ally. */
export const markCritted=<S extends readonly Combatant[]>(state:S,targetId:string,attackerId:string|undefined):S|Combatant[]=>{
 const t=state.find(c=>c.id===targetId),foe=state.find(c=>c.id===attackerId),strix=t?.traits?.some(x=>x.trim().toLowerCase()==='strix');
 return !t||!foe||foe.side===t.side?state:answerers(state,'critted',owner=>owner.id===t.id||strix&&owner.side===t.side&&sees(owner,t)?{targetId:foe.id,option:'critical'}:undefined);
};
/** Marks whoever can answer the enemy who just damaged them. */
export function markHurt(state:Combatant[],targetId:string,attackerId:string|undefined,damage:number):Combatant[]{
 const t=state.find(c=>c.id===targetId),foe=damage>0?state.find(c=>c.id===attackerId):undefined;
 if(!t||!foe||foe.side===t.side||!mayAnswer(t))return state;
 const mark={targetId:foe.id,option:String(damage)};
 const next=RESPONSES.reduce((c,r)=>r.on==='hurt'&&r.owns(c)&&able(c,r,mark)&&r.hurtBy!(t,foe)?marked(c,r,mark):c,t);
 return next===t?state:state.map(c=>c===t?next:c);
}
/** Answers waiting for the player. */
export function openConditionResponses(state:readonly Combatant[],clock?:AbilityClock):{key:string;actorId:string;actionId:string;name:string;text:string;squares?:true;uses:readonly {label:string;mode:string}[]}[]{
 return state.flatMap(actor=>!actor.sourceScopedEffects?.length?[]:RESPONSES.flatMap(r=>{
  const mark=markOf(actor,r);
  if(!mark||mark.option===ARMED||!r.owns(actor)||!able(actor,r,mark)||!frequencyReady(actor,r,clock)||r.offer?.(actor,state,clock)===false)return [];
  const other=r.immunity&&state.find(c=>c.id===mark.targetId);
  if(r.immunity&&(!other||sourceImmunityBlocks(other,r.id,actor.id,clock&&combatImmunityClock({encounter:{id:clock.encounterId},...(clock.nowSeconds!==undefined?{nowSeconds:clock.nowSeconds}:{})}))))return [];
  return [{key:mark.id,actorId:actor.id,actionId:r.id,name:r.name,text:r.text(actor,mark,state),...(r.squares?{squares:true as const}:{}),uses:r.uses?.(actor,state,mark)??[{label:r.free?'Use it':'Use the reaction',mode:'use'}]}];
 }));
}
/** Clears the mark and, when accepted, pays; undefined when the trigger has passed. */
export function takeConditionResponse(actor:Combatant,actionId:string,accept:boolean,clock?:AbilityClock):{actor:Combatant;mark:Mark}|undefined{
 const r=RESPONSES.find(r=>r.id===actionId),mark=r&&r.owns(actor)?markOf(actor,r):undefined;
 if(!r||!mark)return;
 const unmarked={...actor,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,r.id)};
 if(!accept)return {actor:unmarked,mark};
 if(!able(actor,r,mark)||r.per&&r.per!=='day'&&!clock||!frequencyReady(actor,r,clock))return;
 const paid=r.free?unmarked:spendCombatReaction(unmarked,action(r));
 return {actor:spendFrequency(paid,r,clock),mark};
}
/** Creature Comforts: frightened is 1 lower. */
export function answerConditionResponse(actor:Combatant,actionId:string,accept:boolean):Combatant|undefined{
 const taken=takeConditionResponse(actor,actionId,accept)?.actor;
 return taken&&accept?{...taken,conditions:reduceLiveCondition(taken.conditions,'Frightened',1,taken)}:taken;
}
