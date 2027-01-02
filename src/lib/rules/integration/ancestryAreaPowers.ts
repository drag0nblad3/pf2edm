import type {Combatant,GridTile,SaveKey,SpellSaveOutcome,SpellSaveOutcomeCondition,SpellSaveOutcomes} from '../../../types/pf2e';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {recordedDragonRageType} from '../../playerBarbarianRules';
import {rageInstinctText} from './dedicationCombatEffects';
import {resolveSpellDC} from './spellChecks';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {abilityResourceIssue,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {timedActionReady} from './timedActionCooldown';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';

/** Feats that make everyone in an area save. Each row is the feat's
 * printed text; the shared area aim, save batch, damage and costs play it. */
interface Power {
 /** A class feat rather than an ancestry feat: its save is against the class DC. */
 of?:'Class';
 /** Why it cannot be used now, beyond what stops any action. */
 needs?(a:Combatant):string|undefined;
 name:string;actions:1|2|3;save:SaveKey;traits:readonly string[];
 /** The ways to use it, when it has more than one. */
 modes?:readonly {key:string;label:string}[];
 area(mode?:string):{shape:'cone'|'line'|'emanation';feet:number};
 /** One damage type, and what a critical failure adds. Without it only the outcomes count. */
 damage?(a:Combatant,mode?:string):{formula:string;type:string;critical?:{formula:string;type:string}};
 outcomes?:SpellSaveOutcomes;
 recharge?:AbilityFrequency;
 /** Seconds until it can be used again. */
 every?:number;
 enemies?:true;spares?:readonly string[];
 /** The save is against this skill's DC rather than a class or spell DC. */
 skill?:'performance';
}
/** Kept apart from the activity's own resource entry, which has no limit. */
const limitKey=(id:string)=>id+':limit';
const HOUR=3600,DAY=86400;
const until=(name:SpellSaveOutcomeCondition['name'],value?:number,durationRounds=1,expiresAt:'start'|'end'='start'):SpellSaveOutcomeCondition=>({name,...(value?{value}:{}),durationRounds,expiresOn:'caster',expiresAt});
const gives=(...conditions:SpellSaveOutcomeCondition[]):SpellSaveOutcome=>({damageMultiplier:0,conditions});
const none=gives();
const basic=(critical?:{formula:string;type:string}):SpellSaveOutcomes=>({criticalSuccess:none,success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},
 criticalFailure:{damageMultiplier:2,conditions:[],...(critical?{persistent:[critical]}:{})}});
const half=(a:Combatant)=>Math.ceil(a.level/2);
const around=(feet:number)=>()=>({shape:'emanation' as const,feet});
const cloud={actions:2,save:'fortitude',area:around(10),every:HOUR,spares:['plant','fungus'],
 outcomes:{criticalSuccess:none,success:gives(until('Dazzled')),failure:gives(until('Dazzled')),criticalFailure:gives(until('Blinded'))}} as const;
