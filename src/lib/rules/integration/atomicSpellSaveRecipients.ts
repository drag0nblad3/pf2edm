import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {combatLightsForState} from './wispAbilities';
import {damageReactionCandidate} from './damageReactionEligibility';
import {ancestryLuckOptions,ancestryMagicSaveReactions} from '../../ancestryReactions';

export function recipientCapabilityIssue(state:readonly Combatant[],caster:Combatant,targetId:string,g:StrikeGeometry,area:boolean,spell:SpellEntry):string|undefined{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated||state.filter(c=>c.id===targetId).length!==1||(!area&&(target.side!=='enemy'||caster.id===target.id)))return 'Invalid recipient';
 const familiar=g.defensiveWindows&&!g.reviewedAuras&&target.companionKind==='familiar'&&!!target.masterCombatantId&&!target.mountedOnId&&!target.mountedRiderId;
 if(!familiar&&(target.masterCombatantId||target.companionKind||state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon')))return 'Linked target not migrated';
 if((!g.defensiveWindows||g.reviewedAuras)&&(target.reactionAvailable&&hasCondition(target,'Magic Shield')||damageReactionCandidate(state,target.id,true)))return 'Defensive reaction window not migrated';
 if(target.side==='pc'&&(target.heroPoints>0&&(!g.outcomeWindows||g.reviewedAuras)||ancestryLuckOptions(target,{kind:'save',save:spell.saveType!},'failure').length||ancestryMagicSaveReactions(target,spell.traits,true).length))return 'Save outcome choice or ancestry reaction not yet migrated';
 if(!area&&getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden/undetected target selection not migrated';
}
