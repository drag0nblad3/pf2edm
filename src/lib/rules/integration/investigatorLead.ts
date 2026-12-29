import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {refreshScopedEffect,scopedEffectActivity} from '../effects/sourceScopedEffects';
import {ownsInvestigationFeat,investigationFeatBindings} from './investigatorFeatContributions';
import type {NumericModifier} from '../resolution/modifiers';
import type {GridTile} from '../../../types/pf2e';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {timedActionReady,spendTimedAction} from './timedActionCooldown';
import type {AbilityClock} from './abilityResources';
import {cannotAct} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {canTellMonsterHunter} from './monsterHunter';
import type {Combatant} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
const ON_CASE='class-features:6FasgIXUJ1X8ekRn';
const PURSUE_LEAD='actions:xTK2zsWFyxSJvYbX';
function ownsInvestigation(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&
  !isDniFeat('On the Case',ON_CASE)&&!isDniFeat('Pursue a Lead',PURSUE_LEAD)&&
  (actor.className==='Investigator'&&ownsActionSource(actor,ON_CASE)||!!ownedArchetypeGrant(actor,'investigator'));
}
/** Interim campaign policy, not the full RAW mystery system. Resolve once from
 * actual spawned enemies, never a campaign encounter list or display name.
 * Stable ID breaks equal-level ties. No lead in an ambush. */
export function assignDefaultInvestigation(state:Combatant[],ambush:boolean,leads?:Readonly<Record<string,number>>):Combatant[]{
 const live=state.filter(c=>c.side==='enemy'&&!c.defeated&&c.currentHp>0&&Number.isFinite(c.level));
 const target=ambush?undefined:[...live].sort((a,b)=>b.level-a.level||(a.id<b.id?-1:a.id>b.id?1:0))[0];
 // The player's pre-combat pick (authored enemy index, -1 = none) wins; the
 // highest-level fallback is only for callers that never asked (headless).
 const picked=(c:Combatant)=>{const idx=leads?.[c.id.replace(/^comb-pc-/,'')];return idx===undefined?target:idx<0||ambush?undefined:live.find(e=>e.id.startsWith('comb-en-')&&e.id.endsWith('-'+idx));};
 return state.map(c=>ownsInvestigation(c)?{...c,investigationTargetId:picked(c)?.id}:c.investigationTargetId?{...c,investigationTargetId:undefined}:c);
}
/** Only callers that establish a relevant investigative check use this bonus. */
export function investigationCheckModifier(actor:Combatant,targetId:string):number{
 return ownsInvestigation(actor)&&actor.investigationTargetId===targetId&&!!targetId?(actor.className==='Investigator'&&actor.level>=9?2:1):0;
}

/** Actual effect origin must be the active investigated creature. No global save bonus. */
export function investigationSaveModifiers(actor:Combatant,originId:string|undefined):NumericModifier[]{
 if(!originId||!ownsInvestigationFeat(actor,'readiness'))return [];
 const value=investigationCheckModifier(actor,originId);
 return value?[{source:investigationFeatBindings.readiness.source,type:'circumstance',value}]:[];
}

const CLUE_IN='actions:25WDi1cVUrW92sUj';
const CLUE_ALL={source:'feats:264KzmKMK4zqi6AR',name:'Clue Them All In',className:'investigator',level:8};
type ClueCheck='recall-knowledge'|'seek';
const clueScope=(investigator:Combatant,target:Combatant,check:ClueCheck,clock:AbilityClock)=>({ownerId:investigator.id,sourceId:CLUE_ALL.source,targetId:target.id,option:JSON.stringify([clock.encounterId,check])});
export function sharedClueActive(investigator:Combatant,target:Combatant,check:ClueCheck,clock:AbilityClock):boolean{
 return ownsReviewedClassFeat(investigator,CLUE_ALL,true)&&scopedEffectActivity(investigator.sourceScopedEffects??[],clueScope(investigator,target,check,clock),clock)===true;
}
const clueReaction={id:CLUE_IN,traits:['auditory','linguistic'],reaction:true} as const;
/** Only an actual relevant rolled check may request help. Speech is the
 * supported communication mode; no arbitrary attack/save bonus or global aura. */
export function clueInBonus(investigator:Combatant,recipient:Combatant,target:Combatant,clock:AbilityClock,tiles:Map<string,GridTile>,check:ClueCheck='recall-knowledge'):number{
 if(investigator.id===recipient.id||recipient.side!=='pc'||recipient.defeated||target.side!=='enemy'||target.defeated||
    isDniFeat('Clue In',CLUE_IN)||!canTellMonsterHunter(investigator,recipient)||checkCreatureLine(investigator,recipient,tiles).blocked)return 0;
 if(sharedClueActive(investigator,target,check,clock))return investigationCheckModifier(investigator,target.id);
 if(cannotAct(investigator)||!combatReactionEligible(investigator,{...clueReaction,traits:[...clueReaction.traits]})||!timedActionReady(investigator,CLUE_IN,clock,600))return 0;
 return investigationCheckModifier(investigator,target.id);
}
export function spendClueIn(investigator:Combatant,recipient:Combatant,target:Combatant,clock:AbilityClock,tiles:Map<string,GridTile>,check:ClueCheck='recall-knowledge'):Combatant{
 if(!clueInBonus(investigator,recipient,target,clock,tiles,check))throw Error('Clue In unavailable');
 if(sharedClueActive(investigator,target,check,clock))return investigator;
 const spent=spendTimedAction(spendCombatReaction(investigator,{...clueReaction,traits:[...clueReaction.traits]}),CLUE_IN,clock,600);
 if(!ownsReviewedClassFeat(investigator,CLUE_ALL,true)||!Number.isSafeInteger(clock.nowSeconds)||clock.nowSeconds!<0)return spent;
 return {...spent,sourceScopedEffects:refreshScopedEffect(spent.sourceScopedEffects??[],clueScope(investigator,target,check,clock),{kind:'elapsed',expiresAtSeconds:clock.nowSeconds!+6})};
}
export function clueInOptions(state:readonly Combatant[],recipient:Combatant,target:Combatant,clock:AbilityClock,tiles:Map<string,GridTile>){
 return state.flatMap(c=>{const bonus=clueInBonus(c,recipient,target,clock,tiles);return bonus?[{id:c.id,name:c.name,bonus}]:[];});
}