export const ANCESTRY_AREA_POWERS:Readonly<Record<string,Power>>={
 'feats:D3usONRMsGZ7mWs1':{name:'Storming Gaze',actions:2,save:'reflex',traits:['primal'],area:()=>({shape:'cone',feet:15}),recharge:{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}},
  modes:[{key:'electricity',label:'Electricity damage'},{key:'sonic',label:'Sonic damage'}],damage:(a,mode)=>({formula:half(a)+'d4',type:mode!})},
 'feats:ux6kbsqRMsu9VHtn':{name:'Quill Spray',actions:2,save:'reflex',traits:[],area:()=>({shape:'cone',feet:30}),every:DAY,
  damage:a=>({formula:half(a)+'d8',type:'piercing',critical:{formula:String(half(a)),type:'bleed'}})},
 'feats:llWnSLYALh88iRGQ':{name:'Rain of Bolts',actions:2,save:'reflex',traits:[],every:DAY,modes:[{key:'cone',label:'A 30-foot cone'},{key:'emanation',label:'Everyone within 10 feet'}],
  area:mode=>mode==='cone'?{shape:'cone',feet:30}:{shape:'emanation',feet:10},damage:a=>({formula:3+Math.floor(a.level/3)+'d6',type:'piercing'}),enemies:true},
 'feats:a32r2n9j36khV0Cp':{name:'Spore Cloud',traits:[],...cloud},
 'feats:m25EfSMmEjJPSyJj':{name:'Perfume Cloud',traits:['disease'],...cloud},
 'feats:c94YQKb2Tk44LTZV':{name:'Luminous Flash',actions:2,save:'fortitude',traits:['light','primal','visual'],area:around(15),every:HOUR,
  outcomes:{criticalSuccess:none,success:gives(until('Dazzled')),failure:gives(until('Blinded'),until('Dazzled',undefined,10)),criticalFailure:gives(until('Blinded',undefined,10),until('Dazzled',undefined,600))}},
 'feats:uw6xu0H8vZLuizUf':{name:'Paralyzing Jewel',actions:1,save:'will',traits:['incapacitation','occult'],area:around(15),every:DAY,enemies:true,
  outcomes:{criticalSuccess:none,success:gives(until('Fascinated')),failure:gives({name:'Stunned',value:1}),criticalFailure:gives(until('Paralyzed'))}},
 'feats:sqLCBReZ1U13saDE':{name:'Tears of Pearl',actions:2,save:'will',traits:['emotion','manipulate','mental','primal','visual'],area:around(5),every:DAY,
  outcomes:{criticalSuccess:none,success:gives(until('Slowed',1)),failure:gives(until('Slowed',1)),criticalFailure:gives(until('Slowed',2))}},
 'feats:eRSgUQLhGWhICwpT':{name:'Siren Song',actions:3,save:'will',traits:['auditory','mental','primal'],area:around(60),every:DAY,enemies:true,skill:'performance',
  outcomes:{criticalSuccess:none,success:gives(until('Fascinated',undefined,2,'end')),failure:gives(until('Fascinated',undefined,2,'end'),until('Stupefied',1,2,'end')),criticalFailure:gives(until('Fascinated',undefined,2,'end'),until('Stupefied',2,2,'end'))}},
 "feats:3uavnVbCsqTvzpgt":{name:"Dragon's Rage Breath",of:'Class',actions:2,save:'reflex',traits:['barbarian','concentrate','rage'],area:()=>({shape:'cone',feet:30}),every:600,
  needs:a=>!hasCondition(a,'Raging')?'You must be raging.':rageBreathType(a)?undefined:'Your dragon instinct does not say which dragon.',damage:a=>({formula:a.level+'d6',type:rageBreathType(a)!})},
};
const rageBreathType=(a:Combatant)=>recordedDragonRageType(rageInstinctText(a));
export const classOrSpellDC=(a:Combatant)=>Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
export const areaPowerModes=(id:string)=>ANCESTRY_AREA_POWERS[id]?.modes;
/** The power as its owner can use it now, or why not. */
export function ancestryAreaPower(a:Combatant,id:string,clock:AbilityClock,_tiles?:Map<string,GridTile>,mode?:string):OwnedSaveAbility|string{
 const p=ANCESTRY_AREA_POWERS[id];
 if(!p||!ownsPublishedFeat(a,id,p.of?['Class','Archetype']:['Ancestry']))return (p?.name??'This')+' requires the feat.';
 if(p.modes&&!p.modes.some(m=>m.key===mode))return 'Choose how to use '+p.name+'.';
 const unready=p.needs?.(a);
 if(unready)return unready;
 const dealt=p.damage?.(a,mode),traits=[...p.traits,...(dealt&&p.modes?.some(m=>m.key===dealt.type)?[dealt.type]:[])];
 if(cannotAct(a)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||combatActionRestrictions(a,{id,traits}).length)return "You can't use "+p.name+' now.';
 if(p.recharge&&abilityResourceIssue(a.abilityResources,a.id,id,p.recharge,clock))return p.name+' is recharging.';
 if(p.every&&!timedActionReady(a,limitKey(id),clock,p.every))return p.name+(p.every===DAY?' is already used today.':' can be used once per '+(p.every<HOUR?'10 minutes.':'hour.'));
 if(p.skill&&(effectiveCombatSkillRank(a,p.skill)??0)<4)return p.name+' needs expert '+p.skill+'.';
 const dc=p.skill?10+resolveCombatSkillCheck(a,p.skill).total:p.of?a.classDC??0:classOrSpellDC(a);
 if(!Number.isSafeInteger(dc)||dc<=0)return p.name+' needs a class DC or spell DC.';
 const {shape,feet}=p.area(mode);
 return {owner:'player',id,source:{id,kind:'feat',name:p.name},frequency:p.recharge??'unlimited',actions:p.actions,traits,save:p.save,dc,magical:traits.some(t=>['arcane','divine','occult','primal'].includes(t)),
  target:{kind:'area',shape,rangeFt:feet,sizeFt:feet,includeOrigin:false},damage:dealt?[{formula:dealt.formula,type:dealt.type}]:[],outcomes:p.outcomes??basic(dealt?.critical),
  ...(p.every?{spendFeat:{key:limitKey(id),seconds:p.every}}:{}),...(p.enemies?{hostileOnly:true as const}:{}),...(p.spares?{sparesTraits:p.spares}:{})};
}
